import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Feather } from '@expo/vector-icons';
import { C, F, R } from '../../../components/lucent/theme';
import { ErrorState } from '../../../components/lucent/ui';
import { RequireAuth } from '../../../components/lucent/require-auth';
import { BottomSheetModal, KeyboardAwareScrollView } from '../../../components/lucent/keyboard';
import { api, formatCurrency, resolveImageUrl } from '../../../lib/api';
import { mapLink } from '../../../lib/geo';
import { Order, OrderItem } from '../../../lib/types';

const STATUS_STEPS = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
const TERMINAL_STATUSES = ['CANCELLED', 'RETURN_REQUESTED', 'RETURNED', 'REFUNDED'];

export default function OrderDetailRoute() {
  return (
    <RequireAuth>
      <OrderDetailScreen />
    </RequireAuth>
  );
}

function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnReason, setReturnReason] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  useEffect(() => {
    let alive = true;
    async function loadOrder() {
      if (!id) {
        setLoadError('Missing order reference.');
        setLoading(false);
        return;
      }
      setLoadError('');
      try {
        const res = await api.getOrder(id);
        if (!alive) return;
        if (res.error) {
          setLoadError(res.error);
          return;
        }
        if (res.data) {
          setOrder(res.data);
        }
      } catch (e) {
        console.error('Error fetching order:', e);
        if (alive) setLoadError('Could not load this order. Check your connection.');
      } finally {
        if (alive) setLoading(false);
      }
    }
    void loadOrder();
    return () => {
      alive = false;
    };
  }, [id, reloadKey]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)');
  };

  const handleCancelOrder = () => {
    Alert.alert(
      'Cancel Order',
      'Are you sure you wish to cancel this order?',
      [
        { text: 'Keep Order', style: 'cancel' },
        {
          text: 'Cancel Order',
          style: 'destructive',
          onPress: async () => {
            if (!order) return;
            setCancelling(true);
            try {
              const res = await api.cancelOrder(order.id);
              if (res.error) {
                Alert.alert('Could not cancel order', res.error);
                return;
              }
              if (res.data) {
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                setOrder(res.data);
              }
            } catch (e) {
              console.error('Failed to cancel order:', e);
              Alert.alert(
                'Could not cancel order',
                e instanceof Error ? e.message : 'Please try again.'
              );
            } finally {
              setCancelling(false);
            }
          },
        },
      ]
    );
  };

  const handleRequestReturn = async () => {
    if (submittingReturn) return;
    if (!order || !returnReason.trim()) {
      Alert.alert('Reason Required', 'Please explain why you want to return this order.');
      return;
    }
    setSubmittingReturn(true);
    try {
      const res = await api.requestReturn(order.id, returnReason.trim());
      if (res.error) {
        Alert.alert('Return Request Failed', res.error);
        return;
      }
      if (res.data) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setOrder(res.data);
        setReturnModalOpen(false);
        setReturnReason('');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to submit return request.');
    } finally {
      setSubmittingReturn(false);
    }
  };

  const handleRequestRefund = async () => {
    if (submittingRefund) return;
    if (!order || !refundReason.trim()) {
      Alert.alert('Reason Required', 'Please explain why you are requesting a refund.');
      return;
    }
    setSubmittingRefund(true);
    try {
      const res = await api.requestRefund(order.id, refundReason.trim());
      if (res.error) {
        Alert.alert('Refund Request Failed', res.error);
        return;
      }
      if (res.data) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setOrder(res.data);
        setRefundModalOpen(false);
        setRefundReason('');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to submit refund request.');
    } finally {
      setSubmittingRefund(false);
    }
  };

  if (loading) {
    return (
      <View style={[s.centerBox, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={C.sage} />
        <Text style={s.loadingText}>Fetching order timeline...</Text>
      </View>
    );
  }

  if (!order) {
    return (
      <View style={[s.centerBox, { paddingTop: insets.top }]}>
        {loadError ? (
          <ErrorState
            title="Could not load order"
            message={loadError}
            onRetry={() => {
              setLoading(true);
              setReloadKey((k) => k + 1);
            }}
          />
        ) : (
          <>
            <Feather name="alert-circle" size={40} color={C.danger} />
            <Text style={s.errorTitle}>Order Not Found</Text>
          </>
        )}
        <Pressable style={s.backBtn} onPress={goBack} hitSlop={8}>
          <Text style={s.backBtnText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const isTerminal = TERMINAL_STATUSES.includes(order.status);
  const currentStepIdx = isTerminal ? -1 : STATUS_STEPS.indexOf(order.status);
  const fulfillments = order.fulfillments ?? [];
  const canCancel =
    !['CANCELLED', 'RETURN_REQUESTED', 'RETURNED', 'REFUNDED', 'DELIVERED'].includes(order.status) &&
    (fulfillments.length > 0
      ? fulfillments.every((f) => ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(f.status))
      : ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(order.status));
  const refundStatus = order.refundStatus ?? 'NONE';
  const canRequestRefund =
    order.paymentStatus === 'PAID' &&
    refundStatus === 'NONE' &&
    !['CANCELLED', 'REFUNDED'].includes(order.status);
  const showRefundInfo = refundStatus !== 'NONE' || Boolean(order.refundReason);

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={s.header}>
        <Pressable
          style={s.backIconButton}
          onPress={goBack}
          hitSlop={10}
        >
          <Feather name="arrow-left" size={20} color={C.ink} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.eyebrow}>ORDER DETAILS</Text>
          <Text style={s.orderNumber}>{order.orderNumber}</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 30 }}
      >
        {/* Status Tracker Card */}
        <View style={s.card}>
          <Text style={s.cardSectionTitle}>FULFILLMENT STATUS</Text>

          {isTerminal ? (
            <View style={s.cancelledBox}>
              <Feather
                name={order.status === 'CANCELLED' ? 'x-circle' : 'rotate-ccw'}
                size={20}
                color={order.status === 'REFUNDED' ? C.sage : C.danger}
              />
              <View style={{ flex: 1 }}>
                <Text style={[s.cancelledText, order.status === 'REFUNDED' && { color: C.sage }]}>
                  {order.status.replace('_', ' ')}
                </Text>
                {!!order.returnReason && (
                  <Text style={s.returnReasonText}>Reason: {order.returnReason}</Text>
                )}
              </View>
            </View>
          ) : (
            <View style={s.stepperRow}>
              {STATUS_STEPS.map((step, idx) => {
                const isPassed = idx <= currentStepIdx;
                const isCurrent = idx === currentStepIdx;
                return (
                  <View key={step} style={s.stepItem}>
                    <View
                      style={[
                        s.stepDot,
                        isPassed && s.stepDotPassed,
                        isCurrent && s.stepDotCurrent,
                      ]}
                    >
                      {isPassed && <Feather name="check" size={10} color="#FFFFFF" />}
                    </View>
                    <Text
                      style={[
                        s.stepLabel,
                        isPassed && s.stepLabelPassed,
                        isCurrent && s.stepLabelCurrent,
                      ]}
                    >
                      {step}
                    </Text>
                    {idx < STATUS_STEPS.length - 1 && (
                      <View
                        style={[
                          s.stepLine,
                          idx < currentStepIdx && s.stepLinePassed,
                        ]}
                      />
                    )}
                  </View>
                );
              })}
            </View>
          )}

          <View style={s.paymentStatusRow}>
            <Text style={s.paymentMethodText}>
              Payment: {order.paymentProvider?.toUpperCase() || 'COD'}
            </Text>
            <View
              style={[
                s.payBadge,
                order.paymentStatus === 'PAID' ? s.payBadgePaid : s.payBadgeUnpaid,
              ]}
            >
              <Text
                style={[
                  s.payBadgeText,
                  order.paymentStatus === 'PAID' ? s.payBadgeTextPaid : s.payBadgeTextUnpaid,
                ]}
              >
                {order.paymentStatus}
              </Text>
            </View>
          </View>
        </View>

        {/* Itemized List */}
        <View style={s.card}>
          <Text style={s.cardSectionTitle}>FORMULATIONS ({order.items.length})</Text>
          {order.items.map((item: OrderItem) => {
            const img = item.imageSnapshot || item.product?.images?.[0]?.url;
            const title = item.titleSnapshot || item.product?.title || 'Botanical formulation';
            const unitPrice = item.priceSnapshot ?? item.price;
            return (
              <View key={item.id} style={s.itemRow}>
                <View style={s.itemThumb}>
                  {img ? (
                    <Image
                      source={{ uri: resolveImageUrl(img) }}
                      style={s.itemImage}
                    />
                  ) : (
                    <Feather name="droplet" size={20} color={C.sage} />
                  )}
                </View>

                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={s.itemTitle} numberOfLines={1}>
                    {title}
                  </Text>
                  <Text style={s.itemSeller}>
                    Qty: {item.quantity} · {formatCurrency(unitPrice)} each
                  </Text>
                </View>

                <Text style={s.itemTotal}>
                  {formatCurrency(Number(unitPrice) * item.quantity)}
                </Text>
              </View>
            );
          })}

          <View style={s.divider} />

          {order.subtotal != null && Number(order.subtotal) !== Number(order.totalAmount) && (
            <>
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>Subtotal</Text>
                <Text style={s.totalLabel}>{formatCurrency(order.subtotal)}</Text>
              </View>
              {Number(order.shippingFee ?? 0) > 0 && (
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>Shipping</Text>
                  <Text style={s.totalLabel}>{formatCurrency(order.shippingFee)}</Text>
                </View>
              )}
              {Number(order.discount ?? 0) > 0 && (
                <View style={s.totalRow}>
                  <Text style={s.totalLabel}>Discount</Text>
                  <Text style={s.totalLabel}>-{formatCurrency(order.discount)}</Text>
                </View>
              )}
            </>
          )}
          <View style={s.totalRow}>
            <Text style={s.totalLabel}>Total Amount</Text>
            <Text style={s.totalValue}>{formatCurrency(order.totalAmount)}</Text>
          </View>
        </View>

        {showRefundInfo && (
          <View style={s.card}>
            <Text style={s.cardSectionTitle}>REFUND STATUS</Text>
            <View style={s.refundRow}>
              <Text style={s.addressText}>{String(refundStatus).replace('_', ' ')}</Text>
              {order.refundAmount != null && (
                <Text style={s.totalValue}>{formatCurrency(order.refundAmount)}</Text>
              )}
            </View>
            {!!order.refundReason && (
              <Text style={[s.notesText, { marginTop: 8 }]}>Reason: {order.refundReason}</Text>
            )}
            {!!order.refundedAt && (
              <Text style={s.refundDate}>
                Refunded {new Date(order.refundedAt).toLocaleDateString()}
              </Text>
            )}
          </View>
        )}

        {/* Per-seller fulfilment & tracking */}
        {fulfillments.length > 0 && (
          <View style={s.card}>
            <Text style={s.cardSectionTitle}>SHIPMENTS ({fulfillments.length})</Text>
            {fulfillments.map((ful) => (
              <View key={ful.id} style={s.fulfillmentRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.itemTitle}>
                    {ful.seller?.storeName || 'Lucent apothecary'}
                  </Text>
                  <Text style={s.itemSeller}>{ful.status.replace('_', ' ')}</Text>
                  {!!ful.trackingNumber && (
                    <Text style={[s.addressText, { marginTop: 4 }]}>
                      {ful.carrier ? `${ful.carrier}: ` : 'Tracking: '}
                      {ful.trackingNumber}
                    </Text>
                  )}
                </View>
                <View
                  style={[
                    s.payBadge,
                    ful.status === 'DELIVERED' ? s.payBadgePaid : s.payBadgeUnpaid,
                  ]}
                >
                  <Text
                    style={[
                      s.payBadgeText,
                      ful.status === 'DELIVERED' ? s.payBadgeTextPaid : s.payBadgeTextUnpaid,
                    ]}
                  >
                    {ful.status}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Delivery Address & Contact */}
        <View style={s.card}>
          <Text style={s.cardSectionTitle}>DELIVERY ADDRESS</Text>
          <View style={s.addressRow}>
            <Feather name="map-pin" size={16} color={C.sage} style={{ marginTop: 2 }} />
            <Text style={s.addressText}>{order.shippingAddress}</Text>
          </View>

          {order.latitude != null && order.longitude != null && (
            <Pressable
              style={[s.addressRow, { marginTop: 10 }]}
              onPress={() => Linking.openURL(mapLink(order.latitude!, order.longitude!)).catch(() => {})}
            >
              <Feather name="map" size={16} color={C.sage} />
              <Text style={[s.addressText, { color: C.sage, fontWeight: '600' }]}>
                Open delivery pin in Google Maps
              </Text>
            </Pressable>
          )}

          <View style={[s.addressRow, { marginTop: 10 }]}>
            <Feather name="phone" size={16} color={C.sage} />
            <Text style={s.addressText}>{order.contactPhone}</Text>
          </View>

          {order.notes ? (
            <View style={[s.addressRow, { marginTop: 10 }]}>
              <Feather name="file-text" size={16} color={C.muted} />
              <Text style={s.notesText}>Note: {order.notes}</Text>
            </View>
          ) : null}

          {!!order.trackingNumber && fulfillments.length === 0 && (
            <View style={[s.addressRow, { marginTop: 10 }]}>
              <Feather name="truck" size={16} color={C.sage} />
              <Text style={s.addressText}>
                {order.trackingCarrier || order.carrier
                  ? `${order.trackingCarrier || order.carrier}: `
                  : 'Tracking: '}
                {order.trackingNumber}
              </Text>
            </View>
          )}
        </View>

        {/* Order activity timeline */}
        {order.events && order.events.length > 0 && (
          <View style={s.card}>
            <Text style={s.cardSectionTitle}>ACTIVITY</Text>
            {[...order.events].reverse().slice(0, 8).map((ev) => (
              <View key={ev.id} style={s.eventRow}>
                <View style={s.eventDot} />
                <View style={{ flex: 1 }}>
                  <Text style={s.eventLabel}>
                    {String(ev.event || ev.status || 'update')
                      .replace(/[_-]+/g, ' ')
                      .toLowerCase()}
                  </Text>
                  {!!ev.note && <Text style={s.eventNote}>{ev.note}</Text>}
                  <Text style={s.eventTime}>
                    {new Date(ev.createdAt).toLocaleString()}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Customer actions: cancel / return / refund */}
        <View style={{ gap: 10 }}>
          {canCancel && (
            <Pressable style={s.cancelBtn} disabled={cancelling} onPress={handleCancelOrder}>
              {cancelling ? (
                <ActivityIndicator color={C.danger} />
              ) : (
                <Text style={s.cancelBtnText}>Cancel This Order</Text>
              )}
            </Pressable>
          )}

          {order.status === 'DELIVERED' && (
            <Pressable style={s.returnBtn} onPress={() => setReturnModalOpen(true)}>
              <Feather name="rotate-ccw" size={15} color={C.ink} />
              <Text style={s.returnBtnText}>Request a Return</Text>
            </Pressable>
          )}

          {canRequestRefund && (
            <Pressable style={s.returnBtn} onPress={() => setRefundModalOpen(true)}>
              <Feather name="credit-card" size={15} color={C.ink} />
              <Text style={s.returnBtnText}>Request a Refund</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={returnModalOpen}
        onClose={() => setReturnModalOpen(false)}
        contentStyle={s.modalCard}
      >
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>Request Return</Text>
          <Pressable onPress={() => setReturnModalOpen(false)} hitSlop={12}>
            <Feather name="x" size={20} color={C.ink} />
          </Pressable>
        </View>
        <KeyboardAwareScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
          <Text style={s.modalSub}>Tell us what went wrong with your parcel:</Text>
          <TextInput
            style={s.returnInput}
            multiline
            numberOfLines={3}
            placeholder="e.g. Damaged bottle, wrong item received..."
            placeholderTextColor="#9EA3AF"
            value={returnReason}
            onChangeText={setReturnReason}
          />
        </KeyboardAwareScrollView>
        <Pressable
          style={[s.submitReturnBtn, submittingReturn && { opacity: 0.7 }]}
          disabled={submittingReturn}
          onPress={handleRequestReturn}
        >
          {submittingReturn ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={s.submitReturnText}>Submit Return Request</Text>
          )}
        </Pressable>
      </BottomSheetModal>

      <BottomSheetModal
        visible={refundModalOpen}
        onClose={() => setRefundModalOpen(false)}
        contentStyle={s.modalCard}
      >
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>Request Refund</Text>
          <Pressable onPress={() => setRefundModalOpen(false)} hitSlop={12}>
            <Feather name="x" size={20} color={C.ink} />
          </Pressable>
        </View>
        <KeyboardAwareScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
          <Text style={s.modalSub}>
            Tell us why you are requesting a refund for this paid order:
          </Text>
          <TextInput
            style={s.returnInput}
            multiline
            numberOfLines={3}
            placeholder="e.g. Order never arrived, duplicate payment..."
            placeholderTextColor="#9EA3AF"
            value={refundReason}
            onChangeText={setRefundReason}
          />
        </KeyboardAwareScrollView>
        <Pressable
          style={[s.submitReturnBtn, submittingRefund && { opacity: 0.7 }]}
          disabled={submittingRefund}
          onPress={handleRequestRefund}
        >
          {submittingRefund ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={s.submitReturnText}>Submit Refund Request</Text>
          )}
        </Pressable>
      </BottomSheetModal>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.cream,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  eyebrow: {
    fontFamily: F.mono,
    fontSize: 9.5,
    letterSpacing: 1.5,
    color: C.sage,
    fontWeight: '600',
  },
  orderNumber: {
    fontFamily: F.sans,
    fontSize: 16,
    color: C.ink,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  cardSectionTitle: {
    fontFamily: F.mono,
    fontSize: 10,
    letterSpacing: 1.5,
    color: C.muted,
    fontWeight: '700',
    marginBottom: 14,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    position: 'relative',
  },
  stepItem: {
    alignItems: 'center',
    flex: 1,
    position: 'relative',
  },
  stepDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#E5E0D8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    zIndex: 2,
  },
  stepDotPassed: {
    backgroundColor: C.sage,
  },
  stepDotCurrent: {
    borderWidth: 2,
    borderColor: C.sage,
    backgroundColor: '#FFFFFF',
  },
  stepLabel: {
    fontFamily: F.sansRegular,
    fontSize: 9.5,
    color: C.muted,
  },
  stepLabelPassed: {
    color: C.ink,
    fontWeight: '600',
  },
  stepLabelCurrent: {
    color: C.sage,
    fontWeight: '700',
  },
  stepLine: {
    position: 'absolute',
    top: 9,
    left: '50%',
    right: '-50%',
    height: 2,
    backgroundColor: '#E5E0D8',
    zIndex: 1,
  },
  stepLinePassed: {
    backgroundColor: C.sage,
  },
  cancelledBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FDECEC',
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
  },
  cancelledText: {
    fontFamily: F.sans,
    fontSize: 13,
    color: C.danger,
    fontWeight: '600',
  },
  paymentStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3EFEA',
  },
  paymentMethodText: {
    fontFamily: F.sansRegular,
    fontSize: 12,
    color: C.ink2,
  },
  payBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  payBadgePaid: {
    backgroundColor: '#EDF5EF',
  },
  payBadgeUnpaid: {
    backgroundColor: '#FDF4E5',
  },
  payBadgeText: {
    fontFamily: F.mono,
    fontSize: 10,
    fontWeight: '700',
  },
  payBadgeTextPaid: {
    color: C.sage,
  },
  payBadgeTextUnpaid: {
    color: '#D97706',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  itemThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#F3EFEA',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  itemImage: {
    width: '100%',
    height: '100%',
  },
  itemTitle: {
    fontFamily: F.sans,
    fontSize: 13,
    color: C.ink,
    fontWeight: '600',
  },
  itemSeller: {
    fontFamily: F.sansRegular,
    fontSize: 11,
    color: C.ink2,
    marginTop: 2,
  },
  itemTotal: {
    fontFamily: F.sans,
    fontSize: 13,
    color: C.sage,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#F3EFEA',
    marginVertical: 8,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  totalLabel: {
    fontFamily: F.serifBold,
    fontSize: 16,
    color: C.ink,
  },
  totalValue: {
    fontFamily: F.sans,
    fontSize: 18,
    color: C.sage,
    fontWeight: '700',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  addressText: {
    flex: 1,
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink,
    lineHeight: 18,
  },
  notesText: {
    flex: 1,
    fontFamily: F.sansRegular,
    fontSize: 12,
    color: C.ink2,
    fontStyle: 'italic',
  },
  cancelBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.danger,
    borderRadius: 14,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  cancelBtnText: {
    color: C.danger,
    fontFamily: F.sans,
    fontSize: 13.5,
    fontWeight: '600',
  },
  returnReasonText: {
    fontFamily: F.sansRegular,
    fontSize: 11.5,
    color: C.ink2,
    marginTop: 2,
  },
  returnBtn: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6CFC4',
    borderRadius: 14,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  returnBtnText: {
    color: C.ink,
    fontFamily: F.sans,
    fontSize: 13.5,
    fontWeight: '600',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitle: {
    fontFamily: F.serifBold,
    fontSize: 22,
    color: C.ink,
  },
  modalSub: {
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink2,
    marginBottom: 12,
  },
  returnInput: {
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 12,
    padding: 12,
    height: 90,
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  submitReturnBtn: {
    backgroundColor: C.sage,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitReturnText: {
    color: '#FFFFFF',
    fontFamily: F.sans,
    fontSize: 14,
    fontWeight: '600',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: C.cream,
  },
  loadingText: {
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink2,
    marginTop: 10,
  },
  errorTitle: {
    fontFamily: F.serifBold,
    fontSize: 22,
    color: C.ink,
    marginTop: 12,
  },
  backBtn: {
    marginTop: 16,
    backgroundColor: C.sage,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: R.pill,
  },
  backBtnText: {
    color: '#FFFFFF',
    fontFamily: F.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  refundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  refundDate: {
    fontFamily: F.sansRegular,
    fontSize: 11.5,
    color: C.muted,
    marginTop: 6,
  },
  fulfillmentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3EFEA',
  },
  eventRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 8,
  },
  eventDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.sageLt,
    marginTop: 5,
  },
  eventLabel: {
    fontFamily: F.sans,
    fontSize: 12.5,
    color: C.ink,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  eventNote: {
    fontFamily: F.sansRegular,
    fontSize: 12,
    color: C.ink2,
    marginTop: 2,
  },
  eventTime: {
    fontFamily: F.sansRegular,
    fontSize: 10.5,
    color: C.muted,
    marginTop: 2,
  },
});
