import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import { STOCK_TYPE_OPTIONS, type StockTypeEnum } from '@/components/fatura-esleme/stockTypes';
import { buildAndDynamicFilter } from '@/components/medikal-common/dynamicFilter';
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

function isStockTypeEnum(n: number): n is StockTypeEnum {
  return (STOCK_TYPE_OPTIONS as readonly { value: number }[]).some((o) => o.value === n);
}

type ItemGroupListApiRow = {
  Id?: number | null;
  ItemType?: number | null;
  Code?: string | null;
  Name?: string | null;
  Description?: string[] | string | null;
  Images?: string[] | null;
  RowGuid?: string | null;
  UpdatedAt?: string | null;
};

/** Detay / kayıt için genişletilmiş alanlar (sunucu şemasına göre). */
type ItemGroupDetailApiRow = ItemGroupListApiRow & {
  ParentId?: number | null;
  ParentCode?: string | null;
  ParentName?: string | null;
  Thumbs?: string | string[] | null;
  OrderNo?: number | null;
  IntegrationId?: string | null;
  IsActive?: boolean | null;
  ParentIds?: string | null;
  ParentNames?: string | null;
  HasChild?: boolean | null;
  DesignValues?: string | null;
  Tags?: string | null;
  Props?: string | null;
  Items?: string | null;
};

type ListPageInfo = {
  Size?: number | null;
  Number?: number | null;
  TotalCount?: number | null;
  PageCount?: number | null;
};

type ItemGroupListApiResponse = {
  Result?: {
    Data?: ItemGroupListApiRow[] | null;
    Page?: ListPageInfo | null;
  } | null;
  Succeded?: boolean;
  Message?: string;
};

type LookupResponse<T> = {
  Result?: { Data?: T[] | null } | null;
  Succeded?: boolean;
  Message?: string;
};

type ItemGroupUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: ItemGroupDetailApiRow | ItemGroupDetailApiRow[] | null;
};

type ItemGroupCardRow = {
  id: number;
  code: string;
  name: string;
  itemType: number | null;
  description: string;
  imageCount: number;
  imagePreviewId: string | null;
  updatedAt: string | null;
};

type PickerKind = 'parent' | 'itemType';

type PickerListRow = {
  id: number;
  code: string;
  title: string;
  subtitle?: string | null;
};

const LIST_PAGE_SIZE = 20;

function buildItemGroupListPayload(
  pageNumber: number,
  meta: { totalCount: number; pageCount: number } | null
) {
  return {
    Format: null as null,
    Filter: [] as unknown[],
    Sort: null as null,
    Page: {
      Size: LIST_PAGE_SIZE,
      TotalCount: meta?.totalCount ?? -1,
      PageCount: meta?.pageCount ?? 1,
      Number: pageNumber,
    },
  };
}

/** ParentCode seçici: POST /api/Data/ItemGroup — Code’a göre artan, sayfa başına 50. */
const PARENT_SELECTOR_PAYLOAD = {
  Format: null,
  Filter: null,
  Sort: [{ Property: 'Code', Descending: false }],
  Page: { Size: 50, Number: 1 },
};

function coerceName(raw: ItemGroupListApiRow['Name']): string {
  if (typeof raw === 'string') return raw.trim();
  return '';
}

function coerceDescription(raw: ItemGroupListApiRow['Description']): string {
  if (Array.isArray(raw)) {
    const parts = raw.map((x) => String(x ?? '').trim()).filter(Boolean);
    return parts.join(' · ');
  }
  if (typeof raw === 'string') return raw.trim();
  return '';
}

function itemTypeLabel(n: number | null): string {
  if (n == null) return '—';
  const labels: Record<number, string> = {
    1: 'Hammadde',
    2: 'Yarı mamüller',
    3: 'Ürün',
    4: 'Hizmet',
    5: 'Sarf malzemesi',
    6: 'Demirbaş',
  };
  return labels[n] ?? `Tip ${n}`;
}

