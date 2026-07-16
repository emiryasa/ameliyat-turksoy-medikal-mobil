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

type FirmListApiRow = {
  Id?: number | null;
  Code?: string | number | null;
  Name?: string | number | null;
  PaymentTypeId?: number | null;
  PaymentTypeCode?: string | null;
  RowGuid?: string | null;
  CreatedAt?: string | null;
  IsActive?: boolean | null;
};

type FirmDetailApiRow = FirmListApiRow & {
  FirmGroupId?: number | null;
  FirmGroupCode?: string | null;
  FirmGroupTitle?: string | null;
  SectorId?: number | null;
  SectorCode?: string | null;
  SectorName?: string | null;
  CategoryId?: number | null;
  CategoryCode?: string | null;
  CategoryName?: string | null;
  ZoneId?: number | null;
  ZoneCode?: string | null;
  ZoneName?: string | null;
  AuthUsers?: string | null;
  Groups?: string | null;
  PriceListCode?: string | null;
  IntegrationId?: string | null;
  DueDay?: number | null;
  HasWebUsers?: boolean | null;
  WebFirmCode?: string | null;
  FirmContacts?: string | null;
  SalesRepUserName?: string | null;
  SalesRepCode?: string | null;
  SalesRepEmail?: string | null;
  CreatedBy?: string | null;
};

type ListPageInfo = {
  Size?: number | null;
  Number?: number | null;
  TotalCount?: number | null;
  PageCount?: number | null;
};

type FirmListApiResponse = {
  Result?: {
    Data?: FirmListApiRow[] | null;
    Page?: ListPageInfo | null;
    PageInfo?: ListPageInfo | null;
  } | null;
  Succeded?: boolean;
  Message?: string;
};

type LookupResponse<T> = {
  Result?: { Data?: T[] | null; Page?: ListPageInfo | null; PageInfo?: ListPageInfo | null } | null;
  Succeded?: boolean;
  Message?: string;
};

type FirmUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: FirmDetailApiRow | FirmDetailApiRow[] | null;
};

type FirmCardRow = {
  id: number;
  code: string;
  name: string;
  paymentTypeCode: string;
  isActive: boolean | null;
};

type LookupRow = { id: number; code: string; name: string };

type PickerKind =
  | 'paymentType'
  | 'firmGroup'
  | 'sector'
  | 'category'
  | 'zone'
  | 'salesRep';

const PAGE_SIZE = 20;

const LOOKUP_LIST_PAYLOAD = {
  Format: null as null,
  Filter: [] as unknown[],
  Sort: null as null,
  Page: { Size: 200, TotalCount: -1, PageCount: 1, Number: 1 },
};

const USER_LIST_PAYLOAD = {
  Format: null as null,
  Filter: null as null,
  Sort: [{ Property: 'UserName', Descending: false }],
  Page: { Size: 200, Number: 1 },
};

type UserApiRow = {
  Id?: number | null;
  UserName?: string | null;
  FullName?: string | null;
  FirstName?: string | null;
  LastName?: string | null;
  IsDeleted?: boolean | null;
  Enabled?: boolean | null;
};

type UserListResponse = {
  Result?: { Data?: UserApiRow[] | null } | null;
  Succeded?: boolean;
  Message?: string;
};

