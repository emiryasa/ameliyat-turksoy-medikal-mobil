import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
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

type PaymentTypeApiRow = {
  Id?: number | null;
  Code?: string | number | null;
  Name?: string | number | null;
  RowGuid?: string | null;
  CreatedAt?: string | null;
  IntegrationId?: number | null;
  IntegrationCode?: string | null;
};

type ListPageInfo = {
  Size?: number | null;
  Number?: number | null;
  TotalCount?: number | null;
  PageCount?: number | null;
};

type PaymentTypeListApiResponse = {
  Result?: {
    Data?: PaymentTypeApiRow[] | null;
    Page?: ListPageInfo | null;
    PageInfo?: ListPageInfo | null;
  } | null;
  Succeded?: boolean;
  Message?: string;
};

type PaymentTypeUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: PaymentTypeApiRow | PaymentTypeApiRow[] | null;
};

type PaymentTypeCardRow = {
  id: number;
  code: string;
  name: string;
  integrationId: number | null;
  integrationCode: string;
  raw: PaymentTypeApiRow;
};

const PAGE_SIZE = 20;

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

function mapRow(it: PaymentTypeApiRow): PaymentTypeCardRow | null {
  if (typeof it.Id !== 'number') return null;
  const integrationId =
    typeof it.IntegrationId === 'number' && Number.isFinite(it.IntegrationId) ? it.IntegrationId : null;
  return {
    id: it.Id,
    code: strTrim(it.Code) || '—',
    name: strTrim(it.Name) || '',
    integrationId,
    integrationCode: strTrim(it.IntegrationCode),
    raw: it,
  };
}