function mapRow(it: ItemGroupListApiRow): ItemGroupCardRow | null {
  if (typeof it.Id !== 'number') return null;
  const imgs = Array.isArray(it.Images) ? it.Images : [];
  const firstImg = imgs.length && typeof imgs[0] === 'string' ? imgs[0].trim() : null;
  return {
    id: it.Id,
    code: (it.Code ?? '').trim(),
    name: coerceName(it.Name) || (it.Code ?? '').trim() || '—',
    itemType: typeof it.ItemType === 'number' ? it.ItemType : null,
    description: coerceDescription(it.Description),
    imageCount: imgs.length,
    imagePreviewId: firstImg,
    updatedAt: typeof it.UpdatedAt === 'string' && it.UpdatedAt.trim() ? it.UpdatedAt.trim() : null,
  };
}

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

function descriptionToForm(d: ItemGroupDetailApiRow['Description']): string {
  return coerceDescription(d as ItemGroupListApiRow['Description']);
}

function imagesToForm(imgs: string[] | null | undefined): string {
  if (!Array.isArray(imgs) || imgs.length === 0) return '';
  return imgs.map((x) => String(x ?? '').trim()).filter(Boolean).join('\n');
}

function thumbsToForm(t: ItemGroupDetailApiRow['Thumbs']): string {
  if (t == null) return '';
  if (typeof t === 'string') return t.trim();
  if (Array.isArray(t)) return t.map((x) => String(x ?? '').trim()).filter(Boolean).join('\n');
  return '';
}

function parseImagesLines(s: string): string[] | null {
  const parts = s
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  return parts.length ? parts : null;
}

