import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import { STOCK_TYPE_OPTIONS, type StockTypeEnum } from '@/components/fatura-esleme/stockTypes';
import { buildAndDynamicFilter } from '@/components/medikal-common/dynamicFilter';
import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as ImagePicker from 'expo-image-picker';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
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

export { STOCK_TYPE_OPTIONS, type StockTypeEnum };

type ItemApiRow = {
  Id?: number | null;
  Code?: string | string[] | null;
  Name?: string | string[] | null;
  ShortName?: string | null;
  IsActive?: boolean | null;
  IsActiveForSale?: boolean | null;
  RowGuid?: string | null;
  Description?: string | string[] | null;
  /** Sunucu stok tipi (formdaki enum ile aynı). Eski cevaplarda `StockType` gelebilir. */
  ItemType?: number | null;
  StockType?: number | null;
  ItemGroupId?: number | null;
  ItemGroupCode?: string | null;
  ItemGroupName?: string | null;
  UnitId?: number | null;
  UnitCode?: string | string[] | null;
  UnitName?: string | string[] | null;
  VatRateId?: number | null;
  VatRateCode?: string | string[] | null;
  VatRatePercent?: number | null;
  TaxRateId?: number | null;
  TaxCode?: string | string[] | null;
  TimeCodes?: string | string[] | null;
  LargeImage?: string | null;
  SmallImage?: string | null;
  CreatedBy?: string | null;
  UpdatedBy?: string | null;
  UpdatedAt?: string | null;
};

type LookupResponse<T> = {
  Result?: {
    Data?: T[] | null;
  } | null;
  Succeded?: boolean;
  Message?: string;
};

type ListPageInfo = {
  Size?: number | null;
  Number?: number | null;
  TotalCount?: number | null;
  PageCount?: number | null;
};

type ItemListApiResponse = {
  Result?: {
    Data?: ItemApiRow[] | null;
    Page?: ListPageInfo | null;
  } | null;
  Succeded?: boolean;
  Message?: string;
};

const NULL = '[[NULL]]';

/** API bazen string[], bazen string döndürür (ör. Unit.Name ile aynı kalıp). */
function coerceApiText(raw: string | string[] | null | undefined): string {
  if (raw == null) return '';
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw)) {
    for (const x of raw) {
      const s = String(x ?? '').trim();
      if (s) return s;
    }
  }
  return '';
}

type UnitApiRow = {
  UnitType?: number | null;
  Code?: string | null;
  Name?: string[] | string | null;
  RowGuid?: string | null;
  Id?: number | null;
};

type UnitRow = {
  id: number;
  code: string;
  name: string;
};

type TaxRateApiRow = {
  TaxType?: number | null;
  Code?: string | null;
  Rate?: number | null;
  RowGuid?: string | null;
  Id?: number | null;
};

type TaxRateRow = {
  id: number;
  code: string;
  rate: number | null;
};

type PickerKind = 'stockType' | 'itemGroup' | 'unit' | 'tax';

type ItemGroupApiRow = {
  Id?: number | null;
  ParentId?: number | null;
  ParentCode?: string | null;
  ParentName?: string | null;
  ItemType?: number | null;
  Code?: string | null;
  Name?: string | null;
  Description?: string[] | string | null;
  RowGuid?: string | null;
};

type ItemGroupRow = {
  id: number;
  code: string;
  name: string;
  parentId: number | null;
  parentCode: string;
  parentName: string;
  itemType: number | null;
  rowGuid: string | null;
};

type PickerListRow = {
  id: number;
  code: string;
  title: string;
  subtitle?: string | null;
};

type ItemUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: ItemApiRow | ItemApiRow[] | null;
};

/** PUT/POST Item gövdeleri için sunucu Format alanı. */
const ITEM_UPSERT_FORMAT = {
  JsonIgnore: 'User;UserId;Details;ParentId;Item;ImageList',
};

type ItemRow = {
  id: number;
  code: string;
  name: string;
  shortName: string;
  isActive: boolean | null;
  description: string;
  stockType: number | null;
  itemGroupId: number | null;
};

const PAGE_SIZE = 20;

