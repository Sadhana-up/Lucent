import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { authClient } from './auth-client';

export async function isAppleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  if (process.env.EXPO_PUBLIC_APPLE_ENABLED !== 'true') return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function signInWithApple(): Promise<{ error: string | null; cancelled?: boolean }> {
  try {
    const nonce = Crypto.randomUUID();
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce,
    });
    if (!credential.identityToken) {
      return { error: 'Apple did not return an identity token. Please try again.' };
    }
    const { error } = await authClient.signIn.social({
      provider: 'apple',
      idToken: { token: credential.identityToken, nonce },
      callbackURL: 'lucent://',
    });
    if (error) return { error: error.message ?? 'Apple sign-in failed. Please try again.' };
    return { error: null };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'ERR_REQUEST_CANCELED') return { error: null, cancelled: true };
    const message = err instanceof Error ? err.message : 'Apple sign-in failed. Please try again.';
    return { error: message };
  }
}
