import { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import {
  AuthFooter, AuthShell, Button, Divider, ErrorNote, Field, GoogleMark,
} from '../../components/lucent/ui';
import { useBallNav } from '../../components/lucent/transition';
import { C, F } from '../../components/lucent/theme';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { authClient } from '../../lib/auth-client';
import { isAppleSignInAvailable, signInWithApple } from '../../lib/apple-auth';
import { safeNext } from '../../components/lucent/require-auth';

export default function SignIn() {
  const nav = useBallNav();
  const router = useRouter();
  const params = useLocalSearchParams<{ next?: string }>();
  const next = safeNext(params.next);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    void isAppleSignInAvailable().then(setAppleAvailable);
  }, []);

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const finishAuth = () => {
    if (next) router.replace(next as never);
    else nav.replace('/(app)/home', { dir: 1 });
  };

  const submit = async () => {
    if (loading) return;
    setError('');
    if (!emailOk || !password) {
      setError('Enter a valid email and your password.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (error) {
        setError(error.message ?? 'Invalid email or password');
        return;
      }
      setLoading(false);
      finishAuth();
    } catch {
      setError('Could not sign in. Check your connection and try again.');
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
        setError(error.message ?? 'Google sign-in failed. Please try again.');
        return;
      }
      // On native, signIn.social does not navigate for you.
      finishAuth();
    } catch {
      setError('Google sign-in failed. Please try again.');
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
      finishAuth();
    } catch {
      setError('Apple sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      eyebrow="LUCENT  /  SIGN IN"
      title="Welcome" italic="back."
      subtitle="Sign in to pick up your routine where you left off."
      footer={
        <AuthFooter
          lead="New to Lucent?" action="Create an account"
          onPress={(e) =>
            nav.replace(
              { pathname: '/(auth)/sign-up', params: next ? { next } : {} } as never,
              { dir: 1, y: e.nativeEvent.pageY }
            )
          }
        />
      }
    >
      <Field
        label="Email" icon="mail" value={email} onChangeText={setEmail} placeholder="you@example.com" valid={emailOk}
        keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress"
      />
      <View>
        <Field
          label="Password" icon="lock" secure value={password} onChangeText={setPassword}
          placeholder="Your password" autoCapitalize="none" autoComplete="password" textContentType="password"
          returnKeyType="go" onSubmitEditing={() => void submit()}
        />
        <Pressable
          onPress={(e) => nav.push('/(auth)/forgot-password', { dir: 1, y: e.nativeEvent.pageY })}
          hitSlop={10} style={{ alignSelf: 'flex-end', marginTop: 14 }}
        >
          <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.sage }}>Forgot password?</Text>
        </Pressable>
      </View>

      {!!error && <ErrorNote text={error} />}

      <View style={{ gap: 18 }}>
        <Button label="Sign in" arrow loading={loading} onPress={submit} />
        <Divider text="OR" />
        <Button
          label="Continue with Google" variant="outline" icon={<GoogleMark />}
          onPress={google} disabled={loading}
        />
        {appleAvailable && Platform.OS === 'ios' && (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={16}
            style={{ width: '100%', height: 52 }}
            onPress={() => void apple()}
          />
        )}
      </View>
    </AuthShell>
  );
}