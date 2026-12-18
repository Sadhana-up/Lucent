import React, { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect, usePathname } from 'expo-router';
import { authClient } from '../../lib/auth-client';
import { C } from './theme';

/**
 * Gates a screen or action that needs a session. Guests are sent to sign-in
 * and returned to the route they were trying to open after authenticating.
 */
export function RequireAuth({ children, next }: { children: ReactNode; next?: string }) {
  const { data, isPending } = authClient.useSession();
  const pathname = usePathname();

  if (isPending) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.sage} />
      </View>
    );
  }

  if (!data) {
    const target = next ?? pathname;
    return (
      <Redirect
        href={
          (target
            ? { pathname: '/(auth)/sign-in', params: { next: target } }
            : '/(auth)/sign-in') as never
        }
      />
    );
  }

  return <>{children}</>;
}

/** Returns a safe in-app redirect path from a `next` query param. */
export function safeNext(value: string | string[] | undefined | null): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || typeof raw !== 'string') return null;
  if (!raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.cream,
  },
});
