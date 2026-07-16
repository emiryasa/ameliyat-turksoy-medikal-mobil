import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import { buildAndDynamicFilter } from '@/components/medikal-common/dynamicFilter';
import { useAuth } from '@/providers/auth';
import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const NULL = '[[NULL]]';

/** API bazen sayı/string karışık döner; trim güvenli olsun. */
function strTrim(v: unknown): string {
  if (v == null) return '';
  return String(v).trim();
}

/** Teslimat şekli — API ile aynı metin değerleri. */
const DELIVERY_MODE_OPTIONS = [
  { id: 1, value: 'kapıdan teslim', label: 'Kapıdan teslim' },
  { id: 2, value: 'sevkiyat', label: 'Sevkiyat' },
] as const;

/** Taşıma aracı — API ile aynı metin değerleri. */
const SHIPMENT_MODE_OPTIONS = [
  { id: 1, value: 'Kamyon', label: 'Kamyon' },
  { id: 2, value: 'Tır', label: 'Tır' },
] as const;

type ShipmentTypeListApiRow = {
  Id?: number | null;
  Code?: string | number | null;
  Name?: string | number | null;
  Description?: string[] | string | null;
  RowGuid?: string | null;
  CreatedBy?: string | null;
  CreatedAt?: string | null;
  UpdatedAt?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
  SortOrder?: number | null;
  IsActive?: boolean | null;
  DeliveryMode?: string | number | null;
  ShipmentMode?: string | number | null;
  /** Bazı yanıtlarda camelCase */
  deliveryMode?: string | number | null;
  shipmentMode?: string | number | null;
  MaxKg?: number | string | null;
};

type ShipmentTypeDetailApiRow = ShipmentTypeListApiRow;

type ListPageInfo = {
  Size?: number | null;
  Number?: number | null;
  TotalCount?: number | null;
  PageCount?: number | null;
};

type ShipmentTypeListApiResponse = {
  Result?: {
    Data?: ShipmentTypeListApiRow[] | null;
    Page?: ListPageInfo | null;
  } | null;
  Succeded?: boolean;
  Message?: string;
};

type ShipmentTypeUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: ShipmentTypeDetailApiRow | ShipmentTypeDetailApiRow[] | null;
};

type ShipmentTypeCardRow = {
  id: number;
  code: string;
  name: string;
  description: string;
  sortOrder: number | null;
  isActive: boolean | null;
  updatedAt: string | null;
  deliveryMode: string | null;
  shipmentMode: string | null;
  maxKg: number | null;
};

type PickerKind = 'deliveryMode' | 'shipmentMode';

type PickerListRow = {
  id: number;
  code: string;
  title: string;
  subtitle?: string | null;
};

const PAGE_SIZE = 20;

function buildShipmentTypeListPayload(
  pageNumber: number,
  meta: { totalCount: number; pageCount: number } | null
) {
  return {
    Format: null as null,
    Filter: [] as unknown[],
    Sort: null as null,
    Page: {
      Size: PAGE_SIZE,
      TotalCount: meta?.totalCount ?? -1,
      PageCount: meta?.pageCount ?? 1,
      Number: pageNumber,
    },
  };
}

function normalizeDeliveryMode(raw: unknown): string | null {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const hit = DELIVERY_MODE_OPTIONS.find((o) => o.id === raw);
    return hit?.value ?? null;
  }
  const s = strTrim(raw).toLowerCase();
  if (!s) return null;
  const hit = DELIVERY_MODE_OPTIONS.find(
    (o) =>
      o.value.toLowerCase() === s ||
      o.label.toLowerCase() === s ||
      String(o.id) === s
  );
  return hit ? hit.value : strTrim(raw) || null;
}

