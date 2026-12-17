import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { Feather } from '@expo/vector-icons';
import { C, F, R } from '../../../components/lucent/theme';
import { DeliveryMap } from '../../../components/lucent/delivery-map';
import { BottomSheetModal, KeyboardAwareScrollView } from '../../../components/lucent/keyboard';
import { api, formatCurrency, resolveImageUrl } from '../../../lib/api';
import {
  DeliveryLocation,
  GeocodeResult,
  geocodeToDeliveryLocation,
  isWithinNepal,
} from '../../../lib/geo';
import { useCart } from '../../../lib/cart-context';
import { CartItem } from '../../../lib/cart-context';
import { authClient } from '../../../lib/auth-client';
import { SavedAddress } from '../../../lib/types';

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const { items, updateQuantity, removeFromCart, clearCart, subtotal, totalCount, loading: cartLoading } = useCart();

  // Checkout modal
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('98');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  // Kept across network retries so a retried checkout cannot duplicate.
  const idempotencyKeyRef = useRef<string | null>(null);

  // Delivery map
  const [deliveryLocation, setDeliveryLocation] = useState<DeliveryLocation | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const [locating, setLocating] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const reverseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedAddressReqRef = useRef(0);

  // Saved address book
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [saveToAddressBook, setSaveToAddressBook] = useState(true);

  const hasUnavailableItems = items.some((i) => Boolean(i.unavailableReason));
  const grandTotal = subtotal;

  // The pin is the source of truth: mirror its address like the web checkout.
  const applyAddress = (text: string) => {
    if (!text) return;
    setAddress(text);
  };

  const pinAt = (latitude: number, longitude: number) => {
    if (!isWithinNepal(latitude, longitude)) {
      setErrorMessage('Please choose a delivery location inside Nepal.');
      return;
    }
    savedAddressReqRef.current++;
    setSelectedAddressId(null);
    setErrorMessage('');
    setDeliveryLocation((prev) => ({
      latitude,
      longitude,
      address: prev?.address ?? '',
      city: prev?.city ?? '',
      state: prev?.state ?? '',
      postalCode: prev?.postalCode ?? '',
      displayName: prev?.displayName ?? '',
    }));

    // Resolve the address for the exact spot that was pinned.
    if (reverseTimer.current) clearTimeout(reverseTimer.current);
    reverseTimer.current = setTimeout(async () => {
      const { data } = await api.reverseGeocode(latitude, longitude);
      if (!data?.result) return;
      const location = geocodeToDeliveryLocation(data.result);
      // Keep the exact spot the buyer pinned, not Nominatim's snapped point.
      setDeliveryLocation({ ...location, latitude, longitude });
      // Save the full place name so the courier sees the whole address, not just the street.
      applyAddress(location.displayName || location.address);
    }, 600);
  };

  const locateMe = async (silent = false) => {
    if (locating) return;
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        if (!silent) {
          setErrorMessage('Location permission denied. Allow it in device settings, or search for your area.');
        }
        return;
      }

      if (!(await Location.hasServicesEnabledAsync())) {
        if (!silent) setErrorMessage('Location services are off. Turn them on, or search for your area.');
        return;
      }

      const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
      const position =
        last ??
        (await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('location timeout')), 15_000)
          ),
        ]));
      const { latitude, longitude } = position.coords;

      if (!isWithinNepal(latitude, longitude)) {
        if (!silent) setErrorMessage('You are outside Nepal. Search for your delivery area instead.');
        return;
      }

      setErrorMessage('');
      pinAt(latitude, longitude);
    } catch {
      if (!silent) setErrorMessage('Could not get your location. Search for your area instead.');
    } finally {
      setLocating(false);
    }
  };

  // Stop pending debounce / reverse-geocode work if checkout closes or unmounts.
  useEffect(() => {
    return () => {
      if (reverseTimer.current) clearTimeout(reverseTimer.current);
    };
  }, []);

  const applySavedAddress = async (addr: SavedAddress) => {
    const reqId = ++savedAddressReqRef.current;
    if (reverseTimer.current) clearTimeout(reverseTimer.current);
    setSelectedAddressId(addr.id);
    setAddress([addr.address, addr.city, addr.state, addr.postalCode].filter(Boolean).join(', '));
    setPhone(addr.phone);
    setErrorMessage('');

    if (
      addr.latitude != null &&
      addr.longitude != null &&
      isWithinNepal(addr.latitude, addr.longitude)
    ) {
      setDeliveryLocation({
        latitude: addr.latitude,
        longitude: addr.longitude,
        address: addr.address,
        city: addr.city,
        state: addr.state ?? '',
        postalCode: addr.postalCode ?? '',
        displayName: [addr.address, addr.city].filter(Boolean).join(', '),
      });
      return;
    }

    setDeliveryLocation(null);
    setErrorMessage('Locating saved address on the map…');
    const { data } = await api.geocode(`${addr.address}, ${addr.city}`);
    if (reqId !== savedAddressReqRef.current) return;
    const first = data?.results?.[0];
    if (first && isWithinNepal(first.latitude, first.longitude)) {
      setDeliveryLocation(geocodeToDeliveryLocation(first));
      setErrorMessage('');
    } else {
      setErrorMessage('Could not locate this saved address. Pin it on the map manually.');
    }
  };

  // Reuse the last pinned location when checkout opens; otherwise locate the buyer.
  useEffect(() => {
    if (!checkoutOpen) return;
    let cancelled = false;
    void api.getDeliveryLocation().then(({ data }) => {
      if (cancelled) return;
      if (data?.location) {
        const saved = data.location;
        setDeliveryLocation((prev) => prev ?? saved);
        setAddress((prev) => (prev.trim() ? prev : saved.displayName || saved.address));
      } else if (!deliveryLocation) {
        void locateMe(true);
      }
    });
    void api.getAddresses().then(({ data }) => {
      if (!cancelled) setSavedAddresses(data ?? []);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutOpen]);

  const handleSearch = async () => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSearchMessage('Type at least 2 characters to search.');
      return;
    }
    setSearching(true);
    setSearchMessage('');
    const { data, error } = await api.geocode(query);
    setSearching(false);
    if (error) {
      setSearchResults([]);
      setSearchMessage(error);
      return;
    }
    const results = data?.results ?? [];
    setSearchResults(results);
    if (results.length === 0) {
      setSearchMessage('No places found in Nepal. Try a landmark, street, or city.');
    }
  };

  const handleSelectResult = (result: GeocodeResult) => {
    savedAddressReqRef.current++;
    setSelectedAddressId(null);
    const location = geocodeToDeliveryLocation(result);
    setDeliveryLocation(location);
    setSearchResults([]);
    setSearchMessage('');
    setSearchQuery(result.displayName);
    applyAddress(location.displayName || location.address);
  };

  const handlePlaceOrder = async () => {
    if (loading) return;
    setErrorMessage('');
    if (!session) {
      setCheckoutOpen(false);
      router.push({ pathname: '/(auth)/sign-in', params: { next: '/(app)/(tabs)/cart' } } as never);
      return;
    }
    if (!address.trim()) {
      setErrorMessage('Please enter your delivery address in Nepal.');
      return;
    }
    if (!deliveryLocation) {
      setErrorMessage('Please pin your delivery location on the map.');
      return;
    }

    // Format phone to match Nepali format +977-98XXXXXXXX or 98XXXXXXXX
    let cleanPhone = phone.replace(/[^0-9]/g, '');
    if (cleanPhone.length === 13 && cleanPhone.startsWith('977')) {
      cleanPhone = cleanPhone.slice(3);
    }
    if (!/^9[6-8]\d{8}$/.test(cleanPhone)) {
      setErrorMessage('Enter a valid 10-digit Nepal mobile number (starting 96, 97 or 98).');
      return;
    }
    const finalPhone = `+977-${cleanPhone}`;

    setLoading(true);
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = api.newIdempotencyKey();
    }

    try {
      const payload = {
        items: items.map((i: CartItem) => ({ productId: i.productId, quantity: i.quantity })),
        shippingAddress: address.trim(),
        contactPhone: finalPhone,
        notes: notes.trim() || undefined,
        paymentMethod: 'cod' as const,
        latitude: deliveryLocation.latitude,
        longitude: deliveryLocation.longitude,
      };

      void api.saveDeliveryLocation(deliveryLocation);
      const res = await api.createOrder(payload, idempotencyKeyRef.current);

      if (res.error) {
        if (res.status === 409 && /idempotency/i.test(res.error)) {
          idempotencyKeyRef.current = null;
        }
        setErrorMessage(res.error);
        return;
      }

      if (res.data?.order) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        idempotencyKeyRef.current = null;
        const createdOrder = res.data.order;

        let addressSaveError: string | null = null;
        if (saveToAddressBook && !selectedAddressId && deliveryLocation) {
          const addrRes = await api.createAddress({
            label: 'Saved address',
            fullName: session?.user?.name || 'Customer',
            phone: finalPhone,
            address: address.trim(),
            city: deliveryLocation.city || deliveryLocation.address || 'Nepal',
            state: deliveryLocation.state || null,
            postalCode: deliveryLocation.postalCode || null,
            latitude: deliveryLocation.latitude,
            longitude: deliveryLocation.longitude,
            isDefault: savedAddresses.length === 0,
          });
          if (addrRes.error) addressSaveError = addrRes.error;
        }

        // Server clears the persisted cart atomically; clear local UI state.
        clearCart();
        setCheckoutOpen(false);
        router.push(`/(app)/order/${createdOrder.id}` as any);
        if (addressSaveError) {
          setTimeout(() => {
            Alert.alert('Order placed, address not saved', addressSaveError as string);
          }, 350);
        }
      }
    } catch (e: any) {
      setErrorMessage(e?.message || 'Failed to place order. Please check connection.');
    } finally {
      setLoading(false);
    }
  };

  const renderCartItem = ({ item }: { item: any }) => {
    return (
      <View style={s.itemCard}>
        <View style={s.itemImgBox}>
          {item.image ? (
            <Image
              source={{ uri: resolveImageUrl(item.image) }}
              style={s.itemImg}
              resizeMode="cover"
            />
          ) : (
            <Feather name="droplet" size={24} color={C.sage} />
          )}
        </View>

        <View style={s.itemDetails}>
          <View style={s.titleRow}>
            <Text style={s.itemTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Pressable
              hitSlop={14}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${item.title} from cart`}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                removeFromCart(item.productId);
              }}
            >
              <Feather name="trash-2" size={16} color={C.danger} />
            </Pressable>
          </View>

          {!!item.sellerName && (
            <Text style={s.itemSeller} numberOfLines={1}>
              {item.sellerName}
            </Text>
          )}

          {!!item.unavailableReason && (
            <Text style={s.itemWarning}>{item.unavailableReason}</Text>
          )}
          <View style={s.bottomRow}>
            <Text style={s.itemPrice}>{formatCurrency(item.price)}</Text>

            <View style={s.qtyControl}>
              <Pressable
                style={s.qtyBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Decrease quantity"
                onPress={() => updateQuantity(item.productId, item.quantity - 1)}
              >
                <Feather name="minus" size={13} color={C.ink} />
              </Pressable>
              <Text style={s.qtyValue}>{item.quantity}</Text>
              <Pressable
                style={s.qtyBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Increase quantity"
                onPress={() => updateQuantity(item.productId, item.quantity + 1)}
              >
                <Feather name="plus" size={13} color={C.ink} />
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.eyebrow}>YOUR APOTHECARY BAG</Text>
        <Text style={s.title}>Selected Formulations</Text>
      </View>

      {cartLoading && items.length === 0 ? (
        <View style={s.emptyCartBox}>
          <ActivityIndicator size="large" color={C.sage} />
          <Text style={[s.emptySub, { marginTop: 12 }]}>Loading your bag...</Text>
        </View>
      ) : items.length === 0 ? (
        <View style={s.emptyCartBox}>
          <View style={s.emptyIconCircle}>
            <Feather name="shopping-bag" size={36} color={C.sage} />
          </View>
          <Text style={s.emptyTitle}>Your Bag is Empty</Text>
          <Text style={s.emptySub}>
            Explore formulations from verified Nepali apothecaries.
          </Text>
          <Pressable
            style={s.exploreBtn}
            onPress={() => router.replace('/(app)/(tabs)')}
          >
            <Text style={s.exploreBtnText}>Explore Formulations</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <FlatList
            data={items}
            keyExtractor={(i) => i.productId}
            renderItem={renderCartItem}
            contentContainerStyle={s.listContent}
            showsVerticalScrollIndicator={false}
            ListFooterComponent={
              <View style={s.summaryCard}>
                <Text style={s.summaryHeader}>ORDER SUMMARY</Text>

                <View style={s.summaryRow}>
                  <Text style={s.summaryLabel}>Subtotal ({totalCount} items)</Text>
                  <Text style={s.summaryValue}>{formatCurrency(subtotal)}</Text>
                </View>

                <View style={s.summaryRow}>
                  <Text style={s.summaryLabel}>Shipping</Text>
                  <Text style={s.summaryValue}>Included</Text>
                </View>

                <View style={s.divider} />

                <View style={s.summaryRow}>
                  <Text style={s.grandTotalLabel}>Estimated Total</Text>
                  <Text style={s.grandTotalValue}>{formatCurrency(grandTotal)}</Text>
                </View>
              </View>
            }
          />

          {/* Bottom Checkout CTA */}
          <View style={s.checkoutBar}>
            <View>
              <Text style={s.barTotalLabel}>Total Amount</Text>
              <Text style={s.barTotalValue}>{formatCurrency(grandTotal)}</Text>
            </View>

            <Pressable
              style={[s.checkoutBtn, hasUnavailableItems && { opacity: 0.5 }]}
              disabled={hasUnavailableItems}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                setErrorMessage('');
                if (!session) {
                  router.push({
                    pathname: '/(auth)/sign-in',
                    params: { next: '/(app)/(tabs)/cart' },
                  } as never);
                  return;
                }
                setCheckoutOpen(true);
              }}
            >
              <Text style={s.checkoutBtnText}>
                {hasUnavailableItems
                  ? 'Update unavailable items'
                  : session
                    ? 'Proceed to Checkout'
                    : 'Sign in to Checkout'}
              </Text>
              <Feather name="arrow-right" size={16} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      )}

      {/* Checkout Modal */}
      <BottomSheetModal
        visible={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        contentStyle={s.modalCard}
      >
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Apothecary Checkout</Text>
              <Pressable
                onPress={() => setCheckoutOpen(false)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Close checkout"
              >
                <Feather name="x" size={20} color={C.ink} />
              </Pressable>
            </View>

            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              style={{ flexShrink: 1 }}
              nestedScrollEnabled
            >
              {/* Saved Addresses */}
              {savedAddresses.length > 0 && (
                <>
                  <Text style={s.inputLabel}>SAVED ADDRESSES</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 10, paddingBottom: 4 }}
                  >
                    {savedAddresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <Pressable
                          key={addr.id}
                          style={[s.savedAddrCard, active && s.savedAddrCardActive]}
                          onPress={() => void applySavedAddress(addr)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Feather
                              name={active ? 'check-circle' : 'map-pin'}
                              size={13}
                              color={active ? C.sage : C.muted}
                            />
                            <Text style={s.savedAddrLabel} numberOfLines={1}>
                              {addr.label || 'Address'}
                              {addr.isDefault ? ' · Default' : ''}
                            </Text>
                          </View>
                          <Text style={s.savedAddrName} numberOfLines={1}>{addr.fullName}</Text>
                          <Text style={s.savedAddrText} numberOfLines={2}>
                            {addr.address}, {addr.city}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  <Text style={s.phoneHint}>
                    Tap a saved address or pin a new delivery location below.
                  </Text>
                </>
              )}

              {/* Delivery Map */}
              <Text style={s.inputLabel}>PIN DELIVERY LOCATION</Text>
              <View style={s.searchRow}>
                <TextInput
                  style={s.searchInput}
                  placeholder="Search a place in Nepal..."
                  placeholderTextColor="#9EA3AF"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  returnKeyType="search"
                  onSubmitEditing={handleSearch}
                />
                <Pressable style={s.searchBtn} onPress={handleSearch} disabled={searching}>
                  {searching ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Feather name="search" size={16} color="#FFFFFF" />
                  )}
                </Pressable>
              </View>

              {searchMessage ? (
                <Text style={s.searchHint}>{searchMessage}</Text>
              ) : null}

              {searchResults.length > 0 && (
                <View style={s.resultsBox}>
                  {searchResults.slice(0, 4).map((result) => (
                    <Pressable
                      key={result.id}
                      style={s.resultItem}
                      onPress={() => handleSelectResult(result)}
                    >
                      <Feather name="map-pin" size={13} color={C.sage} />
                      <Text style={s.resultText} numberOfLines={2}>
                        {result.displayName}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <DeliveryMap
                latitude={deliveryLocation?.latitude ?? null}
                longitude={deliveryLocation?.longitude ?? null}
                onPick={pinAt}
              />

              <View style={s.mapActions}>
                <Pressable
                  style={s.mapActionBtn}
                  onPress={() => void locateMe()}
                  disabled={locating}
                >
                  {locating ? (
                    <ActivityIndicator color={C.sage} size="small" />
                  ) : (
                    <Feather name="crosshair" size={14} color={C.sage} />
                  )}
                  <Text style={s.mapActionText}>
                    {locating ? 'Finding you…' : 'Use my location'}
                  </Text>
                </Pressable>
                <Pressable style={s.mapActionBtn} onPress={() => setMapOpen(true)}>
                  <Feather name="maximize-2" size={14} color={C.sage} />
                  <Text style={s.mapActionText}>Expand map</Text>
                </Pressable>
              </View>

              {deliveryLocation ? (
                <View style={s.pinSummary}>
                  <Feather name="map-pin" size={14} color={C.sage} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.pinTitle} numberOfLines={2}>
                      {deliveryLocation.displayName ||
                        deliveryLocation.address ||
                        'Pinned delivery location'}
                    </Text>
                    <Text style={s.pinCoords}>
                      {deliveryLocation.latitude.toFixed(5)},{' '}
                      {deliveryLocation.longitude.toFixed(5)}
                    </Text>
                  </View>
                </View>
              ) : (
                <Text style={s.phoneHint}>
                  Search, use your location, or tap the map to drop your delivery pin.
                </Text>
              )}

              {/* Delivery Address */}
              <Text style={s.inputLabel}>SHIPPING ADDRESS (NEPAL)</Text>
              <TextInput
                style={s.textArea}
                multiline
                numberOfLines={3}
                placeholder="e.g. Ward 4, Baluwatar, Kathmandu (near Russian Embassy)"
                placeholderTextColor="#9EA3AF"
                value={address}
                onChangeText={(text) => {
                  applyAddress(text);
                  if (selectedAddressId) setSelectedAddressId(null);
                }}
              />

              {/* Contact Phone */}
              <Text style={s.inputLabel}>CONTACT PHONE</Text>
              <TextInput
                style={s.textInput}
                keyboardType="phone-pad"
                placeholder="98XXXXXXXX"
                placeholderTextColor="#9EA3AF"
                value={phone}
                onChangeText={setPhone}
              />
              <Text style={s.phoneHint}>Format: 10-digit mobile number</Text>

              {!selectedAddressId && !!deliveryLocation && !!address.trim() && (
                <Pressable
                  style={s.saveBookRow}
                  onPress={() => setSaveToAddressBook((v) => !v)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: saveToAddressBook }}
                >
                  <View style={[s.checkbox, saveToAddressBook && s.checkboxOn]}>
                    {saveToAddressBook && <Feather name="check" size={12} color="#FFFFFF" />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.saveBookTitle}>Save this address to my address book</Text>
                    <Text style={s.saveBookSub}>Reuse it for faster checkout next time</Text>
                  </View>
                </Pressable>
              )}

              {/* Delivery Notes */}
              <Text style={s.inputLabel}>SPECIAL INSTRUCTIONS (OPTIONAL)</Text>
              <TextInput
                style={s.textInput}
                placeholder="Gate code, landmark, or delivery time..."
                placeholderTextColor="#9EA3AF"
                value={notes}
                onChangeText={setNotes}
              />

              {/* Payment Method */}
              <Text style={[s.inputLabel, { marginTop: 16 }]}>PAYMENT METHOD</Text>
              <View style={[s.payOption, s.payOptionActive]}>
                <Feather name="truck" size={18} color={C.sage} />
                <View style={{ flex: 1 }}>
                  <Text style={[s.payOptionTitle, s.payOptionTitleActive]}>
                    Cash on Delivery
                  </Text>
                  <Text style={s.payOptionSub}>Pay in cash when your parcel arrives</Text>
                </View>
                <Feather name="check" size={16} color={C.sage} />
              </View>
              <Text style={s.phoneHint}>
                Online payment is not available during launch.
              </Text>
            </KeyboardAwareScrollView>

            {errorMessage ? (
              <View style={s.errorBox}>
                <Feather name="alert-circle" size={15} color={C.danger} />
                <Text style={s.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <Pressable
              style={[s.confirmBtn, loading && { opacity: 0.7 }]}
              disabled={loading}
              onPress={handlePlaceOrder}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={s.confirmBtnText}>
                  Confirm Order · {formatCurrency(grandTotal)}
                </Text>
              )}
            </Pressable>
      </BottomSheetModal>

      {/* Full-screen map picker (scroll-free, so panning and pin dragging work) */}
      <Modal
        visible={mapOpen}
        animationType="slide"
        onRequestClose={() => setMapOpen(false)}
      >
        <View
          style={[
            s.mapModal,
            { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 },
          ]}
        >
          <View style={s.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={s.modalTitle}>Pin delivery location</Text>
              <Text style={s.phoneHint}>
                Tap the map or drag the pin to fine-tune the exact spot.
              </Text>
            </View>
            <Pressable onPress={() => setMapOpen(false)} hitSlop={12}>
              <Feather name="x" size={20} color={C.ink} />
            </Pressable>
          </View>

          <DeliveryMap
            fill
            latitude={deliveryLocation?.latitude ?? null}
            longitude={deliveryLocation?.longitude ?? null}
            onPick={pinAt}
          />

          <View style={s.mapFooter}>
            <Pressable
              style={s.mapActionBtn}
              onPress={() => void locateMe()}
              disabled={locating}
            >
              {locating ? (
                <ActivityIndicator color={C.sage} size="small" />
              ) : (
                <Feather name="crosshair" size={14} color={C.sage} />
              )}
              <Text style={s.mapActionText}>
                {locating ? 'Finding you…' : 'Use my location'}
              </Text>
            </Pressable>
            <Pressable style={s.doneBtn} onPress={() => setMapOpen(false)}>
              <Text style={s.doneBtnText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.cream,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  eyebrow: {
    fontFamily: F.mono,
    fontSize: 10,
    letterSpacing: 2,
    color: C.sage,
    fontWeight: '600',
    marginBottom: 4,
  },
  title: {
    fontFamily: F.serifBold,
    fontSize: 28,
    color: C.ink,
    letterSpacing: -0.5,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 110,
    gap: 12,
  },
  itemCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  itemImgBox: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: '#F3EFEA',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  itemImg: {
    width: '100%',
    height: '100%',
  },
  itemDetails: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemTitle: {
    fontFamily: F.sans,
    fontSize: 13.5,
    color: C.ink,
    fontWeight: '600',
    maxWidth: '85%',
  },
  itemSeller: {
    fontFamily: F.sansRegular,
    fontSize: 11,
    color: C.ink2,
    marginTop: 2,
  },
  itemWarning: {
    fontFamily: F.sansRegular,
    fontSize: 10.5,
    lineHeight: 14,
    color: C.danger,
    marginTop: 4,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  itemPrice: {
    fontFamily: F.sans,
    fontSize: 14,
    color: C.sage,
    fontWeight: '700',
  },
  qtyControl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3EFEA',
    borderRadius: 10,
    paddingHorizontal: 4,
  },
  qtyBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyValue: {
    fontFamily: F.sans,
    fontSize: 12,
    color: C.ink,
    fontWeight: '700',
    paddingHorizontal: 6,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  summaryHeader: {
    fontFamily: F.mono,
    fontSize: 10,
    letterSpacing: 1.5,
    color: C.muted,
    fontWeight: '700',
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink2,
  },
  summaryValue: {
    fontFamily: F.sans,
    fontSize: 13,
    color: C.ink,
    fontWeight: '600',
  },
  freeShipHint: {
    fontFamily: F.sansRegular,
    fontSize: 11,
    color: C.sage,
    marginBottom: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0ECE6',
    marginVertical: 10,
  },
  grandTotalLabel: {
    fontFamily: F.serifBold,
    fontSize: 16,
    color: C.ink,
  },
  grandTotalValue: {
    fontFamily: F.sans,
    fontSize: 18,
    color: C.sage,
    fontWeight: '700',
  },
  checkoutBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#ECE5DB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  barTotalLabel: {
    fontFamily: F.sansRegular,
    fontSize: 11,
    color: C.ink2,
  },
  barTotalValue: {
    fontFamily: F.sans,
    fontSize: 18,
    color: C.sage,
    fontWeight: '700',
  },
  checkoutBtn: {
    backgroundColor: C.sage,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
  },
  checkoutBtnText: {
    color: '#FFFFFF',
    fontFamily: F.sans,
    fontSize: 14,
    fontWeight: '600',
  },
  emptyCartBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EDF5EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: F.serifBold,
    fontSize: 24,
    color: C.ink,
  },
  emptySub: {
    fontFamily: F.sansRegular,
    fontSize: 13.5,
    color: C.ink2,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  exploreBtn: {
    marginTop: 22,
    backgroundColor: C.sage,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: R.pill,
  },
  exploreBtnText: {
    color: '#FFFFFF',
    fontFamily: F.sans,
    fontSize: 14,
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
    marginBottom: 16,
  },
  modalTitle: {
    fontFamily: F.serifBold,
    fontSize: 22,
    color: C.ink,
  },
  inputLabel: {
    fontFamily: F.mono,
    fontSize: 10,
    letterSpacing: 1.5,
    color: C.muted,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 12,
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink,
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 12,
    height: 70,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink,
    textAlignVertical: 'top',
  },
  phoneHint: {
    fontFamily: F.sansRegular,
    fontSize: 10.5,
    color: C.muted,
    marginTop: 3,
  },
  savedAddrCard: {
    width: 176,
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 14,
    padding: 11,
    marginBottom: 4,
  },
  savedAddrCardActive: {
    borderColor: C.sage,
    backgroundColor: '#EDF5EF',
  },
  savedAddrLabel: {
    fontFamily: F.mono,
    fontSize: 9.5,
    letterSpacing: 1,
    color: C.sage,
    fontWeight: '700',
    flexShrink: 1,
  },
  savedAddrName: {
    fontFamily: F.sans,
    fontSize: 12.5,
    color: C.ink,
    fontWeight: '600',
    marginTop: 5,
  },
  savedAddrText: {
    fontFamily: F.sansRegular,
    fontSize: 11,
    color: C.ink2,
    marginTop: 2,
    lineHeight: 15,
  },
  saveBookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    padding: 11,
    borderRadius: 12,
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxOn: { backgroundColor: C.sage, borderColor: C.sage },
  saveBookTitle: { fontFamily: F.sans, fontSize: 12.5, color: C.ink, fontWeight: '600' },
  saveBookSub: { fontFamily: F.sansRegular, fontSize: 10.5, color: C.muted, marginTop: 1 },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 12,
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink,
  },
  searchBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: C.sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultsBox: {
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 12,
    marginTop: 6,
    overflow: 'hidden',
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E8E2D8',
  },
  resultText: {
    flex: 1,
    fontFamily: F.sansRegular,
    fontSize: 12,
    color: C.ink,
  },
  searchHint: {
    fontFamily: F.sansRegular,
    fontSize: 11,
    color: C.ink2,
    marginTop: 5,
  },
  mapActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  mapActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: '#FAF8F5',
  },
  mapActionText: {
    fontFamily: F.sans,
    fontSize: 11.5,
    fontWeight: '600',
    color: C.sage,
  },
  pinSummary: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#EDF5EF',
  },
  pinTitle: {
    fontFamily: F.sans,
    fontSize: 12.5,
    fontWeight: '600',
    color: C.ink,
  },
  pinCoords: {
    fontFamily: F.mono,
    fontSize: 10.5,
    color: C.muted,
    marginTop: 2,
  },
  mapModal: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
  },
  mapFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  doneBtn: {
    backgroundColor: C.sage,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontFamily: F.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  paymentOptions: {
    gap: 8,
    marginTop: 4,
  },
  payOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8E2D8',
    backgroundColor: '#FAF8F5',
  },
  payOptionActive: {
    borderColor: C.sage,
    backgroundColor: '#EDF5EF',
  },
  payOptionTitle: {
    fontFamily: F.sans,
    fontSize: 13,
    color: C.ink,
    fontWeight: '600',
  },
  payOptionTitleActive: {
    color: C.sage,
  },
  payOptionSub: {
    fontFamily: F.sansRegular,
    fontSize: 11,
    color: C.ink2,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FDECEC',
    padding: 10,
    borderRadius: 10,
    marginTop: 12,
  },
  errorText: {
    fontFamily: F.sansRegular,
    fontSize: 12,
    color: C.danger,
    flex: 1,
  },
  confirmBtn: {
    backgroundColor: C.sage,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontFamily: F.sans,
    fontSize: 14,
    fontWeight: '600',
  },
});
