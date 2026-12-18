import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import {
  AuthFooter, AuthShell, Button, Divider, ErrorNote, Field, GoogleMark,
} from '../../components/lucent/ui';
import { useBallNav } from '../../components/lucent/transition';
import { C, F } from '../../components/lucent/theme';
import { useLocalSearchParams } from 'expo-router';
import { authClient } from '../../lib/auth-client';
import { isAppleSignInAvailable, signInWithApple } from '../../lib/apple-auth';
import { safeNext } from '../../components/lucent/require-auth';
import { openLegal } from '../../lib/legal';

const STRENGTH = ['', 'WEAK', 'FAIR', 'GOOD', 'STRONG'];
const STRENGTH_COLOR = ['', C.danger, '#D9A441', C.sageLt, C.sage];

function StrengthMeter({ score }: { score: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {[1, 2, 3, 4].map((i) => (
        <View
          key={i}
          style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= score ? STRENGTH_COLOR[score] : C.line }}
        />
      ))}
      <Text style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 1.4, color: C.ink2, width: 56, textAlign: 'right' }}>
        {STRENGTH[score]}
      </Text>
    </View>
  );
}

export default function SignUp() {
  const nav = useBallNav();
  const params = useLocalSearchParams<{ next?: string }>();
  const next = safeNext(params.next);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    void isAppleSignInAvailable().then(setAppleAvailable);
  }, []);

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const score = password.length === 0 ? 0 : Math.max(1,
    (password.length >= 8 ? 1 : 0) + (/\d/.test(password) ? 1 : 0) +
    (/[A-Z]/.test(password) ? 1 : 0) + (password.length >= 12 ? 1 : 0));

  const submit = async () => {
    if (loading) return;
    setError('');
    if (name.trim().length < 2 || !emailOk || password.length < 8) {
      setError('Enter your name, a valid email and a password of at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      if (error) {
        setError(error.message ?? 'Something went wrong. Please try again.');
        return;
      }
      nav.replace(
        { pathname: '/(app)/onboarding', params: next ? { next } : {} } as never,
        { dir: 1 }
      );
    } catch {
      setError('Could not create your account. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const google = async () => {
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const { error } = await authClient.signIn.social({
        provider: 'google',
        callbackURL: 'lucent://',
      });
      if (error) {
        setError(error.message ?? 'Google sign-up failed. Please try again.');
        return;
      }
      nav.replace(next ? (next as never) : '/(app)/home', { dir: 1 });
    } catch {
      setError('Google sign-up failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const apple = async () => {
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const result = await signInWithApple();
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.cancelled) return;
      nav.replace(next ? (next as never) : '/(app)/home', { dir: 1 });
    } catch {
      setError('Apple sign-up failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="LUCENT  /  JOIN"
      title="Create your" italic="account."
      subtitle="A few details and your skin journey begins."
      footer={
        <AuthFooter
          lead="Already a member?" action="Sign in"
          onPress={(e) =>
            nav.replace(
              { pathname: '/(auth)/sign-in', params: next ? { next } : {} } as never,
              { dir: -1, y: e.nativeEvent.pageY }
            )
          }
        />
      }
    >
      <Field
        label="Full name" icon="user" value={name} onChangeText={setName} placeholder="Your name"
        autoComplete="name" textContentType="name" valid={name.trim().length > 1}
      />
      <Field
        label="Email" icon="mail" value={email} onChangeText={setEmail} placeholder="you@example.com" valid={emailOk}
        keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress"
      />
      <View style={{ gap: 12 }}>
        <Field
          label="Password" icon="lock" secure value={password} onChangeText={setPassword}
          placeholder="At least 8 characters" autoCapitalize="none" textContentType="newPassword"
          returnKeyType="go" onSubmitEditing={() => void submit()}
        />
        {password.length > 0 && <StrengthMeter score={score} />}
      </View>

      {!!error && <ErrorNote text={error} />}

      <View style={{ gap: 18 }}>
        <Button label="Create account" arrow loading={loading} onPress={submit} />
        <Divider text="OR" />
        <Button
          label="Continue with Google" variant="outline" icon={<GoogleMark />}
          onPress={google} disabled={loading}
        />
        {appleAvailable && Platform.OS === 'ios' && (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={16}
            style={{ width: '100%', height: 52 }}
            onPress={() => void apple()}
          />
        )}
        <Text style={s.terms}>
          By continuing you agree to Lucent’s{' '}
          <Text
            style={s.termsLink}
            onPress={() => openLegal('terms')}
            accessibilityRole="link"
            accessibilityLabel="Terms of Service"
          >
            Terms of Service
          </Text>{' '}
          and{' '}
          <Text
            style={s.termsLink}
            onPress={() => openLegal('privacy')}
            accessibilityRole="link"
            accessibilityLabel="Privacy Policy"
          >
            Privacy Policy
          </Text>
          .
        </Text>
      </View>
    </AuthShell>
  );
}

const s = StyleSheet.create({
  terms: { fontFamily: F.sansRegular, fontSize: 12, lineHeight: 18, color: C.muted, textAlign: 'center', paddingHorizontal: 8 },
  termsLink: { color: C.sage, textDecorationLine: 'underline' },
});