function normalizeShipmentMode(raw: unknown): string | null {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const hit = SHIPMENT_MODE_OPTIONS.find((o) => o.id === raw);
    return hit?.value ?? null;
  }
  const s = strTrim(raw);
  if (!s) return null;
  const lower = s.toLowerCase();
  const hit = SHIPMENT_MODE_OPTIONS.find(
    (o) =>
      o.value.toLowerCase() === lower ||
      o.label.toLowerCase() === lower ||
      String(o.id) === s
  );
  return hit ? hit.value : s;
}

function coerceName(raw: ShipmentTypeListApiRow['Name']): string {
  if (typeof raw === 'string') return raw.trim();
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  return '';
}

function coerceDescription(raw: ShipmentTypeListApiRow['Description']): string {
  if (Array.isArray(raw)) {
    const parts = raw.map((x) => String(x ?? '').trim()).filter(Boolean);
    return parts.join(' · ');
  }
  if (typeof raw === 'string') return raw.trim();
  return '';
}

function mapRow(it: ShipmentTypeListApiRow): ShipmentTypeCardRow | null {
  if (typeof it.Id !== 'number') return null;
  const dmRaw = it.DeliveryMode ?? it.deliveryMode;
  const smRaw = it.ShipmentMode ?? it.shipmentMode;
  const dm = normalizeDeliveryMode(dmRaw ?? undefined);
  const sm = normalizeShipmentMode(smRaw ?? undefined);
  return {
    id: it.Id,
    code: strTrim(it.Code),
    name: coerceName(it.Name) || strTrim(it.Code) || '—',
    description: coerceDescription(it.Description),
    sortOrder: typeof it.SortOrder === 'number' ? it.SortOrder : null,
    isActive: typeof it.IsActive === 'boolean' ? it.IsActive : null,
    updatedAt: typeof it.UpdatedAt === 'string' && it.UpdatedAt.trim() ? it.UpdatedAt.trim() : null,
    deliveryMode: dm,
    shipmentMode: sm,
    maxKg: (() => {
      const m = it.MaxKg;
      if (m == null || m === '') return null;
      const n = typeof m === 'number' ? m : Number(String(m).replace(',', '.'));
      return Number.isFinite(n) ? n : null;
    })(),
  };
}

function deliveryModeLabel(v: string | null): string | null {
  if (v == null) return null;
  const lower = v.toLowerCase();
  const o = DELIVERY_MODE_OPTIONS.find((x) => x.value.toLowerCase() === lower || x.label.toLowerCase() === lower);
  return o?.label ?? v;
}

function shipmentModeLabel(v: string | null): string | null {
  if (v == null) return null;
  const lower = v.toLowerCase();
  const o = SHIPMENT_MODE_OPTIONS.find((x) => x.value.toLowerCase() === lower || x.label.toLowerCase() === lower);
  return o?.label ?? v;
}

/** Kayıtta API sayısal enum id bekler (ör. DeliveryMode: 2, ShipmentMode: 1). */
function deliveryModeDraftToApiId(draft: string | null): number | null {
  if (draft == null || draft === '') return null;
  const lower = draft.toLowerCase();
  const hit = DELIVERY_MODE_OPTIONS.find(
    (o) => o.value === draft || o.value.toLowerCase() === lower || o.label.toLowerCase() === lower
  );
  return hit?.id ?? null;
}

function shipmentModeDraftToApiId(draft: string | null): number | null {
  if (draft == null || draft === '') return null;
  const lower = draft.toLowerCase();
  const hit = SHIPMENT_MODE_OPTIONS.find(
    (o) => o.value === draft || o.value.toLowerCase() === lower || o.label.toLowerCase() === lower
  );
  return hit?.id ?? null;
}

function pickApiString(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s || null;
}

