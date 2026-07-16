import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import { buildAndDynamicFilter } from '@/components/medikal-common/dynamicFilter';
import { useAuth } from '@/providers/auth';
import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { format, parseISO } from 'date-fns';
import { tr } from 'date-fns/locale';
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
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const NULL = '[[NULL]]';

function strTrim(v: unknown): string {
  if (v == null) return '';
  return String(v).trim();
}

function formatDateDisplay(iso: string | null | undefined): string {
  if (!iso || !String(iso).trim()) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return strTrim(iso);
    return d.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return strTrim(iso);
  }
}

function parseApiDateToLocal(iso: string | null | undefined, fallback: Date): Date {
  if (!iso || !String(iso).trim()) return fallback;
  try {
    const d = parseISO(String(iso).trim());
    if (Number.isNaN(d.getTime())) return new Date(iso);
    return d;
  } catch {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? fallback : d;
  }
}

/** API örnekleri +03:00 gün başı. */
function toApiDateAtStart(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}T00:00:00+03:00`;
}

function formatDateBtn(d: Date) {
  return format(d, 'd MMM yyyy', { locale: tr });
}

function currencyDisplayName(name: unknown): string {
  if (Array.isArray(name)) {
    const first = name.find((x) => x != null && strTrim(x));
    return first != null ? strTrim(first) : '';
  }
  if (typeof name === 'string' && name.trim()) return name.trim();
  return '';
}

type PriceListMApiRow = {
  Id?: number | null;
  Code?: string | number | null;
  Name?: string | number | null;
  IsActive?: boolean | null;
  StartDate?: string | null;
  EndDate?: string | null;
  IntegrationId?: number | null;
  CurrencyCode?: string | null;
  Details?: string | null;
  PriceListCode?: string | number | null;
  RowGuid?: string | null;
  CreatedBy?: string | null;
  CreatedAt?: string | null;
};

type CurrencyApiRow = {
  Id?: number | null;
  Code?: string | null;
  Name?: (string | null)[] | string | null;
  Symbol?: string | null;
  GlobalCode?: string | null;
};

type ListPageInfo = {
  Size?: number | null;
  Number?: number | null;
  TotalCount?: number | null;
  PageCount?: number | null;
};

type PriceListMListApiResponse = {
  Result?: {
    Data?: PriceListMApiRow[] | null;
    Page?: ListPageInfo | null;
    PageInfo?: ListPageInfo | null;
  } | null;
  Succeded?: boolean;
  Message?: string;
};

type CurrencyListApiResponse = {
  Result?: { Data?: CurrencyApiRow[] | null; PageInfo?: ListPageInfo | null; Page?: ListPageInfo | null } | null;
  Succeded?: boolean;
  Message?: string;
};

type PriceListMUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: PriceListMApiRow | PriceListMApiRow[] | null;
};

type PriceListMCardRow = {
  id: number;
  code: string;
  name: string;
  isActive: boolean | null;
  startDate: string | null;
  endDate: string | null;
  integrationId: number | null;
  currencyCode: string;
  details: string;
  priceListCode: string;
  createdBy: string;
  createdAt: string | null;
  raw: PriceListMApiRow;
};

type CurrencyPickerRow = { id: number; code: string; name: string; subtitle: string };

const PAGE_SIZE = 20;

const CURRENCY_LIST_PAYLOAD = {
  Format: null as null,
  Filter: [] as unknown[],
  Sort: null as null,
  Page: { Size: 50, TotalCount: -1, PageCount: -1, Number: 1 },
};

function buildListPayload(pageNumber: number, meta: { totalCount: number; pageCount: number } | null) {
  return {
    Format: null as null,
    Filter: [] as unknown[],
    Sort: null as null,
    Page: {
      Size: PAGE_SIZE,
      TotalCount: meta?.totalCount ?? -1,
      PageCount: meta?.pageCount ?? -1,
      Number: pageNumber,
    },
  };
}

function mapRow(it: PriceListMApiRow): PriceListMCardRow | null {
  if (typeof it.Id !== 'number') return null;
  const integrationId =
    typeof it.IntegrationId === 'number' && Number.isFinite(it.IntegrationId) ? it.IntegrationId : null;
  return {
    id: it.Id,
    code: strTrim(it.Code) || '—',
    name: strTrim(it.Name) || strTrim(it.Code) || '—',
    isActive: typeof it.IsActive === 'boolean' ? it.IsActive : null,
    startDate: typeof it.StartDate === 'string' && it.StartDate.trim() ? it.StartDate.trim() : null,
    endDate: typeof it.EndDate === 'string' && it.EndDate.trim() ? it.EndDate.trim() : null,
    integrationId,
    currencyCode: strTrim(it.CurrencyCode),
    details: strTrim(it.Details),
    priceListCode: strTrim(it.PriceListCode),
    createdBy: strTrim(it.CreatedBy),
    createdAt: typeof it.CreatedAt === 'string' && it.CreatedAt.trim() ? it.CreatedAt.trim() : null,
    raw: it,
  };
}

function mapCurrencyToPicker(it: CurrencyApiRow): CurrencyPickerRow | null {
  if (typeof it.Id !== 'number') return null;
  const code = strTrim(it.Code);
  if (!code) return null;
  const n = currencyDisplayName(it.Name);
  const sub = [strTrim(it.Symbol), strTrim(it.GlobalCode)].filter(Boolean).join(' · ');
  return { id: it.Id, code, name: n || code, subtitle: sub || code };
}

export default function TicariFiyatListeleri() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [rows, setRows] = React.useState<PriceListMCardRow[]>([]);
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

  const [codeDraft, setCodeDraft] = React.useState('');
  const [nameDraft, setNameDraft] = React.useState('');
  const [isActiveDraft, setIsActiveDraft] = React.useState(true);
  const [startDate, setStartDate] = React.useState(() => new Date());
  const [endDate, setEndDate] = React.useState(() => {
    const t = new Date();
    t.setDate(t.getDate() + 1);
    return t;
  });
  const [integrationIdDraft, setIntegrationIdDraft] = React.useState('');
  const [currencyCodeDraft, setCurrencyCodeDraft] = React.useState('');
  const [detailsDraft, setDetailsDraft] = React.useState('');
  const [priceListCodeDraft, setPriceListCodeDraft] = React.useState('');
  const [rowGuidSnapshot, setRowGuidSnapshot] = React.useState<string | null>(null);
  const [createdBySnapshot, setCreatedBySnapshot] = React.useState<string | null>(null);
  const [createdAtSnapshot, setCreatedAtSnapshot] = React.useState<string | null>(null);

  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [pickerQuery, setPickerQuery] = React.useState('');
  const [lookupLoading, setLookupLoading] = React.useState(false);
  const [currencyRows, setCurrencyRows] = React.useState<CurrencyPickerRow[]>([]);
  const currencyCacheRef = React.useRef<CurrencyPickerRow[] | null>(null);

  const [iosDateKey, setIosDateKey] = React.useState<'start' | 'end' | null>(null);
  const [iosDateDraft, setIosDateDraft] = React.useState<Date>(new Date());

  const fetchPage = React.useCallback(async (opts: { page: number; append: boolean }) => {
    const { page, append } = opts;
    if (!append) setError(null);
    if (append) setLoadingMore(true);
    else {
      setLoading(true);
      listPageMetaRef.current = null;
    }
    try {
      const payload = buildListPayload(page, listPageMetaRef.current);
      const resp = await apiPostJson<PriceListMListApiResponse>('/api/Data/PriceListM', payload);
      assertSucceded(resp);
      const data = resp?.Result?.Data ?? [];
      const pg = resp?.Result?.PageInfo ?? resp?.Result?.Page;
      if (
        pg &&
        typeof pg.TotalCount === 'number' &&
        typeof pg.PageCount === 'number' &&
        pg.TotalCount >= 0 &&
        pg.PageCount >= 0
      ) {
        listPageMetaRef.current = { totalCount: pg.TotalCount, pageCount: pg.PageCount };
      }
      const mapped = data.map(mapRow).filter((r): r is PriceListMCardRow => r != null);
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

  const fetchPriceListMById = React.useCallback(async (id: number) => {
    const payload = {
      Format: null as null,
      Filter: buildAndDynamicFilter([`(x.Id == ${id})`]),
      Sort: null as null,
      Page: { Size: 20, TotalCount: -1, PageCount: 1, Number: 1 },
    };
    const resp = await apiPostJson<PriceListMListApiResponse>('/api/Data/PriceListM', payload);
    assertSucceded(resp);
    const data = resp?.Result?.Data ?? [];
    return (data[0] as PriceListMApiRow | undefined) ?? null;
  }, []);

  React.useEffect(() => {
    setHasMore(true);
    void fetchPage({ page: 1, append: false });
  }, [fetchPage]);

  const resetForm = React.useCallback(() => {
    setEditingId(null);
    setDetailLoading(false);
    setCodeDraft('');
    setNameDraft('');
    setIsActiveDraft(true);
    setStartDate(new Date());
    const t = new Date();
    t.setDate(t.getDate() + 1);
    setEndDate(t);
    setIntegrationIdDraft('');
    setCurrencyCodeDraft('');
    setDetailsDraft('');
    setPriceListCodeDraft('');
    setRowGuidSnapshot(null);
    setCreatedBySnapshot(null);
    setCreatedAtSnapshot(null);
  }, []);

  const closeForm = React.useCallback(() => {
    setFormOpen(false);
    setPickerOpen(false);
    setIosDateKey(null);
    resetForm();
  }, [resetForm]);

  function openCreate() {
    resetForm();
    setFormOpen(true);
  }

  function applyDetail(d: PriceListMApiRow) {
    setCodeDraft(strTrim(d.Code));
    setNameDraft(strTrim(d.Name));
    setIsActiveDraft(d.IsActive !== false);
    const s = new Date();
    setStartDate(parseApiDateToLocal(d.StartDate, s));
    const t = new Date();
    t.setDate(t.getDate() + 1);
    setEndDate(parseApiDateToLocal(d.EndDate, t));
    setIntegrationIdDraft(
      typeof d.IntegrationId === 'number' && Number.isFinite(d.IntegrationId) ? String(d.IntegrationId) : ''
    );
    setCurrencyCodeDraft(strTrim(d.CurrencyCode));
    setDetailsDraft(strTrim(d.Details));
    setPriceListCodeDraft(strTrim(d.PriceListCode));
    setRowGuidSnapshot(typeof d.RowGuid === 'string' && d.RowGuid.trim() ? d.RowGuid.trim() : null);
    setCreatedBySnapshot(
      typeof d.CreatedBy === 'string' && d.CreatedBy.trim() ? d.CreatedBy.trim() : null
    );
    setCreatedAtSnapshot(
      typeof d.CreatedAt === 'string' && d.CreatedAt.trim() ? d.CreatedAt.trim() : null
    );
  }

  function openEdit(item: PriceListMCardRow) {
    resetForm();
    setEditingId(item.id);
    applyDetail(item.raw);
    setFormOpen(true);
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
        const detail = await fetchPriceListMById(editingId);
        if (cancelled) return;
        if (!detail) {
          showErrorToast({ title: 'Bulunamadı', message: 'Fiyat listesi detayı alınamadı.' });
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
  }, [formOpen, editingId, fetchPriceListMById, closeForm]);

  React.useEffect(() => {
    if (pickerOpen) setPickerQuery('');
  }, [pickerOpen]);

  React.useEffect(() => {
    if (!pickerOpen) return;
    let cancelled = false;
    setLookupLoading(true);
    (async () => {
      try {
        const cached = currencyCacheRef.current;
        if (cached) {
          if (!cancelled) setCurrencyRows(cached);
        } else {
          const resp = await apiPostJson<CurrencyListApiResponse>('/api/Data/Currency', CURRENCY_LIST_PAYLOAD);
          assertSucceded(resp);
          const data = resp?.Result?.Data ?? [];
          const mapped = data.map(mapCurrencyToPicker).filter((r): r is CurrencyPickerRow => r != null);
          if (!cancelled) {
            currencyCacheRef.current = mapped;
            setCurrencyRows(mapped);
          }
        }
      } catch {
        if (!cancelled) {
          setCurrencyRows([]);
          showErrorToast({ title: 'Para birimi', message: 'Currency listesi yüklenemedi.' });
        }
      } finally {
        if (!cancelled) setLookupLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pickerOpen]);

  function openDatePicker(key: 'start' | 'end') {
    const current = key === 'start' ? startDate : endDate;
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        onChange: (e: DateTimePickerEvent, selected?: Date) => {
          if (e.type === 'set' && selected) {
            if (key === 'start') setStartDate(selected);
            else setEndDate(selected);
          }
        },
      });
      return;
    }
    setIosDateKey(key);
    setIosDateDraft(current);
  }

  function confirmIosDate() {
    if (!iosDateKey) return;
    if (iosDateKey === 'start') setStartDate(iosDateDraft);
    else setEndDate(iosDateDraft);
    setIosDateKey(null);
  }

  const filteredCurrencies = React.useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return currencyRows;
    return currencyRows.filter(
      (r) =>
        r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.subtitle.toLowerCase().includes(q)
    );
  }, [currencyRows, pickerQuery]);

  const currencyLabel = () => (currencyCodeDraft.trim() ? currencyCodeDraft : null);

  async function savePriceListM() {
    const isEdit = editingId != null;
    const code = codeDraft.trim();
    const name = nameDraft.trim();
    if (!code || !name) {
      showErrorToast({ title: 'Eksik alan', message: 'Code ve Name zorunludur.' });
      return;
    }
    let integrationId: number | null = null;
    if (integrationIdDraft.trim()) {
      const n = Number(integrationIdDraft.trim());
      if (!Number.isFinite(n) || !Number.isInteger(n)) {
        showErrorToast({ title: 'Geçersiz', message: 'IntegrationId tam sayı olmalıdır.' });
        return;
      }
      integrationId = n;
    }

    const createdAt = isEdit
      ? createdAtSnapshot && createdAtSnapshot.trim()
        ? createdAtSnapshot
        : new Date().toISOString()
      : new Date().toISOString();
    const createdBy = (isEdit ? createdBySnapshot ?? user?.UserName : user?.UserName) ?? NULL;

    const body: Record<string, unknown> = {
      Id: isEdit ? editingId : -1,
      Code: code,
      Name: name,
      IsActive: isActiveDraft,
      StartDate: toApiDateAtStart(startDate),
      EndDate: toApiDateAtStart(endDate),
      IntegrationId: integrationId,
      CurrencyCode: currencyCodeDraft.trim() || NULL,
      Details: detailsDraft.trim() || NULL,
      PriceListCode: priceListCodeDraft.trim() || NULL,
      RowGuid: isEdit && rowGuidSnapshot && rowGuidSnapshot.trim() ? rowGuidSnapshot : NULL,
      CreatedAt: createdAt,
      CreatedBy: createdBy,
    };

    setSaving(true);
    try {
      const resp = isEdit
        ? await apiPutJson<PriceListMUpsertResponse>(`/api/Data/PriceListM/${editingId}`, {
            Body: body,
            Format: null,
          })
        : await apiPostJson<PriceListMUpsertResponse>('/api/Data/PriceListM', {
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
        message: isEdit ? 'Fiyat listesi güncellendi.' : 'Yeni fiyat listesi kaydedildi.',
      });
      closeForm();
      setHasMore(true);
      await fetchPage({ page: 1, append: false });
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

  async function onRefresh() {
    setRefreshing(true);
    try {
      setHasMore(true);
      await fetchPage({ page: 1, append: false });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yenilenemedi.');
    } finally {
      setRefreshing(false);
    }
  }

  function onEndReached() {
    if (loading || refreshing || loadingMore || !hasMore) return;
    void fetchPage({ page: pageNumber + 1, append: true });
  }

  const listBottomPad = 88 + insets.bottom;
  const isEdit = editingId != null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleIconWrap}>
            <MaterialIcons name="attach-money" size={20} color={PRIMARY} />
          </View>
          <Text style={styles.title}>Fiyat Listeleri</Text>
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
              style={styles.card}
              accessibilityRole="button"
              accessibilityLabel={`Fiyat listesi ${item.code}, düzenle`}>
              <View style={styles.cardMain}>
                <View style={styles.codeRow}>
                  <Text style={styles.code} numberOfLines={1}>
                    {item.code}
                  </Text>
                  {item.isActive != null ? (
                    <View style={[styles.badge, item.isActive ? styles.badgeOk : styles.badgeOff]}>
                      <MaterialIcons
                        name={item.isActive ? 'check-circle' : 'cancel'}
                        size={14}
                        color={item.isActive ? '#15803D' : MUTED}
                      />
                      <Text
                        style={[
                          styles.badgeText,
                          item.isActive ? styles.badgeTextOk : styles.badgeTextOff,
                        ]}>
                        {item.isActive ? 'Aktif' : 'Pasif'}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.name} numberOfLines={3}>
                  {item.name}
                </Text>
                {item.details ? (
                  <Text style={styles.detailsPreview} numberOfLines={2}>
                    {item.details}
                  </Text>
                ) : null}
                <View style={styles.datesRow}>
                  <View style={styles.badge}>
                    <MaterialIcons name="event" size={14} color={PRIMARY} />
                    <Text style={styles.badgeText}>Başlangıç: {formatDateDisplay(item.startDate)}</Text>
                  </View>
                  <View style={styles.badge}>
                    <MaterialIcons name="event" size={14} color={MUTED} />
                    <Text style={styles.badgeTextMuted2}>Bitiş: {formatDateDisplay(item.endDate)}</Text>
                  </View>
                </View>
                <View style={styles.metaRow}>
                  {item.currencyCode ? (
                    <View style={styles.badge}>
                      <MaterialIcons name="euro" size={14} color={PRIMARY} />
                      <Text style={styles.badgeText} numberOfLines={1}>
                        {item.currencyCode}
                      </Text>
                    </View>
                  ) : null}
                  {item.priceListCode ? (
                    <View style={styles.badge}>
                      <MaterialIcons name="label" size={14} color={PRIMARY} />
                      <Text style={styles.badgeText} numberOfLines={1}>
                        {item.priceListCode}
                      </Text>
                    </View>
                  ) : null}
                  {item.integrationId != null ? (
                    <View style={styles.badge}>
                      <MaterialIcons name="link" size={14} color={MUTED} />
                      <Text style={styles.badgeTextMuted2}>Int. {item.integrationId}</Text>
                    </View>
                  ) : null}
                  {item.createdBy ? (
                    <View style={styles.badge}>
                      <MaterialIcons name="person-outline" size={14} color={MUTED} />
                      <Text style={styles.badgeTextMuted2} numberOfLines={1}>
                        {item.createdBy}
                      </Text>
                    </View>
                  ) : null}
                  {item.createdAt ? (
                    <View style={styles.badge}>
                      <MaterialIcons name="schedule" size={14} color={MUTED} />
                      <Text style={styles.badgeTextMuted2} numberOfLines={1}>
                        {formatDateDisplay(item.createdAt)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
              <View style={styles.cardFooter}>
                <View style={styles.cardFooterAction}>
                  <MaterialIcons name="edit" size={14} color={PRIMARY} />
                  <Text style={styles.cardFooterActionText}>Düzenle</Text>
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
                <MaterialIcons name="receipt-long" size={40} color={BORDER} />
                <Text style={styles.emptyTitle}>Kayıt yok</Text>
                <Text style={styles.emptySub}>Fiyat listesi bulunamadı.</Text>
              </View>
            )
          }
        />
      </View>

      <Pressable
        onPress={openCreate}
        style={[styles.fab, { bottom: 18 + insets.bottom }]}
        accessibilityRole="button"
        accessibilityLabel="Yeni fiyat listesi">
        <MaterialIcons name="add" size={28} color="#FFFFFF" />
      </Pressable>

      <Modal
        visible={formOpen}
        animationType="slide"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (pickerOpen) setPickerOpen(false);
          else if (iosDateKey) setIosDateKey(null);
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
              <Text style={styles.modalTitle} numberOfLines={1}>
                {isEdit ? 'Fiyat listesi düzenle' : 'Fiyat listesi ekle'}
              </Text>
              <Pressable
                onPress={savePriceListM}
                disabled={saving || (isEdit && detailLoading)}
                style={[
                  styles.modalHeaderBtn,
                  (saving || (isEdit && detailLoading)) && styles.modalHeaderBtnDisabled,
                ]}
                accessibilityRole="button">
                {saving ? (
                  <ActivityIndicator color={PRIMARY} size="small" />
                ) : (
                  <Text style={styles.modalHeaderBtnPrimary}>Kaydet</Text>
                )}
              </Pressable>
            </View>

            {isEdit && detailLoading ? (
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
                <Text style={styles.fieldLabel}>Name *</Text>
                <TextInput
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder="Name"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />
                <View style={styles.activeRow}>
                  <View style={styles.activeRowText}>
                    <Text style={styles.fieldLabel}>Aktif</Text>
                    <Text style={styles.activeHint}>Liste kullanıma açık olsun</Text>
                  </View>
                  <Switch
                    value={isActiveDraft}
                    onValueChange={setIsActiveDraft}
                    trackColor={{ true: '#A5B4FC', false: '#E2E8F0' }}
                    thumbColor={isActiveDraft ? PRIMARY : '#F4F4F5'}
                  />
                </View>
                <Text style={styles.fieldLabel}>StartDate</Text>
                <Pressable onPress={() => openDatePicker('start')} style={styles.fieldSelect} accessibilityRole="button">
                  <Text style={styles.fieldSelectValue}>{formatDateBtn(startDate)}</Text>
                  <MaterialIcons name="calendar-today" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.fieldLabel}>EndDate</Text>
                <Pressable onPress={() => openDatePicker('end')} style={styles.fieldSelect} accessibilityRole="button">
                  <Text style={styles.fieldSelectValue}>{formatDateBtn(endDate)}</Text>
                  <MaterialIcons name="calendar-today" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.fieldLabel}>IntegrationId</Text>
                <TextInput
                  value={integrationIdDraft}
                  onChangeText={setIntegrationIdDraft}
                  placeholder="IntegrationId (sayı, isteğe bağlı)"
                  placeholderTextColor={MUTED}
                  keyboardType="number-pad"
                  style={styles.fieldInput}
                />
                <Text style={styles.fieldLabel}>CurrencyCode</Text>
                <Pressable onPress={() => setPickerOpen(true)} style={styles.fieldSelect} accessibilityRole="button">
                  <Text
                    style={currencyLabel() ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}
                    numberOfLines={1}>
                    {currencyLabel() ?? 'Para birimi seçin…'}
                  </Text>
                  <MaterialIcons name="chevron-right" size={22} color={MUTED} />
                </Pressable>
                {currencyCodeDraft.trim() ? (
                  <Pressable
                    onPress={() => setCurrencyCodeDraft('')}
                    style={styles.clearChip}
                    accessibilityRole="button">
                    <Text style={styles.clearChipText}>Currency temizle</Text>
                  </Pressable>
                ) : null}
                <Text style={styles.fieldLabel}>Details</Text>
                <TextInput
                  value={detailsDraft}
                  onChangeText={setDetailsDraft}
                  placeholder="Details"
                  placeholderTextColor={MUTED}
                  multiline
                  textAlignVertical="top"
                  style={[styles.fieldInput, styles.textArea]}
                />
                <Text style={styles.fieldLabel}>PriceListCode</Text>
                <TextInput
                  value={priceListCodeDraft}
                  onChangeText={setPriceListCodeDraft}
                  placeholder="PriceListCode"
                  placeholderTextColor={MUTED}
                  autoCapitalize="none"
                  style={styles.fieldInput}
                />
              </ScrollView>
            )}
          </KeyboardAvoidingView>

          {pickerOpen ? (
            <View style={styles.pickerLayer} pointerEvents="box-none">
              <Pressable
                style={styles.pickerBackdrop}
                onPress={() => setPickerOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Kapat"
              />
              <View style={styles.pickerSheet}>
                <View style={styles.pickerSheetHeader}>
                  <Pressable
                    onPress={() => setPickerOpen(false)}
                    style={styles.pickerSheetBackBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Geri">
                    <MaterialIcons name="arrow-back" size={22} color={TEXT} />
                  </Pressable>
                  <Text style={styles.pickerSheetTitle}>Currency</Text>
                  <View style={styles.pickerHeaderSpacer} />
                </View>
                <TextInput
                  value={pickerQuery}
                  onChangeText={setPickerQuery}
                  placeholder="Ara…"
                  placeholderTextColor={MUTED}
                  style={styles.pickerSearch}
                />
                {lookupLoading ? (
                  <View style={styles.pickerLoad}>
                    <ActivityIndicator color={PRIMARY} />
                  </View>
                ) : (
                  <FlatList
                    data={filteredCurrencies}
                    keyExtractor={(r) => String(r.id)}
                    style={styles.pickerList}
                    keyboardShouldPersistTaps="handled"
                    renderItem={({ item: row }) => (
                      <Pressable
                        style={styles.pickerRow}
                        onPress={() => {
                          setCurrencyCodeDraft(row.code);
                          setPickerOpen(false);
                        }}>
                        <Text style={styles.pickerRowTitle} numberOfLines={2}>
                          {row.code}
                        </Text>
                        {row.name ? (
                          <Text style={styles.pickerRowSub} numberOfLines={2}>
                            {row.name}
                          </Text>
                        ) : null}
                        {row.subtitle ? (
                          <Text style={styles.pickerRowSub} numberOfLines={1}>
                            {row.subtitle}
                          </Text>
                        ) : null}
                      </Pressable>
                    )}
                    ListEmptyComponent={
                      <Text style={styles.pickerEmpty}>
                        {lookupLoading ? '…' : 'Sonuç yok'}
                      </Text>
                    }
                  />
                )}
              </View>
            </View>
          ) : null}

          {iosDateKey != null && Platform.OS === 'ios' ? (
            <View style={styles.iosDateOverlay}>
              <Pressable style={styles.pickerBackdrop} onPress={() => setIosDateKey(null)} />
              <View style={styles.iosDateSheet}>
                <View style={styles.iosDateHeader}>
                  <Pressable onPress={() => setIosDateKey(null)}>
                    <Text style={styles.iosDateCancel}>İptal</Text>
                  </Pressable>
                  <Text style={styles.iosDateTitle}>
                    {iosDateKey === 'start' ? 'Başlangıç' : 'Bitiş'}
                  </Text>
                  <Pressable onPress={confirmIosDate}>
                    <Text style={styles.iosDateOk}>Seç</Text>
                  </Pressable>
                </View>
                <DateTimePicker
                  value={iosDateDraft}
                  mode="date"
                  display="spinner"
                  onChange={(_e, d) => d && setIosDateDraft(d)}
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
  cardMain: { minWidth: 0 },
  cardFooter: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardFooterAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardFooterActionText: { color: PRIMARY, fontSize: 13, fontWeight: '800' },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  code: { color: PRIMARY, fontSize: 14, fontWeight: '900', flex: 1, minWidth: 0 },
  name: { color: TEXT, fontSize: 16, fontWeight: '800', marginTop: 6 },
  detailsPreview: { color: MUTED, fontSize: 12, fontWeight: '600', marginTop: 4, lineHeight: 16 },
  datesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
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
    maxWidth: '100%',
  },
  badgeOk: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  badgeOff: {
    backgroundColor: '#F8FAFC',
  },
  badgeText: { fontSize: 11, fontWeight: '800', color: PRIMARY, flexShrink: 1 },
  badgeTextOk: { color: '#15803D' },
  badgeTextOff: { color: MUTED },
  badgeTextMuted2: { fontSize: 11, fontWeight: '700', color: MUTED, flexShrink: 1 },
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
  modalHeaderBtn: { minWidth: 72, paddingVertical: 8, paddingHorizontal: 4 },
  modalHeaderBtnDisabled: { opacity: 0.5 },
  modalTitle: { fontSize: 16, fontWeight: '900', color: TEXT, flex: 1, textAlign: 'center' },
  modalHeaderBtnPrimary: { fontSize: 16, fontWeight: '900', color: PRIMARY, textAlign: 'right' },
  modalLoading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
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
  textArea: { minHeight: 100, paddingTop: Platform.OS === 'ios' ? 12 : 10 },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 8,
  },
  activeRowText: { flex: 1 },
  activeHint: { fontSize: 12, fontWeight: '600', color: MUTED, marginTop: 2 },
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
  pickerLayer: { ...StyleSheet.absoluteFillObject, zIndex: 1000, elevation: 24, justifyContent: 'flex-end' },
  pickerBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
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
  pickerLoad: { padding: 32, alignItems: 'center' },
  pickerRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  pickerRowTitle: { fontSize: 16, fontWeight: '800', color: TEXT },
  pickerRowSub: { fontSize: 13, fontWeight: '600', color: MUTED, marginTop: 2 },
  pickerEmpty: { textAlign: 'center', color: MUTED, padding: 24, fontWeight: '600' },
  iosDateOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 2000, justifyContent: 'flex-end' },
  iosDateSheet: { backgroundColor: CARD, borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingBottom: 16 },
  iosDateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  iosDateTitle: { fontSize: 16, fontWeight: '800', color: TEXT },
  iosDateCancel: { fontSize: 16, color: MUTED, fontWeight: '600' },
  iosDateOk: { fontSize: 16, color: PRIMARY, fontWeight: '800' },
});