function buildItemListPayload(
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

const LOOKUP_LIST_PAYLOAD = {
  Format: null,
  Filter: [] as unknown[],
  Sort: null,
  Page: {
    Size: 500,
    TotalCount: -1,
    PageCount: 1,
    Number: 1,
  },
};

function isStockTypeEnum(n: number): n is StockTypeEnum {
  return (STOCK_TYPE_OPTIONS as readonly { value: number }[]).some((o) => o.value === n);
}

function itemGroupDisplayName(it: ItemGroupApiRow): string {
  const n = typeof it.Name === 'string' ? it.Name.trim() : '';
  if (n) return n;
  const d = it.Description;
  if (Array.isArray(d)) {
    for (const x of d) {
      const s = String(x ?? '').trim();
      if (s) return s;
    }
  } else if (typeof d === 'string') {
    const s = d.trim();
    if (s) return s;
  }
  return '';
}

function mapItemGroupRow(it: ItemGroupApiRow): ItemGroupRow | null {
  if (typeof it.Id !== 'number') return null;
  const name = itemGroupDisplayName(it);
  return {
    id: it.Id,
    code: (it.Code ?? '').trim(),
    name: name || (it.Code ?? '').trim(),
    parentId: typeof it.ParentId === 'number' ? it.ParentId : null,
    parentCode: (it.ParentCode ?? '').trim(),
    parentName: (it.ParentName ?? '').trim(),
    itemType: typeof it.ItemType === 'number' ? it.ItemType : null,
    rowGuid: typeof it.RowGuid === 'string' && it.RowGuid.trim() ? it.RowGuid.trim() : null,
  };
}

function mapUnitRow(it: UnitApiRow): UnitRow | null {
  if (typeof it.Id !== 'number') return null;
  const firstName =
    Array.isArray(it.Name) ? (it.Name[0] ?? '') : typeof it.Name === 'string' ? it.Name : '';
  return {
    id: it.Id,
    code: (it.Code ?? '').trim(),
    name: firstName.trim(),
  };
}

function mapTaxRateRow(it: TaxRateApiRow): TaxRateRow | null {
  if (typeof it.Id !== 'number') return null;
  return {
    id: it.Id,
    code: (it.Code ?? '').trim(),
    rate: typeof it.Rate === 'number' ? it.Rate : null,
  };
}

function itemName(raw: ItemApiRow['Name']): string {
  if (typeof raw === 'string') {
    const t = raw.trim();
    return t === '[[NULL]]' ? '' : t;
  }
  if (!Array.isArray(raw)) return '';
  for (const n of raw) {
    if (n == null) continue;
    const s = String(n).trim();
    if (!s || s === '[[NULL]]') continue;
    return s;
  }
  return '';
}

function itemDescription(raw: ItemApiRow['Description']): string {
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw)) {
    for (const x of raw) {
      const s = String(x ?? '').trim();
      if (s) return s;
    }
  }
  return '';
}

function mapItemRow(it: ItemApiRow): ItemRow | null {
  if (typeof it.Id !== 'number') return null;
  const name = itemName(it.Name);
  const shortName = (it.ShortName ?? '').trim();
  const desc = itemDescription(it.Description);
  const st = it.ItemType ?? it.StockType;
  return {
    id: it.Id,
    code: coerceApiText(it.Code),
    name,
    shortName,
    isActive: typeof it.IsActive === 'boolean' ? it.IsActive : null,
    description: desc,
    stockType: typeof st === 'number' && isStockTypeEnum(st) ? st : null,
    itemGroupId: typeof it.ItemGroupId === 'number' ? it.ItemGroupId : null,
  };
}

