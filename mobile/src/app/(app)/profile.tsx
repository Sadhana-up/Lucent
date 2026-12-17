import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import { C, F, R } from '../../components/lucent/theme';
import { ErrorState } from '../../components/lucent/ui';
import { RequireAuth } from '../../components/lucent/require-auth';
import { KeyboardAwareScrollView } from '../../components/lucent/keyboard';
import { api, resolveImageUrl } from '../../lib/api';
import { openLegal } from '../../lib/legal';

const SKIN_TYPES = [
  { id: 'normal', label: 'Normal' },
  { id: 'oily', label: 'Oily' },
  { id: 'dry', label: 'Dry' },
  { id: 'combination', label: 'Combination' },
  { id: 'sensitive', label: 'Sensitive' },
  { id: 'acne-prone', label: 'Acne-Prone' },
];

function normalizeSkinType(value?: string | null): string {
  const v = String(value ?? '').trim().toLowerCase();
  if (!v || v === 'unknown' || v === 'all' || v === 'all skin types') return '';
  if (SKIN_TYPES.some((t) => t.id === v)) return v;
  if (v.includes('oily')) return 'oily';
  if (v.includes('dry')) return 'dry';
  if (v.includes('combination') || v.includes('combo')) return 'combination';
  if (v.includes('sensitive')) return 'sensitive';
  if (v.includes('acne')) return 'acne-prone';
  if (v.includes('normal') || v.includes('balanced')) return 'normal';
  return '';
}
const SKIN_CONCERNS = [
  'Acne',
  'Dryness',
  'Hyperpigmentation',
  'Redness',
  'Fine Lines',
  'Pores',
  'Dullness',
  'Oil Control',
];

export default function ProfileRoute() {
  return (
    <RequireAuth next="/(app)/profile">
      <ProfileScreen />
    </RequireAuth>
  );
}

