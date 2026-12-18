import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { authClient } from '../../lib/auth-client';
import { unregisterPushTokenAsync } from '../../lib/push';
import { api } from '../../lib/api';
import { C, F, R } from '../../components/lucent/theme';
import { RequireAuth } from '../../components/lucent/require-auth';
import { KeyboardAwareScrollView } from '../../components/lucent/keyboard';

export default function DeleteAccountRoute() {
  return (
    <RequireAuth next="/(app)/delete-account">
      <DeleteAccountScreen />
    </RequireAuth>
  );
}

function DeleteAccountScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [accountEmail, setAccountEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getProfile().then((res) => {
      if (res.data?.email) setAccountEmail(res.data.email);
    });
  }, []);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)/dashboard');
  };

  const handleDelete = async () => {
    if (busy) return;
    setError('');
    if (confirm !== 'DELETE') {
      setError('Type DELETE to confirm.');
      return;
    }

    setBusy(true);
    try {
      const res = await api.deleteAccount({
        confirm,
        confirmEmail,
        password: password || undefined,
      });
      if (res.error) {
        setError(res.error);
        return;
      }

      // The server has already revoked the session; this clears local storage
      // where the client supports it.
      await unregisterPushTokenAsync().catch(() => undefined);
      await authClient.signOut().catch(() => undefined);
      const pendingCleanup = Boolean((res.data as { aiCleanupPending?: boolean } | null)?.aiCleanupPending);
      if (pendingCleanup) {
        Alert.alert(
          'Account deleted',
          'Your account has been deleted. AI consultation cleanup is still pending and will finish automatically.'
        );
      }
      router.replace('/(auth)/sign-in');
    } catch (e: any) {
      setError(e?.message || 'Failed to delete account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={[s.root, { paddingTop: insets.top }]} behavior="padding">
      <View style={s.header}>
        <Pressable style={s.backBtn} onPress={goBack} hitSlop={10}>
          <Feather name="arrow-left" size={20} color={C.ink} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.eyebrow}>ACCOUNT</Text>
          <Text style={s.title}>Delete account</Text>
        </View>
      </View>

      <KeyboardAwareScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 40 }}
      >
        <View style={s.warning}>
          <Feather name="alert-triangle" size={20} color={C.danger} />
          <Text style={s.warningText}>
            This permanently deletes your profile, addresses, reviews, routines,
            wishlist, cart, notifications and sign-in access. Orders required for
            accounting are kept without delivery details. Complete or cancel any
            active order first.
          </Text>
        </View>

        {accountEmail ? (
          <Text style={s.accountEmail}>Signed in as {accountEmail}</Text>
        ) : null}

        <Text style={s.label}>TYPE DELETE TO CONFIRM</Text>
        <TextInput
          style={s.input}
          value={confirm}
          onChangeText={setConfirm}
          placeholder="DELETE"
          autoCapitalize="characters"
          placeholderTextColor="#9EA3AF"
        />

        <Text style={s.label}>CONFIRM YOUR EMAIL</Text>
        <TextInput
          style={s.input}
          value={confirmEmail}
          onChangeText={setConfirmEmail}
          placeholder={accountEmail || 'you@example.com'}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholderTextColor="#9EA3AF"
        />

        <Text style={s.label}>PASSWORD (EMAIL/PASSWORD ACCOUNTS)</Text>
        <View style={s.pwRow}>
          <TextInput
            style={[s.input, { flex: 1, borderWidth: 0, height: '100%' }]}
            value={password}
            onChangeText={setPassword}
            placeholder="Leave blank for Google-only accounts"
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="current-password"
            placeholderTextColor="#9EA3AF"
          />
          <Pressable
            hitSlop={12}
            onPress={() => setShowPassword((v) => !v)}
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
          >
            <Feather name={showPassword ? 'eye-off' : 'eye'} size={18} color="#9EA3AF" />
          </Pressable>
        </View>
        <Text style={s.hint}>
          Google-only accounts must have signed in within the last 15 minutes.
        </Text>

        {error ? <Text style={s.error}>{error}</Text> : null}

        <Pressable
          style={[s.deleteBtn, (busy || confirm !== 'DELETE') && { opacity: 0.55 }]}
          disabled={busy || confirm !== 'DELETE'}
          onPress={handleDelete}
        >
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Feather name="trash-2" size={16} color="#FFFFFF" />
              <Text style={s.deleteBtnText}>Delete permanently</Text>
            </>
          )}
        </Pressable>
      </KeyboardAwareScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  eyebrow: { fontFamily: F.mono, fontSize: 9.5, letterSpacing: 1.5, color: C.sage, fontWeight: '600' },
  title: { fontFamily: F.serifBold, fontSize: 24, color: C.ink },
  warning: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: 'rgba(181,74,74,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(181,74,74,0.22)',
    borderRadius: 16,
    padding: 14,
    marginTop: 10,
  },
  warningText: { flex: 1, fontFamily: F.sansRegular, fontSize: 12.5, lineHeight: 19, color: C.ink2 },
  accountEmail: { fontFamily: F.sansRegular, fontSize: 12, color: C.muted, marginTop: 16 },
  label: {
    fontFamily: F.mono,
    fontSize: 10,
    letterSpacing: 1.5,
    color: C.muted,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    fontFamily: F.sansRegular,
    fontSize: 14,
    color: C.ink,
  },
  pwRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    gap: 8,
  },
  hint: { fontFamily: F.sansRegular, fontSize: 11, color: C.muted, marginTop: 6 },
  error: { fontFamily: F.sansRegular, fontSize: 13, color: C.danger, marginTop: 16 },
  deleteBtn: {
    backgroundColor: C.danger,
    height: 50,
    borderRadius: R.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 24,
  },
  deleteBtnText: { color: '#FFFFFF', fontFamily: F.sans, fontSize: 14.5, fontWeight: '600' },
});