export default function TicariOdemeTipleri() {
  const insets = useSafeAreaInsets();
  const [rows, setRows] = React.useState<PaymentTypeCardRow[]>([]);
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
  const [integrationIdDraft, setIntegrationIdDraft] = React.useState('');
  const [integrationCodeDraft, setIntegrationCodeDraft] = React.useState('');
  const [rowGuidSnapshot, setRowGuidSnapshot] = React.useState<string | null>(null);
  const [createdAtSnapshot, setCreatedAtSnapshot] = React.useState<string | null>(null);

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
      const resp = await apiPostJson<PaymentTypeListApiResponse>('/api/Data/PaymentType', payload);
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
      const mapped = data.map(mapRow).filter((r): r is PaymentTypeCardRow => r != null);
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

  const fetchPaymentTypeById = React.useCallback(async (id: number) => {
    const payload = {
      Format: null as null,
      Filter: buildAndDynamicFilter([`(x.Id == ${id})`]),
      Sort: null as null,
      Page: { Size: 20, TotalCount: -1, PageCount: 1, Number: 1 },
    };
    const resp = await apiPostJson<PaymentTypeListApiResponse>('/api/Data/PaymentType', payload);
    assertSucceded(resp);
    const data = resp?.Result?.Data ?? [];
    return (data[0] as PaymentTypeApiRow | undefined) ?? null;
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
    setIntegrationIdDraft('');
    setIntegrationCodeDraft('');
    setRowGuidSnapshot(null);
    setCreatedAtSnapshot(null);
  }, []);

  const closeForm = React.useCallback(() => {
    setFormOpen(false);
    resetForm();
  }, [resetForm]);

  function openCreate() {
    resetForm();
    setFormOpen(true);
  }

  function applyDetail(d: PaymentTypeApiRow) {
    setCodeDraft(strTrim(d.Code));
    setNameDraft(strTrim(d.Name));
    setIntegrationIdDraft(
      typeof d.IntegrationId === 'number' && Number.isFinite(d.IntegrationId) ? String(d.IntegrationId) : ''
    );
    setIntegrationCodeDraft(strTrim(d.IntegrationCode));
    setRowGuidSnapshot(typeof d.RowGuid === 'string' && d.RowGuid.trim() ? d.RowGuid.trim() : null);
    setCreatedAtSnapshot(
      typeof d.CreatedAt === 'string' && d.CreatedAt.trim() ? d.CreatedAt.trim() : null
    );
  }

  function openEdit(item: PaymentTypeCardRow) {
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
        const detail = await fetchPaymentTypeById(editingId);
        if (cancelled) return;
        if (!detail) {
          showErrorToast({ title: 'Bulunamadı', message: 'Ödeme tipi detayı alınamadı.' });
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
  }, [formOpen, editingId, fetchPaymentTypeById, closeForm]);

  async function savePaymentType() {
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

    const body: Record<string, unknown> = {
      Id: isEdit ? editingId : -1,
      Code: code,
      Name: name,
      IntegrationId: integrationId,
      IntegrationCode: integrationCodeDraft.trim() || NULL,
      RowGuid: isEdit && rowGuidSnapshot && rowGuidSnapshot.trim() ? rowGuidSnapshot : NULL,
      CreatedAt: createdAt,
    };

    setSaving(true);
    try {
      const resp = isEdit
        ? await apiPutJson<PaymentTypeUpsertResponse>(`/api/Data/PaymentType/${editingId}`, {
            Body: body,
            Format: null,
          })
        : await apiPostJson<PaymentTypeUpsertResponse>('/api/Data/PaymentType', {
            Body: body,
            Format: null,
          });
      console.log('resp', resp);
      assertSucceded(resp);
      const raw = resp?.Result;
      const apiRow = Array.isArray(raw) ? raw[0] : raw;
      if (!apiRow || typeof apiRow.Id !== 'number') {
        throw new Error('Sunucu yanıt vermedi.');
      }
      showSuccessToast({
        title: isEdit ? 'Kaydedildi' : 'Oluşturuldu',
        message: isEdit ? 'Ödeme tipi güncellendi.' : 'Yeni ödeme tipi kaydedildi.',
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
            <MaterialIcons name="credit-card" size={20} color={PRIMARY} />
          </View>
          <Text style={styles.title}>Ödeme Tipleri</Text>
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
              accessibilityLabel={`Ödeme tipi ${item.code}, düzenle`}>
              <View style={styles.cardMain}>
                <Text style={styles.code} numberOfLines={2}>
                  {item.code}
                </Text>
                {item.name ? (
                  <Text style={styles.name} numberOfLines={2}>
                    {item.name}
                  </Text>
                ) : null}
                <View style={styles.metaRow}>
                  {item.integrationId != null ? (
                    <View style={styles.badge}>
                      <MaterialIcons name="tag" size={14} color={PRIMARY} />
                      <Text style={styles.badgeText}>Int. Id: {item.integrationId}</Text>
                    </View>
                  ) : null}
                  {item.integrationCode ? (
                    <View style={styles.badge}>
                      <MaterialIcons name="code" size={14} color={MUTED} />
                      <Text style={styles.badgeTextMuted2} numberOfLines={1}>
                        {item.integrationCode}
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
                <MaterialIcons name="credit-card" size={40} color={BORDER} />
                <Text style={styles.emptyTitle}>Kayıt yok</Text>
                <Text style={styles.emptySub}>Ödeme tipi bulunamadı.</Text>
              </View>
            )
          }
        />
      </View>

      <Pressable
        onPress={openCreate}
        style={[styles.fab, { bottom: 18 + insets.bottom }]}
        accessibilityRole="button"
        accessibilityLabel="Yeni ödeme tipi">
        <MaterialIcons name="add" size={28} color="#FFFFFF" />
      </Pressable>

      <Modal
        visible={formOpen}
        animationType="slide"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        presentationStyle="pageSheet"
        onRequestClose={closeForm}>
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
                {isEdit ? 'Ödeme tipi düzenle' : 'Ödeme tipi ekle'}
              </Text>
              <Pressable
                onPress={savePaymentType}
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
                <Text style={styles.fieldLabel}>IntegrationId</Text>
                <TextInput
                  value={integrationIdDraft}
                  onChangeText={setIntegrationIdDraft}
                  placeholder="IntegrationId (tam sayı, isteğe bağlı)"
                  placeholderTextColor={MUTED}
                  keyboardType="number-pad"
                  style={styles.fieldInput}
                />
                <Text style={styles.fieldLabel}>IntegrationCode</Text>
                <TextInput
                  value={integrationCodeDraft}
                  onChangeText={setIntegrationCodeDraft}
                  placeholder="IntegrationCode"
                  placeholderTextColor={MUTED}
                  autoCapitalize="none"
                  style={styles.fieldInput}
                />
              </ScrollView>
            )}
          </KeyboardAvoidingView>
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
  code: { color: PRIMARY, fontSize: 15, fontWeight: '900' },
  name: { color: TEXT, fontSize: 15, fontWeight: '700', marginTop: 4 },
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
    maxWidth: '100%',
  },
  badgeText: { fontSize: 11, fontWeight: '800', color: PRIMARY },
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
});
