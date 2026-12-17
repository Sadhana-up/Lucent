import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Feather } from '@expo/vector-icons';
import { C, F, R } from '../../components/lucent/theme';
import { ErrorState } from '../../components/lucent/ui';
import { RequireAuth } from '../../components/lucent/require-auth';
import { BottomSheetModal, KeyboardAwareScrollView } from '../../components/lucent/keyboard';
import { api, formatCurrency, resolveImageUrl } from '../../lib/api';
import { useCart } from '../../lib/cart-context';
import { Product, Routine, RoutineStep, TimeOfDay } from '../../lib/types';

const TIME_ICONS: Record<TimeOfDay, 'sun' | 'moon'> = { MORNING: 'sun', EVENING: 'moon' };

const todayKey = () => new Date().toISOString().slice(0, 10);

/** Consecutive checked days ending today (matches the web routine page). */
function streakFromDays(days: string[]): number {
  const set = new Set(days);
  let cursor = new Date();
  if (!set.has(todayKey())) {
    cursor = new Date(cursor.getTime() - 86_400_000);
  }
  let streak = 0;
  while (set.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor = new Date(cursor.getTime() - 86_400_000);
  }
  return streak;
}

type RoutineIssue = { level: 'warning' | 'info'; message: string };

/** Ingredient-conflict checks mirroring the web routine builder. */
function auditRoutine(steps: RoutineStep[], skinType?: string | null): RoutineIssue[] {
  if (steps.length === 0) return [];
  const textFor = (s: RoutineStep) =>
    `${s.titleSnapshot ?? ''} ${s.product?.title ?? ''} ${s.product?.ingredients ?? ''}`.toLowerCase();
  const hasAny = (text: string, terms: string[]) => terms.some((t) => text.includes(t));
  const acids = ['aha', 'bha', 'glycolic', 'lactic', 'salicylic'];
  const retinoids = ['retinol', 'retinal', 'tretinoin'];
  const vitaminC = ['ascorbic acid', 'vitamin c'];
  const issues: RoutineIssue[] = [];
  const retinolSteps = steps.filter((s) => hasAny(textFor(s), retinoids));
  const acidSteps = steps.filter((s) => hasAny(textFor(s), acids));
  const vitCSteps = steps.filter((s) => hasAny(textFor(s), vitaminC));
  if (retinolSteps.length && acidSteps.length) {
    issues.push({
      level: 'warning',
      message: 'Retinoids with AHA/BHA exfoliants can irritate the skin barrier. Alternate nights instead.',
    });
  }
  if (vitCSteps.length && acidSteps.length) {
    issues.push({
      level: 'warning',
      message: 'Vitamin C with strong acids may sting and destabilise both actives. Separate their use.',
    });
  }
  if (retinolSteps.some((s) => s.timeOfDay === 'MORNING')) {
    issues.push({
      level: 'warning',
      message: 'Retinoids degrade in sunlight. Move those steps to your evening routine.',
    });
  }
  const morningSun = steps.some(
    (s) => s.timeOfDay === 'MORNING' && hasAny(textFor(s), ['spf', 'sunscreen', 'zinc oxide'])
  );
  if (!morningSun) {
    issues.push({
      level: 'info',
      message: 'No sunscreen in your morning routine. UV protection is recommended with active ingredients.',
    });
  }
  const skin = (skinType ?? '').trim().toLowerCase();
  if (skin && skin !== 'all' && skin !== 'unknown') {
    const mismatch = steps.some((s) => {
      const value = (s.product?.skinType ?? '').toLowerCase();
      return value && !value.includes(skin) && !value.includes('all');
    });
    if (mismatch) {
      issues.push({
        level: 'info',
        message: `Some steps are not labelled for ${skin} skin. Check them against your skin profile.`,
      });
    }
  }
  return issues;
}

function ProgressRing({ progress, total }: { progress: number; total: number }) {
  const pct = total > 0 ? Math.round((progress / total) * 100) : 0;
  return (
    <View style={pr.wrap}>
      <Text style={pr.pct}>{pct}%</Text>
      <Text style={pr.sub}>{progress}/{total}</Text>
    </View>
  );
}
const pr = StyleSheet.create({
  wrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EDF5EF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: C.sage,
  },
  pct: { fontFamily: F.sans, fontSize: 16, color: C.sage, fontWeight: '700' },
  sub: { fontFamily: F.mono, fontSize: 9, color: C.ink2 },
});

export default function RoutineRoute() {
  return (
    <RequireAuth next="/(app)/routine">
      <RoutineScreen />
    </RequireAuth>
  );
}

function RoutineScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addToCart: addProductToCart } = useCart();

  const [routines, setRoutines] = useState<Routine[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Modals
  const [createModal, setCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [editRoutineModal, setEditRoutineModal] = useState(false);
  const [editRoutineName, setEditRoutineName] = useState('');
  const [editRoutineDescription, setEditRoutineDescription] = useState('');
  const [addStepModal, setAddStepModal] = useState(false);
  const [addTimeOfDay, setAddTimeOfDay] = useState<TimeOfDay>('MORNING');
  const [productSearch, setProductSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [stepNotes, setStepNotes] = useState('');
  const [stepEditModal, setStepEditModal] = useState(false);
  const [editingStep, setEditingStep] = useState<RoutineStep | null>(null);
  const [stepEditNotes, setStepEditNotes] = useState('');
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);

  const loadRoutines = useCallback(async () => {
    const res = await api.getRoutines();
    if (res.data) {
      setRoutines(res.data);
      const active = res.data.filter((r) => !r.isArchived);
      setActiveId((current) =>
        current && active.some((r) => r.id === current) ? current : active[0]?.id ?? null,
      );
      setLoadError('');
    } else if (res.error) {
      setLoadError(res.error);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    loadRoutines();
  }, [loadRoutines]);

  const activeRoutines = useMemo(() => routines.filter((r) => !r.isArchived), [routines]);
  const archivedRoutines = useMemo(() => routines.filter((r) => r.isArchived), [routines]);
  const activeRoutine = useMemo(
    () => activeRoutines.find((r) => r.id === activeId) ?? activeRoutines[0] ?? null,
    [activeRoutines, activeId],
  );

  // Suggested products for the current routine (profile-ranked by the API).
  useEffect(() => {
    if (!activeRoutine?.id) {
      setSuggestions([]);
      return;
    }
    let alive = true;
    setSuggestionsLoading(true);
    api
      .getRoutineSuggestions(activeRoutine.id)
      .then((res) => {
        if (alive) setSuggestions(res.data ?? []);
      })
      .finally(() => {
        if (alive) setSuggestionsLoading(false);
      });
    return () => {
      alive = false;
    };
    // Refresh when step count changes so used products drop out.
  }, [activeRoutine?.id, activeRoutine?.steps.length]);

  const replaceRoutine = (updated: Routine | null) => {
    if (!updated) return;
    setRoutines((prev) => {
      const exists = prev.some((r) => r.id === updated.id);
      return exists ? prev.map((r) => (r.id === updated.id ? updated : r)) : [updated, ...prev];
    });
  };

  const handleCreateRoutine = async (useTemplate = false) => {
    if (!newName.trim() && !useTemplate) return;
    setActionLoading(true);
    const res = await api.createRoutine({
      name: useTemplate ? newName.trim() || 'My Daily Routine' : newName.trim(),
      description: newDescription.trim() || undefined,
      template: useTemplate,
    });
    if (res.data) {
      replaceRoutine(res.data);
      setActiveId(res.data.id);
      setCreateModal(false);
      setNewName('');
      setNewDescription('');
    } else {
      Alert.alert('Could not create routine', res.error || 'Please try again.');
    }
    setActionLoading(false);
  };

  const openEditRoutine = () => {
    if (!activeRoutine) return;
    setEditRoutineName(activeRoutine.name);
    setEditRoutineDescription(activeRoutine.description || '');
    setEditRoutineModal(true);
  };

  const handleUpdateRoutine = async () => {
    if (!activeRoutine || actionLoading) return;
    if (!editRoutineName.trim()) {
      Alert.alert('Name required', 'Give your routine a name.');
      return;
    }
    setActionLoading(true);
    const res = await api.updateRoutine(activeRoutine.id, {
      name: editRoutineName.trim(),
      description: editRoutineDescription.trim(),
    });
    setActionLoading(false);
    if (res.data) {
      replaceRoutine(res.data);
      setEditRoutineModal(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else {
      Alert.alert('Could not update routine', res.error || 'Please try again.');
    }
  };

  const handleArchiveRoutine = () => {
    if (!activeRoutine || actionLoading) return;
    Alert.alert('Archive Routine', `Move “${activeRoutine.name}” to your archive?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Archive',
        onPress: async () => {
          setActionLoading(true);
          const res = await api.updateRoutine(activeRoutine.id, { isArchived: true });
          setActionLoading(false);
          if (res.data) {
            replaceRoutine(res.data);
            const nextActive = routines.find((r) => !r.isArchived && r.id !== activeRoutine.id);
            setActiveId(nextActive?.id ?? null);
            setEditRoutineModal(false);
          } else {
            Alert.alert('Could not archive routine', res.error || 'Please try again.');
          }
        },
      },
    ]);
  };

  const handleDeleteRoutine = () => {
    if (!activeRoutine || actionLoading) return;
    Alert.alert('Delete Routine', `Permanently delete “${activeRoutine.name}”?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setActionLoading(true);
          const targetId = activeRoutine.id;
          const res = await api.deleteRoutine(targetId);
          setActionLoading(false);
          if (res.error) {
            Alert.alert('Could not delete routine', res.error);
            return;
          }
          setRoutines((prev) => prev.filter((r) => r.id !== targetId));
          const nextActive = routines.find((r) => !r.isArchived && r.id !== targetId);
          setActiveId(nextActive?.id ?? null);
          setEditRoutineModal(false);
        },
      },
    ]);
  };

  const handleRestoreRoutine = async (routine: Routine) => {
    if (actionLoading) return;
    setActionLoading(true);
    const res = await api.updateRoutine(routine.id, { isArchived: false });
    setActionLoading(false);
    if (res.data) {
      replaceRoutine(res.data);
      setActiveId(res.data.id);
    } else {
      Alert.alert('Could not restore routine', res.error || 'Please try again.');
    }
  };

  const handleDeleteArchivedRoutine = (routine: Routine) => {
    Alert.alert('Delete Routine', `Permanently delete “${routine.name}”?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await api.deleteRoutine(routine.id);
          if (res.error) {
            Alert.alert('Could not delete routine', res.error);
            return;
          }
          setRoutines((prev) => prev.filter((r) => r.id !== routine.id));
        },
      },
    ]);
  };

  /** Persist sequential 1..N stepOrder values for both periods. */
  const normalizeStepOrders = async (routine: Routine): Promise<Routine | null> => {
    const updates: { id: string; stepOrder: number; timeOfDay: TimeOfDay }[] = [];
    for (const period of ['MORNING', 'EVENING'] as TimeOfDay[]) {
      routine.steps
        .filter((s) => s.timeOfDay === period)
        .sort((a, b) => a.stepOrder - b.stepOrder)
        .forEach((s, index) => {
          updates.push({ id: s.id, stepOrder: index + 1, timeOfDay: period });
        });
    }
    if (updates.length === 0) return routine;
    const res = await api.reorderRoutineSteps(routine.id, updates);
    return res.data ?? null;
  };

  const handleMoveStep = async (step: RoutineStep, direction: -1 | 1) => {
    if (!activeRoutine || actionLoading) return;
    const list = activeRoutine.steps
      .filter((s) => s.timeOfDay === step.timeOfDay)
      .sort((a, b) => a.stepOrder - b.stepOrder);
    const idx = list.findIndex((s) => s.id === step.id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return;
    [list[idx], list[swapIdx]] = [list[swapIdx], list[idx]];
    setActionLoading(true);
    const updates = list.map((s, order) => ({
      id: s.id,
      stepOrder: order + 1,
      timeOfDay: s.timeOfDay,
    }));
    const res = await api.reorderRoutineSteps(activeRoutine.id, updates);
    setActionLoading(false);
    if (res.data) replaceRoutine(res.data);
    else Alert.alert('Could not reorder steps', res.error || 'Please try again.');
  };

  const handleMoveStepPeriod = async (step: RoutineStep) => {
    if (!activeRoutine || actionLoading) return;
    setActionLoading(true);
    const target: TimeOfDay = step.timeOfDay === 'MORNING' ? 'EVENING' : 'MORNING';
    const res = await api.updateRoutineStep(activeRoutine.id, step.id, { timeOfDay: target });
    if (!res.data) {
      setActionLoading(false);
      Alert.alert('Could not move step', res.error || 'Please try again.');
      return;
    }
    const swapped: Routine = {
      ...res.data,
      steps: res.data.steps.map((s) =>
        s.id === step.id ? { ...s, timeOfDay: target } : s
      ),
    };
    const normalized = (await normalizeStepOrders(swapped)) ?? swapped;
    setActionLoading(false);
    replaceRoutine(normalized);
  };

  const openEditStep = (step: RoutineStep) => {
    setEditingStep(step);
    setStepEditNotes(step.notes || '');
    setStepEditModal(true);
  };

  const handleSaveStepNotes = async () => {
    if (!activeRoutine || !editingStep || actionLoading) return;
    setActionLoading(true);
    const res = await api.updateRoutineStep(activeRoutine.id, editingStep.id, {
      notes: stepEditNotes.trim(),
    });
    setActionLoading(false);
    if (res.data) {
      replaceRoutine(res.data);
      setStepEditModal(false);
      setEditingStep(null);
    } else {
      Alert.alert('Could not update notes', res.error || 'Please try again.');
    }
  };

  const handleSuggestionAdd = async (product: Product, timeOfDay: TimeOfDay) => {
    if (!activeRoutine || actionLoading) return;
    setActionLoading(true);
    const previousCount = activeRoutine.steps.length;
    const res = await api.addRoutineStep(activeRoutine.id, {
      productId: product.id,
      timeOfDay,
    });
    setActionLoading(false);
    if (res.data && res.data.steps.length > previousCount) {
      replaceRoutine(res.data);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else if (res.data) {
      Alert.alert('Not added', 'This product is already in your routine or is unavailable.');
    } else {
      Alert.alert('Could not add step', res.error || 'Please try again.');
    }
  };

  const handleCompleteStep = async (step: RoutineStep) => {
    if (!activeRoutine) return;
    const routineId = activeRoutine.id;
    const wasDone = step.completedToday;
    const day = todayKey();

    // Optimistic toggle keeps the ring and streak instant.
    replaceRoutine({
      ...activeRoutine,
      steps: activeRoutine.steps.map((s) =>
        s.id === step.id ? { ...s, completedToday: !wasDone } : s,
      ),
      completions: wasDone
        ? (activeRoutine.completions ?? []).filter((c) => !(c.stepId === step.id && c.day === day))
        : [...(activeRoutine.completions ?? []), { stepId: step.id, day }],
    });

    if (!wasDone) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    const res = await api.completeRoutineStep(routineId, step.id);
    if (res.error) {
      replaceRoutine(activeRoutine); // revert
      Alert.alert('Could not update progress', res.error);
    } else {
      // Re-sync so the streak/history match the server exactly.
      const full = await api.getRoutine(routineId);
      if (full.data) replaceRoutine(full.data);
    }
  };

  const handleDeleteStep = (stepId: string) => {
    if (!activeRoutine) return;
    Alert.alert('Remove Step', 'Remove this step from your routine?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setActionLoading(true);
          const res = await api.deleteRoutineStep(activeRoutine.id, stepId);
          if (res.data) replaceRoutine(res.data);
          else Alert.alert('Could not remove step', res.error || 'Please try again.');
          setActionLoading(false);
        },
      },
    ]);
  };

  const handleSearchProducts = async (q: string) => {
    setProductSearch(q);
    if (q.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setSearchLoading(true);
    const res = await api.getProducts({ search: q.trim(), limit: 20 });
    const used = new Set(activeRoutine?.steps.map((s) => s.productId) ?? []);
    setSearchResults((res.data || []).filter((p) => !used.has(p.id)));
    setSearchLoading(false);
  };

  const handleAddStep = async (product: Product) => {
    if (!activeRoutine) return;
    setActionLoading(true);
    const previousCount = activeRoutine.steps.length;
    const res = await api.addRoutineStep(activeRoutine.id, {
      productId: product.id,
      timeOfDay: addTimeOfDay,
      notes: stepNotes.trim() || undefined,
    });
    if (res.data && res.data.steps.length > previousCount) {
      replaceRoutine(res.data);
      setAddStepModal(false);
      setProductSearch('');
      setSearchResults([]);
      setStepNotes('');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else if (res.data) {
      setAddStepModal(false);
      replaceRoutine(res.data);
      Alert.alert('Not added', 'This product is already in your routine or is currently unavailable.');
    } else {
      Alert.alert('Could not add step', res.error || 'Please try again.');
    }
    setActionLoading(false);
  };

  const handleAddAllToCart = async () => {
    const steps = activeRoutine?.steps ?? [];
    const available = steps.filter((step) => step.product && (step.product.stock ?? 0) > 0);
    if (available.length === 0) {
      Alert.alert('Nothing to add', 'None of your routine products are currently in stock.');
      return;
    }
    setActionLoading(true);
    for (const step of available) {
      addProductToCart(step.product!, 1);
    }
    setActionLoading(false);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Alert.alert(
      'Added to Cart',
      `${available.length} routine product${available.length === 1 ? '' : 's'} added to your cart.`,
    );
  };

  const openAddStep = (time: TimeOfDay) => {
    setAddTimeOfDay(time);
    setAddStepModal(true);
  };

  const morningSteps = (activeRoutine?.steps ?? [])
    .filter((s) => s.timeOfDay === 'MORNING')
    .sort((a, b) => a.stepOrder - b.stepOrder);
  const eveningSteps = (activeRoutine?.steps ?? [])
    .filter((s) => s.timeOfDay === 'EVENING')
    .sort((a, b) => a.stepOrder - b.stepOrder);
  const progressToday = (activeRoutine?.steps ?? []).filter((s) => s.completedToday).length;
  const totalToday = activeRoutine?.steps.length ?? 0;
  const streak = useMemo(
    () =>
      streakFromDays([
        ...new Set((activeRoutine?.completions ?? []).map((c) => String(c.day).slice(0, 10))),
      ]),
    [activeRoutine?.completions],
  );
  const routineIssues = useMemo(
    () => auditRoutine(activeRoutine?.steps ?? [], activeRoutine?.skinType),
    [activeRoutine]
  );

  if (loading) {
    return (
      <View style={[s.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={C.sage} />
      </View>
    );
  }

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={s.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(app)/(tabs)/dashboard'))}
          hitSlop={10}
          style={s.backBtn}
        >
          <Feather name="arrow-left" size={20} color={C.ink} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.eyebrow}>SKIN RITUAL</Text>
          <Text style={s.title}>Daily Routine</Text>
        </View>
        {activeRoutine && (
          <Pressable
            style={[s.headerIconBtn, { marginRight: 8 }]}
            onPress={openEditRoutine}
            accessibilityLabel="Edit routine"
            hitSlop={6}
          >
            <Feather name="edit-2" size={16} color={C.ink2} />
          </Pressable>
        )}
        <Pressable style={s.addBtn} onPress={() => setCreateModal(true)} accessibilityLabel="New routine">
          <Feather name="plus" size={18} color="#fff" />
        </Pressable>
      </View>

      {/* Routine switcher */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.routineTabsBar}
        contentContainerStyle={s.routineTabs}
      >
        {activeRoutines.map((r) => (
          <Pressable
            key={r.id}
            style={[s.routineTab, activeRoutine?.id === r.id && s.routineTabActive]}
            onPress={() => setActiveId(r.id)}
            hitSlop={{ top: 6, bottom: 6, left: 3, right: 3 }}
          >
            <Text
              style={[s.routineTabText, activeRoutine?.id === r.id && s.routineTabTextActive]}
              numberOfLines={1}
            >
              {r.name}
            </Text>
          </Pressable>
        ))}
        <Pressable style={s.routineNewTab} onPress={() => setCreateModal(true)} hitSlop={6}>
          <Feather name="plus" size={13} color={C.sage} />
          <Text style={s.routineNewTabText}>New</Text>
        </Pressable>
      </ScrollView>

      {loadError && activeRoutines.length === 0 && archivedRoutines.length === 0 ? (
        <ErrorState
          style={{ flex: 1 }}
          title="Could not load your routines"
          message={loadError}
          onRetry={() => {
            setLoading(true);
            setLoadError('');
            void loadRoutines();
          }}
        />
      ) : !activeRoutine ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        >
        <View style={s.empty}>
          <View style={s.emptyIconBox}>
            <Feather name="sunrise" size={36} color={C.sage} />
          </View>
          <Text style={s.emptyTitle}>No Routine Yet</Text>
          <Text style={s.emptySub}>
            Build a morning and evening skincare routine from your favourite formulations.
          </Text>
          <Pressable
            style={[s.createBtn, actionLoading && { opacity: 0.6 }]}
            disabled={actionLoading}
            onPress={() => handleCreateRoutine(true)}
          >
            <Feather name="zap" size={16} color="#fff" />
            <Text style={s.createBtnText}>Build it for me</Text>
          </Pressable>
          <Pressable style={s.createBtnOutline} onPress={() => setCreateModal(true)}>
            <Text style={s.createBtnOutlineText}>Start from scratch</Text>
          </Pressable>
        </View>
        {archivedRoutines.length > 0 && (
          <View style={s.archivedSection}>
            <Text style={s.inputLabel}>ARCHIVED ROUTINES</Text>
            {archivedRoutines.map((r) => (
              <View key={r.id} style={s.archivedRow}>
                <Text style={s.archivedName} numberOfLines={1}>{r.name}</Text>
                <Pressable style={s.archivedBtn} onPress={() => void handleRestoreRoutine(r)}>
                  <Text style={s.archivedBtnText}>Restore</Text>
                </Pressable>
                <Pressable style={s.archivedBtn} onPress={() => handleDeleteArchivedRoutine(r)}>
                  <Feather name="trash-2" size={14} color={C.danger} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
        </ScrollView>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[s.scrollContent, { paddingBottom: insets.bottom + 24 }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadRoutines();
              }}
              tintColor={C.sage}
              colors={[C.sage]}
            />
          }
        >
          {/* Progress card */}
          <View style={s.progressCard}>
            <View style={{ flex: 1 }}>
              <Text style={s.progressTitle}>{activeRoutine.name}</Text>
              <Text style={s.progressSub}>
                {totalToday > 0 && progressToday === totalToday
                  ? '🎉 All done for today!'
                  : totalToday === 0
                    ? 'Add your first step to get started'
                    : `${totalToday - progressToday} step${totalToday - progressToday === 1 ? '' : 's'} remaining today`}
              </Text>
              {streak > 0 && (
                <View style={s.streakPill}>
                  <Feather name="zap" size={12} color="#E59819" />
                  <Text style={s.streakText}>{streak}-day streak</Text>
                </View>
              )}
            </View>
            <ProgressRing progress={progressToday} total={totalToday} />
          </View>

          {routineIssues.length > 0 && (
            <View style={s.auditCard}>
              <View style={s.auditHeader}>
                <Feather name="alert-triangle" size={14} color="#B45309" />
                <Text style={s.auditTitle}>Routine check</Text>
              </View>
              {routineIssues.map((issue, i) => (
                <Text key={i} style={s.auditText}>
                  • {issue.message}
                </Text>
              ))}
            </View>
          )}

          {/* Morning Steps */}
          <View style={s.periodSection}>
            <View style={s.periodHeader}>
              <Feather name="sun" size={16} color="#E59819" />
              <Text style={s.periodTitle}>Morning Ritual</Text>
              <Text style={s.periodCount}>{morningSteps.length}</Text>
              <Pressable
                style={s.addStepBtn}
                onPress={() => openAddStep('MORNING')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Add morning step"
              >
                <Feather name="plus" size={14} color={C.sage} />
              </Pressable>
            </View>
            {morningSteps.length === 0 ? (
              <Text style={s.noStepsText}>No morning steps yet. Add a cleanser or moisturiser.</Text>
            ) : (
              morningSteps.map((step, idx) => (
                <StepCard
                  key={step.id}
                  step={step}
                  index={idx + 1}
                  onComplete={() => handleCompleteStep(step)}
                  onDelete={() => handleDeleteStep(step.id)}
                  onEditNotes={() => openEditStep(step)}
                  onMoveUp={() => void handleMoveStep(step, -1)}
                  onMoveDown={() => void handleMoveStep(step, 1)}
                  canMoveUp={idx > 0}
                  canMoveDown={idx < morningSteps.length - 1}
                  onMovePeriod={() => void handleMoveStepPeriod(step)}
                  onPress={() => {
                    if (step.product?.slug) {
                      router.push({ pathname: '/(app)/product/[slug]', params: { slug: step.product.slug } });
                    }
                  }}
                />
              ))
            )}
          </View>

          {/* Evening Steps */}
          <View style={s.periodSection}>
            <View style={s.periodHeader}>
              <Feather name="moon" size={16} color="#7C6D9E" />
              <Text style={s.periodTitle}>Evening Ritual</Text>
              <Text style={s.periodCount}>{eveningSteps.length}</Text>
              <Pressable
                style={s.addStepBtn}
                onPress={() => openAddStep('EVENING')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Add evening step"
              >
                <Feather name="plus" size={14} color={C.sage} />
              </Pressable>
            </View>
            {eveningSteps.length === 0 ? (
              <Text style={s.noStepsText}>No evening steps yet. Add a serum or night cream.</Text>
            ) : (
              eveningSteps.map((step, idx) => (
                <StepCard
                  key={step.id}
                  step={step}
                  index={idx + 1}
                  onComplete={() => handleCompleteStep(step)}
                  onDelete={() => handleDeleteStep(step.id)}
                  onEditNotes={() => openEditStep(step)}
                  onMoveUp={() => void handleMoveStep(step, -1)}
                  onMoveDown={() => void handleMoveStep(step, 1)}
                  canMoveUp={idx > 0}
                  canMoveDown={idx < eveningSteps.length - 1}
                  onMovePeriod={() => void handleMoveStepPeriod(step)}
                  onPress={() => {
                    if (step.product?.slug) {
                      router.push({ pathname: '/(app)/product/[slug]', params: { slug: step.product.slug } });
                    }
                  }}
                />
              ))
            )}
          </View>

          {/* Profile-ranked product suggestions */}
          <View style={s.suggestionsSection}>
            <View style={s.suggestionsHeader}>
              <Feather name="star" size={15} color={C.sage} />
              <Text style={s.suggestionsTitle}>Suggested for your ritual</Text>
              {suggestionsLoading && <ActivityIndicator size="small" color={C.sage} />}
            </View>
            {suggestions.filter(
              (p) => !activeRoutine.steps.some((step) => step.productId === p.id)
            ).length === 0 && !suggestionsLoading ? (
              <Text style={s.noStepsText}>
                You have added all matching suggestions to this routine.
              </Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingBottom: 4 }}
              >
                {suggestions
                  .filter((p) => !activeRoutine.steps.some((step) => step.productId === p.id))
                  .slice(0, 8)
                  .map((p) => {
                    const img = p.images?.[0]?.url;
                    return (
                      <View key={p.id} style={s.suggestionCard}>
                        {img ? (
                          <Image source={{ uri: resolveImageUrl(img) }} style={s.suggestionImg} />
                        ) : (
                          <View style={[s.suggestionImg, { alignItems: 'center', justifyContent: 'center' }]}>
                            <Feather name="droplet" size={18} color={C.sage} />
                          </View>
                        )}
                        <Text style={s.suggestionTitle} numberOfLines={2}>{p.title}</Text>
                        <Text style={s.suggestionPrice}>
                          {formatCurrency(p.discountPrice && p.discountPrice > 0 ? p.discountPrice : p.price)}
                        </Text>
                        <View style={s.suggestionActions}>
                          <Pressable
                            style={s.suggestionAddBtn}
                            disabled={actionLoading}
                            onPress={() => void handleSuggestionAdd(p, 'MORNING')}
                            accessibilityLabel={`Add ${p.title} to morning routine`}
                          >
                            <Feather name="sun" size={11} color={C.sage} />
                            <Text style={s.suggestionAddText}>AM</Text>
                          </Pressable>
                          <Pressable
                            style={s.suggestionAddBtn}
                            disabled={actionLoading}
                            onPress={() => void handleSuggestionAdd(p, 'EVENING')}
                            accessibilityLabel={`Add ${p.title} to evening routine`}
                          >
                            <Feather name="moon" size={11} color="#7C6D9E" />
                            <Text style={s.suggestionAddText}>PM</Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
              </ScrollView>
            )}
          </View>

          {/* Add all to cart */}
          {totalToday > 0 && (
            <Pressable
              style={[s.addAllBtn, actionLoading && { opacity: 0.7 }]}
              disabled={actionLoading}
              onPress={handleAddAllToCart}
            >
              <Feather name="shopping-bag" size={16} color={C.sage} />
              <Text style={s.addAllBtnText}>Add All Products to Cart</Text>
            </Pressable>
          )}

          {/* Archived routines */}
          {archivedRoutines.length > 0 && (
            <View style={s.archivedSection}>
              <Text style={s.inputLabel}>ARCHIVED ROUTINES</Text>
              {archivedRoutines.map((r) => (
                <View key={r.id} style={s.archivedRow}>
                  <Text style={s.archivedName} numberOfLines={1}>{r.name}</Text>
                  <Pressable style={s.archivedBtn} onPress={() => void handleRestoreRoutine(r)}>
                    <Text style={s.archivedBtnText}>Restore</Text>
                  </Pressable>
                  <Pressable style={s.archivedBtn} onPress={() => handleDeleteArchivedRoutine(r)}>
                    <Feather name="trash-2" size={14} color={C.danger} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* Create Routine Modal */}
      <BottomSheetModal
        visible={createModal}
        onClose={() => setCreateModal(false)}
        contentStyle={s.modalCard}
      >
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>New Routine</Text>
          <Pressable onPress={() => setCreateModal(false)} hitSlop={10}>
            <Feather name="x" size={20} color={C.ink} />
          </Pressable>
        </View>
        <KeyboardAwareScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
          <Text style={s.inputLabel}>ROUTINE NAME</Text>
          <TextInput
            style={s.textInput}
            placeholder="e.g. My Acne-Clear Routine"
            placeholderTextColor="#9EA3AF"
            value={newName}
            onChangeText={setNewName}
            returnKeyType="next"
          />
          <Text style={s.inputLabel}>DESCRIPTION (OPTIONAL)</Text>
          <TextInput
            style={[s.textInput, { height: 70, paddingTop: 10, textAlignVertical: 'top' }]}
            placeholder="Goals, frequency, or notes for this ritual..."
            placeholderTextColor="#9EA3AF"
            value={newDescription}
            onChangeText={setNewDescription}
            multiline
          />
          <Pressable
            style={[s.submitBtn, (!newName.trim() || actionLoading) && { opacity: 0.5 }]}
            disabled={!newName.trim() || actionLoading}
            onPress={() => handleCreateRoutine(false)}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={s.submitBtnText}>Create Routine</Text>
            )}
          </Pressable>
          <Pressable
            style={s.templateBtn}
            disabled={actionLoading}
            onPress={() => handleCreateRoutine(true)}
          >
            <Feather name="zap" size={14} color={C.sage} />
            <Text style={s.templateBtnText}>Use Smart Template Instead</Text>
          </Pressable>
        </KeyboardAwareScrollView>
      </BottomSheetModal>

      {/* Edit Routine Modal */}
      <BottomSheetModal
        visible={editRoutineModal}
        onClose={() => setEditRoutineModal(false)}
        contentStyle={s.modalCard}
      >
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>Edit Routine</Text>
          <Pressable onPress={() => setEditRoutineModal(false)} hitSlop={10}>
            <Feather name="x" size={20} color={C.ink} />
          </Pressable>
        </View>
        <KeyboardAwareScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
          {!!loadError && <Text style={s.modalError}>{loadError}</Text>}
          <Text style={s.inputLabel}>ROUTINE NAME</Text>
          <TextInput
            style={s.textInput}
            value={editRoutineName}
            onChangeText={setEditRoutineName}
            placeholder="Routine name"
            placeholderTextColor="#9EA3AF"
          />
          <Text style={s.inputLabel}>DESCRIPTION (OPTIONAL)</Text>
          <TextInput
            style={[s.textInput, { height: 76, paddingTop: 10, textAlignVertical: 'top' }]}
            value={editRoutineDescription}
            onChangeText={setEditRoutineDescription}
            placeholder="Goals, frequency, or notes..."
            placeholderTextColor="#9EA3AF"
            multiline
          />
          <Pressable
            style={[s.submitBtn, actionLoading && { opacity: 0.6 }]}
            disabled={actionLoading}
            onPress={handleUpdateRoutine}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={s.submitBtnText}>Save Changes</Text>
            )}
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Pressable
              style={[s.secondaryActionBtn, actionLoading && { opacity: 0.5 }]}
              disabled={actionLoading}
              onPress={handleArchiveRoutine}
            >
              <Feather name="archive" size={14} color={C.ink2} />
              <Text style={s.secondaryActionText}>Archive</Text>
            </Pressable>
            <Pressable
              style={[s.secondaryActionBtn, { borderColor: '#F5C2C0' }, actionLoading && { opacity: 0.5 }]}
              disabled={actionLoading}
              onPress={handleDeleteRoutine}
            >
              <Feather name="trash-2" size={14} color={C.danger} />
              <Text style={[s.secondaryActionText, { color: C.danger }]}>Delete</Text>
            </Pressable>
          </View>
        </KeyboardAwareScrollView>
      </BottomSheetModal>

      {/* Edit Step Notes Modal */}
      <BottomSheetModal
        visible={stepEditModal}
        onClose={() => {
          setStepEditModal(false);
          setEditingStep(null);
        }}
        contentStyle={s.modalCard}
      >
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>Step Notes</Text>
          <Pressable
            onPress={() => {
              setStepEditModal(false);
              setEditingStep(null);
            }}
            hitSlop={10}
          >
            <Feather name="x" size={20} color={C.ink} />
          </Pressable>
        </View>
        <KeyboardAwareScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
          <Text style={s.modalSub}>
            {editingStep?.product?.title || editingStep?.titleSnapshot || 'Step'}
          </Text>
          <Text style={s.inputLabel}>NOTES</Text>
          <TextInput
            style={[s.textInput, { height: 82, paddingTop: 10, textAlignVertical: 'top' }]}
            value={stepEditNotes}
            onChangeText={setStepEditNotes}
            placeholder="e.g. Apply 2-3 drops before moisturiser"
            placeholderTextColor="#9EA3AF"
            multiline
          />
          <Pressable
            style={[s.submitBtn, actionLoading && { opacity: 0.6 }]}
            disabled={actionLoading}
            onPress={handleSaveStepNotes}
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={s.submitBtnText}>Save Notes</Text>
            )}
          </Pressable>
        </KeyboardAwareScrollView>
      </BottomSheetModal>

      {/* Add Step Modal */}
      <BottomSheetModal
        visible={addStepModal}
        onClose={() => {
          setAddStepModal(false);
          setProductSearch('');
          setSearchResults([]);
          setStepNotes('');
        }}
        contentStyle={s.modalCard}
      >
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>
            Add to {addTimeOfDay === 'MORNING' ? 'Morning' : 'Evening'}
          </Text>
          <Pressable
            onPress={() => {
              setAddStepModal(false);
              setProductSearch('');
              setSearchResults([]);
              setStepNotes('');
            }}
            hitSlop={10}
          >
            <Feather name="x" size={20} color={C.ink} />
          </Pressable>
        </View>

        <KeyboardAwareScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
          {/* Period switch */}
          <View style={s.periodSwitch}>
            {(['MORNING', 'EVENING'] as TimeOfDay[]).map((t) => (
              <Pressable
                key={t}
                style={[s.periodSwitchBtn, addTimeOfDay === t && s.periodSwitchBtnActive]}
                onPress={() => setAddTimeOfDay(t)}
              >
                <Feather
                  name={TIME_ICONS[t]}
                  size={14}
                  color={addTimeOfDay === t ? '#fff' : C.ink2}
                />
                <Text
                  style={[s.periodSwitchText, addTimeOfDay === t && s.periodSwitchTextActive]}
                >
                  {t === 'MORNING' ? 'Morning' : 'Evening'}
                </Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            style={s.searchInput}
            placeholder="Search serums, cleansers, SPF..."
            placeholderTextColor="#9EA3AF"
            value={productSearch}
            onChangeText={handleSearchProducts}
            returnKeyType="search"
          />

          {searchLoading ? (
            <ActivityIndicator color={C.sage} style={{ marginTop: 16 }} />
          ) : searchResults.length > 0 ? (
            searchResults.map((p) => {
              const img = p.images?.find((i) => i.isPrimary)?.url || p.images?.[0]?.url;
              return (
                <Pressable
                  key={p.id}
                  style={[s.searchResultRow, actionLoading && { opacity: 0.5 }]}
                  disabled={actionLoading}
                  onPress={() => handleAddStep(p)}
                >
                  <View style={s.searchResultImg}>
                    {img ? (
                      <Image
                        alt=""
                        source={{ uri: resolveImageUrl(img) }}
                        style={{ width: '100%', height: '100%' }}
                        resizeMode="cover"
                      />
                    ) : (
                      <Feather name="droplet" size={16} color={C.sage} />
                    )}
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={s.searchResultTitle} numberOfLines={1}>
                      {p.title}
                    </Text>
                    <Text style={s.searchResultSeller} numberOfLines={1}>
                      {p.seller?.storeName || 'Lucent'} · {formatCurrency(p.discountPrice || p.price)}
                    </Text>
                  </View>
                  <Feather name="plus-circle" size={22} color={C.sage} />
                </Pressable>
              );
            })
          ) : productSearch.length > 1 ? (
            <Text style={s.noResultText}>No products found for “{productSearch}”</Text>
          ) : (
            <Text style={s.hintText}>Search for a product to add to your routine.</Text>
          )}

          <Text style={[s.inputLabel, { marginTop: 12 }]}>NOTES (OPTIONAL)</Text>
          <TextInput
            style={s.textInput}
            placeholder="e.g. Apply 2-3 drops before moisturiser"
            placeholderTextColor="#9EA3AF"
            value={stepNotes}
            onChangeText={setStepNotes}
          />
        </KeyboardAwareScrollView>
      </BottomSheetModal>
    </View>
  );
}

function StepCard({
  step,
  index,
  onComplete,
  onDelete,
  onPress,
  onEditNotes,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
  onMovePeriod,
}: {
  step: RoutineStep;
  index: number;
  onComplete: () => void;
  onDelete: () => void;
  onPress: () => void;
  onEditNotes: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMovePeriod: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const img =
    step.product?.images?.find((i) => i.isPrimary)?.url ||
    step.product?.images?.[0]?.url ||
    step.imageSnapshot;
  const done = step.completedToday;
  const title = step.product?.title || step.titleSnapshot || 'Product';

  return (
    <View style={[sc.card, done && sc.cardDone]}>
      <View style={sc.row}>
        <Pressable style={sc.checkBtn} onPress={onComplete} hitSlop={6} accessibilityLabel={done ? `Mark ${title} not done` : `Mark ${title} done`}>
          <View style={[sc.check, done && sc.checkDone]}>
            {done && <Feather name="check" size={12} color="#fff" />}
          </View>
        </Pressable>

        <Pressable style={sc.content} onPress={onPress}>
          <View style={sc.stepNumber}>
            <Text style={sc.stepNumberText}>{index}</Text>
          </View>
          <View style={sc.imgBox}>
            {img ? (
              <Image
                alt=""
                source={{ uri: resolveImageUrl(img) }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            ) : (
              <Feather name="droplet" size={16} color={C.sage} />
            )}
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[sc.title, done && sc.titleDone]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={sc.meta} numberOfLines={1}>
              {step.product?.seller?.storeName || 'Lucent'}
              {step.product
                ? ` · ${formatCurrency(step.product.discountPrice || step.product.price)}`
                : step.priceSnapshot != null
                  ? ` · ${formatCurrency(step.priceSnapshot)}`
                  : ''}
            </Text>
            {step.notes ? (
              <Text style={sc.notes} numberOfLines={1}>
                {step.notes}
              </Text>
            ) : null}
          </View>
        </Pressable>

        <Pressable onPress={() => setMenuOpen((v) => !v)} hitSlop={8} style={sc.menuToggle} accessibilityLabel={`More actions for ${title}`}>
          <Feather name={menuOpen ? 'chevron-up' : 'more-vertical'} size={16} color={C.muted} />
        </Pressable>
      </View>

      {menuOpen && (
        <View style={sc.menuRow}>
          <Pressable
            style={[sc.menuBtn, !canMoveUp && { opacity: 0.35 }]}
            disabled={!canMoveUp}
            onPress={() => { onMoveUp(); setMenuOpen(false); }}
          >
            <Feather name="arrow-up" size={12} color={C.ink2} />
            <Text style={sc.menuText}>Up</Text>
          </Pressable>
          <Pressable
            style={[sc.menuBtn, !canMoveDown && { opacity: 0.35 }]}
            disabled={!canMoveDown}
            onPress={() => { onMoveDown(); setMenuOpen(false); }}
          >
            <Feather name="arrow-down" size={12} color={C.ink2} />
            <Text style={sc.menuText}>Down</Text>
          </Pressable>
          <Pressable
            style={sc.menuBtn}
            onPress={() => { onMovePeriod(); setMenuOpen(false); }}
          >
            <Feather
              name={step.timeOfDay === 'MORNING' ? 'moon' : 'sun'}
              size={12}
              color={C.ink2}
            />
            <Text style={sc.menuText}>
              Move to {step.timeOfDay === 'MORNING' ? 'PM' : 'AM'}
            </Text>
          </Pressable>
          <Pressable
            style={sc.menuBtn}
            onPress={() => { onEditNotes(); setMenuOpen(false); }}
          >
            <Feather name="edit-3" size={12} color={C.ink2} />
            <Text style={sc.menuText}>Notes</Text>
          </Pressable>
          <Pressable
            style={[sc.menuBtn, { borderColor: '#F5C2C0' }]}
            onPress={() => { onDelete(); setMenuOpen(false); }}
          >
            <Feather name="trash-2" size={12} color={C.danger} />
            <Text style={[sc.menuText, { color: C.danger }]}>Remove</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const sc = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  cardDone: { opacity: 0.62, backgroundColor: '#F7FBF8' },
  checkBtn: { padding: 4, marginRight: 4 },
  menuToggle: { padding: 6 },
  menuRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0ECE6',
  },
  menuBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: '#E8E2D8',
    backgroundColor: '#FAF8F5',
  },
  menuText: { fontFamily: F.sans, fontSize: 11, color: C.ink2, fontWeight: '600' },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDone: { backgroundColor: C.sage, borderColor: C.sage },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  stepNumber: {
    width: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  stepNumberText: {
    fontFamily: F.mono,
    fontSize: 9,
    color: C.muted,
    fontWeight: '600',
  },
  imgBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F3EFEA',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  title: { fontFamily: F.sans, fontSize: 13, color: C.ink, fontWeight: '600' },
  titleDone: { textDecorationLine: 'line-through', color: C.muted },
  meta: { fontFamily: F.sansRegular, fontSize: 11, color: C.ink2, marginTop: 2 },
  notes: { fontFamily: F.sansRegular, fontSize: 11, color: C.muted, fontStyle: 'italic', marginTop: 2 },
  deleteBtn: { padding: 6 },
});

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  eyebrow: { fontFamily: F.mono, fontSize: 10, letterSpacing: 2, color: C.sage, fontWeight: '600' },
  title: { fontFamily: F.serifBold, fontSize: 24, color: C.ink },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routineTabsBar: { flexGrow: 0, flexShrink: 0, maxHeight: 52 },
  routineTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 6,
    marginBottom: 2,
  },
  routineTab: {
    flexShrink: 0,
    maxWidth: 200,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: R.pill,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E8E2D8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  routineTabActive: { backgroundColor: C.sage, borderColor: C.sage },
  routineTabText: { fontFamily: F.sans, fontSize: 12.5, color: C.ink2, fontWeight: '500' },
  routineTabTextActive: { color: '#fff', fontWeight: '600' },
  routineNewTab: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: R.pill,
    backgroundColor: '#EDF5EF',
    borderWidth: 1,
    borderColor: '#D8E8DC',
  },
  routineNewTabText: { fontFamily: F.sans, fontSize: 12.5, color: C.sage, fontWeight: '600' },
  scrollContent: { paddingHorizontal: 18, paddingTop: 4 },
  progressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  progressTitle: { fontFamily: F.serifBold, fontSize: 18, color: C.ink, marginBottom: 4 },
  progressSub: { fontFamily: F.sansRegular, fontSize: 12.5, color: C.ink2 },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    backgroundColor: '#FDF4E5',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: R.pill,
  },
  streakText: { fontFamily: F.sans, fontSize: 11, color: '#D97706', fontWeight: '600' },
  auditCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 14,
    marginBottom: 14,
  },
  auditHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  auditTitle: { fontFamily: F.sans, fontSize: 13, color: '#92400E', fontWeight: '700' },
  auditText: { fontFamily: F.sansRegular, fontSize: 12, color: '#78350F', lineHeight: 18 },
  periodSection: { marginBottom: 20 },
  periodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  periodTitle: { fontFamily: F.sans, fontSize: 14, color: C.ink, fontWeight: '700' },
  periodCount: {
    fontFamily: F.mono,
    fontSize: 10,
    color: C.muted,
    backgroundColor: '#F3EFE9',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: R.pill,
  },
  addStepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EDF5EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 'auto',
  },
  noStepsText: {
    fontFamily: F.sansRegular,
    fontSize: 12.5,
    color: C.muted,
    fontStyle: 'italic',
    paddingLeft: 4,
  },
  addAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#EDF5EF',
    borderRadius: 14,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: '#C8E0CC',
    marginTop: 4,
  },
  addAllBtnText: { fontFamily: F.sans, fontSize: 13.5, color: C.sage, fontWeight: '600' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  emptyIconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#EDF5EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { fontFamily: F.serifBold, fontSize: 24, color: C.ink, marginBottom: 8 },
  emptySub: {
    fontFamily: F.sansRegular,
    fontSize: 13.5,
    color: C.ink2,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.sage,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: R.pill,
    marginBottom: 10,
  },
  createBtnText: { fontFamily: F.sans, fontSize: 14, color: '#fff', fontWeight: '600' },
  createBtnOutline: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.sage,
  },
  createBtnOutlineText: { fontFamily: F.sans, fontSize: 14, color: C.sage },
  modalCard: {
    backgroundColor: '#fff',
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
  modalTitle: { fontFamily: F.serifBold, fontSize: 22, color: C.ink },
  inputLabel: {
    fontFamily: F.mono,
    fontSize: 10,
    letterSpacing: 1.5,
    color: C.muted,
    fontWeight: '600',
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
    marginBottom: 12,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: '#E8E2D8',
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 12,
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.ink,
    marginBottom: 10,
  },
  submitBtn: {
    backgroundColor: C.sage,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  submitBtnText: { fontFamily: F.sans, fontSize: 14, color: '#fff', fontWeight: '600' },
  templateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  templateBtnText: { fontFamily: F.sans, fontSize: 13, color: C.sage },
  periodSwitch: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  periodSwitchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E8E2D8',
  },
  periodSwitchBtnActive: { backgroundColor: C.sage, borderColor: C.sage },
  periodSwitchText: { fontFamily: F.sans, fontSize: 13, color: C.ink2 },
  periodSwitchTextActive: { color: '#fff', fontWeight: '600' },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0ECE6',
  },
  searchResultImg: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#F3EFEA',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  searchResultTitle: { fontFamily: F.sans, fontSize: 13, color: C.ink, fontWeight: '600' },
  searchResultSeller: { fontFamily: F.sansRegular, fontSize: 11, color: C.ink2, marginTop: 2 },
  noResultText: {
    fontFamily: F.sansRegular,
    fontSize: 13,
    color: C.muted,
    textAlign: 'center',
    marginTop: 16,
  },
  hintText: {
    fontFamily: F.sansRegular,
    fontSize: 12.5,
    color: C.muted,
    textAlign: 'center',
    marginTop: 12,
    fontStyle: 'italic',
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8E2D8',
    backgroundColor: '#FAF8F5',
  },
  secondaryActionText: { fontFamily: F.sans, fontSize: 13, color: C.ink2, fontWeight: '600' },
  modalError: {
    fontFamily: F.sansRegular,
    fontSize: 12,
    color: C.danger,
    backgroundColor: '#FDECEC',
    padding: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  modalSub: {
    fontFamily: F.sansRegular,
    fontSize: 12.5,
    color: C.ink2,
    marginBottom: 4,
  },
  suggestionsSection: { marginTop: 18, marginBottom: 6 },
  suggestionsHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 10 },
  suggestionsTitle: { fontFamily: F.sans, fontSize: 14, color: C.ink, fontWeight: '700', flex: 1 },
  suggestionCard: {
    width: 136,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  suggestionImg: {
    width: '100%',
    height: 78,
    borderRadius: 10,
    backgroundColor: '#F3EFEA',
    marginBottom: 7,
  },
  suggestionTitle: {
    fontFamily: F.sans,
    fontSize: 11.5,
    color: C.ink,
    fontWeight: '600',
    lineHeight: 15,
    minHeight: 30,
  },
  suggestionPrice: { fontFamily: F.sans, fontSize: 12, color: C.sage, fontWeight: '700', marginTop: 3 },
  suggestionActions: { flexDirection: 'row', gap: 6, marginTop: 8 },
  suggestionAddBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#EDF5EF',
  },
  suggestionAddText: { fontFamily: F.mono, fontSize: 9.5, color: C.sage, fontWeight: '700' },
  archivedSection: {
    marginTop: 22,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECE5DB',
    padding: 14,
  },
  archivedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  archivedName: { flex: 1, fontFamily: F.sans, fontSize: 13, color: C.ink, fontWeight: '600' },
  archivedBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: R.pill,
    backgroundColor: '#F8F6F2',
    borderWidth: 1,
    borderColor: '#ECE5DB',
  },
  archivedBtnText: { fontFamily: F.sans, fontSize: 11.5, color: C.sage, fontWeight: '600' },
});
