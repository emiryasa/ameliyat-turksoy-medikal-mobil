import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type StatusApiRow = {
  Id?: number | null;
  Code?: string | null;
  Name?: string[] | string | null;
  GroupCode?: string | null;
  IsActive?: boolean | null;
  OrderNo?: number | null;
  RowGuid?: string | null;
  CreatedAt?: string | null;
  UpdatedAt?: string | null;
};

type StatusActionApiRow = {
  Id?: number | null;
  Code?: string | null;
  Name?: string[] | string | null;
  GroupCode?: string | null;
  IsActive?: boolean | null;
  OrderNo?: number | null;
  RowGuid?: string | null;
  StatusId?: number | null;
};

type LookupResponse<T> = {
  Result?: {
    Data?: T[] | null;
  } | null;
  Succeded?: boolean;
  Message?: string;
};

type StatusRow = {
  id: number;
  code: string;
  name: string;
  groupCode: string;
  isActive: boolean;
  orderNo: number | null;
  rowGuid: string | null;
};

type StatusActionRow = {
  id: number;
  code: string;
  name: string;
  groupCode: string;
  isActive: boolean;
  orderNo: number | null;
  rowGuid: string | null;
};

const ACTIVE_FILTER_OPTIONS = [
  { value: null as boolean | null, label: 'Tümü' },
  { value: true as boolean | null, label: 'Aktif' },
  { value: false as boolean | null, label: 'Pasif' },
] as const;

const PAGE_SIZE = 20;
const LIST_PAYLOAD = {
  Format: null,
  Filter: [] as unknown[],
  Sort: null,
  Page: {
    Size: PAGE_SIZE,
    TotalCount: -1,
    PageCount: 1,
    Number: 1,
  },
};

function mapStatusName(names: string | string[] | null | undefined): string {
  if (typeof names === 'string') {
    const t = names.trim();
    return t === '[[NULL]]' ? '' : t;
  }
  if (!Array.isArray(names)) return '';
  for (const n of names) {
    if (n == null) continue;
    const s = String(n).trim();
    if (!s || s === '[[NULL]]') continue;
    return s;
  }
  return '';
}

function mapStatusRow(it: StatusApiRow): StatusRow | null {
  if (typeof it.Id !== 'number') return null;
  return {
    id: it.Id,
    code: (it.Code ?? '').trim(),
    name: mapStatusName(it.Name),
    groupCode: (it.GroupCode ?? '').trim(),
    isActive: it.IsActive !== false,
    orderNo: typeof it.OrderNo === 'number' ? it.OrderNo : null,
    rowGuid: typeof it.RowGuid === 'string' && it.RowGuid.trim() ? it.RowGuid.trim() : null,
  };
}

function mapStatusActionRow(it: StatusActionApiRow): StatusActionRow | null {
  if (typeof it.Id !== 'number') return null;
  return {
    id: it.Id,
    code: (it.Code ?? '').trim(),
    name: mapStatusName(it.Name),
    groupCode: (it.GroupCode ?? '').trim(),
    isActive: it.IsActive !== false,
    orderNo: typeof it.OrderNo === 'number' ? it.OrderNo : null,
    rowGuid: typeof it.RowGuid === 'string' && it.RowGuid.trim() ? it.RowGuid.trim() : null,
  };
}

function firstApiResult<T>(raw: T | T[] | null | undefined): T | null {
  if (raw == null) return null;
  return Array.isArray(raw) ? (raw[0] ?? null) : raw;
}

type UpsertResponse<T> = {
  Result?: T | T[] | null;
  Succeded?: boolean;
  Message?: string;
};

function buildStatusBody(
  row: {
    code: string;
    name: string;
    groupCode: string;
    isActive: boolean;
    orderNo: number | null;
    rowGuid: string;
    id: number;
  }
) {
  const body: Record<string, unknown> = {
    GroupCode: row.groupCode,
    IsActive: row.isActive,
    Code: row.code,
    Name: [row.name || row.code],
    RowGuid: row.rowGuid,
    Id: row.id,
  };
  if (row.orderNo != null) body.OrderNo = row.orderNo;
  return body;
}

