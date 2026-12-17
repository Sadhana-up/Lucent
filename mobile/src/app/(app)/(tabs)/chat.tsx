import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { Feather } from '@expo/vector-icons';
import { C, F, R } from '../../../components/lucent/theme';
import { RequireAuth } from '../../../components/lucent/require-auth';
import { BottomSheetModal } from '../../../components/lucent/keyboard';
import { API_URL } from '../../../lib/auth-client';
import { useCart } from '../../../lib/cart-context';
import { api, formatCurrency, resolveImageUrl } from '../../../lib/api';
import { parseMessageMarkdown, productSlugFromHref } from '../../../lib/markdown';
import { Product, ChatSessionSummary } from '../../../lib/types';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  reasoning?: string;
  reasoningOpen?: boolean;
  streaming?: boolean;
  images?: string[];
  timestamp: string;
}

interface PendingImage {
  uri: string;
  mime_type: string;
  data: string;
}

const MAX_IMAGES = 3;

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  sender: 'assistant',
  text: 'Namaste! I am Lucent’s Botanical Intelligence. How may I assist your skincare ritual today? You can ask me about ingredients, pH balance, or routines tailored to Nepal’s climate.',
  timestamp: 'Just now',
};

const formatRelativeTime = (ts: number): string => {
  if (!ts) return '';
  const mins = Math.floor((Date.now() - ts * 1000) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts * 1000).toLocaleDateString();
};

const QUICK_PROMPTS = [
  'How do I repair a damaged skin barrier?',
  'Best morning routine for combination skin',
  'Can I combine Niacinamide with Vitamin C?',
  'Recommend soothing botanicals for acne',
];

export default function ChatRoute() {
  return (
    <RequireAuth next="/(app)/(tabs)/chat">
      <ChatScreen />
    </RequireAuth>
  );
}

function ChatScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const listRef = useRef<FlatList>(null);
  const turnRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewSlug, setPreviewSlug] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<PendingImage[]>([]);

  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    const show = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardOpen(true);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      show.remove();
      hide.remove();
    };
  }, []);

  const refreshSessions = async () => {
    const { data } = await api.getChatSessions();
    if (data?.sessions) setSessions(data.sessions);
  };

  const openHistory = () => {
    setHistoryOpen(true);
    void refreshSessions();
  };

  const startNewChat = () => {
    if (loading || loadingHistory) return;
    setSessionId(null);
    setMessages([WELCOME_MESSAGE]);
    setAttachments([]);
    setHistoryOpen(false);
  };

  const selectSession = async (id: string) => {
    if (loading || loadingHistory) return;
    setHistoryOpen(false);
    if (id === sessionId) return;

    setLoadingHistory(true);
    setMessages([]);
    try {
      const { data, error } = await api.getChatSession(id);
      if (!data) {
        setSessionId(null);
        setMessages([WELCOME_MESSAGE]);
        Alert.alert('Could not load chat', error || 'Please try again.');
        return;
      }
      const loaded: ChatMessage[] = (data.messages ?? []).map((m, i) => ({
        id: `history-${i}`,
        sender: m.role === 'assistant' ? 'assistant' : 'user',
        text: m.content ?? '',
        reasoning: m.reasoning || undefined,
        timestamp: m.timestamp ? new Date(m.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
      }));
      setSessionId(id);
      setMessages(loaded.length ? loaded : [WELCOME_MESSAGE]);
      setAttachments([]);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 100);
    } finally {
      setLoadingHistory(false);
    }
  };

  const confirmDeleteSession = (session: ChatSessionSummary) => {
    Alert.alert('Delete chat?', session.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setSessions((prev) => prev.filter((s) => s.id !== session.id));
          if (sessionId === session.id) startNewChat();
          void api.deleteChatSession(session.id).then(({ error }) => {
            if (error) void refreshSessions();
          });
        },
      },
    ]);
  };

  const addAssets = (assets: ImagePicker.ImagePickerAsset[]) => {
    const picked: PendingImage[] = [];
    for (const asset of assets) {
      if (!asset.base64) continue;
      picked.push({
        uri: asset.uri,
        // Picker base64 is JPEG unless it reports a non-HEIC image type.
        mime_type: asset.mimeType?.startsWith('image/') && asset.mimeType !== 'image/heic' ? asset.mimeType : 'image/jpeg',
        data: asset.base64,
      });
    }
    setAttachments((prev) => [...prev, ...picked].slice(0, MAX_IMAGES));
  };

  const pickFromLibrary = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: Math.max(1, MAX_IMAGES - attachments.length),
        base64: true,
        quality: 0.7,
      });
      if (!result.canceled) addAssets(result.assets);
    } catch {
      Alert.alert('Could not open photos', 'Please try again.');
    }
  };

  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        if (!permission.canAskAgain) {
          Alert.alert('Camera access needed', 'Enable camera access in Settings to take a photo.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]);
        }
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        cameraType: ImagePicker.CameraType.back,
        base64: true,
        quality: 0.7,
      });
      if (!result.canceled) addAssets(result.assets);
    } catch {
      Alert.alert('Could not open camera', 'Please try again.');
    }
  };

  const openImageOptions = () => {
    if (attachments.length >= MAX_IMAGES) return;
    Alert.alert('Add a photo', undefined, [
      { text: 'Take photo', onPress: () => void takePhoto() },
      { text: 'Choose from library', onPress: () => void pickFromLibrary() },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const toggleReasoning = (id: string) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, reasoningOpen: !m.reasoningOpen } : m)));

  const openLink = (href: string) => {
    const slug = productSlugFromHref(href);
    if (slug) {
      setPreviewSlug(slug);
      return;
    }
    if (!/^https?:\/\//i.test(href)) return;
    void Linking.openURL(href).catch(() => {});
  };

  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    const images = attachments;
    if ((!text && images.length === 0) || loading || loadingHistory) return;

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setInputText('');
    setAttachments([]);

    const turn = ++turnRef.current;
    const userMsg: ChatMessage = {
      id: `user-${turn}`,
      sender: 'user',
      text: text || `${images.length} photo${images.length > 1 ? 's' : ''} shared`,
      images: images.length ? images.map((img) => img.uri) : undefined,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const botId = `bot-${turn}`;
    const botMsg: ChatMessage = {
      id: botId,
      sender: 'assistant',
      text: '',
      streaming: true,
      reasoningOpen: false,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;

    const updateBot = (fn: (m: ChatMessage) => Partial<ChatMessage>) =>
      setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, ...fn(m) } : m)));

    try {
      const { error } = await api.streamChatMessage(
        text || 'Please analyze these images and recommend a skincare routine.',
        sessionId,
        {
          onSession: setSessionId,
          onReasoning: (chunk) => {
            if (mountedRef.current) updateBot((m) => ({ reasoning: (m.reasoning ?? '') + chunk }));
          },
          onAnswer: (chunk) => {
            if (mountedRef.current) updateBot((m) => ({ text: m.text + chunk }));
          },
        },
        images.map(({ mime_type, data }) => ({ mime_type, data })),
        controller.signal
      );

      if (error) {
        updateBot((m) => ({
          text: m.text ? `${m.text}\n\n⚠ ${error}` : `⚠ ${error}`,
        }));
      } else if (controller.signal.aborted) {
        if (mountedRef.current) {
          updateBot((m) => ({ text: m.text || 'Generation stopped.' }));
        }
      } else {
        updateBot((m) => ({
          text: m.text || '⚠ The assistant returned an empty response.',
        }));
      }
    } catch {
      updateBot((m) => ({
        text: m.text ? `${m.text}\n\n⚠ The connection was interrupted.` : '⚠ The connection was interrupted.',
      }));
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      if (mountedRef.current) {
        updateBot(() => ({ streaming: false }));
        setLoading(false);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
        void refreshSessions();
      }
    }
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.sender === 'user';
    if (!isUser && !item.text && !item.reasoning) return null;
    return (
      <View style={[s.msgWrapper, isUser ? s.msgUserWrapper : s.msgBotWrapper]}>
        {!isUser && (
          <View style={s.botAvatar}>
            <Feather name="droplet" size={14} color={C.sage} />
          </View>
        )}
        <View style={[s.msgBubble, isUser ? s.msgUserBubble : s.msgBotBubble]}>
          {!!item.images?.length && (
            <View style={s.msgImages}>
              {item.images.map((uri) => (
                <Pressable
                  key={uri}
                  onPress={() => setPreviewImage(uri)}
                  accessibilityLabel="View attached photo"
                  accessibilityRole="imagebutton"
                >
                  <Image source={{ uri }} style={s.msgImage} alt="Attached photo" />
                </Pressable>
              ))}
            </View>
          )}
          {!isUser && !!item.reasoning && (
            <View style={s.reasoningBlock}>
              <Pressable style={s.reasoningHeader} onPress={() => toggleReasoning(item.id)}>
                {item.streaming && !item.text ? (
                  <ActivityIndicator size="small" color={C.sage} style={s.reasoningSpinner} />
                ) : (
                  <Feather name="zap" size={11} color={C.sage} />
                )}
                <Text style={s.reasoningLabel}>
                  {item.streaming && !item.text ? 'THINKING…' : 'THOUGHT PROCESS'}
                </Text>
                <Feather name={item.reasoningOpen ? 'chevron-up' : 'chevron-down'} size={12} color={C.muted} />
              </Pressable>
              {!!item.reasoningOpen && <Text style={s.reasoningText}>{item.reasoning}</Text>}
            </View>
          )}
          {!!item.text && (
            <Text style={[s.msgText, isUser ? s.msgUserText : s.msgBotText]}>
              {parseMessageMarkdown(item.text).map((token, i) => {
                if (token.type === 'link') {
                  return (
                    <Text
                      key={i}
                      style={[s.msgLink, token.bold && s.msgBold]}
                      onPress={() => openLink(token.href)}
                      accessibilityRole="link"
                    >
                      {token.text}
                    </Text>
                  );
                }
                return (
                  <Text key={i} style={token.bold ? s.msgBold : undefined}>
                    {token.text}
                  </Text>
                );
              })}
            </Text>
          )}
          {!!item.text && (
            <View style={s.msgFooter}>
              <Text style={[s.timestamp, isUser ? s.timestampUser : s.timestampBot]}>
                {item.timestamp}
              </Text>
              {!isUser && !item.streaming && (
                <Pressable
                  onPress={() => {
                    void Clipboard.setStringAsync(item.text).catch(() => undefined);
                    void Haptics.selectionAsync().catch(() => {});
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Copy message"
                  style={s.copyBtn}
                >
                  <Feather name="copy" size={12} color={C.muted} />
                </Pressable>
              )}
            </View>
          )}
        </View>
      </View>
    );
  };

  const lastMessage = messages[messages.length - 1];
  const showTyping = loading && !lastMessage?.text && !lastMessage?.reasoning;

  return (
    <KeyboardAvoidingView
      style={[s.root, { paddingTop: insets.top }]}
      behavior="padding"
    >
      {/* Top Header */}
      <View style={s.header}>
        <View>
          <Text style={s.eyebrow}>AI SKIN ADVISOR</Text>
          <Text style={s.title}>Botanical Intelligence</Text>
        </View>
        <View style={s.headerActions}>
          <Pressable
            style={s.clearBtn}
            hitSlop={6}
            accessibilityLabel="Chat history"
            onPress={openHistory}
          >
            <Feather name="menu" size={16} color={C.ink2} />
          </Pressable>
          <Pressable
            style={[s.clearBtn, (loading || loadingHistory) && { opacity: 0.4 }]}
            hitSlop={6}
            accessibilityLabel="New chat"
            disabled={loading || loadingHistory}
            onPress={startNewChat}
          >
            <Feather name="plus" size={16} color={C.ink2} />
          </Pressable>
        </View>
      </View>

      {/* Messages */}
      {loadingHistory ? (
        <View style={s.historyLoading}>
          <ActivityIndicator color={C.sage} />
          <Text style={s.typingText}>Loading conversation...</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onContentSizeChange={() => {
            if (loading) listRef.current?.scrollToEnd({ animated: false });
          }}
          ListFooterComponent={
            showTyping ? (
              <View style={s.typingIndicator}>
                <View style={s.botAvatar}>
                  <Feather name="droplet" size={14} color={C.sage} />
                </View>
                <View style={s.typingBubble}>
                  <ActivityIndicator size="small" color={C.sage} />
                  <Text style={s.typingText}>Analyzing formulations...</Text>
                </View>
              </View>
            ) : undefined
          }
        />
      )}

      {/* Prompt Suggestions */}
      {!loadingHistory && messages.length <= 2 && (
        <View style={s.suggestionsContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.suggestionsList}>
            {QUICK_PROMPTS.map((prompt, i) => (
              <Pressable
                key={i}
                style={s.promptChip}
                onPress={() => sendMessage(prompt)}
              >
                <Feather name="zap" size={12} color={C.sage} />
                <Text style={s.promptChipText}>{prompt}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Attachments */}
      {attachments.length > 0 && (
        <View style={s.attachmentRow}>
          {attachments.map((img) => (
            <View key={img.uri} style={s.attachmentWrap}>
              <Image source={{ uri: img.uri }} style={s.attachmentImage} alt="Selected photo" />
              <Pressable
                style={s.attachmentRemove}
                hitSlop={8}
                accessibilityLabel="Remove photo"
                onPress={() => setAttachments((prev) => prev.filter((p) => p.uri !== img.uri))}
              >
                <Feather name="x" size={11} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {/* Input Bar */}
      <View
        style={[
          s.inputContainer,
          { paddingBottom: keyboardOpen ? 10 : 12 },
        ]}
      >
        <Pressable
          style={s.attachBtn}
          hitSlop={4}
          accessibilityLabel="Add a photo"
          disabled={loading || attachments.length >= MAX_IMAGES}
          onPress={openImageOptions}
        >
          <Feather name="camera" size={19} color={attachments.length >= MAX_IMAGES ? '#D1D7D3' : C.sage} />
        </Pressable>
        <TextInput
          style={s.textInput}
          placeholder="Ask about ingredients, routines, or a skin photo..."
          placeholderTextColor="#9EA3AF"
          value={inputText}
          onChangeText={setInputText}
          multiline
          maxLength={400}
          onFocus={() => {
            setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 300);
          }}
        />
        {loading ? (
          <Pressable
            style={[s.sendBtn, s.stopBtn]}
            hitSlop={4}
            accessibilityLabel="Stop generating"
            accessibilityRole="button"
            onPress={() => abortRef.current?.abort()}
          >
            <Feather name="square" size={14} color="#FFFFFF" />
          </Pressable>
        ) : (
          <Pressable
            style={[s.sendBtn, (!inputText.trim() && attachments.length === 0) || loadingHistory ? s.sendBtnDisabled : null]}
            disabled={(!inputText.trim() && attachments.length === 0) || loadingHistory}
            hitSlop={4}
            accessibilityLabel="Send message"
            accessibilityRole="button"
            onPress={() => sendMessage()}
          >
            <Feather name="arrow-up" size={18} color="#FFFFFF" />
          </Pressable>
        )}
      </View>
      <Text style={s.disclaimer}>
        General skincare guidance only — not a diagnosis or substitute for a doctor.
      </Text>

      {/* Chat history drawer */}
      <Modal
        visible={historyOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={s.historyOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setHistoryOpen(false)}
            accessibilityLabel="Close chat history"
          />
          <View
            style={[
              s.historyPanel,
              { paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            <View style={s.historyHead}>
              <Text style={s.historyHeading}>Chat history</Text>
              <Pressable
                style={s.clearBtn}
                onPress={() => setHistoryOpen(false)}
                accessibilityLabel="Close chat history"
              >
                <Feather name="x" size={16} color={C.ink2} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={s.historyList}
              showsVerticalScrollIndicator={false}
            >
              {sessions.length === 0 ? (
                <View style={s.historyEmpty}>
                  <Feather name="message-square" size={18} color={C.muted} />
                  <Text style={s.historyEmptyText}>No conversations yet</Text>
                </View>
              ) : (
                sessions.map((item) => {
                  const active = item.id === sessionId;
                  return (
                    <Pressable
                      key={item.id}
                      style={[s.historyItem, active && s.historyItemActive]}
                      onPress={() => void selectSession(item.id)}
                    >
                      <View style={s.historyItemBody}>
                        <Text
                          style={[s.historyItemTitle, active && s.historyItemTitleActive]}
                          numberOfLines={1}
                        >
                          {item.title || 'New conversation'}
                        </Text>
                        {!!item.preview && (
                          <Text style={s.historyItemPreview} numberOfLines={1}>
                            {item.preview}
                          </Text>
                        )}
                        <Text style={s.historyItemTime}>
                          {formatRelativeTime(item.last_update_time)}
                        </Text>
                      </View>
                      <Pressable
                        style={s.historyDelete}
                        accessibilityLabel="Delete chat"
                        hitSlop={10}
                        onPress={() => confirmDeleteSession(item)}
                      >
                        <Feather name="trash-2" size={13} color={C.muted} />
                      </Pressable>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Full-screen photo viewer */}
      <Modal
        visible={!!previewImage}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImage(null)}
      >
        <Pressable style={s.viewerBackdrop} onPress={() => setPreviewImage(null)}>
          {!!previewImage && (
            <Image source={{ uri: previewImage }} style={s.viewerImage} resizeMode="contain" alt="Attached photo" />
          )}
          <View style={[s.viewerClose, { top: insets.top + 12 }]}>
            <Feather name="x" size={18} color="#FFFFFF" />
          </View>
        </Pressable>
      </Modal>

      {/* Product preview for links the assistant returns */}
      <ProductSheet
        key={previewSlug ?? 'none'}
        slug={previewSlug}
        onClose={() => setPreviewSlug(null)}
        onViewDetails={(slug) => {
          setPreviewSlug(null);
          router.push({ pathname: '/(app)/product/[slug]', params: { slug } } as never);
        }}
      />
    </KeyboardAvoidingView>
  );
}

function ProductSheet({
  slug,
  onClose,
  onViewDetails,
}: {
  slug: string | null;
  onClose: () => void;
  onViewDetails: (slug: string) => void;
}) {
  const { addToCart } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let alive = true;
    api
      .getProduct(slug)
      .then((res) => {
        if (alive) setProduct(res.data ?? null);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  const add = () => {
    if (!product) return;
    addToCart(product);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setAdded(true);
  };

  const imageUrl = resolveImageUrl(product?.images?.[0]?.url);
  const price = product?.discountPrice ?? product?.price ?? 0;

  return (
    <BottomSheetModal visible={!!slug} onClose={onClose} contentStyle={s.sheet}>
          <View style={s.sheetHandle} />

          {loading && <ActivityIndicator color={C.sage} style={s.sheetLoading} />}
          {!loading && !product && <Text style={s.sheetError}>Could not load this product right now.</Text>}

          {!loading && product && (
            <>
              <View style={s.sheetTop}>
                {!!imageUrl && <Image source={{ uri: imageUrl }} style={s.sheetImage} alt={product.title} />}
                <View style={s.sheetInfo}>
                  {!!product.category?.name && (
                    <Text style={s.sheetEyebrow}>{product.category.name.toUpperCase()}</Text>
                  )}
                  <Text style={s.sheetTitle} numberOfLines={2}>
                    {product.title}
                  </Text>
                  {!!product.seller?.storeName && <Text style={s.sheetSeller}>{product.seller.storeName}</Text>}
                  <View style={s.sheetPriceRow}>
                    <Text style={s.sheetPrice}>{formatCurrency(price)}</Text>
                    {product.discountPrice != null && product.discountPrice < product.price && (
                      <Text style={s.sheetStrike}>{formatCurrency(product.price)}</Text>
                    )}
                  </View>
                  <Text style={[s.sheetStock, product.stock > 0 ? s.sheetInStock : s.sheetOutOfStock]}>
                    {product.stock > 0 ? `In stock · ${product.stock} left` : 'Out of stock'}
                  </Text>
                </View>
              </View>

              {!!product.description && (
                <Text style={s.sheetDesc} numberOfLines={3}>
                  {product.description}
                </Text>
              )}

              <View style={s.sheetActions}>
                <Pressable
                  style={[s.sheetBtn, s.sheetPrimary, (added || product.stock <= 0) && s.sheetBtnDisabled]}
                  disabled={added || product.stock <= 0}
                  onPress={add}
                >
                  <Feather name={added ? 'check' : 'shopping-bag'} size={14} color="#FFFFFF" />
                  <Text style={s.sheetPrimaryText}>
                    {added ? 'Added to cart' : product.stock > 0 ? 'Add to cart' : 'Out of stock'}
                  </Text>
                </Pressable>
                <Pressable style={[s.sheetBtn, s.sheetSecondary]} onPress={() => onViewDetails(product.slug)}>
                  <Text style={s.sheetSecondaryText}>View details</Text>
                </Pressable>
              </View>
            </>
          )}

          <Pressable
            style={s.sheetClose}
            onPress={onClose}
            hitSlop={8}
            accessibilityLabel="Close product preview"
          >
            <Feather name="x" size={16} color={C.ink2} />
          </Pressable>
    </BottomSheetModal>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.cream,
  },
  msgFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 2,
  },
  copyBtn: { padding: 2 },
  stopBtn: { backgroundColor: C.ink },
  disclaimer: {
    fontFamily: F.sansRegular,
    fontSize: 10.5,
    color: C.muted,
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    marginTop: -2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EDE7DE',
  },
  eyebrow: {
    fontFamily: F.mono,
    fontSize: 9.5,
    letterSpacing: 1.5,
    color: C.sage,
    fontWeight: '600',
    marginBottom: 2,
  },
  title: {
    fontFamily: F.serifBold,
    fontSize: 24,
    color: C.ink,
  },
  clearBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  historyLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  historyOverlay: {
    flex: 1,
    backgroundColor: 'rgba(12,20,16,0.35)',
  },
  historyPanel: {
    width: '84%',
    maxWidth: 340,
    height: '100%',
    backgroundColor: C.cream,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    paddingHorizontal: 16,
  },
  historyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  historyHeading: {
    fontFamily: F.serifBold,
    fontSize: 21,
    color: C.ink,
  },
  historyList: {
    gap: 6,
    paddingBottom: 8,
  },
  historyEmpty: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 40,
  },
  historyEmptyText: {
    fontFamily: F.sansRegular,
    fontSize: 12,
    color: C.muted,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: R.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE8DE',
  },
  historyItemActive: {
    backgroundColor: '#E7EFEA',
    borderColor: '#CFE0D5',
  },
  historyItemBody: {
    flex: 1,
  },
  historyItemTitle: {
    fontFamily: F.sans,
    fontSize: 13.5,
    color: C.ink,
  },
  historyItemTitleActive: {
    color: C.sage,
  },
  historyItemPreview: {
    fontFamily: F.sansRegular,
    fontSize: 11.5,
    color: C.muted,
    marginTop: 2,
  },
  historyItemTime: {
    fontFamily: F.mono,
    fontSize: 8.5,
    letterSpacing: 1,
    color: C.muted,
    marginTop: 4,
    textTransform: 'uppercase',
  },
  historyDelete: {
    padding: 4,
    marginLeft: 6,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  msgWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  msgUserWrapper: {
    justifyContent: 'flex-end',
  },
  msgBotWrapper: {
    justifyContent: 'flex-start',
  },
  botAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E7EFEA',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  msgBubble: {
    maxWidth: '80%',
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
  msgUserBubble: {
    backgroundColor: C.sage,
    borderBottomRightRadius: 4,
  },
  msgBotBubble: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  msgText: {
    fontFamily: F.sansRegular,
    fontSize: 13.5,
    lineHeight: 20,
  },
  msgUserText: {
    color: '#FFFFFF',
  },
  msgBotText: {
    color: C.ink,
  },
  msgLink: {
    color: C.sageDk,
    textDecorationLine: 'underline',
    fontFamily: F.sans,
  },
  msgBold: {
    fontFamily: F.sans,
  },
  reasoningBlock: {
    borderLeftWidth: 2,
    borderLeftColor: '#D9E5DD',
    paddingLeft: 8,
    marginBottom: 8,
  },
  reasoningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  reasoningSpinner: {
    width: 16,
    height: 16,
  },
  reasoningLabel: {
    flex: 1,
    fontFamily: F.mono,
    fontSize: 8.5,
    letterSpacing: 1,
    color: C.sage,
  },
  reasoningText: {
    fontFamily: F.sansRegular,
    fontSize: 11.5,
    lineHeight: 16,
    color: C.muted,
    marginTop: 5,
  },
  msgImages: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  msgImage: {
    width: 72,
    height: 72,
    borderRadius: 10,
  },
  timestamp: {
    fontFamily: F.mono,
    fontSize: 9,
    marginTop: 4,
  },
  timestampUser: {
    color: 'rgba(255,255,255,0.7)',
    alignSelf: 'flex-end',
  },
  timestampBot: {
    color: C.muted,
    alignSelf: 'flex-start',
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  typingText: {
    fontFamily: F.sansRegular,
    fontSize: 12,
    color: C.ink2,
  },
  suggestionsContainer: {
    paddingVertical: 8,
  },
  suggestionsList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  promptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECE5DB',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: R.pill,
  },
  promptChipText: {
    fontFamily: F.sans,
    fontSize: 11.5,
    color: C.ink2,
  },
  attachmentRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 2,
    backgroundColor: '#FFFFFF',
  },
  attachmentWrap: {
    position: 'relative',
  },
  attachmentImage: {
    width: 52,
    height: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E8E2D8',
  },
  attachmentRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.sage,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  attachBtn: {
    width: 38,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#ECE5DB',
    gap: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: '#FAF8F5',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink,
    borderWidth: 1,
    borderColor: '#E8E2D8',
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#D1D7D3',
  },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12,20,16,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: {
    width: '100%',
    height: '82%',
  },
  viewerClose: {
    position: 'absolute',
    right: 20,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    backgroundColor: C.cream,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DCD4C8',
    marginBottom: 14,
  },
  sheetLoading: {
    paddingVertical: 36,
  },
  sheetError: {
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink2,
    paddingVertical: 30,
    textAlign: 'center',
  },
  sheetTop: {
    flexDirection: 'row',
    gap: 14,
  },
  sheetImage: {
    width: 96,
    height: 96,
    borderRadius: R.md,
    backgroundColor: '#EFE9E0',
  },
  sheetInfo: {
    flex: 1,
    gap: 2,
  },
  sheetEyebrow: {
    fontFamily: F.mono,
    fontSize: 8.5,
    letterSpacing: 1.2,
    color: C.sage,
  },
  sheetTitle: {
    fontFamily: F.serifBold,
    fontSize: 18,
    lineHeight: 22,
    color: C.ink,
  },
  sheetSeller: {
    fontFamily: F.sansRegular,
    fontSize: 11,
    color: C.muted,
  },
  sheetPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  sheetPrice: {
    fontFamily: F.sans,
    fontSize: 16,
    color: C.ink,
  },
  sheetStrike: {
    fontFamily: F.sansRegular,
    fontSize: 12,
    color: C.muted,
    textDecorationLine: 'line-through',
  },
  sheetStock: {
    fontFamily: F.mono,
    fontSize: 9.5,
    marginTop: 2,
  },
  sheetInStock: {
    color: C.sage,
  },
  sheetOutOfStock: {
    color: C.danger,
  },
  sheetDesc: {
    fontFamily: F.sansRegular,
    fontSize: 12,
    lineHeight: 18,
    color: C.ink2,
    marginTop: 14,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  sheetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: R.pill,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  sheetPrimary: {
    flex: 1.2,
    backgroundColor: C.sage,
  },
  sheetBtnDisabled: {
    backgroundColor: '#D1D7D3',
  },
  sheetPrimaryText: {
    fontFamily: F.sans,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  sheetSecondary: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E4DCD1',
  },
  sheetSecondaryText: {
    fontFamily: F.sans,
    fontSize: 12.5,
    color: C.ink,
  },
  sheetClose: {
    position: 'absolute',
    top: 6,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
});