export default function FizikselNakliyeTipleri() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [rows, setRows] = React.useState<ShipmentTypeCardRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [loadingMore, setLoadingMore] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(true);
  const [pageNumber, setPageNumber] = React.useState(1);
  const listPageMetaRef = React.useRef<{ totalCount: number; pageCount: number } | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [rowGuidDraft, setRowGuidDraft] = React.useState<string | null>(null);
  const [codeDraft, setCodeDraft] = React.useState('');
  const [nameDraft, setNameDraft] = React.useState('');
  const [deliveryModeDraft, setDeliveryModeDraft] = React.useState<string | null>(null);
  const [shipmentModeDraft, setShipmentModeDraft] = React.useState<string | null>(null);
  const [maxKgDraft, setMaxKgDraft] = React.useState('');

  const [pickerOpen, setPickerOpen] = React.useState<PickerKind | null>(null);
  const [pickerQuery, setPickerQuery] = React.useState('');

  const [createdBySnapshot, setCreatedBySnapshot] = React.useState<string | null>(null);
  const [createdAtSnapshot, setCreatedAtSnapshot] = React.useState<string | null>(null);

  const fetchShipmentTypePage = React.useCallback(async (opts: { page: number; append: boolean }) => {
    const { page, append } = opts;
    if (!append) setError(null);
    if (append) setLoadingMore(true);
    else {
      setLoading(true);
      listPageMetaRef.current = null;
    }
    try {
      const payload = buildShipmentTypeListPayload(page, listPageMetaRef.current);
      const resp = await apiPostJson<ShipmentTypeListApiResponse>('/api/Data/ShipmentType', payload);
      assertSucceded(resp);
      const data = resp?.Result?.Data ?? [];
      const pg = resp?.Result?.Page;
      if (
        pg &&
        typeof pg.TotalCount === 'number' &&
        typeof pg.PageCount === 'number' &&
        pg.TotalCount >= 0 &&
        pg.PageCount >= 0
      ) {
        listPageMetaRef.current = { totalCount: pg.TotalCount, pageCount: pg.PageCount };
      }
      const mapped = data.map(mapRow).filter((r): r is ShipmentTypeCardRow => r != null);
      setRows((prev) => {
        if (!append) return mapped;
        const merged = [...prev, ...mapped];
        const seen = new Set<number>();
        return merged.filter((r) => {
          if (seen.has(r.id)) return false;
          seen.add(r.id);
          return true;
        });
      });
      setPageNumber(page);
      if (mapped.length === 0) setHasMore(false);
      else if (
        pg &&
        typeof pg.PageCount === 'number' &&
        pg.PageCount > 0 &&
        typeof pg.Number === 'number'
      ) {
        setHasMore(pg.Number < pg.PageCount);
      } else if (mapped.length < PAGE_SIZE) setHasMore(false);
      else setHasMore(true);
    } catch (e) {
      if (!append) {
        setError(e instanceof Error ? e.message : 'Veri alınamadı.');
        setRows([]);
        setHasMore(false);
      } else {
        showErrorToast({
          title: 'Sayfa yüklenemedi',
          message: e instanceof Error ? e.message : 'Sonraki sayfa alınamadı.',
        });
      }
    } finally {
      if (append) setLoadingMore(false);
      else setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    setHasMore(true);
    void fetchShipmentTypePage({ page: 1, append: false });
  }, [fetchShipmentTypePage]);

  const fetchShipmentTypeById = React.useCallback(async (id: number) => {
    const payload = {
      Format: null,
      Filter: buildAndDynamicFilter([`(x.Id == ${id})`]),
      Sort: null,
      Page: {
        Size: 20,
        TotalCount: -1,
        PageCount: 1,
        Number: 1,
      },
    };
    const resp = await apiPostJson<ShipmentTypeListApiResponse>('/api/Data/ShipmentType', payload);
    assertSucceded(resp);
    const data = resp?.Result?.Data ?? [];
    return (data[0] as ShipmentTypeDetailApiRow | undefined) ?? null;
  }, []);

  function resetForm() {
    setEditingId(null);
    setDetailLoading(false);
    setRowGuidDraft(null);
    setCodeDraft('');
    setNameDraft('');
    setDeliveryModeDraft(null);
    setShipmentModeDraft(null);
    setMaxKgDraft('');
    setCreatedBySnapshot(null);
    setCreatedAtSnapshot(null);
  }

  function openCreate() {
    resetForm();
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    resetForm();
  }

  function openEdit(item: ShipmentTypeCardRow) {
    resetForm();
    setEditingId(item.id);
    setFormOpen(true);
  }

  function applyDetail(d: ShipmentTypeDetailApiRow) {
    setRowGuidDraft(typeof d.RowGuid === 'string' && d.RowGuid.trim() ? d.RowGuid.trim() : null);
    setCodeDraft(strTrim(d.Code));
    setNameDraft(coerceName(d.Name));
    setDeliveryModeDraft(normalizeDeliveryMode(d.DeliveryMode ?? d.deliveryMode ?? undefined));
    setShipmentModeDraft(normalizeShipmentMode(d.ShipmentMode ?? d.shipmentMode ?? undefined));
    setMaxKgDraft(
      (() => {
        const m = d.MaxKg;
        if (m == null || m === '') return '';
        const n = typeof m === 'number' ? m : Number(String(m).replace(',', '.'));
        if (!Number.isFinite(n)) return '';
        return String(n);
      })()
    );
    setCreatedBySnapshot(
      pickApiString(d.CreatedBy) ?? pickApiString(d.createdBy)
    );
    setCreatedAtSnapshot(
      pickApiString(d.CreatedAt) ?? pickApiString(d.createdAt)
    );
  }

  React.useEffect(() => {
    if (!formOpen || editingId == null) {
      setDetailLoading(false);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    (async () => {
      try {
        const detail = await fetchShipmentTypeById(editingId);
        if (cancelled) return;
        if (!detail) {
          showErrorToast({ title: 'Bulunamadı', message: 'Nakliye tipi detayı alınamadı.' });
          closeForm();
          return;
        }
        applyDetail(detail);
      } catch (e) {
        if (!cancelled) {
          showErrorToast({
            title: 'Hata',
            message: e instanceof Error ? e.message : 'Detay yüklenemedi.',
          });
        }
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [formOpen, editingId, fetchShipmentTypeById]);

  React.useEffect(() => {
    if (pickerOpen) setPickerQuery('');
  }, [pickerOpen]);

  async function onRefresh() {
    setRefreshing(true);
    try {
      setHasMore(true);
      await fetchShipmentTypePage({ page: 1, append: false });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yenilenemedi.');
    } finally {
      setRefreshing(false);
    }
  }

  function onEndReached() {
    if (loading || refreshing || loadingMore || !hasMore) return;
    void fetchShipmentTypePage({ page: pageNumber + 1, append: true });
  }

  async function saveShipmentType() {
    const code = codeDraft.trim();
    const name = nameDraft.trim();
    if (!code || !name) {
      showErrorToast({ title: 'Eksik alan', message: 'Code ve Name zorunludur.' });
      return;
    }
    let maxKg: number | null = null;
    if (maxKgDraft.trim()) {
      const n = Number(maxKgDraft.trim().replace(',', '.'));
      if (!Number.isFinite(n) || n < 0) {
        showErrorToast({ title: 'Geçersiz', message: 'MaxKg geçerli bir sayı olmalıdır.' });
        return;
      }
      maxKg = n;
    }

    const deliveryModeId = deliveryModeDraftToApiId(deliveryModeDraft);
    const shipmentModeId = shipmentModeDraftToApiId(shipmentModeDraft);

    const isEdit = editingId != null;
    const createdBy =
      (isEdit ? createdBySnapshot ?? user?.UserName : user?.UserName) ?? NULL;
    const createdAt = isEdit ? createdAtSnapshot ?? null : new Date().toISOString();

    const body: Record<string, unknown> = {
      Id: editingId ?? -1,
      Code: code || NULL,
      Name: name || NULL,
      DeliveryMode: deliveryModeId ?? null,
      ShipmentMode: shipmentModeId ?? null,
      MaxKg: maxKg ?? null,
      RowGuid: rowGuidDraft != null && rowGuidDraft.trim() ? rowGuidDraft.trim() : NULL,
      CreatedBy: createdBy,
      CreatedAt: createdAt,
    };

    setSaving(true);
    try {
      const resp = isEdit
        ? await apiPutJson<ShipmentTypeUpsertResponse>(`/api/Data/ShipmentType/${editingId}`, {
            Body: body,
            Format: null,
          })
        : await apiPostJson<ShipmentTypeUpsertResponse>('/api/Data/ShipmentType', {
            Body: body,
            Format: null,
          });
      assertSucceded(resp);
      const raw = resp?.Result;
      const apiRow = Array.isArray(raw) ? raw[0] : raw;
      if (!apiRow || typeof apiRow.Id !== 'number') {
        throw new Error('Sunucu yanıt vermedi.');
      }
      showSuccessToast({
        title: isEdit ? 'Kaydedildi' : 'Oluşturuldu',
        message: isEdit ? 'Nakliye tipi güncellendi.' : 'Yeni nakliye tipi kaydedildi.',
      });
      closeForm();
      setHasMore(true);
      await fetchShipmentTypePage({ page: 1, append: false });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: 'Kaydedilemedi',
        message: e instanceof Error ? e.message : 'Bir hata oluştu.',
      });
    } finally {
      setSaving(false);
    }
  }

  const selectedDeliveryLabel =
    deliveryModeDraft == null ? null : deliveryModeLabel(deliveryModeDraft) ?? deliveryModeDraft;

  const selectedShipmentLabel =
    shipmentModeDraft == null ? null : shipmentModeLabel(shipmentModeDraft) ?? shipmentModeDraft;

  const staticPickerRows = React.useMemo((): PickerListRow[] => {
    const q = pickerQuery.trim().toLowerCase();
    const match = (a: string) => !q || a.toLowerCase().includes(q);
    if (pickerOpen === 'deliveryMode') {
      return DELIVERY_MODE_OPTIONS.filter((o) => match(o.label) || match(o.value)).map((o) => ({
        id: o.id,
        code: o.value,
        title: o.label,
      }));
    }
    if (pickerOpen === 'shipmentMode') {
      return SHIPMENT_MODE_OPTIONS.filter((o) => match(o.label) || match(o.value)).map((o) => ({
        id: o.id,
        code: o.value,
        title: o.label,
      }));
    }
    return [];
  }, [pickerOpen, pickerQuery]);

  function pickerTitle() {
    if (pickerOpen === 'deliveryMode') return 'DeliveryMode';
    if (pickerOpen === 'shipmentMode') return 'ShipmentMode';
    return '';
  }

  const listBottomPad = 88 + insets.bottom;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleIconWrap}>
            <MaterialIcons name="local-shipping" size={20} color={PRIMARY} />
          </View>
          <Text style={styles.title}>Nakliye Tipleri</Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={18} color="#B91C1C" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <FlatList
          data={rows}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[styles.listContent, { paddingBottom: listBottomPad }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
          onEndReachedThreshold={0.45}
          onEndReached={onEndReached}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoad}>
                <ActivityIndicator color={PRIMARY} />
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openEdit(item)}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              accessibilityRole="button"
              accessibilityLabel={`Nakliye tipi ${item.code || item.id}`}>
              <View style={styles.cardTop}>
                <View style={styles.cardMain}>
                  <Text style={styles.code} numberOfLines={2}>
                    {item.code || '—'}
                  </Text>
                  <Text style={styles.name} numberOfLines={3}>
                    {item.name}
                  </Text>
                  {item.description ? (
                    <Text style={styles.desc} numberOfLines={4}>
                      {item.description}
                    </Text>
                  ) : null}
                  <View style={styles.metaRow}>
                    <View style={styles.badge}>
                      <MaterialIcons name="local-shipping" size={14} color={PRIMARY} />
                      <Text style={styles.badgeText}>
                        Teslimat:{' '}
                        {item.deliveryMode
                          ? deliveryModeLabel(item.deliveryMode) ?? item.deliveryMode
                          : '—'}
                      </Text>
                    </View>
                    <View style={styles.badge}>
                      <MaterialIcons name="fire-truck" size={14} color={PRIMARY} />
                      <Text style={styles.badgeText}>
                        Taşıma:{' '}
                        {item.shipmentMode
                          ? shipmentModeLabel(item.shipmentMode) ?? item.shipmentMode
                          : '—'}
                      </Text>
                    </View>
                    {item.maxKg != null ? (
                      <View style={styles.badge}>
                        <MaterialIcons name="scale" size={14} color={MUTED} />
                        <Text style={styles.badgeText}>Max {item.maxKg} kg</Text>
                      </View>
                    ) : null}
                    {item.sortOrder != null ? (
                      <View style={styles.badge}>
                        <MaterialIcons name="sort" size={14} color={PRIMARY} />
                        <Text style={styles.badgeText}>Sıra {item.sortOrder}</Text>
                      </View>
                    ) : null}
                    {item.isActive != null ? (
                      <View style={[styles.badge, item.isActive ? styles.badgeOk : styles.badgeOff]}>
                        <MaterialIcons
                          name={item.isActive ? 'check-circle' : 'cancel'}
                          size={14}
                          color={item.isActive ? '#15803D' : MUTED}
                        />
                        <Text style={[styles.badgeText, item.isActive ? styles.badgeTextOk : styles.badgeTextOff]}>
                          {item.isActive ? 'Aktif' : 'Pasif'}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>
              <Text style={styles.footerId}>#{item.id}</Text>
              <View style={styles.cardFooter}>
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
                <ActivityIndicator color={PRIMARY} size="large" />
                <Text style={styles.emptySub}>Yükleniyor...</Text>
              </View>
            ) : (
              <View style={styles.empty}>
                <MaterialIcons name="local-shipping" size={40} color={BORDER} />
                <Text style={styles.emptyTitle}>Kayıt yok</Text>
                <Text style={styles.emptySub}>Nakliye tipi bulunamadı.</Text>
              </View>
            )
          }
        />
      </View>

      <Pressable
        onPress={openCreate}
        style={[styles.fab, { bottom: 18 + insets.bottom }]}
        accessibilityRole="button"
        accessibilityLabel="Yeni nakliye tipi">
        <MaterialIcons name="add" size={28} color="#FFFFFF" />
      </Pressable>

      <Modal
        visible={formOpen}
        animationType="slide"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (pickerOpen != null) setPickerOpen(null);
          else closeForm();
        }}>
        <View style={styles.addModalWrap}>
          <KeyboardAvoidingView
            style={styles.modalRoot}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
            <View style={styles.modalHeader}>
              <Pressable
                onPress={closeForm}
                style={styles.modalBackBtn}
                accessibilityRole="button"
                accessibilityLabel="Geri">
                <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
              </Pressable>
              <Text style={styles.modalTitle}>
                {editingId != null ? 'Nakliye tipi düzenle' : 'Nakliye tipi ekle'}
              </Text>
              <Pressable
                onPress={saveShipmentType}
                disabled={saving || (editingId != null && detailLoading)}
                style={[
                  styles.modalHeaderBtn,
                  (saving || (editingId != null && detailLoading)) && styles.modalHeaderBtnDisabled,
                ]}
                accessibilityRole="button">
                {saving ? (
                  <ActivityIndicator color={PRIMARY} size="small" />
                ) : (
                  <Text style={styles.modalHeaderBtnPrimary}>Kaydet</Text>
                )}
              </Pressable>
            </View>

            {editingId != null && detailLoading ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator color={PRIMARY} />
                <Text style={styles.modalLoadingText}>Kayıt yükleniyor…</Text>
              </View>
            ) : (
              <ScrollView
                style={styles.modalScroll}
                contentContainerStyle={styles.modalScrollContent}
                keyboardShouldPersistTaps="handled">
                <Text style={[styles.fieldLabel, styles.fieldLabelFirst]}>Code *</Text>
                <TextInput
                  value={codeDraft}
                  onChangeText={setCodeDraft}
                  placeholder="Code"
                  placeholderTextColor={MUTED}
                  autoCapitalize="none"
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>DeliveryMode</Text>
                <Pressable
                  onPress={() => setPickerOpen('deliveryMode')}
                  style={styles.fieldSelect}
                  accessibilityRole="button">
                  <Text
                    style={selectedDeliveryLabel ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                    {selectedDeliveryLabel ?? 'Seçin…'}
                  </Text>
                  <MaterialIcons name="chevron-right" size={22} color={MUTED} />
                </Pressable>
                {deliveryModeDraft != null ? (
                  <Pressable onPress={() => setDeliveryModeDraft(null)} style={styles.clearChip}>
                    <Text style={styles.clearChipText}>Temizle</Text>
                  </Pressable>
                ) : null}

                <Text style={styles.fieldLabel}>ShipmentMode</Text>
                <Pressable
                  onPress={() => setPickerOpen('shipmentMode')}
                  style={styles.fieldSelect}
                  accessibilityRole="button">
                  <Text
                    style={selectedShipmentLabel ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                    {selectedShipmentLabel ?? 'Seçin…'}
                  </Text>
                  <MaterialIcons name="chevron-right" size={22} color={MUTED} />
                </Pressable>
                {shipmentModeDraft != null ? (
                  <Pressable onPress={() => setShipmentModeDraft(null)} style={styles.clearChip}>
                    <Text style={styles.clearChipText}>Temizle</Text>
                  </Pressable>
                ) : null}

                <Text style={styles.fieldLabel}>Name *</Text>
                <TextInput
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder="Name"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>MaxKg</Text>
                <TextInput
                  value={maxKgDraft}
                  onChangeText={setMaxKgDraft}
                  placeholder="MaxKg"
                  placeholderTextColor={MUTED}
                  keyboardType="decimal-pad"
                  style={[styles.fieldInput]}
                />
              </ScrollView>
            )}
          </KeyboardAvoidingView>

          {pickerOpen != null ? (
            <View style={styles.pickerLayer} pointerEvents="box-none">
              <Pressable
                style={styles.pickerBackdrop}
                onPress={() => setPickerOpen(null)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
              />
              <View style={styles.pickerSheet}>
                <View style={styles.pickerSheetHeader}>
                  <Pressable
                    onPress={() => setPickerOpen(null)}
                    style={styles.pickerSheetBackBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Geri">
                    <MaterialIcons name="arrow-back" size={22} color={TEXT} />
                  </Pressable>
                  <Text style={styles.pickerSheetTitle}>{pickerTitle()}</Text>
                  <View style={styles.pickerHeaderSpacer} />
                </View>
                <TextInput
                  value={pickerQuery}
                  onChangeText={setPickerQuery}
                  placeholder="Ara…"
                  placeholderTextColor={MUTED}
                  style={styles.pickerSearch}
                />
                <FlatList
                  data={staticPickerRows}
                  keyExtractor={(item) => String(item.id)}
                  style={styles.pickerList}
                  keyboardShouldPersistTaps="handled"
                  renderItem={({ item: row }) => (
                    <Pressable
                      style={styles.pickerRow}
                      onPress={() => {
                        if (pickerOpen === 'deliveryMode') {
                          const o = DELIVERY_MODE_OPTIONS.find((x) => x.id === row.id);
                          if (o) setDeliveryModeDraft(o.value);
                        } else if (pickerOpen === 'shipmentMode') {
                          const o = SHIPMENT_MODE_OPTIONS.find((x) => x.id === row.id);
                          if (o) setShipmentModeDraft(o.value);
                        }
                        setPickerOpen(null);
                      }}>
                      <Text style={styles.pickerRowTitle} numberOfLines={2}>
                        {row.title}
                      </Text>
                    </Pressable>
                  )}
                  ListEmptyComponent={<Text style={styles.pickerEmpty}>Sonuç yok</Text>}
                />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  titleIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: '900', color: TEXT },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    marginBottom: 12,
  },
  errorText: { flex: 1, color: '#B91C1C', fontSize: 13, fontWeight: '600' },
  listContent: { flexGrow: 1 },
  sep: { height: 10 },
  card: {
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 14,
  },
  cardPressed: { opacity: 0.92 },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardMain: { flex: 1, minWidth: 0 },
  code: { color: PRIMARY, fontSize: 13, fontWeight: '900' },
  name: { color: TEXT, fontSize: 16, fontWeight: '800', marginTop: 4 },
  desc: { color: MUTED, fontSize: 13, fontWeight: '500', marginTop: 8, lineHeight: 18 },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
    alignItems: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: BORDER,
    alignSelf: 'flex-start',
  },
  badgeOk: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  badgeOff: {
    backgroundColor: '#F8FAFC',
  },
  badgeText: { fontSize: 11, fontWeight: '800', color: PRIMARY },
  badgeTextOk: { color: '#15803D' },
  badgeTextOff: { color: MUTED },
  updated: { marginTop: 8, fontSize: 11, fontWeight: '600', color: MUTED },
  footerId: { marginTop: 10, color: MUTED, fontSize: 11, fontWeight: '700' },
  cardFooter: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerActionText: { color: PRIMARY, fontSize: 13, fontWeight: '800' },
  empty: {
    paddingTop: 48,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { color: TEXT, fontSize: 16, fontWeight: '800' },
  emptySub: { color: MUTED, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  footerLoad: { paddingVertical: 16, alignItems: 'center' },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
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
  addModalWrap: { flex: 1 },
  modalRoot: { flex: 1, backgroundColor: BG },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 8,
    paddingRight: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    backgroundColor: CARD,
  },
  modalBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: TEXT, flex: 1, textAlign: 'center' },
  modalHeaderBtn: { minWidth: 72, paddingVertical: 8, paddingHorizontal: 4 },
  modalHeaderBtnDisabled: { opacity: 0.5 },
  modalHeaderBtnPrimary: { fontSize: 16, fontWeight: '900', color: PRIMARY, textAlign: 'right' },
  modalLoading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  modalLoadingText: { color: MUTED, fontSize: 14, fontWeight: '600' },
  modalScroll: { flex: 1 },
  modalScrollContent: { padding: 16, paddingBottom: 40 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: MUTED,
    marginBottom: 6,
    marginTop: 12,
  },
  fieldLabelFirst: { marginTop: 0 },
  fieldInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontSize: 15,
    fontWeight: '600',
    color: TEXT,
    backgroundColor: CARD,
  },
  fieldSelect: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: CARD,
  },
  fieldSelectValue: { flex: 1, fontSize: 15, fontWeight: '600', color: TEXT },
  fieldSelectPlaceholder: { flex: 1, fontSize: 15, fontWeight: '600', color: MUTED },
  clearChip: { alignSelf: 'flex-start', marginTop: 6 },
  clearChipText: { fontSize: 12, fontWeight: '700', color: PRIMARY },
  pickerLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    elevation: 24,
    justifyContent: 'flex-end',
  },
  pickerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  pickerSheet: {
    width: '100%',
    maxHeight: '78%',
    backgroundColor: CARD,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 16,
  },
  pickerSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  pickerSheetBackBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerSheetTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: TEXT,
    flex: 1,
    textAlign: 'center',
    minWidth: 0,
  },
  pickerHeaderSpacer: { width: 36, height: 36 },
  pickerSearch: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    fontSize: 15,
    fontWeight: '600',
    color: TEXT,
  },
  pickerList: { maxHeight: 380 },
  pickerRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  pickerRowTitle: { fontSize: 15, fontWeight: '800', color: TEXT },
  pickerEmpty: { textAlign: 'center', color: MUTED, padding: 24, fontWeight: '600' },
});
