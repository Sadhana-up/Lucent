import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import { C, F, R } from '../../../components/lucent/theme';
import { ErrorState } from '../../../components/lucent/ui';
import { RequireAuth } from '../../../components/lucent/require-auth';
import { KeyboardAwareScrollView } from '../../../components/lucent/keyboard';
import { api, resolveImageUrl } from '../../../lib/api';
import { Category } from '../../../lib/types';

const SKIN_OPTIONS = [
  { id: 'all', label: 'All Skin Types' },
  { id: 'normal', label: 'Normal' },
  { id: 'dry', label: 'Dry' },
  { id: 'oily', label: 'Oily' },
  { id: 'combination', label: 'Combination' },
  { id: 'sensitive', label: 'Sensitive' },
];
const STATUS_OPTIONS = ['ACTIVE', 'DRAFT', 'OUT_OF_STOCK'];

function parseSkinTypes(value?: string | null): string[] {
  const tokens = String(value ?? '')
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.some((t) => t === 'all' || t === 'all skin types')) return ['all'];
  return tokens.filter((t) => SKIN_OPTIONS.some((o) => o.id === t));
}

export default function EditProductRoute() {
  const params = useLocalSearchParams<{ slug?: string }>();
  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const next = slug
    ? `/(app)/seller/edit-product?slug=${encodeURIComponent(slug)}`
    : '/(app)/seller/edit-product';
  return (
    <RequireAuth next={next}>
      <EditProductScreen />
    </RequireAuth>
  );
}

function EditProductScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [sellerVerified, setSellerVerified] = useState(false);
  const [loading, setLoading] = useState(Boolean(slug));
  const [loadError, setLoadError] = useState(slug ? '' : 'Missing product reference.');
  const [reloadKey, setReloadKey] = useState(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [categoryId, setCategoryId] = useState('');
  const [skinTypes, setSkinTypes] = useState<string[]>([]);
  const [skinConcerns, setSkinConcerns] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [usageInstructions, setUsageInstructions] = useState('');
  const [status, setStatus] = useState('DRAFT');
  const [images, setImages] = useState<string[]>([]);
  const [imagesChanged, setImagesChanged] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug) return;
    let alive = true;
    Promise.all([api.getCategories(), api.getProduct(slug), api.getSellerProfile()])
      .then(([catRes, prodRes, profRes]) => {
        if (!alive) return;
        if (catRes.data) setCategories(catRes.data);
        setSellerVerified(Boolean(profRes.data?.isVerified));
        if (prodRes.data) {
          const p = prodRes.data;
          setTitle(p.title);
          setDescription(p.description || '');
          setPrice(String(p.price));
          setDiscountPrice(p.discountPrice != null ? String(p.discountPrice) : '');
          setStock(String(p.stock));
          setCategoryId(p.categoryId || '');
          setSkinTypes(parseSkinTypes(p.skinType));
          setSkinConcerns(p.skinConcerns || '');
          setIngredients(p.ingredients || '');
          setUsageInstructions(p.usageInstructions || '');
          setStatus(p.status || 'DRAFT');
          const sorted = [...(p.images || [])].sort(
            (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
          );
          const ordered = [
            ...sorted.filter((i) => i.isPrimary),
            ...sorted.filter((i) => !i.isPrimary),
          ];
          setImages(ordered.map((i) => i.url).filter(Boolean));
          setImagesChanged(false);
          setLoadError('');
        } else {
          setLoadError(prodRes.error || 'Could not load this formulation.');
        }
      })
      .catch(() => {
        if (alive) setLoadError('Could not load this formulation.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug, reloadKey]);

  const handlePickImage = async () => {
    const remaining = 5 - images.length;
    if (remaining <= 0) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please allow photo library access to upload product images.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.length) return;
    setUploading(true);
    setError('');

    try {
      const uploaded = [...images];
      for (const asset of result.assets.slice(0, remaining)) {
        if (uploaded.length >= 5) break;
        const formData = new FormData();
        formData.append('file', {
          uri: asset.uri,
          name: asset.fileName || `product-${Date.now()}.jpg`,
          type: asset.mimeType || 'image/jpeg',
        } as any);
        const res = await api.uploadImage(formData);
        if (res.error) {
          setError(res.error);
          break;
        }
        if (res.data?.url) uploaded.push(res.data.url);
      }
      setImages(uploaded.slice(0, 5));
      setImagesChanged(true);
    } catch (e: any) {
      setError(e?.message || 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!slug || saving) return;
    setError('');
    if (!title.trim() || !description.trim() || !price.trim()) {
      setError('Title, description, and price are required.');
      return;
    }
    if (status === 'ACTIVE' && !sellerVerified) {
      setError('Your store is pending verification. Save as Draft or Out of Stock until approved.');
      return;
    }

    const numPrice = parseFloat(price);
    if (isNaN(numPrice) || numPrice <= 0) {
      setError('Please enter a valid price in NPR.');
      return;
    }
    let numDiscount: number | null = null;
    if (discountPrice.trim()) {
      numDiscount = parseFloat(discountPrice);
      if (isNaN(numDiscount) || numDiscount <= 0) {
        setError('Discount price must be a positive number.');
        return;
      }
      if (numDiscount >= numPrice) {
        setError('Discount price must be less than the regular price.');
        return;
      }
    }
    const numStock = stock.trim() === '' ? 0 : Number(stock);
    if (!Number.isInteger(numStock) || numStock < 0) {
      setError('Stock must be a whole number of 0 or more.');
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        title: title.trim(),
        description: description.trim(),
        price: numPrice,
        discountPrice: numDiscount,
        stock: numStock,
        categoryId: categoryId || null,
        skinType: skinTypes.length ? skinTypes.join(', ') : null,
        skinConcerns: skinConcerns.trim() || null,
        ingredients: ingredients.trim() || null,
        usageInstructions: usageInstructions.trim() || null,
        status,
      };
      // Preserve existing gallery (and sort order) unless the merchant changed it.
      if (imagesChanged) payload.images = images;

      const res = await api.updateProduct(slug, payload);
      if (res.error) {
        setError(res.error);
        return;
      }

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (router.canGoBack()) router.back();
      else router.replace('/(app)/(tabs)/dashboard');
    } catch (e: any) {
      setError(e?.message || 'Failed to update formulation.');
    } finally {
      setSaving(false);
    }
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)/dashboard');
  };

  if (loading) {
    return (
      <View style={[s.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={C.sage} />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[s.root, { paddingTop: insets.top }]}>
        <View style={s.header}>
          <Pressable style={s.backBtn} onPress={goBack} hitSlop={10}>
            <Feather name="arrow-left" size={20} color={C.ink} />
          </Pressable>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.eyebrow}>APOTHECARY INVENTORY</Text>
            <Text style={s.title}>Edit Formulation</Text>
          </View>
        </View>
        <ErrorState
          style={{ flex: 1 }}
          title="Could not load formulation"
          message={loadError}
          onRetry={
            slug
              ? () => {
                  setLoading(true);
                  setLoadError('');
                  setReloadKey((k) => k + 1);
                }
              : undefined
          }
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={[s.root, { paddingTop: insets.top }]} behavior="padding">
      <View style={s.header}>
        <Pressable style={s.backBtn} onPress={goBack} hitSlop={10}>
          <Feather name="arrow-left" size={20} color={C.ink} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.eyebrow}>APOTHECARY INVENTORY</Text>
          <Text style={s.title}>Edit Formulation</Text>
        </View>
      </View>

      <KeyboardAwareScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
      >
        <Text style={s.label}>LISTING STATUS</Text>
        {!sellerVerified && (
          <Text style={s.pendingHint}>
            Your store is pending verification — choose Draft or Out of Stock until approved.
          </Text>
        )}
        <View style={s.pillRow}>
          {STATUS_OPTIONS.map((st) => {
            const sel = status === st;
            const locked = st === 'ACTIVE' && !sellerVerified;
            return (
              <Pressable
                key={st}
                style={[s.pill, sel && s.pillActive, locked && { opacity: 0.45 }]}
                onPress={() => {
                  if (locked) {
                    setStatus('DRAFT');
                    return;
                  }
                  setStatus(st);
                }}
              >
                <Text style={[s.pillText, sel && s.pillTextActive]}>{st.replace('_', ' ')}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={s.label}>FORMULATION TITLE *</Text>
        <TextInput style={s.input} value={title} onChangeText={setTitle} />

        <Text style={s.label}>DESCRIPTION *</Text>
        <TextInput
          style={[s.input, s.textArea]}
          multiline
          numberOfLines={4}
          value={description}
          onChangeText={setDescription}
        />

        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>PRICE (RS.) *</Text>
            <TextInput style={s.input} keyboardType="numeric" value={price} onChangeText={setPrice} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>DISCOUNT PRICE</Text>
            <TextInput
              style={s.input}
              keyboardType="numeric"
              value={discountPrice}
              onChangeText={setDiscountPrice}
            />
          </View>
        </View>

        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>STOCK</Text>
            <TextInput style={s.input} keyboardType="numeric" value={stock} onChangeText={setStock} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>PRODUCT IMAGES ({images.length}/5)</Text>
            <Pressable
              style={s.uploadBtn}
              onPress={handlePickImage}
              disabled={uploading || images.length >= 5}
            >
              {uploading ? (
                <ActivityIndicator size="small" color={C.sage} />
              ) : (
                <>
                  <Feather name="upload" size={15} color={C.sage} />
                  <Text style={s.uploadBtnText}>
                    {images.length >= 5 ? 'Limit reached' : images.length ? 'Add Photos' : 'Upload Photos'}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        {images.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
            <View style={s.imageRow}>
              {images.map((url, idx) => (
                <View key={`${url}-${idx}`} style={s.thumbBox}>
                  <Image source={{ uri: resolveImageUrl(url) }} style={s.previewImg} resizeMode="cover" />
                  {idx === 0 && (
                    <View style={s.primaryBadge}>
                      <Text style={s.primaryBadgeText}>MAIN</Text>
                    </View>
                  )}
                  <Pressable
                    style={s.thumbRemove}
                    onPress={() => {
                      setImages((prev) => prev.filter((_, i) => i !== idx));
                      setImagesChanged(true);
                    }}
                    hitSlop={6}
                    accessibilityLabel="Remove image"
                  >
                    <Feather name="x" size={11} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}
            </View>
          </ScrollView>
        )}

        <Text style={s.label}>CATEGORY</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          <View style={s.pillRow}>
            {categories.map((c) => {
              const sel = categoryId === c.id;
              return (
                <Pressable
                  key={c.id}
                  style={[s.pill, sel && s.pillActive]}
                  onPress={() => setCategoryId(sel ? '' : c.id)}
                >
                  <Text style={[s.pillText, sel && s.pillTextActive]}>{c.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <Text style={s.label}>SKIN TYPE COMPATIBILITY</Text>
        <View style={[s.pillRow, { flexWrap: 'wrap', marginBottom: 12 }]}>
          {SKIN_OPTIONS.map((opt) => {
            const sel = skinTypes.includes(opt.id);
            return (
              <Pressable
                key={opt.id}
                style={[s.pill, sel && s.pillActive]}
                onPress={() =>
                  setSkinTypes((prev) => {
                    if (opt.id === 'all') return prev.includes('all') ? [] : ['all'];
                    const withoutAll = prev.filter((t) => t !== 'all');
                    return withoutAll.includes(opt.id)
                      ? withoutAll.filter((t) => t !== opt.id)
                      : [...withoutAll, opt.id];
                  })
                }
              >
                <Text style={[s.pillText, sel && s.pillTextActive]}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={s.label}>TARGETED SKIN CONCERNS</Text>
        <TextInput style={s.input} value={skinConcerns} onChangeText={setSkinConcerns} />

        <Text style={s.label}>BOTANICAL INGREDIENTS LIST</Text>
        <TextInput
          style={[s.input, s.textArea]}
          multiline
          numberOfLines={3}
          value={ingredients}
          onChangeText={setIngredients}
        />

        <Text style={s.label}>APPLICATION RITUAL</Text>
        <TextInput
          style={[s.input, s.textArea]}
          multiline
          numberOfLines={3}
          value={usageInstructions}
          onChangeText={setUsageInstructions}
        />

        {error ? (
          <View style={s.errorBox}>
            <Feather name="alert-circle" size={16} color={C.danger} />
            <Text style={s.errorText}>{error}</Text>
          </View>
        ) : null}

        <Pressable style={[s.saveBtn, saving && { opacity: 0.7 }]} disabled={saving} onPress={handleSave}>
          {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.saveBtnText}>Save Changes</Text>}
        </Pressable>
      </KeyboardAwareScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cream },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  backBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#ECE5DB',
  },
  eyebrow: { fontFamily: F.mono, fontSize: 9.5, letterSpacing: 1.5, color: C.sage, fontWeight: '600' },
  title: { fontFamily: F.serifBold, fontSize: 24, color: C.ink },
  label: {
    fontFamily: F.mono, fontSize: 10, letterSpacing: 1.5, color: C.muted,
    fontWeight: '700', marginTop: 14, marginBottom: 6,
  },
  input: {
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E2D8', borderRadius: 14,
    paddingHorizontal: 14, height: 46, fontFamily: F.sansRegular, fontSize: 13, color: C.ink,
  },
  textArea: { height: 85, paddingVertical: 10, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 12 },
  uploadBtn: {
    backgroundColor: '#EDF5EF', borderWidth: 1, borderColor: C.sage, borderRadius: 14,
    height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  uploadBtnText: { fontFamily: F.sans, fontSize: 13, color: C.sage, fontWeight: '600' },
  previewBox: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF',
    borderRadius: 12, padding: 8, marginTop: 10, borderWidth: 1, borderColor: '#ECE5DB',
  },
  previewImg: { width: 44, height: 44, borderRadius: 8, backgroundColor: '#F3EFEA' },
  previewUrl: { flex: 1, fontFamily: F.sansRegular, fontSize: 12, color: C.ink2 },
  imageRow: { flexDirection: 'row', gap: 10, paddingVertical: 2 },
  thumbBox: { position: 'relative' },
  thumbRemove: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBadge: {
    position: 'absolute',
    bottom: 2,
    left: 2,
    backgroundColor: 'rgba(26,29,33,0.75)',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  primaryBadgeText: { fontFamily: F.mono, fontSize: 7, color: '#FFFFFF', fontWeight: '700' },
  pillRow: { flexDirection: 'row', gap: 8 },
  pill: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E2D8',
  },
  pillActive: { backgroundColor: C.sage, borderColor: C.sage },
  pillText: { fontFamily: F.sans, fontSize: 12, color: C.ink2 },
  pillTextActive: { color: '#FFFFFF', fontWeight: '600' },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FDECEC',
    padding: 12, borderRadius: 12, marginTop: 14,
  },
  errorText: { color: C.danger, fontFamily: F.sansRegular, fontSize: 12.5, flex: 1 },
  saveBtn: {
    backgroundColor: C.sage, height: 50, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center', marginTop: 22,
  },
  saveBtnText: { color: '#FFFFFF', fontFamily: F.sans, fontSize: 14, fontWeight: '600' },
  pendingHint: {
    fontFamily: F.sansRegular,
    fontSize: 12,
    color: '#92400E',
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
});