function buildFirmListPayload(pageNumber: number, meta: { totalCount: number; pageCount: number } | null) {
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

function mapRow(it: FirmListApiRow): FirmCardRow | null {
  if (typeof it.Id !== 'number') return null;
  const code = strTrim(it.Code);
  const name = strTrim(it.Name);
  const paymentTypeCode = strTrim(it.PaymentTypeCode);
  return {
    id: it.Id,
    code: code || '—',
    name: name || code || '—',
    paymentTypeCode: paymentTypeCode || '—',
    isActive: typeof it.IsActive === 'boolean' ? it.IsActive : null,
  };
}

function coerceLookupTitleOrName(it: Record<string, unknown>): string {
  const t = it.Title;
  if (Array.isArray(t)) {
    const first = t.find((x) => x != null && String(x).trim());
    if (first != null) return strTrim(first);
  } else if (typeof t === 'string' && t.trim()) {
    return t.trim();
  }
  return strTrim(it.Name);
}

function mapLookupGeneric(it: Record<string, unknown>): LookupRow | null {
  const id = it.Id;
  if (typeof id !== 'number') return null;
  const code = strTrim(it.Code);
  const name = coerceLookupTitleOrName(it);
  return { id, code: code || '—', name: name || code || '—' };
}

async function fetchLookupRows(endpoint: string): Promise<LookupRow[]> {
  const resp = await apiPostJson<LookupResponse<Record<string, unknown>>>(endpoint, LOOKUP_LIST_PAYLOAD);
  assertSucceded(resp);
  const data = resp?.Result?.Data ?? [];
  return data.map(mapLookupGeneric).filter((r): r is LookupRow => r != null);
}

async function fetchUserLookupRows(): Promise<LookupRow[]> {
  const resp = await apiPostJson<UserListResponse>('/api/Data/User', USER_LIST_PAYLOAD);
  assertSucceded(resp);
  const data = resp?.Result?.Data ?? [];
  const out: LookupRow[] = [];
  for (const u of data) {
    if (typeof u.Id !== 'number') continue;
    if (u.IsDeleted === true || u.Enabled === false) continue;
    const un = strTrim(u.UserName);
    if (!un) continue;
    const name =
      strTrim(u.FullName) ||
      `${strTrim(u.FirstName)} ${strTrim(u.LastName)}`.trim() ||
      un;
    out.push({ id: u.Id, code: un, name });
  }
  return out;
}

/** Sector / Category / Zone / FirmGroup seçimleri aynı kaynak: Firma grubu listesi. */
const FIRM_GROUP_LOOKUP_PATH = '/api/Data/FirmGroup';

function pickerTitle(k: PickerKind): string {
  switch (k) {
    case 'paymentType':
      return 'PaymentTypeCode';
    case 'firmGroup':
      return 'FirmGroupCode';
    case 'sector':
      return 'SectorCode';
    case 'category':
      return 'CategoryCode';
    case 'zone':
      return 'ZoneCode';
    case 'salesRep':
      return 'SalesRepUserName';
    default:
      return '';
  }
}

export default function TicariFirmalar() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [rows, setRows] = React.useState<FirmCardRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [loadingMore, setLoadingMore] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(true);
  const [pageNumber, setPageNumber] = React.useState(1);
  const listPageMetaRef = React.useRef<{ totalCount: number; pageCount: number } | null>(null);
  const firmGroupLookupCacheRef = React.useRef<LookupRow[] | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [rowGuidDraft, setRowGuidDraft] = React.useState<string | null>(null);
  const [createdBySnapshot, setCreatedBySnapshot] = React.useState<string | null>(null);
  const [createdAtSnapshot, setCreatedAtSnapshot] = React.useState<string | null>(null);

  const [codeDraft, setCodeDraft] = React.useState('');
  const [nameDraft, setNameDraft] = React.useState('');
  const [firmGroupTitleDraft, setFirmGroupTitleDraft] = React.useState('');
  const [sectorNameDraft, setSectorNameDraft] = React.useState('');
  const [categoryNameDraft, setCategoryNameDraft] = React.useState('');
  const [zoneNameDraft, setZoneNameDraft] = React.useState('');
  const [authUsersDraft, setAuthUsersDraft] = React.useState('');
  const [groupsDraft, setGroupsDraft] = React.useState('');

  const [paymentTypeId, setPaymentTypeId] = React.useState<number | null>(null);
  const [paymentTypeCode, setPaymentTypeCode] = React.useState('');
  const [firmGroupId, setFirmGroupId] = React.useState<number | null>(null);
  const [firmGroupCode, setFirmGroupCode] = React.useState('');
  const [sectorId, setSectorId] = React.useState<number | null>(null);
  const [sectorCode, setSectorCode] = React.useState('');
  const [categoryId, setCategoryId] = React.useState<number | null>(null);
  const [categoryCode, setCategoryCode] = React.useState('');
  const [zoneId, setZoneId] = React.useState<number | null>(null);
  const [zoneCode, setZoneCode] = React.useState('');

  const [priceListCodeDraft, setPriceListCodeDraft] = React.useState('');
  const [isActiveDraft, setIsActiveDraft] = React.useState(true);
  const [integrationIdDraft, setIntegrationIdDraft] = React.useState('');
  const [dueDayDraft, setDueDayDraft] = React.useState('');
  const [hasWebUsersDraft, setHasWebUsersDraft] = React.useState(false);
  const [webFirmCodeDraft, setWebFirmCodeDraft] = React.useState('');
  const [firmContactsDraft, setFirmContactsDraft] = React.useState('');
  const [salesRepUserNameDraft, setSalesRepUserNameDraft] = React.useState('');
  const [salesRepCodeDraft, setSalesRepCodeDraft] = React.useState('');
  const [salesRepEmailDraft, setSalesRepEmailDraft] = React.useState('');

  const [pickerOpen, setPickerOpen] = React.useState<PickerKind | null>(null);
  const [pickerQuery, setPickerQuery] = React.useState('');
  const [lookupRows, setLookupRows] = React.useState<LookupRow[]>([]);
  const [lookupLoading, setLookupLoading] = React.useState(false);

  function resetForm() {
    setEditingId(null);
    setDetailLoading(false);
    setRowGuidDraft(null);
    setCreatedBySnapshot(null);
    setCreatedAtSnapshot(null);
    setCodeDraft('');
    setNameDraft('');
    setFirmGroupTitleDraft('');
    setSectorNameDraft('');
    setCategoryNameDraft('');
    setZoneNameDraft('');
    setAuthUsersDraft('');
    setGroupsDraft('');
    setPaymentTypeId(null);
    setPaymentTypeCode('');
    setFirmGroupId(null);
    setFirmGroupCode('');
    setSectorId(null);
    setSectorCode('');
    setCategoryId(null);
    setCategoryCode('');
    setZoneId(null);
    setZoneCode('');
    setPriceListCodeDraft('');
    setIsActiveDraft(true);
    setIntegrationIdDraft('');
    setDueDayDraft('');
    setHasWebUsersDraft(false);
    setWebFirmCodeDraft('');
    setFirmContactsDraft('');
    setSalesRepUserNameDraft('');
    setSalesRepCodeDraft('');
    setSalesRepEmailDraft('');
    firmGroupLookupCacheRef.current = null;
  }

  function applyDetail(d: FirmDetailApiRow) {
    setRowGuidDraft(typeof d.RowGuid === 'string' && d.RowGuid.trim() ? d.RowGuid.trim() : null);
    setCreatedBySnapshot(typeof d.CreatedBy === 'string' && d.CreatedBy.trim() ? d.CreatedBy.trim() : null);
    setCreatedAtSnapshot(typeof d.CreatedAt === 'string' && d.CreatedAt.trim() ? d.CreatedAt.trim() : null);

    setCodeDraft(strTrim(d.Code));
    setNameDraft(strTrim(d.Name));
    setFirmGroupTitleDraft(strTrim(d.FirmGroupTitle));
    setSectorNameDraft(strTrim(d.SectorName));
    setCategoryNameDraft(strTrim(d.CategoryName));
    setZoneNameDraft(strTrim(d.ZoneName));
    setAuthUsersDraft(strTrim(d.AuthUsers));
    setGroupsDraft(strTrim(d.Groups));

    setPaymentTypeId(typeof d.PaymentTypeId === 'number' ? d.PaymentTypeId : null);
    setPaymentTypeCode(strTrim(d.PaymentTypeCode));

    setFirmGroupId(typeof d.FirmGroupId === 'number' ? d.FirmGroupId : null);
    setFirmGroupCode(strTrim(d.FirmGroupCode));
    setSectorId(typeof d.SectorId === 'number' ? d.SectorId : null);
    setSectorCode(strTrim(d.SectorCode));
    setCategoryId(typeof d.CategoryId === 'number' ? d.CategoryId : null);
    setCategoryCode(strTrim(d.CategoryCode));
    setZoneId(typeof d.ZoneId === 'number' ? d.ZoneId : null);
    setZoneCode(strTrim(d.ZoneCode));

    setPriceListCodeDraft(strTrim(d.PriceListCode));
    setIsActiveDraft(d.IsActive !== false);
    setIntegrationIdDraft(strTrim(d.IntegrationId));
    setDueDayDraft(d.DueDay != null && Number.isFinite(Number(d.DueDay)) ? String(d.DueDay) : '');
    setHasWebUsersDraft(d.HasWebUsers === true);
    setWebFirmCodeDraft(strTrim(d.WebFirmCode));
    setFirmContactsDraft(strTrim(d.FirmContacts));
    setSalesRepUserNameDraft(strTrim(d.SalesRepUserName));
    setSalesRepCodeDraft(strTrim(d.SalesRepCode));
    setSalesRepEmailDraft(strTrim(d.SalesRepEmail));
  }

  const fetchFirmPage = React.useCallback(async (opts: { page: number; append: boolean }) => {
    const { page, append } = opts;
    if (!append) setError(null);
    if (append) setLoadingMore(true);
    else {
      setLoading(true);
      listPageMetaRef.current = null;
    }
    try {
      const payload = buildFirmListPayload(page, listPageMetaRef.current);
      const resp = await apiPostJson<FirmListApiResponse>('/api/Data/Firm', payload);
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
      const mapped = data.map(mapRow).filter((r): r is FirmCardRow => r != null);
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

  const fetchFirmById = React.useCallback(async (id: number) => {
    const payload = {
      Format: null,
      Filter: buildAndDynamicFilter([`(x.Id == ${id})`]),
      Sort: null,
      Page: { Size: 5, TotalCount: -1, PageCount: 1, Number: 1 },
    };
    const resp = await apiPostJson<FirmListApiResponse>('/api/Data/Firm', payload);
    assertSucceded(resp);
    const data = resp?.Result?.Data ?? [];
    return (data[0] as FirmDetailApiRow | undefined) ?? null;
  }, []);

  React.useEffect(() => {
    setHasMore(true);
    void fetchFirmPage({ page: 1, append: false });
  }, [fetchFirmPage]);

  React.useEffect(() => {
    if (!formOpen || editingId == null) {
      setDetailLoading(false);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    (async () => {
      try {
        const detail = await fetchFirmById(editingId);
        if (cancelled) return;
        if (!detail) {
          showErrorToast({ title: 'Bulunamadı', message: 'Firma detayı alınamadı.' });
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
  }, [formOpen, editingId, fetchFirmById]);

  React.useEffect(() => {
    if (pickerOpen) setPickerQuery('');
  }, [pickerOpen]);

  React.useEffect(() => {
    if (!pickerOpen) return;
    let cancelled = false;
    setLookupLoading(true);
    (async () => {
      try {
        let data: LookupRow[];
        if (pickerOpen === 'salesRep') {
          data = await fetchUserLookupRows();
        } else if (pickerOpen === 'paymentType') {
          data = await fetchLookupRows('/api/Data/PaymentType');
        } else if (
          pickerOpen === 'firmGroup' ||
          pickerOpen === 'sector' ||
          pickerOpen === 'category' ||
          pickerOpen === 'zone'
        ) {
          const cached = firmGroupLookupCacheRef.current;
          if (cached) {
            data = cached;
          } else {
            data = await fetchLookupRows(FIRM_GROUP_LOOKUP_PATH);
            if (!cancelled) firmGroupLookupCacheRef.current = data;
          }
        } else {
          data = [];
        }
        if (!cancelled) setLookupRows(data);
      } catch {
        if (!cancelled) {
          setLookupRows([]);
          showErrorToast({
            title: 'Liste alınamadı',
            message: 'Seçim listesi yüklenemedi; endpoint veya yetkiyi kontrol edin.',
          });
        }
      } finally {
        if (!cancelled) setLookupLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pickerOpen]);

  function openCreate() {
    resetForm();
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    resetForm();
  }

  function openEdit(item: FirmCardRow) {
    resetForm();
    setEditingId(item.id);
    setFormOpen(true);
  }

  async function onRefresh() {
    setRefreshing(true);
    try {
      setHasMore(true);
      await fetchFirmPage({ page: 1, append: false });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yenilenemedi.');
    } finally {
      setRefreshing(false);
    }
  }

  function onEndReached() {
    if (loading || refreshing || loadingMore || !hasMore) return;
    void fetchFirmPage({ page: pageNumber + 1, append: true });
  }

  async function saveFirm() {
    const code = codeDraft.trim();
    const name = nameDraft.trim();
    if (!code || !name) {
      showErrorToast({ title: 'Eksik alan', message: 'Code ve Name zorunludur.' });
      return;
    }

    let dueDay: number | null = null;
    if (dueDayDraft.trim()) {
      const n = Number(dueDayDraft.trim());
      if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
        showErrorToast({ title: 'Geçersiz', message: 'DueDay geçerli bir tam sayı olmalıdır.' });
        return;
      }
      dueDay = n;
    }

    const isEdit = editingId != null;
    const createdBy = (isEdit ? createdBySnapshot ?? user?.UserName : user?.UserName) ?? NULL;
    const createdAt = isEdit ? createdAtSnapshot ?? null : new Date().toISOString();

    const body: Record<string, unknown> = {
      Id: editingId ?? -1,
      Code: code || NULL,
      Name: name || NULL,
      FirmGroupTitle: firmGroupTitleDraft.trim() || NULL,
      SectorName: sectorNameDraft.trim() || NULL,
      CategoryName: categoryNameDraft.trim() || NULL,
      ZoneName: zoneNameDraft.trim() || NULL,
      AuthUsers: authUsersDraft.trim() || NULL,
      Groups: groupsDraft.trim() || NULL,
      PaymentTypeId: paymentTypeId ?? null,
      PaymentTypeCode: paymentTypeCode.trim() || NULL,
      FirmGroupId: firmGroupId ?? null,
      FirmGroupCode: firmGroupCode.trim() || NULL,
      SectorId: sectorId ?? null,
      SectorCode: sectorCode.trim() || NULL,
      CategoryId: categoryId ?? null,
      CategoryCode: categoryCode.trim() || NULL,
      ZoneId: zoneId ?? null,
      ZoneCode: zoneCode.trim() || NULL,
      PriceListCode: priceListCodeDraft.trim() || NULL,
      IsActive: isActiveDraft,
      IntegrationId: integrationIdDraft.trim() || NULL,
      DueDay: dueDay,
      HasWebUsers: hasWebUsersDraft,
      WebFirmCode: webFirmCodeDraft.trim() || NULL,
      FirmContacts: firmContactsDraft.trim() || NULL,
      SalesRepUserName: salesRepUserNameDraft.trim() || NULL,
      SalesRepCode: salesRepCodeDraft.trim() || NULL,
      SalesRepEmail: salesRepEmailDraft.trim() || NULL,
      RowGuid: rowGuidDraft != null && rowGuidDraft.trim() ? rowGuidDraft.trim() : NULL,
      CreatedBy: createdBy,
      CreatedAt: createdAt,
    };

    setSaving(true);
    try {
      const resp = isEdit
        ? await apiPutJson<FirmUpsertResponse>(`/api/Data/Firm/${editingId}`, {
            Body: body,
            Format: null,
          })
        : await apiPostJson<FirmUpsertResponse>('/api/Data/Firm/0', {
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
        message: isEdit ? 'Firma güncellendi.' : 'Yeni firma kaydedildi.',
      });
      closeForm();
      setHasMore(true);
      await fetchFirmPage({ page: 1, append: false });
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

  function onPickLookup(row: LookupRow) {
    if (pickerOpen === 'paymentType') {
      setPaymentTypeId(row.id);
      setPaymentTypeCode(row.code);
    } else if (pickerOpen === 'firmGroup') {
      setFirmGroupId(row.id);
      setFirmGroupCode(row.code);
      if (!firmGroupTitleDraft.trim()) setFirmGroupTitleDraft(row.name);
    } else if (pickerOpen === 'sector') {
      setSectorId(row.id);
      setSectorCode(row.code);
      if (!sectorNameDraft.trim()) setSectorNameDraft(row.name);
    } else if (pickerOpen === 'category') {
      setCategoryId(row.id);
      setCategoryCode(row.code);
      if (!categoryNameDraft.trim()) setCategoryNameDraft(row.name);
    } else if (pickerOpen === 'zone') {
      setZoneId(row.id);
      setZoneCode(row.code);
      if (!zoneNameDraft.trim()) setZoneNameDraft(row.name);
    } else if (pickerOpen === 'salesRep') {
      setSalesRepUserNameDraft(row.code);
    }
    setPickerOpen(null);
  }

  const filteredLookup = React.useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return lookupRows;
    return lookupRows.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q)
    );
  }, [lookupRows, pickerQuery]);

  const listBottomPad = 88 + insets.bottom;

  function paymentTypeLabel() {
    if (!paymentTypeCode.trim() && paymentTypeId == null) return null;
    return paymentTypeCode.trim() || (paymentTypeId != null ? `#${paymentTypeId}` : null);
  }

  function firmGroupLabel() {
    if (!firmGroupCode.trim() && firmGroupId == null) return null;
    return firmGroupCode.trim() || (firmGroupId != null ? `#${firmGroupId}` : null);
  }

  function sectorLabel() {
    if (!sectorCode.trim() && sectorId == null) return null;
    return sectorCode.trim() || (sectorId != null ? `#${sectorId}` : null);
  }

  function categoryLabel() {
    if (!categoryCode.trim() && categoryId == null) return null;
    return categoryCode.trim() || (categoryId != null ? `#${categoryId}` : null);
  }

  function zoneLabel() {
    if (!zoneCode.trim() && zoneId == null) return null;
    return zoneCode.trim() || (zoneId != null ? `#${zoneId}` : null);
  }

  function salesRepLabel() {
    return salesRepUserNameDraft.trim() || null;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleIconWrap}>
            <MaterialIcons name="business" size={20} color={PRIMARY} />
          </View>
          <Text style={styles.title}>Firmalar</Text>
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
              accessibilityLabel={`Firma ${item.code}, düzenle`}>
              <View style={styles.cardMain}>
                <Text style={styles.code} numberOfLines={2}>
                  {item.code}
                </Text>
                <Text style={styles.name} numberOfLines={3}>
                  {item.name}
                </Text>
                <View style={styles.metaRow}>
                  <View style={styles.badge}>
                    <MaterialIcons name="payment" size={14} color={PRIMARY} />
                    <Text style={styles.badgeText}>Ödeme: {item.paymentTypeCode}</Text>
                  </View>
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
                  ) : (
                    <View style={styles.badge}>
                      <MaterialIcons name="help-outline" size={14} color={MUTED} />
                      <Text style={styles.badgeText}>Durum: —</Text>
                    </View>
                  )}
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
                <MaterialIcons name="business" size={40} color={BORDER} />
                <Text style={styles.emptyTitle}>Kayıt yok</Text>
                <Text style={styles.emptySub}>Firma bulunamadı.</Text>
              </View>
            )
          }
        />
      </View>

      <Pressable
        onPress={openCreate}
        style={[styles.fab, { bottom: 18 + insets.bottom }]}
        accessibilityRole="button"
        accessibilityLabel="Yeni firma">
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
              <Text style={styles.modalTitle}>Firmalar</Text>
              <Pressable
                onPress={saveFirm}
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

                <Text style={styles.fieldLabel}>Name *</Text>
                <TextInput
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder="Name"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>FirmGroupTitle</Text>
                <TextInput
                  value={firmGroupTitleDraft}
                  onChangeText={setFirmGroupTitleDraft}
                  placeholder="FirmGroupTitle"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>SectorName</Text>
                <TextInput
                  value={sectorNameDraft}
                  onChangeText={setSectorNameDraft}
                  placeholder="SectorName"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>CategoryName</Text>
                <TextInput
                  value={categoryNameDraft}
                  onChangeText={setCategoryNameDraft}
                  placeholder="CategoryName"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>ZoneName</Text>
                <TextInput
                  value={zoneNameDraft}
                  onChangeText={setZoneNameDraft}
                  placeholder="ZoneName"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>AuthUsers</Text>
                <TextInput
                  value={authUsersDraft}
                  onChangeText={setAuthUsersDraft}
                  placeholder="AuthUsers"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>Groups</Text>
                <TextInput
                  value={groupsDraft}
                  onChangeText={setGroupsDraft}
                  placeholder="Groups"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>PaymentTypeCode</Text>
                <Pressable
                  onPress={() => setPickerOpen('paymentType')}
                  style={styles.fieldSelect}
                  accessibilityRole="button">
                  <Text style={paymentTypeLabel() ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                    {paymentTypeLabel() ?? 'Seçin…'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={22} color={MUTED} />
                </Pressable>
                {paymentTypeId != null || paymentTypeCode.trim() ? (
                  <Pressable
                    onPress={() => {
                      setPaymentTypeId(null);
                      setPaymentTypeCode('');
                    }}
                    style={styles.clearChip}>
                    <Text style={styles.clearChipText}>Temizle</Text>
                  </Pressable>
                ) : null}

                <Text style={styles.fieldLabel}>FirmGroupCode</Text>
                <Pressable
                  onPress={() => setPickerOpen('firmGroup')}
                  style={styles.fieldSelect}
                  accessibilityRole="button">
                  <Text style={firmGroupLabel() ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                    {firmGroupLabel() ?? 'Seçin…'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={22} color={MUTED} />
                </Pressable>
                {firmGroupId != null || firmGroupCode.trim() ? (
                  <Pressable
                    onPress={() => {
                      setFirmGroupId(null);
                      setFirmGroupCode('');
                    }}
                    style={styles.clearChip}>
                    <Text style={styles.clearChipText}>Temizle</Text>
                  </Pressable>
                ) : null}

                <Text style={styles.fieldLabel}>SectorCode</Text>
                <Pressable
                  onPress={() => setPickerOpen('sector')}
                  style={styles.fieldSelect}
                  accessibilityRole="button">
                  <Text style={sectorLabel() ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                    {sectorLabel() ?? 'Seçin…'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={22} color={MUTED} />
                </Pressable>
                {sectorId != null || sectorCode.trim() ? (
                  <Pressable
                    onPress={() => {
                      setSectorId(null);
                      setSectorCode('');
                    }}
                    style={styles.clearChip}>
                    <Text style={styles.clearChipText}>Temizle</Text>
                  </Pressable>
                ) : null}

                <Text style={styles.fieldLabel}>CategoryCode</Text>
                <Pressable
                  onPress={() => setPickerOpen('category')}
                  style={styles.fieldSelect}
                  accessibilityRole="button">
                  <Text style={categoryLabel() ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                    {categoryLabel() ?? 'Seçin…'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={22} color={MUTED} />
                </Pressable>
                {categoryId != null || categoryCode.trim() ? (
                  <Pressable
                    onPress={() => {
                      setCategoryId(null);
                      setCategoryCode('');
                    }}
                    style={styles.clearChip}>
                    <Text style={styles.clearChipText}>Temizle</Text>
                  </Pressable>
                ) : null}

                <Text style={styles.fieldLabel}>ZoneCode</Text>
                <Pressable
                  onPress={() => setPickerOpen('zone')}
                  style={styles.fieldSelect}
                  accessibilityRole="button">
                  <Text style={zoneLabel() ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                    {zoneLabel() ?? 'Seçin…'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={22} color={MUTED} />
                </Pressable>
                {zoneId != null || zoneCode.trim() ? (
                  <Pressable
                    onPress={() => {
                      setZoneId(null);
                      setZoneCode('');
                    }}
                    style={styles.clearChip}>
                    <Text style={styles.clearChipText}>Temizle</Text>
                  </Pressable>
                ) : null}

                <Text style={styles.fieldLabel}>PriceListCode</Text>
                <TextInput
                  value={priceListCodeDraft}
                  onChangeText={setPriceListCodeDraft}
                  placeholder="PriceListCode"
                  placeholderTextColor={MUTED}
                  autoCapitalize="none"
                  style={styles.fieldInput}
                />

                <View style={styles.switchRow}>
                  <Text style={styles.fieldLabelInline}>IsActive</Text>
                  <Switch
                    value={isActiveDraft}
                    onValueChange={setIsActiveDraft}
                    trackColor={{ false: BORDER, true: PRIMARY }}
                  />
                </View>

                <Text style={styles.fieldLabel}>IntegrationId</Text>
                <TextInput
                  value={integrationIdDraft}
                  onChangeText={setIntegrationIdDraft}
                  placeholder="IntegrationId"
                  placeholderTextColor={MUTED}
                  autoCapitalize="none"
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>DueDay</Text>
                <TextInput
                  value={dueDayDraft}
                  onChangeText={setDueDayDraft}
                  placeholder="DueDay"
                  placeholderTextColor={MUTED}
                  keyboardType="number-pad"
                  style={styles.fieldInput}
                />

                <View style={styles.switchRow}>
                  <Text style={styles.fieldLabelInline}>HasWebUsers</Text>
                  <Switch
                    value={hasWebUsersDraft}
                    onValueChange={setHasWebUsersDraft}
                    trackColor={{ false: BORDER, true: PRIMARY }}
                  />
                </View>

                <Text style={styles.fieldLabel}>WebFirmCode</Text>
                <TextInput
                  value={webFirmCodeDraft}
                  onChangeText={setWebFirmCodeDraft}
                  placeholder="WebFirmCode"
                  placeholderTextColor={MUTED}
                  autoCapitalize="none"
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>FirmContacts</Text>
                <TextInput
                  value={firmContactsDraft}
                  onChangeText={setFirmContactsDraft}
                  placeholder="FirmContacts"
                  placeholderTextColor={MUTED}
                  multiline
                  style={[styles.fieldInput, styles.fieldInputMultiline]}
                />

                <Text style={styles.fieldLabel}>SalesRepUserName</Text>
                <Pressable
                  onPress={() => setPickerOpen('salesRep')}
                  style={styles.fieldSelect}
                  accessibilityRole="button">
                  <Text style={salesRepLabel() ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                    {salesRepLabel() ?? 'Seçin…'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={22} color={MUTED} />
                </Pressable>
                {salesRepUserNameDraft.trim() ? (
                  <Pressable onPress={() => setSalesRepUserNameDraft('')} style={styles.clearChip}>
                    <Text style={styles.clearChipText}>Temizle</Text>
                  </Pressable>
                ) : null}

                <Text style={styles.fieldLabel}>SalesRepCode</Text>
                <TextInput
                  value={salesRepCodeDraft}
                  onChangeText={setSalesRepCodeDraft}
                  placeholder="SalesRepCode"
                  placeholderTextColor={MUTED}
                  autoCapitalize="none"
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>SalesRepEmail</Text>
                <TextInput
                  value={salesRepEmailDraft}
                  onChangeText={setSalesRepEmailDraft}
                  placeholder="SalesRepEmail"
                  placeholderTextColor={MUTED}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={styles.fieldInput}
                />
              </ScrollView>
            )}
          </KeyboardAvoidingView>

          {pickerOpen != null ? (
            <View style={styles.pickerLayer} pointerEvents="box-none">
              <Pressable style={styles.pickerBackdrop} onPress={() => setPickerOpen(null)} />
              <View style={[styles.pickerSheet, { paddingBottom: 12 + insets.bottom }]}>
                <View style={styles.pickerSheetHeader}>
                  <Pressable
                    onPress={() => setPickerOpen(null)}
                    style={styles.pickerSheetBackBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Geri">
                    <MaterialIcons name="arrow-back" size={22} color={TEXT} />
                  </Pressable>
                  <Text style={styles.pickerSheetTitle}>{pickerTitle(pickerOpen)}</Text>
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
                  <View style={styles.pickerLoadingBox}>
                    <ActivityIndicator color={PRIMARY} />
                  </View>
                ) : (
                  <FlatList
                    data={filteredLookup}
                    keyExtractor={(item) => String(item.id) + item.code}
                    style={styles.pickerList}
                    keyboardShouldPersistTaps="handled"
                    renderItem={({ item }) => (
                      <Pressable
                        style={styles.pickerRow}
                        onPress={() => onPickLookup(item)}
                        accessibilityRole="button">
                        <Text style={styles.pickerRowTitle}>{item.code}</Text>
                        <Text style={styles.pickerRowSub}>{item.name}</Text>
                      </Pressable>
                    )}
                    ListEmptyComponent={
                      <Text style={styles.pickerEmpty}>Kayıt yok</Text>
                    }
                  />
                )}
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
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  titleIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: BORDER,
  },
  title: { fontSize: 20, fontWeight: '800', color: TEXT },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    marginBottom: 12,
  },
  errorText: { flex: 1, color: '#B91C1C', fontSize: 13, fontWeight: '600' },
  listContent: { paddingTop: 4, flexGrow: 1 },
  sep: { height: 10 },
  card: {
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: BORDER,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cardMain: { gap: 4 },
  cardFooter: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardFooterAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardFooterActionText: { color: PRIMARY, fontSize: 13, fontWeight: '800' },
  code: { fontSize: 12, fontWeight: '800', color: PRIMARY, letterSpacing: 0.3 },
  name: { fontSize: 16, fontWeight: '800', color: TEXT },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#EEF2FF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: BORDER,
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
  fieldLabelInline: { fontSize: 14, fontWeight: '800', color: TEXT, flex: 1 },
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
  fieldInputMultiline: { minHeight: 88, textAlignVertical: 'top' },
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingVertical: 4,
  },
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
    backgroundColor: BG,
  },
  pickerList: { maxHeight: 380 },
  pickerRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  pickerRowTitle: { fontSize: 15, fontWeight: '800', color: TEXT },
  pickerRowSub: { fontSize: 13, fontWeight: '600', color: MUTED, marginTop: 2 },
  pickerEmpty: { textAlign: 'center', color: MUTED, padding: 24, fontWeight: '600' },
  pickerLoadingBox: { paddingVertical: 32, alignItems: 'center' },
});