function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [image, setImage] = useState('');
  const [skinType, setSkinType] = useState('');
  const [selectedConcerns, setSelectedConcerns] = useState<string[]>([]);

  const loadProfile = useCallback(async () => {
    const res = await api.getProfile();
    if (res.error || !res.data) {
      setLoadError(res.error || 'Could not load your profile.');
      setLoading(false);
      return;
    }
    setName(res.data.name || '');
    setEmail(res.data.email || '');
    setPhone(res.data.phone || '');
    setImage(res.data.image || '');
    setSkinType(normalizeSkinType(res.data.skinType));
    if (res.data.skinConcerns) {
      setSelectedConcerns(
        res.data.skinConcerns.split(',').map((s) => s.trim()).filter(Boolean)
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void loadProfile();
  }, [loadProfile]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)/dashboard');
  };

  const toggleConcern = (concern: string) => {
    void Haptics.selectionAsync().catch(() => {});
    setSelectedConcerns((prev) =>
      prev.includes(concern) ? prev.filter((c) => c !== concern) : [...prev, concern]
    );
  };

  const handlePickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please allow photo library access to update your avatar.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', {
        uri: asset.uri,
        name: asset.fileName || `avatar-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      } as any);

      const res = await api.uploadImage(formData);
      if (res.error) Alert.alert('Upload Failed', res.error);
      else if (res.data?.url) setImage(res.data.url);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to upload avatar.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (saving) return;
    if (!name.trim()) {
      Alert.alert('Name Required', 'Please enter your name.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        // Only send images produced by the validated upload endpoint; legacy
        // seed/external URLs are read-only.
        image: image.startsWith("/uploads/") ? image : undefined,
        skinType: skinType || undefined,
        skinConcerns: selectedConcerns.join(', '),
        onboardingCompleted: true,
      });
      if (res.error) {
        Alert.alert('Save Failed', res.error);
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      goBack();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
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
            <Text style={s.eyebrow}>ACCOUNT & SKIN PROFILE</Text>
            <Text style={s.title}>Edit Profile</Text>
          </View>
        </View>
        <ErrorState
          style={{ flex: 1 }}
          title="Could not load profile"
          message={loadError}
          onRetry={() => {
            setLoading(true);
            setLoadError('');
            void loadProfile();
          }}
        />
      </View>
    );
  }

  const initial = name.trim()?.[0]?.toUpperCase() || email?.[0]?.toUpperCase() || 'L';

  return (
    <KeyboardAvoidingView style={[s.root, { paddingTop: insets.top }]} behavior="padding">
      <View style={s.header}>
        <Pressable style={s.backBtn} onPress={goBack} hitSlop={10}>
          <Feather name="arrow-left" size={20} color={C.ink} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.eyebrow}>ACCOUNT & SKIN PROFILE</Text>
          <Text style={s.title}>Edit Profile</Text>
        </View>
      </View>

      <KeyboardAwareScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
      >
        <View style={s.avatarSection}>
          <Pressable style={s.avatarCircle} onPress={handlePickAvatar} disabled={uploading}>
            {image ? (
              <Image source={{ uri: resolveImageUrl(image) }} style={s.avatarImg} />
            ) : (
              <Text style={s.avatarInitial}>{initial}</Text>
            )}
            <View style={s.cameraBadge}>
              {uploading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Feather name="camera" size={12} color="#FFFFFF" />
              )}
            </View>
          </Pressable>
          <Text style={s.emailText}>{email}</Text>
        </View>

        <Text style={s.label}>FULL NAME</Text>
        <TextInput
          style={s.input}
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor="#9EA3AF"
          autoComplete="name"
          returnKeyType="done"
        />

        <Text style={s.label}>PHONE (OPTIONAL)</Text>
        <TextInput
          style={s.input}
          value={phone}
          onChangeText={setPhone}
          placeholder="98XXXXXXXX"
          placeholderTextColor="#9EA3AF"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
        />
        <Text style={s.hintText}>
          Used for delivery updates. Nepali mobile numbers only (96/97/98).
        </Text>

        <Text style={s.label}>SKIN TYPE</Text>
        <View style={s.pillWrap}>
          {SKIN_TYPES.map((st) => {
            const sel = skinType === st.id;
            return (
              <Pressable
                key={st.id}
                style={[s.pill, sel && s.pillActive]}
                onPress={() => {
                  void Haptics.selectionAsync().catch(() => {});
                  setSkinType(sel ? '' : st.id);
                }}
              >
                <Text style={[s.pillText, sel && s.pillTextActive]}>{st.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={s.label}>SKIN CONCERNS</Text>
        <View style={s.pillWrap}>
          {SKIN_CONCERNS.map((c) => {
            const sel = selectedConcerns.includes(c);
            return (
              <Pressable key={c} style={[s.pill, sel && s.pillActive]} onPress={() => toggleConcern(c)}>
                <Text style={[s.pillText, sel && s.pillTextActive]}>{c}</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable style={[s.saveBtn, saving && { opacity: 0.7 }]} disabled={saving} onPress={handleSave}>
          {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.saveBtnText}>Save Profile</Text>}
        </Pressable>

        <Pressable
          style={s.addressesLink}
          onPress={() => router.push('/(app)/addresses' as never)}
          accessibilityRole="button"
          accessibilityLabel="Manage saved addresses"
        >
          <View style={s.addressesIcon}>
            <Feather name="map-pin" size={16} color={C.sage} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.addressesTitle}>Saved addresses</Text>
            <Text style={s.addressesSub}>Manage delivery locations for checkout</Text>
          </View>
          <Feather name="chevron-right" size={17} color={C.muted} />
        </Pressable>

        <Text style={s.label}>SUPPORT & POLICIES</Text>
        <View style={s.legalRow}>
          {(
            [
              { key: 'terms', label: 'Terms' },
              { key: 'privacy', label: 'Privacy' },
              { key: 'returns', label: 'Returns' },
              { key: 'contact', label: 'Contact' },
            ] as const
          ).map((item) => (
            <Pressable
              key={item.key}
              style={s.legalPill}
              onPress={() => openLegal(item.key)}
              accessibilityRole="link"
              accessibilityLabel={`${item.label} policy`}
            >
              <Text style={s.legalPillText}>{item.label}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          style={s.deleteLink}
          hitSlop={8}
          onPress={() => router.push('/(app)/delete-account' as any)}
        >
          <Feather name="trash-2" size={14} color={C.danger} />
          <Text style={s.deleteLinkText}>Delete account</Text>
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
  avatarSection: { alignItems: 'center', marginVertical: 18 },
  avatarCircle: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: C.sage,
    alignItems: 'center', justifyContent: 'center', position: 'relative',
  },
  avatarImg: { width: 88, height: 88, borderRadius: 44 },
  avatarInitial: { fontFamily: F.serifBold, fontSize: 34, color: '#FFFFFF' },
  cameraBadge: {
    position: 'absolute', bottom: 0, right: 0, width: 28, height: 28, borderRadius: 14,
    backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: C.cream,
  },
  emailText: { fontFamily: F.sansRegular, fontSize: 13, color: C.ink2, marginTop: 10 },
  hintText: { fontFamily: F.sansRegular, fontSize: 11.5, color: C.muted, marginTop: 6 },
  addressesLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 16,
    padding: 14,
    marginTop: 22,
  },
  addressesIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EDF5EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressesTitle: { fontFamily: F.sans, fontSize: 14, color: C.ink, fontWeight: '600' },
  addressesSub: { fontFamily: F.sansRegular, fontSize: 11.5, color: C.ink2, marginTop: 2 },
  label: {
    fontFamily: F.mono, fontSize: 10, letterSpacing: 1.5, color: C.muted,
    fontWeight: '700', marginTop: 18, marginBottom: 8,
  },
  input: {
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E2D8', borderRadius: 14,
    paddingHorizontal: 14, height: 48, fontFamily: F.sansRegular, fontSize: 14, color: C.ink,
  },
  pillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: R.pill,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E2D8',
  },
  pillActive: { backgroundColor: C.sage, borderColor: C.sage },
  pillText: { fontFamily: F.sans, fontSize: 12.5, color: C.ink2 },
  pillTextActive: { color: '#FFFFFF', fontWeight: '600' },
  legalRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  legalPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: R.pill,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E2D8',
  },
  legalPillText: { fontFamily: F.sans, fontSize: 12.5, color: C.ink2 },
  saveBtn: {
    backgroundColor: C.sage, height: 50, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center', marginTop: 28,
  },
  saveBtnText: { color: '#FFFFFF', fontFamily: F.sans, fontSize: 14.5, fontWeight: '600' },
  deleteLink: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    marginTop: 22, paddingVertical: 10,
  },
  deleteLinkText: { fontFamily: F.sans, fontSize: 13, color: C.danger },
});