export default function FizikselStokGruplari() {
  const insets = useSafeAreaInsets();
  const [rows, setRows] = React.useState<ItemGroupCardRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [rowGuidDraft, setRowGuidDraft] = React.useState<string | null>(null);
  const [parentId, setParentId] = React.useState<number | null>(null);
  const [parentCodeDraft, setParentCodeDraft] = React.useState('');
  const [parentNameDraft, setParentNameDraft] = React.useState('');
  const [itemType, setItemType] = React.useState<StockTypeEnum | null>(null);
  const [codeDraft, setCodeDraft] = React.useState('');
  const [nameDraft, setNameDraft] = React.useState('');
  const [descriptionDraft, setDescriptionDraft] = React.useState('');
  const [imagesDraft, setImagesDraft] = React.useState('');
  const [thumbsDraft, setThumbsDraft] = React.useState('');
  const [orderNoDraft, setOrderNoDraft] = React.useState('');
  const [integrationIdDraft, setIntegrationIdDraft] = React.useState('');
  const [isActiveDraft, setIsActiveDraft] = React.useState(true);
  const [parentIdsDraft, setParentIdsDraft] = React.useState('');
  const [parentNamesDraft, setParentNamesDraft] = React.useState('');
  const [hasChildDraft, setHasChildDraft] = React.useState(false);
  const [designValuesDraft, setDesignValuesDraft] = React.useState('');
  const [tagsDraft, setTagsDraft] = React.useState('');
  const [propsDraft, setPropsDraft] = React.useState('');
  const [itemsDraft, setItemsDraft] = React.useState('');

  const [pickerOpen, setPickerOpen] = React.useState<PickerKind | null>(null);
  const [pickerQuery, setPickerQuery] = React.useState('');
  const [parentPickerRows, setParentPickerRows] = React.useState<ItemGroupCardRow[]>([]);
  const [parentPickerLoading, setParentPickerLoading] = React.useState(false);

  const [loadingMore, setLoadingMore] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(true);
  const [pageNumber, setPageNumber] = React.useState(1);
  const listPageMetaRef = React.useRef<{ totalCount: number; pageCount: number } | null>(null);

  const fetchItemGroupPage = React.useCallback(async (opts: { page: number; append: boolean }) => {
    const { page, append } = opts;
    if (!append) setError(null);
    if (append) setLoadingMore(true);
    else {
      setLoading(true);
      listPageMetaRef.current = null;
    }
    try {
      const payload = buildItemGroupListPayload(page, listPageMetaRef.current);
      const resp = await apiPostJson<ItemGroupListApiResponse>('/api/Data/ItemGroup', payload);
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
      const mapped = data.map(mapRow).filter((r): r is ItemGroupCardRow => r != null);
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
      } else if (mapped.length < LIST_PAGE_SIZE) setHasMore(false);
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
    void fetchItemGroupPage({ page: 1, append: false });
  }, [fetchItemGroupPage]);

  const fetchParentPickerOptions = React.useCallback(async () => {
    const resp = await apiPostJson<LookupResponse<ItemGroupListApiRow>>(
      '/api/Data/ItemGroup',
      PARENT_SELECTOR_PAYLOAD
    );
    assertSucceded(resp);
    const data = resp?.Result?.Data ?? [];
    setParentPickerRows(data.map(mapRow).filter((r): r is ItemGroupCardRow => r != null));
  }, []);

  React.useEffect(() => {
    if (!formOpen) return;
    let cancelled = false;
    setParentPickerLoading(true);
    (async () => {
      try {
        await fetchParentPickerOptions();
      } catch (e) {
        if (!cancelled) {
          setParentPickerRows([]);
          showErrorToast({
            title: 'Hata',
            message: e instanceof Error ? e.message : 'Üst grup listesi alınamadı.',
          });
        }
      } finally {
        if (!cancelled) setParentPickerLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [formOpen, fetchParentPickerOptions]);

  const fetchGroupById = React.useCallback(async (id: number) => {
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
    const resp = await apiPostJson<LookupResponse<ItemGroupDetailApiRow>>('/api/Data/ItemGroup', payload);
    assertSucceded(resp);
    const data = resp?.Result?.Data ?? [];
    return data[0] ?? null;
  }, []);

  function resetForm() {
    setEditingId(null);
    setDetailLoading(false);
    setRowGuidDraft(null);
    setParentId(null);
    setParentCodeDraft('');
    setParentNameDraft('');
    setItemType(null);
    setCodeDraft('');
    setNameDraft('');
    setDescriptionDraft('');
    setImagesDraft('');
    setThumbsDraft('');
    setOrderNoDraft('');
    setIntegrationIdDraft('');
    setIsActiveDraft(true);
    setParentIdsDraft('');
    setParentNamesDraft('');
    setHasChildDraft(false);
    setDesignValuesDraft('');
    setTagsDraft('');
    setPropsDraft('');
    setItemsDraft('');
  }

  function applyDetail(d: ItemGroupDetailApiRow) {
    setRowGuidDraft(typeof d.RowGuid === 'string' && d.RowGuid.trim() ? d.RowGuid.trim() : null);
    setParentId(typeof d.ParentId === 'number' ? d.ParentId : null);
    setParentCodeDraft((d.ParentCode ?? '').trim());
    setParentNameDraft((d.ParentName ?? '').trim());
    const st = d.ItemType;
    setItemType(typeof st === 'number' && isStockTypeEnum(st) ? st : null);
    setCodeDraft((d.Code ?? '').trim());
    setNameDraft(coerceName(d.Name) || (d.Code ?? '').trim());
    setDescriptionDraft(descriptionToForm(d.Description));
    setImagesDraft(imagesToForm(d.Images));
    setThumbsDraft(thumbsToForm(d.Thumbs));
    setOrderNoDraft(d.OrderNo != null && Number.isFinite(d.OrderNo) ? String(d.OrderNo) : '');
    setIntegrationIdDraft((d.IntegrationId ?? '').trim());
    setIsActiveDraft(d.IsActive !== false);
    setParentIdsDraft((d.ParentIds ?? '').trim());
    setParentNamesDraft((d.ParentNames ?? '').trim());
    setHasChildDraft(d.HasChild === true);
    setDesignValuesDraft((d.DesignValues ?? '').trim());
    setTagsDraft((d.Tags ?? '').trim());
    setPropsDraft((d.Props ?? '').trim());
    setItemsDraft((d.Items ?? '').trim());
  }

  function openCreate() {
    resetForm();
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    resetForm();
  }

  function openEdit(item: ItemGroupCardRow) {
    resetForm();
    setEditingId(item.id);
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
        const detail = await fetchGroupById(editingId);
        if (cancelled) return;
        if (!detail) {
          showErrorToast({ title: 'Bulunamadı', message: 'Stok grubu detayı alınamadı.' });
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
  }, [formOpen, editingId, fetchGroupById]);

  React.useEffect(() => {
    if (pickerOpen) setPickerQuery('');
  }, [pickerOpen]);

  async function onRefresh() {
    setRefreshing(true);
    try {
      setHasMore(true);
      await fetchItemGroupPage({ page: 1, append: false });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yenilenemedi.');
    } finally {
      setRefreshing(false);
    }
  }

  function onEndReached() {
    if (loading || refreshing || loadingMore || !hasMore) return;
    void fetchItemGroupPage({ page: pageNumber + 1, append: true });
  }

  async function saveGroup() {
    const code = codeDraft.trim();
    const name = nameDraft.trim();
    if (!code || !name) {
      showErrorToast({ title: 'Eksik alan', message: 'Code ve Name zorunludur.' });
      return;
    }
    let orderNo: number | null = null;
    if (orderNoDraft.trim()) {
      const n = Number(orderNoDraft.trim().replace(',', '.'));
      if (!Number.isFinite(n)) {
        showErrorToast({ title: 'Geçersiz', message: 'OrderNo sayı olmalıdır.' });
        return;
      }
      orderNo = Math.trunc(n);
    }

    const imagesArr = parseImagesLines(imagesDraft);
    const descTrim = descriptionDraft.trim();
    const descLines = descTrim
      ? descTrim
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean)
      : [];
    const body: Record<string, unknown> = {
      Id: editingId ?? -1,
      ParentId: parentId ?? null,
      ParentCode: parentCodeDraft.trim() || NULL,
      ParentName: parentNameDraft.trim() || NULL,
      ItemType: itemType ?? null,
      Code: code || NULL,
      Name: name || NULL,
      Description: descLines.length ? descLines : NULL,
      Images: imagesArr,
      Thumbs: thumbsDraft.trim() || NULL,
      OrderNo: orderNo,
      IntegrationId: integrationIdDraft.trim() || NULL,
      IsActive: isActiveDraft,
      ParentIds: parentIdsDraft.trim() || NULL,
      ParentNames: parentNamesDraft.trim() || NULL,
      HasChild: hasChildDraft,
      DesignValues: designValuesDraft.trim() || NULL,
      Tags: tagsDraft.trim() || NULL,
      Props: propsDraft.trim() || NULL,
      Items: itemsDraft.trim() || NULL,
      RowGuid: rowGuidDraft != null && rowGuidDraft.trim() ? rowGuidDraft.trim() : NULL,
      CreatedBy: NULL,
      UpdatedBy: NULL,
      UpdatedAt: NULL,
    };

    setSaving(true);
    try {
      const isEdit = editingId != null;
      const resp = isEdit
        ? await apiPutJson<ItemGroupUpsertResponse>(`/api/Data/ItemGroup/${editingId}`, {
            Body: body,
            Format: null,
          })
        : await apiPostJson<ItemGroupUpsertResponse>('/api/Data/ItemGroup/0', {
            Body: body,
            Format: null,
          });
      assertSucceded(resp);
      const raw = resp?.Result;
      const apiRow = Array.isArray(raw) ? raw[0] : raw;
      if (!apiRow || typeof apiRow.Id !== 'number') {
        throw new Error('Sunucu yanıt vermedi.');
      }
      const mappedCheck = mapRow(apiRow);
      if (!mappedCheck) {
        throw new Error('Sunucu yanıtı işlenemedi.');
      }
      showSuccessToast({
        title: isEdit ? 'Kaydedildi' : 'Oluşturuldu',
        message: isEdit ? 'Stok grubu güncellendi.' : 'Yeni stok grubu kaydedildi.',
      });
      closeForm();
      setHasMore(true);
      await fetchItemGroupPage({ page: 1, append: false });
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

  const selectedParentLabel = React.useMemo(() => {
    if (parentId == null) return null;
    const p = parentPickerRows.find((r) => r.id === parentId);
    if (!p) {
      const c = parentCodeDraft.trim();
      const n = parentNameDraft.trim();
      if (c || n) return c && n ? `${c} · ${n}` : c || n || '…';
      return '…';
    }
    return p.code && p.name ? `${p.code} · ${p.name}` : p.name || p.code || '—';
  }, [parentId, parentPickerRows, parentCodeDraft, parentNameDraft]);

  const selectedItemTypeLabel =
    itemType == null
      ? null
      : STOCK_TYPE_OPTIONS.find((o: (typeof STOCK_TYPE_OPTIONS)[number]) => o.value === itemType)?.label ??
        null;

  const filteredPickerRows = React.useMemo((): PickerListRow[] => {
    const q = pickerQuery.trim().toLowerCase();
    const match = (a: string, b: string) => {
      if (!q) return true;
      return a.toLowerCase().includes(q) || b.toLowerCase().includes(q);
    };
    if (pickerOpen === 'parent') {
      return parentPickerRows
        .filter((r) => r.id !== editingId)
        .filter((r) => match(r.code, r.name))
        .map((r) => ({
          id: r.id,
          code: r.code,
          title: r.name || r.code,
          subtitle: r.code ? `ParentCode: ${r.code}` : '',
        }));
    }
    if (pickerOpen === 'itemType') {
      return STOCK_TYPE_OPTIONS.filter((opt: (typeof STOCK_TYPE_OPTIONS)[number]) => {
        if (!q) return true;
        return opt.label.toLowerCase().includes(q) || String(opt.value).includes(pickerQuery.trim());
      }).map((opt: (typeof STOCK_TYPE_OPTIONS)[number]) => ({
        id: opt.value,
        code: String(opt.value),
        title: opt.label,
      }));
    }
    return [];
  }, [pickerOpen, pickerQuery, parentPickerRows, editingId]);

  function pickerTitle() {
    if (pickerOpen === 'parent') return 'ParentCode seç';
    if (pickerOpen === 'itemType') return 'ItemType seç';
    return '';
  }

  function onPickParent(row: PickerListRow) {
    const p = parentPickerRows.find((r) => r.id === row.id);
    if (!p) return;
    setParentId(p.id);
    setParentCodeDraft(p.code);
    setParentNameDraft(p.name);
  }

  const listBottomPad = 88 + insets.bottom;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleIconWrap}>
            <MaterialIcons name="category" size={20} color={PRIMARY} />
          </View>
          <Text style={styles.title}>Stok Grupları</Text>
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
              accessibilityLabel={`Stok grubu ${item.code || item.id}`}>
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
                      <MaterialIcons name="label" size={14} color={PRIMARY} />
                      <Text style={styles.badgeText}>{itemTypeLabel(item.itemType)}</Text>
                    </View>
                    {item.imageCount > 0 ? (
                      <View style={styles.imgBadge}>
                        <MaterialIcons name="image" size={14} color={MUTED} />
                        <Text style={styles.imgBadgeText}>
                          {item.imageCount} görsel
                          {item.imagePreviewId ? ` · ${item.imagePreviewId.slice(0, 8)}…` : ''}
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
                <MaterialIcons name="folder-open" size={40} color={BORDER} />
                <Text style={styles.emptyTitle}>Kayıt yok</Text>
                <Text style={styles.emptySub}>Stok grubu bulunamadı.</Text>
              </View>
            )
          }
        />
      </View>

      <Pressable
        onPress={openCreate}
        style={[styles.fab, { bottom: 18 + insets.bottom }]}
        accessibilityRole="button"
        accessibilityLabel="Yeni stok grubu">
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
                {editingId != null ? 'Stok grubu düzenle' : 'Stok grubu ekle'}
              </Text>
              <Pressable
                onPress={saveGroup}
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
                <Text style={[styles.fieldLabel, styles.fieldLabelFirst]}>ParentCode</Text>
                {parentPickerLoading ? (
                  <Text style={styles.fieldHint}>Üst gruplar yükleniyor (Code sıralı, ilk 50)…</Text>
                ) : null}
                <Pressable
                  onPress={() => {
                    if (!parentPickerLoading) setPickerOpen('parent');
                  }}
                  disabled={parentPickerLoading}
                  style={[styles.fieldSelect, parentPickerLoading && styles.fieldSelectDisabled]}
                  accessibilityRole="button">
                  <Text style={selectedParentLabel ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                    {selectedParentLabel ?? 'Üst grup seçin…'}
                  </Text>
                  {parentPickerLoading ? (
                    <ActivityIndicator color={PRIMARY} size="small" />
                  ) : (
                    <MaterialIcons name="chevron-right" size={22} color={MUTED} />
                  )}
                </Pressable>
                {parentId != null ? (
                  <Pressable
                    onPress={() => {
                      setParentId(null);
                      setParentCodeDraft('');
                      setParentNameDraft('');
                    }}
                    style={styles.clearChip}>
                    <Text style={styles.clearChipText}>Parent seçimini temizle</Text>
                  </Pressable>
                ) : null}

                <Text style={styles.fieldLabel}>ParentName</Text>
                <TextInput
                  value={parentNameDraft}
                  onChangeText={setParentNameDraft}
                  placeholder="ParentName"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>ItemType</Text>
                <Pressable
                  onPress={() => setPickerOpen('itemType')}
                  style={styles.fieldSelect}
                  accessibilityRole="button">
                  <Text style={selectedItemTypeLabel ? styles.fieldSelectValue : styles.fieldSelectPlaceholder}>
                    {selectedItemTypeLabel ?? 'Seçin…'}
                  </Text>
                  <MaterialIcons name="chevron-right" size={22} color={MUTED} />
                </Pressable>
                {itemType != null ? (
                  <Pressable onPress={() => setItemType(null)} style={styles.clearChip}>
                    <Text style={styles.clearChipText}>ItemType temizle</Text>
                  </Pressable>
                ) : null}

                <Text style={styles.fieldLabel}>Code *</Text>
                <TextInput
                  value={codeDraft}
                  onChangeText={setCodeDraft}
                  placeholder="Code"
                  placeholderTextColor={MUTED}
                  autoCapitalize="characters"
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

                <Text style={styles.fieldLabel}>Description</Text>
                <TextInput
                  value={descriptionDraft}
                  onChangeText={setDescriptionDraft}
                  placeholder="Description"
                  placeholderTextColor={MUTED}
                  style={[styles.fieldInput, styles.fieldInputMultiline]}
                  multiline
                />

                <Text style={styles.fieldLabel}>Images</Text>
                <Text style={styles.fieldHint}>Satır veya virgülle görsel kimlikleri / yolları</Text>
                <TextInput
                  value={imagesDraft}
                  onChangeText={setImagesDraft}
                  placeholder="Images"
                  placeholderTextColor={MUTED}
                  style={[styles.fieldInput, styles.fieldInputMultiline]}
                  multiline
                />

                <Text style={styles.fieldLabel}>Thumbs</Text>
                <TextInput
                  value={thumbsDraft}
                  onChangeText={setThumbsDraft}
                  placeholder="Thumbs"
                  placeholderTextColor={MUTED}
                  style={[styles.fieldInput, styles.fieldInputMultiline]}
                  multiline
                />

                <Text style={styles.fieldLabel}>OrderNo</Text>
                <TextInput
                  value={orderNoDraft}
                  onChangeText={setOrderNoDraft}
                  placeholder="OrderNo"
                  placeholderTextColor={MUTED}
                  keyboardType="number-pad"
                  style={[styles.fieldInput, styles.fieldInputAccent]}
                />

                <Text style={styles.fieldLabel}>IntegrationId</Text>
                <TextInput
                  value={integrationIdDraft}
                  onChangeText={setIntegrationIdDraft}
                  placeholder="IntegrationId"
                  placeholderTextColor={MUTED}
                  style={[styles.fieldInput, styles.fieldInputAccent]}
                />

                <View style={styles.switchRow}>
                  <View style={styles.switchRowText}>
                    <Text style={styles.switchLabel}>IsActive</Text>
                    <Text style={styles.switchHint}>{isActiveDraft ? 'Evet' : 'Hayır'}</Text>
                  </View>
                  <Switch
                    value={isActiveDraft}
                    onValueChange={setIsActiveDraft}
                    trackColor={{ false: BORDER, true: '#A5B4FC' }}
                    thumbColor={isActiveDraft ? PRIMARY : '#F4F4F5'}
                  />
                </View>

                <Text style={styles.fieldLabel}>ParentIds</Text>
                <TextInput
                  value={parentIdsDraft}
                  onChangeText={setParentIdsDraft}
                  placeholder="ParentIds"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>ParentNames</Text>
                <TextInput
                  value={parentNamesDraft}
                  onChangeText={setParentNamesDraft}
                  placeholder="ParentNames"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <View style={styles.switchRow}>
                  <View style={styles.switchRowText}>
                    <Text style={styles.switchLabel}>HasChild</Text>
                    <Text style={styles.switchHint}>{hasChildDraft ? 'Evet' : 'Hayır'}</Text>
                  </View>
                  <Switch
                    value={hasChildDraft}
                    onValueChange={setHasChildDraft}
                    trackColor={{ false: BORDER, true: '#A5B4FC' }}
                    thumbColor={hasChildDraft ? PRIMARY : '#F4F4F5'}
                  />
                </View>

                <Text style={styles.fieldLabel}>DesignValues</Text>
                <TextInput
                  value={designValuesDraft}
                  onChangeText={setDesignValuesDraft}
                  placeholder="DesignValues"
                  placeholderTextColor={MUTED}
                  style={[styles.fieldInput, styles.fieldInputMultiline]}
                  multiline
                />

                <Text style={styles.fieldLabel}>Tags</Text>
                <TextInput
                  value={tagsDraft}
                  onChangeText={setTagsDraft}
                  placeholder="Tags"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>Props</Text>
                <TextInput
                  value={propsDraft}
                  onChangeText={setPropsDraft}
                  placeholder="Props"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                />

                <Text style={styles.fieldLabel}>Items</Text>
                <TextInput
                  value={itemsDraft}
                  onChangeText={setItemsDraft}
                  placeholder="Items"
                  placeholderTextColor={MUTED}
                  style={[styles.fieldInput, styles.fieldInputMultiline]}
                  multiline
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
                  data={filteredPickerRows}
                  keyExtractor={(item) => String(item.id)}
                  style={styles.pickerList}
                  keyboardShouldPersistTaps="handled"
                  renderItem={({ item: row }) => (
                    <Pressable
                      style={styles.pickerRow}
                      onPress={() => {
                        if (pickerOpen === 'parent') {
                          onPickParent(row);
                        } else if (pickerOpen === 'itemType') {
                          if (isStockTypeEnum(row.id)) setItemType(row.id);
                        }
                        setPickerOpen(null);
                      }}>
                      <Text style={styles.pickerRowTitle} numberOfLines={2}>
                        {row.title}
                      </Text>
                      {row.subtitle ? (
                        <Text style={[styles.pickerRowSub, { color: MUTED }]} numberOfLines={2}>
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
  badgeText: { fontSize: 11, fontWeight: '800', color: PRIMARY },
  imgBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  imgBadgeText: { fontSize: 11, fontWeight: '600', color: MUTED },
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
  fieldHint: {
    fontSize: 12,
    fontWeight: '600',
    color: MUTED,
    marginBottom: 6,
    marginTop: -2,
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
  fieldInputAccent: {
    backgroundColor: '#EEF8FF',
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
  fieldSelectDisabled: { opacity: 0.55 },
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
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  switchRowText: { flex: 1, marginRight: 12 },
  switchLabel: { fontSize: 12, fontWeight: '800', color: MUTED },
  switchHint: { fontSize: 14, fontWeight: '800', color: TEXT, marginTop: 4 },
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
  pickerRowSub: { fontSize: 12, fontWeight: '600', marginTop: 4 },
  pickerEmpty: { textAlign: 'center', color: MUTED, padding: 24, fontWeight: '600' },
});
