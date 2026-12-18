import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Feather } from '@expo/vector-icons';
import { C, F, R } from '../../components/lucent/theme';
import { ErrorState } from '../../components/lucent/ui';
import { RequireAuth } from '../../components/lucent/require-auth';
import { BottomSheetModal, KeyboardAwareScrollView } from '../../components/lucent/keyboard';
import { api } from '../../lib/api';
import { SavedAddress } from '../../lib/types';

function isValidNepaliPhone(value: string): boolean {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('977')) digits = digits.slice(3);
  return /^9[6-8]\d{8}$/.test(digits);
}

const EMPTY_FORM = {
  label: 'Home',
  fullName: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  postalCode: '',
  isDefault: false,
};

export default function AddressesRoute() {
  return (
    <RequireAuth next="/(app)/addresses">
      <AddressesScreen />
    </RequireAuth>
  );
}

function AddressesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [defaultName, setDefaultName] = useState('');
  const [defaultPhone, setDefaultPhone] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [addrRes, profRes] = await Promise.all([api.getAddresses(), api.getProfile()]);
    if (addrRes.data) {
      setAddresses(addrRes.data);
      setLoadError('');
    } else if (addrRes.error) {
      setLoadError(addrRes.error);
    }
    if (profRes.data) {
      setDefaultName(profRes.data.name || '');
      setDefaultPhone(profRes.data.phone || '');
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)/dashboard');
  };

  const openNew = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, fullName: defaultName, phone: defaultPhone });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (address: SavedAddress) => {
    setEditingId(address.id);
    setForm({
      label: address.label || 'Home',
      fullName: address.fullName,
      phone: address.phone,
      address: address.address,
      city: address.city,
      state: address.state ?? '',
      postalCode: address.postalCode ?? '',
      isDefault: address.isDefault,
    });
    setFormError('');
    setModalOpen(true);
  };

  const save = async () => {
    if (saving) return;
    setFormError('');
    if (!form.fullName.trim() || !form.address.trim() || !form.city.trim()) {
      setFormError('Recipient name, street address, and city are required.');
      return;
    }
    if (!isValidNepaliPhone(form.phone.trim())) {
      setFormError('Enter a valid Nepali mobile number (96/97/98XXXXXXXX).');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        label: form.label.trim() || 'Home',
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim() || null,
        postalCode: form.postalCode.trim() || null,
        isDefault: form.isDefault,
      };
      const res = editingId
        ? await api.updateAddress(editingId, payload)
        : await api.createAddress(payload);
      if (res.error) {
        setFormError(res.error);
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setModalOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const remove = (address: SavedAddress) => {
    Alert.alert('Delete address?', `${address.label}: ${address.address}, ${address.city}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusyId(address.id);
          const res = await api.deleteAddress(address.id);
          setBusyId(null);
          if (res.error) {
            Alert.alert('Could not delete address', res.error);
            return;
          }
          await load();
        },
      },
    ]);
  };

  const makeDefault = async (address: SavedAddress) => {
    setBusyId(address.id);
    const res = await api.updateAddress(address.id, { isDefault: true });
    setBusyId(null);
    if (res.error) {
      Alert.alert('Could not update default', res.error);
      return;
    }
    await load();
  };

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <Pressable onPress={goBack} hitSlop={10} style={s.backBtn} accessibilityLabel="Go back">
          <Feather name="arrow-left" size={20} color={C.ink} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.eyebrow}>ACCOUNT</Text>
          <Text style={s.title}>Saved Addresses</Text>
        </View>
        <Pressable style={s.addHeaderBtn} onPress={openNew} accessibilityLabel="Add address">
          <Feather name="plus" size={18} color="#FFFFFF" />
        </Pressable>
      </View>

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={C.sage} />
        </View>
      ) : loadError && addresses.length === 0 ? (
        <ErrorState
          style={{ flex: 1 }}
          title="Could not load addresses"
          message={loadError}
          onRetry={() => {
            setLoading(true);
            setLoadError('');
            void load();
          }}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 30 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
              tintColor={C.sage}
              colors={[C.sage]}
            />
          }
        >
          {loadError ? <Text style={s.errorText}>{loadError}</Text> : null}
          {addresses.length === 0 ? (
            <View style={s.empty}>
              <View style={s.emptyIcon}>
                <Feather name="map-pin" size={30} color={C.sage} />
              </View>
              <Text style={s.emptyTitle}>No saved addresses yet</Text>
              <Text style={s.emptySub}>
                Save delivery addresses for faster Cash on Delivery checkout.
              </Text>
              <Pressable style={s.emptyBtn} onPress={openNew}>
                <Feather name="plus" size={15} color="#FFFFFF" />
                <Text style={s.emptyBtnText}>Add your first address</Text>
              </Pressable>
            </View>
          ) : (
            addresses.map((addr) => (
              <View key={addr.id} style={s.card}>
                <View style={s.cardTop}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={s.label}>{addr.label || 'Address'}</Text>
                      {addr.isDefault && (
                        <View style={s.defaultBadge}>
                          <Text style={s.defaultBadgeText}>DEFAULT</Text>
                        </View>
                      )}
                    </View>
                    <Text style={s.name}>{addr.fullName}</Text>
                    <Text style={s.phone}>{addr.phone}</Text>
                  </View>
                  <View style={s.cardActions}>
                    <Pressable
                      style={s.iconBtn}
                      onPress={() => openEdit(addr)}
                      disabled={busyId === addr.id}
                      accessibilityLabel={`Edit ${addr.label} address`}
                    >
                      <Feather name="edit-2" size={15} color={C.sage} />
                    </Pressable>
                    <Pressable
                      style={s.iconBtn}
                      onPress={() => remove(addr)}
                      disabled={busyId === addr.id}
                      accessibilityLabel={`Delete ${addr.label} address`}
                    >
                      <Feather name="trash-2" size={15} color={C.danger} />
                    </Pressable>
                  </View>
                </View>
                <Text style={s.address}>{addr.address}</Text>
                <Text style={s.city}>
                  {[addr.city, addr.state, addr.postalCode].filter(Boolean).join(', ')}
                </Text>
                {!addr.isDefault && (
                  <Pressable
                    style={s.defaultBtn}
                    onPress={() => makeDefault(addr)}
                    disabled={busyId === addr.id}
                  >
                    <Feather name="check-circle" size={13} color={C.sage} />
                    <Text style={s.defaultBtnText}>Make default</Text>
                  </Pressable>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}

      <BottomSheetModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        contentStyle={s.modalCard}
      >
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>{editingId ? 'Edit Address' : 'Add Address'}</Text>
          <Pressable onPress={() => setModalOpen(false)} hitSlop={12} accessibilityLabel="Close form">
            <Feather name="x" size={20} color={C.ink} />
          </Pressable>
        </View>
        <KeyboardAwareScrollView showsVerticalScrollIndicator={false} style={{ flexShrink: 1 }}>
          <Text style={s.fieldLabel}>LABEL</Text>
          <TextInput
            style={s.input}
            value={form.label}
            onChangeText={(v) => setForm((p) => ({ ...p, label: v }))}
            placeholder="Home, Office..."
            placeholderTextColor="#9EA3AF"
          />
          <Text style={s.fieldLabel}>RECIPIENT FULL NAME *</Text>
          <TextInput
            style={s.input}
            value={form.fullName}
            onChangeText={(v) => setForm((p) => ({ ...p, fullName: v }))}
            placeholder="e.g. Aarav Shrestha"
            placeholderTextColor="#9EA3AF"
          />
          <Text style={s.fieldLabel}>PHONE *</Text>
          <TextInput
            style={s.input}
            value={form.phone}
            onChangeText={(v) => setForm((p) => ({ ...p, phone: v }))}
            placeholder="98XXXXXXXX"
            placeholderTextColor="#9EA3AF"
            keyboardType="phone-pad"
          />
          <Text style={s.fieldLabel}>STREET ADDRESS & LANDMARK *</Text>
          <TextInput
            style={[s.input, s.textArea]}
            multiline
            value={form.address}
            onChangeText={(v) => setForm((p) => ({ ...p, address: v }))}
            placeholder="Ward, street, landmark..."
            placeholderTextColor="#9EA3AF"
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={s.fieldLabel}>CITY *</Text>
              <TextInput
                style={s.input}
                value={form.city}
                onChangeText={(v) => setForm((p) => ({ ...p, city: v }))}
                placeholder="Kathmandu"
                placeholderTextColor="#9EA3AF"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.fieldLabel}>PROVINCE</Text>
              <TextInput
                style={s.input}
                value={form.state}
                onChangeText={(v) => setForm((p) => ({ ...p, state: v }))}
                placeholder="Bagmati"
                placeholderTextColor="#9EA3AF"
              />
            </View>
          </View>
          <Text style={s.fieldLabel}>POSTAL CODE</Text>
          <TextInput
            style={s.input}
            value={form.postalCode}
            onChangeText={(v) => setForm((p) => ({ ...p, postalCode: v }))}
            placeholder="44600"
            placeholderTextColor="#9EA3AF"
            keyboardType="number-pad"
          />
          <View style={s.switchRow}>
            <Text style={s.switchLabel}>Set as default delivery address</Text>
            <Switch
              value={form.isDefault}
              onValueChange={(v) => setForm((p) => ({ ...p, isDefault: v }))}
              trackColor={{ false: '#E5E0D8', true: C.sageLt }}
              thumbColor={form.isDefault ? C.sage : '#FFFFFF'}
            />
          </View>
          {formError ? (
            <View style={s.formErrorBox}>
              <Feather name="alert-circle" size={15} color={C.danger} />
              <Text style={s.formErrorText}>{formError}</Text>
            </View>
          ) : null}
          <Pressable
            style={[s.saveBtn, saving && { opacity: 0.7 }]}
            onPress={save}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={s.saveBtnText}>{editingId ? 'Save Changes' : 'Add Address'}</Text>
            )}
          </Pressable>
        </KeyboardAwareScrollView>
      </BottomSheetModal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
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
  addHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { fontFamily: F.sansRegular, fontSize: 12.5, color: C.danger, marginBottom: 10 },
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
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: C.sage,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: R.pill,
  },
  emptyBtnText: { fontFamily: F.sans, fontSize: 13.5, color: '#FFFFFF', fontWeight: '600' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start' },
  label: { fontFamily: F.mono, fontSize: 10.5, letterSpacing: 1.2, color: C.sage, fontWeight: '700' },
  defaultBadge: {
    backgroundColor: '#EDF5EF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: R.pill,
  },
  defaultBadgeText: { fontFamily: F.mono, fontSize: 8.5, color: C.sage, fontWeight: '700' },
  name: { fontFamily: F.sans, fontSize: 15, fontWeight: '700', color: C.ink, marginTop: 6 },
  phone: { fontFamily: F.sansRegular, fontSize: 12.5, color: C.ink2, marginTop: 2 },
  address: { fontFamily: F.sansRegular, fontSize: 13, color: C.ink, marginTop: 10, lineHeight: 19 },
  city: { fontFamily: F.sansRegular, fontSize: 12, color: C.ink2, marginTop: 3 },
  cardActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F8F6F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  defaultBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 12,
    backgroundColor: '#EDF5EF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: R.pill,
  },
  defaultBtnText: { fontFamily: F.sans, fontSize: 12, color: C.sage, fontWeight: '600' },
  modalCard: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 24, maxHeight: '88%' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: { fontFamily: F.serifBold, fontSize: 22, color: C.ink },
  fieldLabel: {
    fontFamily: F.mono,
    fontSize: 9.5,
    letterSpacing: 1.4,
    color: C.muted,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 5,
  },
  input: {
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 12,
    height: 46,
    paddingHorizontal: 12,
    fontFamily: F.sansRegular,
    fontSize: 13.5,
    color: C.ink,
  },
  textArea: { height: 78, paddingTop: 10, textAlignVertical: 'top' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingVertical: 4,
  },
  switchLabel: { fontFamily: F.sans, fontSize: 13, color: C.ink, fontWeight: '500' },
  formErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FDECEC',
    padding: 11,
    borderRadius: 12,
    marginTop: 12,
  },
  formErrorText: { flex: 1, fontFamily: F.sansRegular, fontSize: 12.5, color: C.danger },
  saveBtn: {
    backgroundColor: C.sage,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  saveBtnText: { fontFamily: F.sans, fontSize: 14, color: '#FFFFFF', fontWeight: '600' },
});