export default function FizikselStokKartlari() {
  const insets = useSafeAreaInsets();
  const [rows, setRows] = React.useState<ItemRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [addOpen, setAddOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [rowGuidDraft, setRowGuidDraft] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [lookupsLoading, setLookupsLoading] = React.useState(false);
  const [itemGroups, setItemGroups] = React.useState<ItemGroupRow[]>([]);
  const [units, setUnits] = React.useState<UnitRow[]>([]);
  const [taxRates, setTaxRates] = React.useState<TaxRateRow[]>([]);

  const [codeDraft, setCodeDraft] = React.useState('');
  const [nameDraft, setNameDraft] = React.useState('');
  const [itemGroupId, setItemGroupId] = React.useState<number | null>(null);
  const [stockType, setStockType] = React.useState<StockTypeEnum | null>(null);
  const [isActiveDraft, setIsActiveDraft] = React.useState(true);
  const [unitId, setUnitId] = React.useState<number | null>(null);
  const [taxRateId, setTaxRateId] = React.useState<number | null>(null);
  const [timeCodesDraft, setTimeCodesDraft] = React.useState('');
  const [largeImageUri, setLargeImageUri] = React.useState<string | null>(null);
  const [largeImageDataUri, setLargeImageDataUri] = React.useState<string | null>(null);
  const [smallImageUri, setSmallImageUri] = React.useState<string | null>(null);
  const [smallImageDataUri, setSmallImageDataUri] = React.useState<string | null>(null);

  const [pickerOpen, setPickerOpen] = React.useState<PickerKind | null>(null);
  const [pickerQuery, setPickerQuery] = React.useState('');

  const [loadingMore, setLoadingMore] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(true);
  const [pageNumber, setPageNumber] = React.useState(1);
  const listPageMetaRef = React.useRef<{ totalCount: number; pageCount: number } | null>(null);

  const fetchItemPage = React.useCallback(async (opts: { page: number; append: boolean }) => {
    const { page, append } = opts;
    if (!append) setError(null);
    if (append) setLoadingMore(true);
    else {
      setLoading(true);
      listPageMetaRef.current = null;
    }
    try {
      const payload = buildItemListPayload(page, listPageMetaRef.current);
      const resp = await apiPostJson<ItemListApiResponse>('/api/Data/Item', payload);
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
      const mapped = data.map(mapItemRow).filter((r): r is ItemRow => r != null);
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
    void fetchItemPage({ page: 1, append: false });
  }, [fetchItemPage]);

  async function onRefresh() {
    setRefreshing(true);
    try {
      setHasMore(true);
      await fetchItemPage({ page: 1, append: false });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yenilenemedi.');
    } finally {
      setRefreshing(false);
    }
  }

  function onEndReached() {
    if (loading || refreshing || loadingMore || !hasMore) return;
    void fetchItemPage({ page: pageNumber + 1, append: true });
  }

  function resetCreateForm() {
    setEditingId(null);
    setRowGuidDraft(null);
    setDetailLoading(false);
    setCodeDraft('');
    setNameDraft('');
    setItemGroupId(null);
    setStockType(null);
    setIsActiveDraft(true);
    setUnitId(null);
    setTaxRateId(null);
    setTimeCodesDraft('');
    setLargeImageUri(null);
    setLargeImageDataUri(null);
    setSmallImageUri(null);
    setSmallImageDataUri(null);
  }

  function openAdd() {
    resetCreateForm();
    setAddOpen(true);
  }

  function closeAdd() {
    setAddOpen(false);
    resetCreateForm();
  }

  function openEdit(item: ItemRow) {
    setEditingId(item.id);
    setRowGuidDraft(null);
    setCodeDraft(item.code);
    setNameDraft(item.name);
    setItemGroupId(item.itemGroupId);
    setStockType(item.stockType != null && isStockTypeEnum(item.stockType) ? item.stockType : null);
    setIsActiveDraft(item.isActive !== false);
    setUnitId(null);
    setTaxRateId(null);
    setTimeCodesDraft('');
    setLargeImageUri(null);
    setLargeImageDataUri(null);
    setSmallImageUri(null);
    setSmallImageDataUri(null);
    setAddOpen(true);
  }

  function applyItemDetailToForm(detail: ItemApiRow) {
    setCodeDraft(coerceApiText(detail.Code));
    setNameDraft(itemName(detail.Name));
    setRowGuidDraft(
      typeof detail.RowGuid === 'string' && detail.RowGuid.trim() ? detail.RowGuid.trim() : null
    );
    setItemGroupId(typeof detail.ItemGroupId === 'number' ? detail.ItemGroupId : null);
    const st = detail.ItemType ?? detail.StockType;
    setStockType(typeof st === 'number' && isStockTypeEnum(st) ? st : null);
    setIsActiveDraft(detail.IsActive !== false);
    setUnitId(typeof detail.UnitId === 'number' ? detail.UnitId : null);
    const vid = detail.VatRateId ?? detail.TaxRateId;
    setTaxRateId(typeof vid === 'number' ? vid : null);
    setTimeCodesDraft(coerceApiText(detail.TimeCodes));
    const large = detail.LargeImage;
    const small = detail.SmallImage;
    if (typeof large === 'string' && large.trim().startsWith('http')) {
      setLargeImageUri(large.trim());
      setLargeImageDataUri(null);
    } else {
      setLargeImageUri(null);
      setLargeImageDataUri(null);
    }
    if (typeof small === 'string' && small.trim().startsWith('http')) {
      setSmallImageUri(small.trim());
      setSmallImageDataUri(null);
    } else {
      setSmallImageUri(null);
      setSmallImageDataUri(null);
    }
  }

  /** Tek stok satırı — sadece POST /api/Data/Item + Id filtresi (GET kullanılmaz). */
  const fetchItemById = React.useCallback(async (id: number) => {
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
    const resp = await apiPostJson<LookupResponse<ItemApiRow>>('/api/Data/Item', payload);
    assertSucceded(resp);
    const data = resp?.Result?.Data ?? [];
    return data[0] ?? null;
  }, []);

  React.useEffect(() => {
    if (!addOpen || editingId == null) {
      setDetailLoading(false);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    (async () => {
      try {
        const detail = await fetchItemById(editingId);
        if (cancelled) return;
        if (!detail) {
          showErrorToast({ title: 'Bulunamadı', message: 'Stok kartı detayı alınamadı.' });
          return;
        }
        applyItemDetailToForm(detail);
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
  }, [addOpen, editingId, fetchItemById]);

  React.useEffect(() => {
    if (!addOpen) return;
    let cancelled = false;
    (async () => {
      setLookupsLoading(true);
      try {
        const [igResp, uResp, taxResp] = await Promise.all([
          apiPostJson<LookupResponse<ItemGroupApiRow>>('/api/Data/ItemGroup', LOOKUP_LIST_PAYLOAD),
          apiPostJson<LookupResponse<UnitApiRow>>('/api/Data/Unit', LOOKUP_LIST_PAYLOAD),
          apiPostJson<LookupResponse<TaxRateApiRow>>('/api/Data/TaxRate', LOOKUP_LIST_PAYLOAD),
        ]);
        if (cancelled) return;
        const nextItemGroups = (igResp?.Result?.Data ?? [])
          .map(mapItemGroupRow)
          .filter((r): r is ItemGroupRow => r != null);
        const nextUnits = (uResp?.Result?.Data ?? [])
          .map(mapUnitRow)
          .filter((r): r is UnitRow => r != null);
        const nextTax = (taxResp?.Result?.Data ?? [])
          .map(mapTaxRateRow)
          .filter((r): r is TaxRateRow => r != null);
        setItemGroups(nextItemGroups);
        setUnits(nextUnits);
        setTaxRates(nextTax);
      } catch {
        if (!cancelled) {
          showErrorToast({ title: 'Hata', message: 'Seçim listeleri yüklenemedi.' });
        }
      } finally {
        if (!cancelled) setLookupsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [addOpen]);

  React.useEffect(() => {
    if (pickerOpen) setPickerQuery('');
  }, [pickerOpen]);

  const filteredPickerRows = React.useMemo((): PickerListRow[] => {
    const q = pickerQuery.trim().toLowerCase();
    const match = (a: string, b: string) => {
      if (!q) return true;
      return a.toLowerCase().includes(q) || b.toLowerCase().includes(q);
    };
    if (pickerOpen === 'stockType') {
      return STOCK_TYPE_OPTIONS.filter((opt) => {
        if (!q) return true;
        return (
          opt.label.toLowerCase().includes(q) || String(opt.value).includes(pickerQuery.trim())
        );
      }).map((opt) => ({
        id: opt.value,
        code: String(opt.value),
        title: opt.label,
      }));
    }
    if (pickerOpen === 'itemGroup') {
      return itemGroups
        .filter(
          (g) =>
            match(g.code, g.name) ||
            match(g.parentCode, g.parentName) ||
            (!!q && g.itemType != null && String(g.itemType).includes(pickerQuery.trim()))
        )
        .map((g) => {
          const parentBit = g.parentName ? g.parentName : g.parentCode;
          return {
            id: g.id,
            code: g.code,
            title: g.name || g.code,
            subtitle: [parentBit, g.code && g.code !== g.name ? `Kod: ${g.code}` : '']
              .filter(Boolean)
              .join(' · '),
          };
        });
    }
    if (pickerOpen === 'unit') {
      return units
        .filter((u) => match(u.code, u.name))
        .map((u) => ({
          id: u.id,
          code: u.code,
          title: u.name || u.code,
          subtitle: u.code ? `Kod: ${u.code}` : '',
        }));
    }
    if (pickerOpen === 'tax') {
      return taxRates
        .filter((t) => match(t.code, t.code))
        .map((t) => ({
          id: t.id,
          code: t.code,
          title: t.code || '—',
          subtitle:
            t.rate != null
              ? `Oran: %${Number.isInteger(t.rate) ? String(t.rate) : t.rate.toFixed(2).replace('.', ',')}`
              : 'KDV / vergi kodu',
        }));
    }
    return [];
  }, [pickerOpen, pickerQuery, itemGroups, units, taxRates]);

  async function pickStockImage(slot: 'large' | 'small') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showErrorToast({ title: 'İzin gerekli', message: 'Galeri erişimi reddedildi.' });
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: slot === 'large' ? 0.9 : 0.72,
      base64: true,
    });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    const mime = (a.mimeType ?? 'image/jpeg').split(';')[0] || 'image/jpeg';
    const data = a.base64 ? `data:${mime};base64,${a.base64}` : null;
    if (slot === 'large') {
      setLargeImageUri(a.uri);
      setLargeImageDataUri(data);
    } else {
      setSmallImageUri(a.uri);
      setSmallImageDataUri(data);
    }
  }

  async function saveItem() {
    const code = codeDraft.trim();
    const name = nameDraft.trim();
    if (!code || !name) {
      showErrorToast({ title: 'Eksik alan', message: 'Stok kodu ve stok adı zorunludur.' });
      return;
    }
    setSaving(true);
    try {
      const ig = itemGroupId != null ? itemGroups.find((g) => g.id === itemGroupId) : null;
      const u = unitId != null ? units.find((x) => x.id === unitId) : null;
      const tr = taxRateId != null ? taxRates.find((t) => t.id === taxRateId) : null;
      const vatCode = (tr?.code ?? '').trim();

      const body: Record<string, unknown> = {
        Id: editingId ?? -1,
        ItemGroupId: itemGroupId ?? null,
        ItemGroupCode: ig?.code ? ig.code : NULL,
        ItemGroupName: ig?.name ? ig.name : NULL,
        ItemType: stockType ?? null,
        Code: code || NULL,
        Name: name || NULL,
        IsActive: isActiveDraft,
        VatRateId: taxRateId ?? null,
        VatRateCode: vatCode || NULL,
        VatRatePercent: tr?.rate ?? null,
        UnitId: unitId ?? null,
        UnitCode: u?.code ? u.code : NULL,
        UnitName: u?.name ? [u.name] : null,
        RowGuid: rowGuidDraft != null && rowGuidDraft.trim() ? rowGuidDraft.trim() : NULL,
        CreatedBy: NULL,
        UpdatedBy: NULL,
        UpdatedAt: NULL,
      };

      const isEdit = editingId != null;
      const resp = isEdit
        ? await apiPutJson<ItemUpsertResponse>(`/api/Data/Item/${editingId}`, {
            Body: body,
            Format: ITEM_UPSERT_FORMAT,
          })
        : await apiPostJson<ItemUpsertResponse>('/api/Data/Item/0', {
            Body: body,
            Format: ITEM_UPSERT_FORMAT,
          });
      assertSucceded(resp);
      const raw = resp?.Result;
      const apiRow = Array.isArray(raw) ? raw[0] : raw;
      if (!apiRow || typeof apiRow.Id !== 'number') {
        throw new Error('Sunucu yanıt vermedi.');
      }
      if (!mapItemRow(apiRow)) {
        throw new Error('Sunucu yanıtı işlenemedi.');
      }
      showSuccessToast({
        title: isEdit ? 'Kaydedildi' : 'Oluşturuldu',
        message: isEdit ? 'Stok kartı güncellendi.' : 'Yeni stok kartı kaydedildi.',
      });
      setAddOpen(false);
      resetCreateForm();
      setHasMore(true);
      await fetchItemPage({ page: 1, append: false });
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

  const selectedStockTypeLabel =
    stockType == null ? null : STOCK_TYPE_OPTIONS.find((o) => o.value === stockType)?.label ?? null;

  const selectedItemGroupLabel =
    itemGroupId == null ? null : itemGroups.find((g) => g.id === itemGroupId)?.name ?? null;

  const selectedUnitLabel = React.useMemo(() => {
    if (unitId == null) return null;
    const u = units.find((x) => x.id === unitId);
    if (!u) return '…';
    if (u.code && u.name) return `${u.code} · ${u.name}`;
    return u.name || u.code || '—';
  }, [unitId, units]);

  const selectedTaxLabel = React.useMemo(() => {
    if (taxRateId == null) return null;
    const t = taxRates.find((x) => x.id === taxRateId);
    if (!t) return '…';
    if (t.rate != null) {
      const r = Number.isInteger(t.rate) ? String(t.rate) : t.rate.toFixed(2).replace('.', ',');
      return t.code ? `${t.code} · %${r}` : `— · %${r}`;
    }
    return t.code || '—';
  }, [taxRateId, taxRates]);

  function pickerTitle() {
    if (pickerOpen === 'stockType') return 'Stok tipi seç';
    if (pickerOpen === 'itemGroup') return 'Ürün grubu seç';
    if (pickerOpen === 'unit') return 'Birim seç';
    if (pickerOpen === 'tax') return 'KDV kodu seç';
    return '';
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={[styles.container, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.header}>
          <View style={styles.titleIconWrap}>
            <MaterialIcons name="inventory-2" size={20} color={PRIMARY} />
          </View>
          <Text style={styles.title}>Stok Kartları</Text>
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
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: 88 + insets.bottom },
          ]}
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
              accessibilityLabel={`Stok kartı ${item.code || item.id}`}>
              <View style={styles.cardTop}>
                <View style={styles.cardMain}>
                  <Text style={styles.code} numberOfLines={2}>
                    {item.code || '—'}
                  </Text>
                  <Text style={styles.name} numberOfLines={3}>
                    {item.name || '—'}
                  </Text>
                  {item.shortName ? (
                    <Text style={styles.shortName} numberOfLines={2}>
                      Kısa ad: {item.shortName}
                    </Text>
                  ) : null}
                  {item.description ? (
                    <Text style={styles.desc} numberOfLines={3}>
                      {item.description}
                    </Text>
                  ) : null}
                </View>
                {item.isActive != null ? (
                  <View style={[styles.badge, item.isActive ? styles.badgeOn : styles.badgeOff]}>
                    <Text style={[styles.badgeText, item.isActive ? styles.badgeTextOn : styles.badgeTextOff]}>
                      {item.isActive ? 'Aktif' : 'Pasif'}
                    </Text>
                  </View>
                ) : null}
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
                <MaterialIcons name="inventory" size={40} color={BORDER} />
                <Text style={styles.emptyTitle}>Kayıt yok</Text>
                <Text style={styles.emptySub}>Stok kartı bulunamadı.</Text>
              </View>
            )
          }
        />
      </View>

      <Pressable
        onPress={openAdd}
        style={[styles.fab, { bottom: 18 + insets.bottom }]}
        accessibilityRole="button"
        accessibilityLabel="Yeni stok kartı">
        <MaterialIcons name="add" size={28} color="#FFFFFF" />
      </Pressable>

      <Modal
        visible={addOpen}
        animationType="slide"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (pickerOpen != null) setPickerOpen(null);
          else closeAdd();
        }}>
        <View style={styles.addModalWrap}>
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={closeAdd}
              style={styles.modalBackBtn}
              accessibilityRole="button"
              accessibilityLabel="Geri">
              <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
            </Pressable>
            <Text style={styles.modalTitle}>
              {editingId != null ? 'Stok kartını düzenle' : 'Yeni stok kartı'}
            </Text>
            <Pressable
              onPress={saveItem}
              disabled={saving || lookupsLoading || (editingId != null && detailLoading)}
              style={[
                styles.modalHeaderBtn,
                (saving || lookupsLoading || (editingId != null && detailLoading)) &&
                  styles.modalHeaderBtnDisabled,
              ]}
              accessibilityRole="button">
              {saving ? (
                <ActivityIndicator color={PRIMARY} size="small" />
              ) : (
                <Text style={styles.modalHeaderBtnPrimary}>Kaydet</Text>
              )}
            </Pressable>
          </View>

          {lookupsLoading && editingId == null ? (
            <View style={styles.modalLoading}>
              <ActivityIndicator color={PRIMARY} />
              <Text style={styles.modalLoadingText}>Listeler yükleniyor…</Text>
            </View>
          ) : (
            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalScrollContent}
              keyboardShouldPersistTaps="handled">
              {lookupsLoading && editingId != null ? (
                <View style={styles.detailLoadingBanner}>
                  <ActivityIndicator color={PRIMARY} size="small" />
                  <Text style={styles.detailLoadingBannerText}>
                    Seçim listeleri yükleniyor (ürün grubu, birim, KDV)…
                  </Text>
                </View>
              ) : null}
              {editingId != null && detailLoading ? (
                <View style={styles.detailLoadingBanner}>
                  <ActivityIndicator color={PRIMARY} size="small" />
                  <Text style={styles.detailLoadingBannerText}>Kayıt detayı yükleniyor…</Text>
                </View>
              ) : null}
              <Text style={styles.fieldLabel}>Stok kodu *</Text>
              <TextInput
                value={codeDraft}
                onChangeText={setCodeDraft}
                placeholder="Kod"
                placeholderTextColor={MUTED}
                autoCapitalize="characters"
                style={styles.fieldInput}
              />

              <Text style={styles.fieldLabel}>Stok adı *</Text>
              <TextInput
                value={nameDraft}
                onChangeText={setNameDraft}
                placeholder="Ad"
                placeholderTextColor={MUTED}
                style={styles.fieldInput}
              />

              <Text style={styles.fieldLabel}>Stok tipi</Text>
              <Pressable
                onPress={() => setPickerOpen('stockType')}
                style={styles.fieldSelect}
                accessibilityRole="button">
                <Text style={selectedStockTypeLabel ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                  {selectedStockTypeLabel ?? 'Seçin…'}
                </Text>
                <MaterialIcons name="chevron-right" size={22} color={MUTED} />
              </Pressable>
              {stockType != null ? (
                <Pressable onPress={() => setStockType(null)} style={styles.clearChip}>
                  <Text style={styles.clearChipText}>Stok tipini temizle</Text>
                </Pressable>
              ) : null}

              <View style={styles.switchRow}>
                <View style={styles.switchRowText}>
                  <Text style={styles.switchLabel}>Durum</Text>
                  <Text style={styles.switchHint}>{isActiveDraft ? 'Aktif' : 'Pasif'}</Text>
                </View>
                <Switch
                  value={isActiveDraft}
                  onValueChange={setIsActiveDraft}
                  trackColor={{ false: BORDER, true: '#A5B4FC' }}
                  thumbColor={isActiveDraft ? PRIMARY : '#F4F4F5'}
                />
              </View>

              <Text style={styles.fieldLabel}>Ürün grupları</Text>
              <Pressable
                onPress={() => setPickerOpen('itemGroup')}
                style={styles.fieldSelect}
                accessibilityRole="button">
                <Text style={selectedItemGroupLabel ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                  {selectedItemGroupLabel ?? 'Listeden ürün grubu seçin…'}
                </Text>
                <MaterialIcons name="chevron-right" size={22} color={MUTED} />
              </Pressable>
              {itemGroupId != null ? (
                <Pressable onPress={() => setItemGroupId(null)} style={styles.clearChip}>
                  <Text style={styles.clearChipText}>Ürün grubunu temizle</Text>
                </Pressable>
              ) : null}

              <Text style={styles.fieldLabel}>Birim</Text>
              <Pressable
                onPress={() => setPickerOpen('unit')}
                style={styles.fieldSelect}
                accessibilityRole="button">
                <Text style={unitId != null ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                  {selectedUnitLabel ?? 'Listeden birim seçin…'}
                </Text>
                <MaterialIcons name="chevron-right" size={22} color={MUTED} />
              </Pressable>
              {unitId != null ? (
                <Pressable onPress={() => setUnitId(null)} style={styles.clearChip}>
                  <Text style={styles.clearChipText}>Birim seçimini temizle</Text>
                </Pressable>
              ) : null}

              <Text style={styles.fieldLabel}>KDV kodu</Text>
              <Pressable
                onPress={() => setPickerOpen('tax')}
                style={styles.fieldSelect}
                accessibilityRole="button">
                <Text style={taxRateId != null ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                  {selectedTaxLabel ?? 'Listeden KDV kodu seçin…'}
                </Text>
                <MaterialIcons name="chevron-right" size={22} color={MUTED} />
              </Pressable>
              {taxRateId != null ? (
                <Pressable onPress={() => setTaxRateId(null)} style={styles.clearChip}>
                  <Text style={styles.clearChipText}>KDV seçimini temizle</Text>
                </Pressable>
              ) : null}

              <Text style={styles.fieldLabel}>Zaman kodları</Text>
              <TextInput
                value={timeCodesDraft}
                onChangeText={setTimeCodesDraft}
                placeholder="Örn. virgülle ayırarak"
                placeholderTextColor={MUTED}
                style={[styles.fieldInput, styles.fieldInputMultiline]}
                multiline
              />

              <Text style={styles.fieldLabel}>Büyük resim</Text>
              <Text style={styles.imageHint}>Tam çözünürlük / detay görünümleri için.</Text>
              <View style={styles.imageRow}>
                <Pressable
                  onPress={() => pickStockImage('large')}
                  style={styles.imagePickBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Büyük resim seç">
                  <MaterialIcons name="photo-size-select-large" size={20} color={PRIMARY} />
                  <Text style={styles.imagePickBtnText}>Galeriden seç</Text>
                </Pressable>
                {largeImageUri ? (
                  <Pressable
                    onPress={() => {
                      setLargeImageUri(null);
                      setLargeImageDataUri(null);
                    }}
                    style={styles.imageRemoveBtn}>
                    <Text style={styles.imageRemoveText}>Kaldır</Text>
                  </Pressable>
                ) : null}
              </View>
              {largeImageUri ? (
                <Image source={{ uri: largeImageUri }} style={styles.imagePreviewLarge} resizeMode="cover" />
              ) : null}

              <Text style={styles.fieldLabel}>Küçük resim</Text>
              <Text style={styles.imageHint}>Liste, kart ve küçük önizlemeler için.</Text>
              <View style={styles.imageRow}>
                <Pressable
                  onPress={() => pickStockImage('small')}
                  style={styles.imagePickBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Küçük resim seç">
                  <MaterialIcons name="photo-size-select-small" size={20} color={PRIMARY} />
                  <Text style={styles.imagePickBtnText}>Galeriden seç</Text>
                </Pressable>
                {smallImageUri ? (
                  <Pressable
                    onPress={() => {
                      setSmallImageUri(null);
                      setSmallImageDataUri(null);
                    }}
                    style={styles.imageRemoveBtn}>
                    <Text style={styles.imageRemoveText}>Kaldır</Text>
                  </Pressable>
                ) : null}
              </View>
              {smallImageUri ? (
                <Image source={{ uri: smallImageUri }} style={styles.imagePreviewSmall} resizeMode="cover" />
              ) : null}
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
                data={filteredPickerRows}
                keyExtractor={(item) => String(item.id)}
                style={styles.pickerList}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item: row }) => (
                  <Pressable
                    style={styles.pickerRow}
                    onPress={() => {
                      if (pickerOpen === 'stockType') {
                        if (isStockTypeEnum(row.id)) setStockType(row.id);
                      } else if (pickerOpen === 'itemGroup') {
                        setItemGroupId(row.id);
                      } else if (pickerOpen === 'unit') {
                        const u = units.find((x) => x.id === row.id);
                        if (u) setUnitId(u.id);
                      } else if (pickerOpen === 'tax') {
                        const t = taxRates.find((x) => x.id === row.id);
                        if (t) setTaxRateId(t.id);
                      }
                      setPickerOpen(null);
                    }}>
                    <Text style={styles.pickerRowTitle} numberOfLines={2}>
                      {row.title}
                    </Text>
                    {row.subtitle ? (
                      <Text style={[styles.pickerRowSub, row.subtitle && { color: MUTED }]} numberOfLines={2}>
                        {row.subtitle}
                      </Text>
                    ) : null}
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
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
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
  listContent: { paddingBottom: 24, flexGrow: 1 },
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
  shortName: { color: MUTED, fontSize: 12, fontWeight: '600', marginTop: 6 },
  desc: { color: MUTED, fontSize: 13, fontWeight: '500', marginTop: 6, lineHeight: 18 },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeOn: { borderColor: '#A7F3D0', backgroundColor: '#ECFDF5' },
  badgeOff: { borderColor: '#CBD5E1', backgroundColor: '#F8FAFC' },
  badgeText: { fontSize: 11, fontWeight: '800' },
  badgeTextOn: { color: '#065F46' },
  badgeTextOff: { color: '#64748B' },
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
    zIndex: 20,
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
    elevation: 12,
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
  detailLoadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: BORDER,
  },
  detailLoadingBannerText: { color: PRIMARY, fontSize: 13, fontWeight: '700', flex: 1 },
  modalScroll: { flex: 1 },
  modalScrollContent: { padding: 16, paddingBottom: 40 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: MUTED,
    marginBottom: 6,
    marginTop: 12,
  },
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
  fieldInputMultiline: { minHeight: 72, textAlignVertical: 'top' },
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
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  switchRowText: { flex: 1, marginRight: 12 },
  switchLabel: { fontSize: 12, fontWeight: '800', color: MUTED, marginBottom: 4 },
  switchHint: { fontSize: 14, fontWeight: '800', color: TEXT, marginTop: 2 },
  imageRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  imagePickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  imagePickBtnText: { fontSize: 14, fontWeight: '800', color: PRIMARY },
  imageRemoveBtn: { paddingVertical: 10, paddingHorizontal: 4 },
  imageRemoveText: { fontSize: 14, fontWeight: '700', color: '#B91C1C' },
  imageHint: {
    fontSize: 12,
    fontWeight: '600',
    color: MUTED,
    marginBottom: 8,
    marginTop: -4,
  },
  imagePreviewLarge: {
    marginTop: 12,
    width: '100%',
    height: 220,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  imagePreviewSmall: {
    marginTop: 12,
    width: '100%',
    maxWidth: 200,
    height: 120,
    alignSelf: 'flex-start',
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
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
  pickerRowSub: { fontSize: 12, fontWeight: '600', color: MUTED, marginTop: 4 },
  pickerEmpty: { textAlign: 'center', color: MUTED, padding: 24, fontWeight: '600' },
});
