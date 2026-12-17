import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { authClient } from '../../lib/auth-client';
import { registerForPushNotificationsAsync } from '../../lib/push';

/**
 * Keeps the signed-in user's Expo push token registered and routes
 * notification taps to the relevant order screen.
 */
export function PushManager() {
  const router = useRouter();
  const { data } = authClient.useSession();
  const userId = data?.user?.id;

  useEffect(() => {
    if (!userId) return;
    void registerForPushNotificationsAsync(userId);
  }, [userId]);

  useEffect(() => {
    const openFromResponse = (response: Notifications.NotificationResponse) => {
      const payload = response.notification.request.content.data as
        | { orderId?: unknown; sellerId?: unknown }
        | undefined;
      if (typeof payload?.orderId !== 'string') return;
      if (typeof payload.sellerId === 'string') {
        router.push('/(app)/seller/orders' as never);
      } else {
        router.push(`/(app)/order/${payload.orderId}` as never);
      }
    };

    const sub = Notifications.addNotificationResponseReceivedListener(openFromResponse);
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) openFromResponse(response);
      })
      .catch(() => undefined);
    return () => sub.remove();
  }, [router]);

  return null;
}
