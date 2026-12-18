import { Stack, usePathname, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '../../theme/tokens';
import { authClient } from '../../lib/auth-client';
import { ImpersonationBanner } from '../../components/lucent/impersonation-banner';
import { PushManager } from '../../components/lucent/push-manager';
import { unregisterPushTokenAsync } from '../../lib/push';

/**
 * Layout for the app tree. Guests may browse public screens (catalogue,
 * product, shops, cart); individual protected screens gate themselves with
 * <RequireAuth>. This layout only handles account-state redirects:
 *  - banned accounts are signed out
 *  - signed-in customers who have not completed/skipped onboarding are routed
 *    to onboarding before they can use the app
 */
export default function AppLayout() {
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();
  const { data, isPending } = authClient.useSession();

  const user = data?.user as
    | {
        role?: string;
        banned?: boolean;
        onboardingCompleted?: boolean;
        onboardingSkipped?: boolean;
      }
    | undefined;
  const role = (user?.role || 'customer').toLowerCase();
  const banned = Boolean(user?.banned);
  const needsOnboarding =
    Boolean(user) &&
    role === 'customer' &&
    user?.onboardingCompleted !== true &&
    user?.onboardingSkipped !== true;
  const onOnboarding = (segments as string[]).includes('onboarding');

  useEffect(() => {
    if (isPending || !user) return;

    if (banned) {
      void unregisterPushTokenAsync()
        .then(() => authClient.signOut())
        .then(() => {
          router.replace('/(auth)/sign-in');
        })
        .catch(() => undefined);
      return;
    }

    if (needsOnboarding && !onOnboarding) {
      if (pathname && pathname !== '/' && pathname !== '/home') {
        router.replace(
          { pathname: '/(app)/onboarding', params: { next: pathname } } as never
        );
      } else {
        router.replace('/(app)/onboarding');
      }
    }
  }, [isPending, user, banned, needsOnboarding, onOnboarding, pathname, router]);

  if (data && banned) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream }}>
        <ActivityIndicator color={colors.sage} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.cream },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="home" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="profile" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="delete-account" options={{ headerShown: false }} />
        <Stack.Screen name="wishlist" options={{ headerShown: false }} />
        <Stack.Screen name="addresses" options={{ headerShown: false }} />
        <Stack.Screen name="orders" options={{ headerShown: false }} />
        <Stack.Screen name="routine" options={{ headerShown: false }} />
        <Stack.Screen name="product/[slug]" options={{ headerShown: false }} />
        <Stack.Screen name="shop/[slug]" options={{ headerShown: false }} />
        <Stack.Screen name="order/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="seller/new-product" options={{ headerShown: false }} />
        <Stack.Screen name="seller/edit-product" options={{ headerShown: false }} />
        <Stack.Screen name="seller/orders" options={{ headerShown: false }} />
        <Stack.Screen name="seller/profile" options={{ headerShown: false }} />
      </Stack>
      <ImpersonationBanner />
      <PushManager />
    </View>
  );
}
