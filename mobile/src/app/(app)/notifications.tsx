import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { C, F, R } from '../../components/lucent/theme';
import { RequireAuth } from '../../components/lucent/require-auth';
import { api } from '../../lib/api';
import { AppNotification } from '../../lib/types';

function iconFor(type: string): keyof typeof Feather.glyphMap {
  if (type === 'payment') return 'credit-card';
  if (type === 'order_status') return 'truck';
  if (type === 'order_created') return 'package';
  if (type === 'refund') return 'rotate-ccw';
  if (type === 'system') return 'bell';
  return 'info';
}

function isSellerNotification(notification: AppNotification): boolean {
  return Boolean(notification.data && typeof notification.data.sellerId === 'string');
}

export default function NotificationsRoute() {
  return (
    <RequireAuth next="/(app)/notifications">
      <NotificationsScreen />
    </RequireAuth>
  );
}

function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await api.getNotifications({ limit: 50 });
      if (res.error) {
        setError(res.error);
        return;
      }
      setNotifications(res.data?.notifications ?? []);
      setUnread(res.data?.unread ?? 0);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load(true);
    }, [load]),
  );

  const markRead = async (notification: AppNotification) => {
    if (notification.readAt) return;

    setNotifications((previous) =>
      previous.map((item) =>
        item.id === notification.id
          ? { ...item, readAt: new Date().toISOString() }
          : item,
      ),
    );
    setUnread((count) => Math.max(0, count - 1));

    const res = await api.markNotificationRead(notification.id);
    if (res.error) {
      void load(true);
    }
  };

  const openNotification = (notification: AppNotification) => {
    void markRead(notification);
    if (!notification.orderId) return;
    if (isSellerNotification(notification)) {
      router.push('/(app)/seller/orders' as any);
    } else {
      router.push(`/(app)/order/${notification.orderId}` as any);
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      const res = await api.markAllNotificationsRead();
      if (res.error) {
        setError(res.error);
        return;
      }
      const now = new Date().toISOString();
      setNotifications((previous) =>
        previous.map((item) => ({ ...item, readAt: item.readAt ?? now })),
      );
      setUnread(0);
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <Pressable
          style={s.backBtn}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(app)/(tabs)/dashboard'))}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Feather name="arrow-left" size={20} color={C.ink} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.eyebrow}>INBOX</Text>
          <Text style={s.title}>Notifications</Text>
        </View>
        <Pressable
          style={[s.markAllBtn, (markingAll || unread === 0) && { opacity: 0.45 }]}
          disabled={markingAll || unread === 0}
          hitSlop={{ top: 8, bottom: 8 }}
          onPress={markAllRead}
        >
          {markingAll ? (
            <ActivityIndicator size="small" color={C.sage} />
          ) : (
            <Feather name="check-circle" size={14} color={C.sage} />
          )}
          <Text style={s.markAllText}>All read</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={C.sage}
            colors={[C.sage]}
            onRefresh={() => {
              setRefreshing(true);
              void load(true);
            }}
          />
        }
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 40,
        }}
      >
        <Text style={s.unreadLine}>
          {unread > 0 ? `${unread} unread` : 'You are all caught up.'}
        </Text>

        {error ? <Text style={s.error}>{error}</Text> : null}

        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color={C.sage} />
          </View>
        ) : notifications.length === 0 ? (
          <View style={s.empty}>
            <View style={s.emptyIcon}>
              <Feather name="inbox" size={28} color={C.sage} />
            </View>
            <Text style={s.emptyTitle}>No notifications yet</Text>
            <Text style={s.emptyText}>
              Order updates and payment confirmations will appear here.
            </Text>
          </View>
        ) : (
          notifications.map((notification) => (
            <Pressable
              key={notification.id}
              style={[s.card, !notification.readAt && s.cardUnread]}
              onPress={() => openNotification(notification)}
            >
              <View
                style={[
                  s.iconBox,
                  { backgroundColor: notification.readAt ? '#F3EEE7' : C.sageGhost },
                ]}
              >
                <Feather
                  name={iconFor(notification.type)}
                  size={18}
                  color={notification.readAt ? C.muted : C.sage}
                />
              </View>

              <View style={{ flex: 1 }}>
                <View style={s.titleRow}>
                  <Text
                    style={[s.cardTitle, !notification.readAt && s.cardTitleUnread]}
                    numberOfLines={2}
                  >
                    {notification.title}
                  </Text>
                  {!notification.readAt ? <View style={s.unreadDot} /> : null}
                </View>
                <Text style={s.body} numberOfLines={2}>
                  {notification.body}
                </Text>
                <Text style={s.time}>
                  {new Date(notification.createdAt).toLocaleString()}
                </Text>
              </View>

              {notification.orderId ? (
                <Feather name="chevron-right" size={16} color={C.muted} />
              ) : null}
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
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
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: R.pill,
    backgroundColor: C.sageGhost,
  },
  markAllText: { fontFamily: F.sans, fontSize: 11.5, fontWeight: '600', color: C.sage },
  unreadLine: { fontFamily: F.sansRegular, fontSize: 12.5, color: C.muted, marginBottom: 12 },
  error: { fontFamily: F.sansRegular, fontSize: 13, color: C.danger, marginBottom: 12 },
  center: { paddingVertical: 60, alignItems: 'center' },
  empty: { alignItems: 'center', paddingVertical: 70, paddingHorizontal: 20 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: C.sageGhost,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontFamily: F.serifBold, fontSize: 20, color: C.ink },
  emptyText: {
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink2,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECE5DB',
    marginBottom: 10,
  },
  cardUnread: { backgroundColor: 'rgba(45,90,61,0.055)', borderColor: 'rgba(45,90,61,0.16)' },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cardTitle: { flex: 1, fontFamily: F.sans, fontSize: 13.5, color: C.ink },
  cardTitleUnread: { fontWeight: '700' },
  unreadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.sage, marginTop: 5 },
  body: { fontFamily: F.sansRegular, fontSize: 12.5, color: C.ink2, marginTop: 4, lineHeight: 18 },
  time: { fontFamily: F.sansRegular, fontSize: 10.5, color: C.muted, marginTop: 7 },
});
