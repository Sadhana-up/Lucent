import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { C, F, R } from '../../components/lucent/theme';
import { ErrorState } from '../../components/lucent/ui';
import { RequireAuth } from '../../components/lucent/require-auth';
import { api, formatCurrency } from '../../lib/api';
import { Order } from '../../lib/types';

const PAGE_SIZE = 20;

const STATUS_COLORS: Record<string, { bg: string; fg: string }> = {
  PENDING: { bg: '#FEF3C7', fg: '#B45309' },
  CONFIRMED: { bg: '#EAF2FF', fg: '#2563EB' },
  PROCESSING: { bg: '#EDF5EF', fg: C.sage },
  SHIPPED: { bg: '#EDF5EF', fg: C.sage },
  DELIVERED: { bg: '#E3F1E8', fg: C.sageDk },
  CANCELLED: { bg: '#FDECEC', fg: C.danger },
  RETURN_REQUESTED: { bg: '#FEF3C7', fg: '#B45309' },
  RETURNED: { bg: '#FEF3C7', fg: '#B45309' },
  REFUNDED: { bg: '#F1F3F5', fg: '#475569' },
};

export default function OrdersRoute() {
  return (
    <RequireAuth next="/(app)/orders">
      <OrdersScreen />
    </RequireAuth>
  );
}

function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const requestVersion = useRef(0);

  const load = useCallback(async (targetPage = 1) => {
    const version = ++requestVersion.current;
    const res = await api.getOrdersPage(targetPage, PAGE_SIZE);
    if (version !== requestVersion.current) return;
    if (res.error) {
      setError(res.error);
    } else {
      setError('');
      setTotal(res.total);
      setPage(targetPage);
      setTotalPages(res.totalPages);
      setOrders((prev) => {
        if (targetPage === 1) return res.data;
        const seen = new Set(prev.map((o) => o.id));
        return [...prev, ...res.data.filter((o) => !seen.has(o.id))];
      });
    }
    setLoading(false);
    setRefreshing(false);
    setLoadingMore(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load(1);
  }, [load]);

  const loadMore = () => {
    if (loading || loadingMore || refreshing || page >= totalPages) return;
    setLoadingMore(true);
    void load(page + 1);
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)/dashboard');
  };

  const renderOrder = ({ item: ord }: { item: Order }) => {
    const badge = STATUS_COLORS[ord.status] ?? STATUS_COLORS.PENDING;
    const count = ord.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
    return (
      <Pressable
        style={s.card}
        onPress={() => router.push(`/(app)/order/${ord.id}` as never)}
      >
        <View style={{ flex: 1 }}>
          <Text style={s.orderNumber}>{ord.orderNumber}</Text>
          <Text style={s.meta}>
            {new Date(ord.createdAt).toLocaleDateString()} · {count} item{count === 1 ? '' : 's'}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Text style={s.amount}>{formatCurrency(ord.totalAmount)}</Text>
          <View style={[s.badge, { backgroundColor: badge.bg }]}>
            <Text style={[s.badgeText, { color: badge.fg }]}>
              {ord.status.replace('_', ' ')}
            </Text>
          </View>
        </View>
        <Feather name="chevron-right" size={16} color={C.muted} style={{ marginLeft: 8 }} />
      </Pressable>
    );
  };

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <Pressable onPress={goBack} hitSlop={10} style={s.backBtn} accessibilityLabel="Go back">
          <Feather name="arrow-left" size={20} color={C.ink} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.eyebrow}>PURCHASE HISTORY</Text>
          <Text style={s.title}>Your Orders{total > 0 ? ` (${total})` : ''}</Text>
        </View>
      </View>

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={C.sage} />
        </View>
      ) : error && orders.length === 0 ? (
        <ErrorState
          style={{ flex: 1 }}
          title="Could not load orders"
          message={error}
          onRetry={() => {
            setLoading(true);
            void load(1);
          }}
        />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.id}
          renderItem={renderOrder}
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingBottom: insets.bottom + 30,
            gap: 10,
          }}
          showsVerticalScrollIndicator={false}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load(1);
              }}
              tintColor={C.sage}
              colors={[C.sage]}
            />
          }
          ListHeaderComponent={error ? <Text style={s.errorText}>{error}</Text> : undefined}
          ListEmptyComponent={
            <View style={s.empty}>
              <View style={s.emptyIcon}>
                <Feather name="package" size={32} color={C.sage} />
              </View>
              <Text style={s.emptyTitle}>No orders yet</Text>
              <Text style={s.emptySub}>
                Browse the catalogue to place your first Cash on Delivery order.
              </Text>
              <Pressable style={s.shopBtn} onPress={() => router.replace('/(app)/(tabs)')}>
                <Text style={s.shopBtnText}>Explore Catalogue</Text>
              </Pressable>
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: 18, alignItems: 'center' }}>
                <ActivityIndicator color={C.sage} />
              </View>
            ) : orders.length > 0 && page < totalPages ? (
              <Pressable style={s.moreBtn} onPress={loadMore}>
                <Text style={s.moreBtnText}>Load more orders</Text>
              </Pressable>
            ) : undefined
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 12 },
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: {
    fontFamily: F.sansRegular,
    fontSize: 12,
    color: C.danger,
    backgroundColor: '#FDECEC',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  orderNumber: { fontFamily: F.mono, fontSize: 12.5, fontWeight: '700', color: C.ink },
  meta: { fontFamily: F.sansRegular, fontSize: 11.5, color: C.ink2, marginTop: 3 },
  amount: { fontFamily: F.sans, fontSize: 13.5, fontWeight: '700', color: C.sage },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: R.pill },
  badgeText: { fontFamily: F.mono, fontSize: 8.5, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 70, paddingHorizontal: 24 },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#EDF5EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontFamily: F.serifBold, fontSize: 21, color: C.ink },
  emptySub: {
    fontFamily: F.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: C.ink2,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
  },
  shopBtn: {
    backgroundColor: C.sage,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: R.pill,
  },
  shopBtnText: { fontFamily: F.sans, fontSize: 13.5, color: '#FFFFFF', fontWeight: '600' },
  moreBtn: {
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: R.pill,
    backgroundColor: '#EDF5EF',
    marginTop: 6,
  },
  moreBtnText: { fontFamily: F.sans, fontSize: 12.5, color: C.sage, fontWeight: '600' },
});