export default function FizikselDurumTanimlari() {
  const insets = useSafeAreaInsets();
  const [statuses, setStatuses] = React.useState<StatusRow[]>([]);
  const [actions, setActions] = React.useState<StatusActionRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshingStatuses, setRefreshingStatuses] = React.useState(false);
  const [refreshingActions, setRefreshingActions] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [filterSheet, setFilterSheet] = React.useState<'status' | 'action' | null>(null);

  const [statusFilterActive, setStatusFilterActive] = React.useState<boolean | null>(null);
  const [statusFilterGroupCode, setStatusFilterGroupCode] = React.useState('');
  const [statusFilterCode, setStatusFilterCode] = React.useState('');
  const [statusFilterName, setStatusFilterName] = React.useState('');

  const [actionFilterActive, setActionFilterActive] = React.useState<boolean | null>(null);
  const [actionFilterGroupCode, setActionFilterGroupCode] = React.useState('');
  const [actionFilterCode, setActionFilterCode] = React.useState('');
  const [actionFilterName, setActionFilterName] = React.useState('');
  const [actionFilterOrderNo, setActionFilterOrderNo] = React.useState('');

  const [statusEditorOpen, setStatusEditorOpen] = React.useState(false);
  const [actionEditorOpen, setActionEditorOpen] = React.useState(false);
  const [editingStatus, setEditingStatus] = React.useState<StatusRow | null>(null);
  const [editingAction, setEditingAction] = React.useState<StatusActionRow | null>(null);
  const [statusCodeDraft, setStatusCodeDraft] = React.useState('');
  const [statusNameDraft, setStatusNameDraft] = React.useState('');
  const [statusGroupCodeDraft, setStatusGroupCodeDraft] = React.useState('');
  const [statusActiveDraft, setStatusActiveDraft] = React.useState(true);
  const [statusOrderNoDraft, setStatusOrderNoDraft] = React.useState('');
  const [actionCodeDraft, setActionCodeDraft] = React.useState('');
  const [actionNameDraft, setActionNameDraft] = React.useState('');
  const [actionGroupCodeDraft, setActionGroupCodeDraft] = React.useState('');
  const [actionActiveDraft, setActionActiveDraft] = React.useState(true);
  const [actionOrderNoDraft, setActionOrderNoDraft] = React.useState('');
  const [statusSaving, setStatusSaving] = React.useState(false);
  const [actionSaving, setActionSaving] = React.useState(false);
  const [statusFormMode, setStatusFormMode] = React.useState<'create' | 'edit'>('edit');
  const [actionFormMode, setActionFormMode] = React.useState<'create' | 'edit'>('edit');

  const fetchAll = React.useCallback(async () => {
    setError(null);
    const [statusResp, actionResp] = await Promise.all([
      apiPostJson<LookupResponse<StatusApiRow>>('/api/Data/Status', LIST_PAYLOAD),
      apiPostJson<LookupResponse<StatusActionApiRow>>('/api/Data/StatusAction', LIST_PAYLOAD),
    ]);
    assertSucceded(statusResp);
    assertSucceded(actionResp);
    setStatuses(
      (statusResp?.Result?.Data ?? []).map(mapStatusRow).filter((r): r is StatusRow => r != null)
    );
    setActions(
      (actionResp?.Result?.Data ?? [])
        .map(mapStatusActionRow)
        .filter((r): r is StatusActionRow => r != null)
    );
  }, []);

  const refreshStatusesOnly = React.useCallback(async () => {
    setError(null);
    const statusResp = await apiPostJson<LookupResponse<StatusApiRow>>('/api/Data/Status', LIST_PAYLOAD);
    assertSucceded(statusResp);
    setStatuses(
      (statusResp?.Result?.Data ?? []).map(mapStatusRow).filter((r): r is StatusRow => r != null)
    );
  }, []);

  const refreshActionsOnly = React.useCallback(async () => {
    setError(null);
    const actionResp = await apiPostJson<LookupResponse<StatusActionApiRow>>(
      '/api/Data/StatusAction',
      LIST_PAYLOAD
    );
    assertSucceded(actionResp);
    setActions(
      (actionResp?.Result?.Data ?? [])
        .map(mapStatusActionRow)
        .filter((r): r is StatusActionRow => r != null)
    );
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        await fetchAll();
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Veriler alınamadı.');
          setStatuses([]);
          setActions([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  async function onRefreshStatuses() {
    setRefreshingStatuses(true);
    try {
      await refreshStatusesOnly();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Durumlar yenilenemedi.';
      setError(msg);
      showErrorToast({ title: 'Hata', message: msg });
    } finally {
      setRefreshingStatuses(false);
    }
  }

  async function onRefreshActions() {
    setRefreshingActions(true);
    try {
      await refreshActionsOnly();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Hareketler yenilenemedi.';
      setError(msg);
      showErrorToast({ title: 'Hata', message: msg });
    } finally {
      setRefreshingActions(false);
    }
  }

  const visibleStatuses = React.useMemo(() => {
    const g = statusFilterGroupCode.trim().toLocaleLowerCase('tr-TR');
    const c = statusFilterCode.trim().toLocaleLowerCase('tr-TR');
    const n = statusFilterName.trim().toLocaleLowerCase('tr-TR');
    const a = statusFilterActive;
    if (!g && !c && !n && a == null) return statuses;
    return statuses.filter((x) => {
      if (a != null && x.isActive !== a) return false;
      if (g && !x.groupCode.toLocaleLowerCase('tr-TR').includes(g)) return false;
      if (c && !x.code.toLocaleLowerCase('tr-TR').includes(c)) return false;
      if (n && !x.name.toLocaleLowerCase('tr-TR').includes(n)) return false;
      return true;
    });
  }, [statusFilterActive, statusFilterCode, statusFilterGroupCode, statusFilterName, statuses]);

  const visibleActions = React.useMemo(() => {
    const g = actionFilterGroupCode.trim().toLocaleLowerCase('tr-TR');
    const c = actionFilterCode.trim().toLocaleLowerCase('tr-TR');
    const n = actionFilterName.trim().toLocaleLowerCase('tr-TR');
    const orderQ = actionFilterOrderNo.trim().replace(',', '.');
    const a = actionFilterActive;
    if (!g && !c && !n && !orderQ && a == null) return actions;
    return actions.filter((x) => {
      if (a != null && x.isActive !== a) return false;
      if (g && !x.groupCode.toLocaleLowerCase('tr-TR').includes(g)) return false;
      if (c && !x.code.toLocaleLowerCase('tr-TR').includes(c)) return false;
      if (n && !x.name.toLocaleLowerCase('tr-TR').includes(n)) return false;
      if (orderQ) {
        if (x.orderNo == null) return false;
        const asNum = Number(orderQ);
        if (Number.isFinite(asNum)) {
          if (Math.abs(x.orderNo - asNum) > 1e-6) return false;
        } else if (!String(x.orderNo).toLowerCase().includes(orderQ.toLowerCase())) {
          return false;
        }
      }
      return true;
    });
  }, [
    actionFilterActive,
    actionFilterCode,
    actionFilterGroupCode,
    actionFilterName,
    actionFilterOrderNo,
    actions,
  ]);

  function parseOrderNo(draft: string): number | null {
    const t = draft.trim().replace(',', '.');
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }

  function openStatusCreate() {
    setStatusFormMode('create');
    setEditingStatus(null);
    setStatusCodeDraft('');
    setStatusNameDraft('');
    setStatusGroupCodeDraft('');
    setStatusActiveDraft(true);
    setStatusOrderNoDraft('');
    setStatusEditorOpen(true);
  }

  function openStatusEditor(item: StatusRow) {
    setStatusFormMode('edit');
    setEditingStatus(item);
    setStatusCodeDraft(item.code);
    setStatusNameDraft(item.name);
    setStatusGroupCodeDraft(item.groupCode);
    setStatusActiveDraft(item.isActive);
    setStatusOrderNoDraft(item.orderNo == null ? '' : String(item.orderNo));
    setStatusEditorOpen(true);
  }

  async function saveStatusEdit() {
    const code = statusCodeDraft.trim();
    if (!code) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Kod zorunludur.' });
      return;
    }
    const nameText = statusNameDraft.trim() || code;
    const group = statusGroupCodeDraft.trim();
    const orderNo = parseOrderNo(statusOrderNoDraft);
    setStatusSaving(true);
    try {
      if (statusFormMode === 'create') {
        const body = buildStatusBody({
          code,
          name: nameText,
          groupCode: group,
          isActive: statusActiveDraft,
          orderNo,
          rowGuid: '',
          id: -1,
        });
        const resp = await apiPostJson<UpsertResponse<StatusApiRow>>('/api/Data/Status/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const apiRow = firstApiResult(resp?.Result);
        const mapped = apiRow ? mapStatusRow(apiRow) : null;
        if (!mapped) throw new Error('Sunucu yanıt vermedi.');
        setStatuses((prev) => {
          const rest = prev.filter((s) => s.id !== mapped.id);
          return [mapped, ...rest];
        });
        setStatusEditorOpen(false);
        showSuccessToast({ title: 'Oluşturuldu', message: 'Yeni durum kaydedildi.' });
        return;
      }
      if (!editingStatus) return;
      const body = buildStatusBody({
        code,
        name: nameText,
        groupCode: group,
        isActive: statusActiveDraft,
        orderNo,
        rowGuid: editingStatus.rowGuid ?? '',
        id: editingStatus.id,
      });
      const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/Status/${editingStatus.id}`,
        { Body: body, Format: null }
      );
      assertSucceded(resp);
      const next: StatusRow = {
        ...editingStatus,
        code,
        name: nameText,
        groupCode: group,
        isActive: statusActiveDraft,
        orderNo,
      };
      setStatuses((prev) => prev.map((s) => (s.id === next.id ? next : s)));
      setStatusEditorOpen(false);
      showSuccessToast({ title: 'Kaydedildi', message: 'Durum güncellendi.' });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: 'Hata',
        message: e instanceof Error ? e.message : 'Kayıt başarısız.',
      });
    } finally {
      setStatusSaving(false);
    }
  }

  function openActionCreate() {
    setActionFormMode('create');
    setEditingAction(null);
    setActionCodeDraft('');
    setActionNameDraft('');
    setActionGroupCodeDraft('');
    setActionActiveDraft(true);
    setActionOrderNoDraft('');
    setActionEditorOpen(true);
  }

  function openActionEditor(item: StatusActionRow) {
    setActionFormMode('edit');
    setEditingAction(item);
    setActionCodeDraft(item.code);
    setActionNameDraft(item.name);
    setActionGroupCodeDraft(item.groupCode);
    setActionActiveDraft(item.isActive);
    setActionOrderNoDraft(item.orderNo == null ? '' : String(item.orderNo));
    setActionEditorOpen(true);
  }

  async function saveActionEdit() {
    const code = actionCodeDraft.trim();
    if (!code) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Kod zorunludur.' });
      return;
    }
    const nameText = actionNameDraft.trim() || code;
    const group = actionGroupCodeDraft.trim();
    const orderNo = parseOrderNo(actionOrderNoDraft);
    setActionSaving(true);
    try {
      if (actionFormMode === 'create') {
        const body = buildStatusBody({
          code,
          name: nameText,
          groupCode: group,
          isActive: actionActiveDraft,
          orderNo,
          rowGuid: '',
          id: -1,
        });
        const resp = await apiPostJson<UpsertResponse<StatusActionApiRow>>('/api/Data/StatusAction/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const apiRow = firstApiResult(resp?.Result);
        const mapped = apiRow ? mapStatusActionRow(apiRow) : null;
        if (!mapped) throw new Error('Sunucu yanıt vermedi.');
        setActions((prev) => {
          const rest = prev.filter((s) => s.id !== mapped.id);
          return [mapped, ...rest];
        });
        setActionEditorOpen(false);
        showSuccessToast({ title: 'Oluşturuldu', message: 'Yeni hareket kaydedildi.' });
        return;
      }
      if (!editingAction) return;
      const body = buildStatusBody({
        code,
        name: nameText,
        groupCode: group,
        isActive: actionActiveDraft,
        orderNo,
        rowGuid: editingAction.rowGuid ?? '',
        id: editingAction.id,
      });
      const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/StatusAction/${editingAction.id}`,
        { Body: body, Format: null }
      );
      assertSucceded(resp);
      const next: StatusActionRow = {
        ...editingAction,
        code,
        name: nameText,
        groupCode: group,
        isActive: actionActiveDraft,
        orderNo,
      };
      setActions((prev) => prev.map((s) => (s.id === next.id ? next : s)));
      setActionEditorOpen(false);
      showSuccessToast({ title: 'Kaydedildi', message: 'Hareket güncellendi.' });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: 'Hata',
        message: e instanceof Error ? e.message : 'Kayıt başarısız.',
      });
    } finally {
      setActionSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.container, { paddingBottom: insets.bottom + 10 }]}>
        <View style={styles.header}>
          <View style={styles.titleWrap}>
            <View style={styles.titleIconWrap}>
              <MaterialIcons name="flag" size={18} color={PRIMARY} />
            </View>
            <Text style={styles.title}>Durum Tanımları</Text>
          </View>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={16} color="#B91C1C" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.cardsWrap}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleWrap}>
                <MaterialIcons name="bookmark" size={17} color={PRIMARY} />
                <Text style={styles.cardTitle}>Durum tanımları</Text>
              </View>
              <View style={styles.cardHeaderRight}>
                <Pressable
                  onPress={() => setFilterSheet('status')}
                  style={styles.cardFilterButton}
                  accessibilityRole="button"
                  accessibilityLabel="Durum listesini filtrele">
                  <MaterialIcons name="tune" size={16} color={PRIMARY} />
                  <Text style={styles.cardFilterButtonText}>Filtrele</Text>
                </Pressable>
                <Text style={styles.countText}>{statuses.length}</Text>
              </View>
            </View>
            <FlatList
              data={visibleStatuses}
              keyExtractor={(item) => String(item.id)}
              refreshing={refreshingStatuses}
              onRefresh={() => void onRefreshStatuses()}
              contentContainerStyle={styles.listContentWithFab}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              renderItem={({ item }) => (
                <Pressable
                  style={({ pressed }) => [styles.listRowCard, pressed && styles.listRowCardPressed]}
                  onPress={() => openStatusEditor(item)}
                  accessibilityRole="button">
                  <View style={styles.rowBody}>
                    <View style={styles.rowLeft}>
                      <Text style={styles.code}>{item.code || '-'}</Text>
                      <Text style={styles.name}>{item.name || '-'}</Text>
                      <Text style={styles.metaLine}>Grup: {item.groupCode || '-'}</Text>
                    </View>
                    <View style={styles.rowRightCol}>
                      {item.orderNo != null ? (
                        <Text style={styles.orderPill}>Sıra {item.orderNo}</Text>
                      ) : null}
                      <Text style={[styles.badge, item.isActive ? styles.badgeActive : styles.badgeInactive]}>
                        {item.isActive ? 'Aktif' : 'Pasif'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.rowFooter}>
                    <View style={styles.footerAction}>
                      <MaterialIcons name="edit" size={14} color={PRIMARY} />
                      <Text style={styles.footerActionText}>Düzenle</Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={18} color={MUTED} />
                  </View>
                </Pressable>
              )}
              ListEmptyComponent={
                loading ? (
                  <View style={styles.empty}>
                    <ActivityIndicator color={PRIMARY} />
                    <Text style={styles.emptyText}>Yükleniyor...</Text>
                  </View>
                ) : (
                  <View style={styles.empty}>
                    <MaterialIcons name="inbox" size={28} color={BORDER} />
                    <Text style={styles.emptyText}>Durum kaydı bulunamadı.</Text>
                  </View>
                )
              }
            />
            <Pressable
              onPress={openStatusCreate}
              style={styles.cardFab}
              accessibilityRole="button"
              accessibilityLabel="Yeni durum ekle">
              <MaterialIcons name="add" size={24} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleWrap}>
                <MaterialIcons name="sync-alt" size={17} color={PRIMARY} />
                <Text style={styles.cardTitle}>Durum hareketleri</Text>
              </View>
              <View style={styles.cardHeaderRight}>
                <Pressable
                  onPress={() => setFilterSheet('action')}
                  style={styles.cardFilterButton}
                  accessibilityRole="button"
                  accessibilityLabel="Hareket listesini filtrele">
                  <MaterialIcons name="tune" size={16} color={PRIMARY} />
                  <Text style={styles.cardFilterButtonText}>Filtrele</Text>
                </Pressable>
                <Text style={styles.countText}>{actions.length}</Text>
              </View>
            </View>
            <FlatList
              data={visibleActions}
              keyExtractor={(item) => String(item.id)}
              refreshing={refreshingActions}
              onRefresh={() => void onRefreshActions()}
              contentContainerStyle={styles.listContentWithFab}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              renderItem={({ item }) => (
                <Pressable
                  style={({ pressed }) => [styles.listRowCard, pressed && styles.listRowCardPressed]}
                  onPress={() => openActionEditor(item)}
                  accessibilityRole="button">
                  <View style={styles.rowBody}>
                    <View style={styles.rowLeft}>
                      <Text style={styles.code}>{item.code || '-'}</Text>
                      <Text style={styles.name}>{item.name || '-'}</Text>
                      {item.groupCode ? (
                        <Text style={styles.metaLine}>Grup: {item.groupCode}</Text>
                      ) : null}
                    </View>
                    <View style={styles.rowRightCol}>
                      {item.orderNo != null ? (
                        <Text style={styles.orderPill}>Sıra {item.orderNo}</Text>
                      ) : null}
                      <Text style={[styles.badge, item.isActive ? styles.badgeActive : styles.badgeInactive]}>
                        {item.isActive ? 'Aktif' : 'Pasif'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.rowFooter}>
                    <View style={styles.footerAction}>
                      <MaterialIcons name="edit" size={14} color={PRIMARY} />
                      <Text style={styles.footerActionText}>Düzenle</Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={18} color={MUTED} />
                  </View>
                </Pressable>
              )}
              ListEmptyComponent={
                loading ? (
                  <View style={styles.empty}>
                    <ActivityIndicator color={PRIMARY} />
                    <Text style={styles.emptyText}>Yükleniyor...</Text>
                  </View>
                ) : (
                  <View style={styles.empty}>
                    <MaterialIcons name="inbox" size={28} color={BORDER} />
                    <Text style={styles.emptyText}>Durum hareketi bulunamadı.</Text>
                  </View>
                )
              }
            />
            <Pressable
              onPress={openActionCreate}
              style={styles.cardFab}
              accessibilityRole="button"
              accessibilityLabel="Yeni hareket ekle">
              <MaterialIcons name="add" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>

      <Modal
        visible={filterSheet != null}
        transparent
        animationType="fade"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        onRequestClose={() => setFilterSheet(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setFilterSheet(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalSheetTitle}>
                {filterSheet === 'status' ? 'Durum filtreleri' : 'Hareket filtreleri'}
              </Text>
              <Pressable onPress={() => setFilterSheet(null)} style={styles.modalCloseBtn}>
                  <MaterialIcons name="replay" size={18} color={PRIMARY} />
              </Pressable>
            </View>
            <ScrollView
              style={styles.filterSheetScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {filterSheet === 'status' ? (
                <>
                  <Text style={styles.inputLabel}>Kayıt durumu</Text>
                  <View style={styles.filterChipRow}>
                    {ACTIVE_FILTER_OPTIONS.map((opt) => {
                      const selected = statusFilterActive === opt.value;
                      return (
                        <Pressable
                          key={String(opt.label)}
                          onPress={() => setStatusFilterActive(opt.value)}
                          style={[styles.filterChip, selected ? styles.filterChipActive : null]}
                          accessibilityRole="button"
                          accessibilityLabel={opt.label}>
                          <Text
                            style={[styles.filterChipText, selected ? styles.filterChipTextActive : null]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.inputLabel}>Grup kodu</Text>
                  <TextInput
                    value={statusFilterGroupCode}
                    onChangeText={setStatusFilterGroupCode}
                    placeholder="Örn: HAZIRLANIYOR"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                    autoCapitalize="characters"
                  />
                  <Text style={styles.inputLabel}>Kod</Text>
                  <TextInput
                    value={statusFilterCode}
                    onChangeText={setStatusFilterCode}
                    placeholder="Örn: 10"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                  <Text style={styles.inputLabel}>Ad</Text>
                  <TextInput
                    value={statusFilterName}
                    onChangeText={setStatusFilterName}
                    placeholder="Metin ara"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                </>
              ) : filterSheet === 'action' ? (
                <>
                  <Text style={styles.inputLabel}>Kayıt durumu</Text>
                  <View style={styles.filterChipRow}>
                    {ACTIVE_FILTER_OPTIONS.map((opt) => {
                      const selected = actionFilterActive === opt.value;
                      return (
                        <Pressable
                          key={String(opt.label)}
                          onPress={() => setActionFilterActive(opt.value)}
                          style={[styles.filterChip, selected ? styles.filterChipActive : null]}
                          accessibilityRole="button"
                          accessibilityLabel={opt.label}>
                          <Text
                            style={[styles.filterChipText, selected ? styles.filterChipTextActive : null]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.inputLabel}>Grup kodu</Text>
                  <TextInput
                    value={actionFilterGroupCode}
                    onChangeText={setActionFilterGroupCode}
                    placeholder="Grup kodu"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                    autoCapitalize="characters"
                  />
                  <Text style={styles.inputLabel}>Kod</Text>
                  <TextInput
                    value={actionFilterCode}
                    onChangeText={setActionFilterCode}
                    placeholder="Kod"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                  <Text style={styles.inputLabel}>Ad</Text>
                  <TextInput
                    value={actionFilterName}
                    onChangeText={setActionFilterName}
                    placeholder="Ad"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                  <Text style={styles.inputLabel}>Sıra no</Text>
                  <TextInput
                    value={actionFilterOrderNo}
                    onChangeText={setActionFilterOrderNo}
                    placeholder="Örn: 58"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                    keyboardType="number-pad"
                  />
                </>
              ) : null}
            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => {
                  if (filterSheet === 'status') {
                    setStatusFilterActive(null);
                    setStatusFilterGroupCode('');
                    setStatusFilterCode('');
                    setStatusFilterName('');
                  } else if (filterSheet === 'action') {
                    setActionFilterActive(null);
                    setActionFilterGroupCode('');
                    setActionFilterCode('');
                    setActionFilterName('');
                    setActionFilterOrderNo('');
                  }
                }}
                style={styles.clearBtn}>
                <Text style={styles.clearBtnText}>Temizle</Text>
              </Pressable>
              <Pressable onPress={() => setFilterSheet(null)} style={styles.applyBtn}>
                <Text style={styles.applyBtnText}>Uygula</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={statusEditorOpen}
        transparent
        animationType="fade"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        onRequestClose={() => setStatusEditorOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setStatusEditorOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>
              {statusFormMode === 'create' ? 'Yeni durum' : 'Durum düzenle'}
            </Text>
            <Text style={styles.inputLabel}>Kod</Text>
            <TextInput value={statusCodeDraft} onChangeText={setStatusCodeDraft} style={styles.input} />
            <Text style={styles.inputLabel}>Ad</Text>
            <TextInput value={statusNameDraft} onChangeText={setStatusNameDraft} style={styles.input} />
            <Text style={styles.inputLabel}>Grup kodu</Text>
            <TextInput
              value={statusGroupCodeDraft}
              onChangeText={setStatusGroupCodeDraft}
              style={styles.input}
              autoCapitalize="characters"
            />
            <Text style={styles.inputLabel}>Sıra no</Text>
            <TextInput
              value={statusOrderNoDraft}
              onChangeText={setStatusOrderNoDraft}
              style={styles.input}
              keyboardType="number-pad"
              placeholder="İsteğe bağlı"
              placeholderTextColor="#94A3B8"
            />
            <View style={styles.switchRow}>
              <Text style={styles.inputLabel}>Aktif</Text>
              <Switch value={statusActiveDraft} onValueChange={setStatusActiveDraft} />
            </View>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setStatusEditorOpen(false)}
                disabled={statusSaving}
                style={[styles.clearBtn, statusSaving ? styles.btnDisabled : null]}>
                <Text style={styles.clearBtnText}>Vazgeç</Text>
              </Pressable>
              <Pressable
                onPress={() => void saveStatusEdit()}
                disabled={statusSaving}
                style={[styles.applyBtn, statusSaving ? styles.btnDisabled : null]}>
                {statusSaving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.applyBtnText}>Kaydet</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={actionEditorOpen}
        transparent
        animationType="fade"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        onRequestClose={() => setActionEditorOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setActionEditorOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>
              {actionFormMode === 'create' ? 'Yeni hareket' : 'Hareket düzenle'}
            </Text>
            <Text style={styles.inputLabel}>Kod</Text>
            <TextInput value={actionCodeDraft} onChangeText={setActionCodeDraft} style={styles.input} />
            <Text style={styles.inputLabel}>Ad</Text>
            <TextInput value={actionNameDraft} onChangeText={setActionNameDraft} style={styles.input} />
            <Text style={styles.inputLabel}>Grup kodu</Text>
            <TextInput
              value={actionGroupCodeDraft}
              onChangeText={setActionGroupCodeDraft}
              style={styles.input}
              autoCapitalize="characters"
            />
            <Text style={styles.inputLabel}>Sıra no</Text>
            <TextInput
              value={actionOrderNoDraft}
              onChangeText={setActionOrderNoDraft}
              style={styles.input}
              keyboardType="number-pad"
              placeholder="İsteğe bağlı"
              placeholderTextColor="#94A3B8"
            />
            <View style={styles.switchRow}>
              <Text style={styles.inputLabel}>Aktif</Text>
              <Switch value={actionActiveDraft} onValueChange={setActionActiveDraft} />
            </View>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setActionEditorOpen(false)}
                disabled={actionSaving}
                style={[styles.clearBtn, actionSaving ? styles.btnDisabled : null]}>
                <Text style={styles.clearBtnText}>Vazgeç</Text>
              </Pressable>
              <Pressable
                onPress={() => void saveActionEdit()}
                disabled={actionSaving}
                style={[styles.applyBtn, actionSaving ? styles.btnDisabled : null]}>
                {actionSaving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.applyBtnText}>Kaydet</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  container: { flex: 1, backgroundColor: BG, paddingHorizontal: 16, paddingTop: 14 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: TEXT, fontSize: 20, fontWeight: '900' },
  modalSheetTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1 },
  filterSheetScroll: { maxHeight: 360 },
  filterChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#F8FAFC',
  },
  filterChipActive: {
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
  },
  filterChipText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  filterChipTextActive: {
    color: PRIMARY,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    padding: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  modalCloseBtn: {
    height: 36,
    width: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { color: TEXT, fontSize: 16, fontWeight: '900', marginBottom: 8 },
  inputLabel: { color: MUTED, fontSize: 12, fontWeight: '700', marginTop: 6, marginBottom: 4 },
  input: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#F8FAFC',
    color: TEXT,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingVertical: 4,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 12 },
  clearBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  clearBtnText: { color: '#334155', fontSize: 13, fontWeight: '800' },
  applyBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
    backgroundColor: PRIMARY,
  },
  applyBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  btnDisabled: { opacity: 0.65 },
  errorBox: {
    marginBottom: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: { flex: 1, color: '#B91C1C', fontSize: 12, fontWeight: '600' },
  cardsWrap: { flex: 1, gap: 10 },
  card: {
    flex: 1,
    minHeight: 0,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    overflow: 'hidden',
    position: 'relative',
  },
  cardHeader: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { color: TEXT, fontSize: 14, fontWeight: '900' },
  cardHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardFilterButton: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardFilterButtonText: { color: PRIMARY, fontSize: 12, fontWeight: '900' },
  countText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  listContentWithFab: { padding: 10, paddingBottom: 68, flexGrow: 1 },
  cardFab: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: PRIMARY,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  sep: { height: 8 },
  listRowCard: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    backgroundColor: '#FCFDFF',
    overflow: 'hidden',
  },
  listRowCardPressed: { opacity: 0.92 },
  rowBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 10,
  },
  rowFooter: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerActionText: { color: PRIMARY, fontSize: 13, fontWeight: '800' },
  rowLeft: { flex: 1, minWidth: 0 },
  rowRightCol: { alignItems: 'flex-end', gap: 6 },
  code: { color: PRIMARY, fontSize: 12, fontWeight: '900' },
  name: { color: TEXT, fontSize: 13, fontWeight: '600', marginTop: 2 },
  metaLine: { color: MUTED, fontSize: 12, fontWeight: '600', marginTop: 4 },
  badge: {
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  badgeActive: {
    color: '#065F46',
    borderColor: '#A7F3D0',
    backgroundColor: '#ECFDF5',
  },
  badgeInactive: {
    color: '#64748B',
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  orderPill: {
    color: PRIMARY,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
    overflow: 'hidden',
  },
  empty: {
    flex: 1,
    minHeight: 90,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyText: { color: MUTED, fontSize: 12, fontWeight: '600', textAlign: 'center' },
});
