import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { api } from './api';

const PUSH_TOKEN_KEY = 'lucent_push_token';
let lastRegisteredFor: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Registers the device's Expo push token for the signed-in user. Safe to call
 * repeatedly; failures (simulator, denied permission, missing FCM setup) are
 * swallowed so notifications stay an enhancement rather than a blocker.
 */
export async function registerForPushNotificationsAsync(userId: string): Promise<void> {
  if (lastRegisteredFor === userId) return;
  if (Platform.OS === 'web') return;
  if (!Device.isDevice) return;

  const projectId =
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas
      ?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Order updates',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#2D5A3D',
      });
    }

    let permissions = await Notifications.getPermissionsAsync();
    if (permissions.status !== 'granted') {
      permissions = await Notifications.requestPermissionsAsync();
    }
    if (permissions.status !== 'granted') return;

    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    if (!token) return;

    const res = await api.registerPushToken(token, Platform.OS);
    if (res.error) return;
    await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token);
    lastRegisteredFor = userId;
  } catch (error) {
    if (__DEV__) {
      console.warn('[push] registration skipped:', error instanceof Error ? error.message : 'unknown');
    }
  }
}

export async function unregisterPushTokenAsync(): Promise<void> {
  lastRegisteredFor = null;
  try {
    const token = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
    if (token) {
      await api.unregisterPushToken(token);
      await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
    }
  } catch {
    // Best-effort cleanup; the token is reassigned on the next sign-in.
  }
}
