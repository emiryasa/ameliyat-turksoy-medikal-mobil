import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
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

/** API: 1 = Sektör, 2 = Kategori, 3 = Bölge (3 doğrulandı). */
const GROUP_TYPE_OPTIONS = [
  { id: 1, label: 'Sektör' },
  { id: 2, label: 'Kategori' },
  { id: 3, label: 'Bölge' },
] as const;

const GROUP_TYPE_LABELS: Record<number, string> = {
  1: 'Sektör',
  2: 'Kategori',
  3: 'Bölge',
};

function groupTypeLabel(t: number | null | undefined): string {
  if (t == null || !Number.isFinite(t)) return '—';
  return GROUP_TYPE_LABELS[t] ?? `Tür ${t}`;
}

type FirmGroupApiRow = {
  Id?: number | null;
  GroupType?: number | null;
  Code?: string | number | null;
  Title?: (string | null)[] | string | null;
  IsActive?: boolean | null;
  RowGuid?: string | null;
  CreatedAt?: string | null;
  CreatedBy?: string | null;
};

type ListPageInfo = {
  Size?: number | null;
  Number?: number | null;
  TotalCount?: number | null;
  PageCount?: number | null;
};

type FirmGroupListApiResponse = {
  Result?: {
    Data?: FirmGroupApiRow[] | null;
    Page?: ListPageInfo | null;
    PageInfo?: ListPageInfo | null;
  } | null;
  Succeded?: boolean;
  Message?: string;
};

type FirmGroupUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: FirmGroupApiRow | FirmGroupApiRow[] | null;
};

type FirmGroupCardRow = {
  id: number;
  code: string;
  title: string;
  groupType: number | null;
  groupTypeLabel: string;
  isActive: boolean | null;
  createdAt: string | null;
  raw: FirmGroupApiRow;
};

const PAGE_SIZE = 20;

function buildFirmGroupListPayload(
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
      PageCount: meta?.pageCount ?? -1,
      Number: pageNumber,
    },
  };
}

function coerceTitleDisplay(raw: FirmGroupApiRow['Title']): string {
  if (Array.isArray(raw)) {
    const parts = raw.map((x) => (x == null ? '' : String(x).trim())).filter(Boolean);
    return parts.join(' · ') || '—';
  }
  if (typeof raw === 'string') {
    const s = raw.trim();
    return s || '—';
  }
  return '—';
}

function titleArrayToDrafts(raw: FirmGroupApiRow['Title']): string[] {
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((x) => (x == null ? '' : strTrim(x)));
  }
  if (typeof raw === 'string' && raw.trim()) {
    return [raw.trim()];
  }
  return [''];
}

function normalizeGroupTypeId(v: number | null | undefined): 1 | 2 | 3 {
  if (v === 1 || v === 2 || v === 3) return v;
  return 3;
}

function mapRow(it: FirmGroupApiRow): FirmGroupCardRow | null {
  if (typeof it.Id !== 'number') return null;
  const gt = typeof it.GroupType === 'number' ? it.GroupType : null;
  return {
    id: it.Id,
    code: strTrim(it.Code) || '—',
    title: coerceTitleDisplay(it.Title),
    groupType: gt,
    groupTypeLabel: groupTypeLabel(gt),
    isActive: typeof it.IsActive === 'boolean' ? it.IsActive : null,
    createdAt: typeof it.CreatedAt === 'string' && it.CreatedAt.trim() ? it.CreatedAt.trim() : null,
    raw: it,
  };
}

export default function TicariFirmaGruplari() {
  const insets = useSafeAreaInsets();
  const [rows, setRows] = React.useState<FirmGroupCardRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [loadingMore, setLoadingMore] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(true);
  const [pageNumber, setPageNumber] = React.useState(1);
  const listPageMetaRef = React.useRef<{ totalCount: number; pageCount: number } | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<number | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [isActiveDraft, setIsActiveDraft] = React.useState(true);
  const [groupTypeId, setGroupTypeId] = React.useState<1 | 2 | 3>(1);
  const [codeDraft, setCodeDraft] = React.useState('');
  const [titleDrafts, setTitleDrafts] = React.useState<string[]>(['']);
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
      const payload = buildFirmGroupListPayload(page, listPageMetaRef.current);
      const resp = await apiPostJson<FirmGroupListApiResponse>('/api/Data/FirmGroup', payload);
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
      const mapped = data.map(mapRow).filter((r): r is FirmGroupCardRow => r != null);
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
    void fetchPage({ page: 1, append: false });
  }, [fetchPage]);

  function resetForm() {
    setEditingId(null);
    setIsActiveDraft(true);
    setGroupTypeId(1);
    setCodeDraft('');
    setTitleDrafts(['']);
    setRowGuidSnapshot(null);
    setCreatedAtSnapshot(null);
  }

  function closeForm() {
    setFormOpen(false);
    resetForm();
  }

  function openCreate() {
    resetForm();
    setFormOpen(true);
  }

  function openEdit(item: FirmGroupCardRow) {
    resetForm();
    setEditingId(item.id);
    const d = item.raw;
    setIsActiveDraft(d.IsActive !== false);
    setGroupTypeId(normalizeGroupTypeId(typeof d.GroupType === 'number' ? d.GroupType : null));
    setCodeDraft(strTrim(d.Code));
    setTitleDrafts(titleArrayToDrafts(d.Title));
    setRowGuidSnapshot(typeof d.RowGuid === 'string' && d.RowGuid.trim() ? d.RowGuid.trim() : null);
    setCreatedAtSnapshot(typeof d.CreatedAt === 'string' && d.CreatedAt.trim() ? d.CreatedAt.trim() : null);
    setFormOpen(true);
  }

  function addTitleField() {
    setTitleDrafts((prev) => [...prev, '']);
  }

  function removeTitleField(index: number) {
    setTitleDrafts((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  }

  function setTitleAt(index: number, text: string) {
    setTitleDrafts((prev) => {
      const next = [...prev];
      next[index] = text;
      return next;
    });
  }

  /** API örneği: ["ETRYwetry", null] — satır sayısı korunur, boş hücre null olur. */
  function buildTitleForApi(drafts: string[]): (string | null)[] {
    return drafts.map((s) => s.trim() || null);
  }

  async function saveFirmGroup() {
    const isEdit = editingId != null;
    const code = codeDraft.trim();
    if (!code) {
      showErrorToast({ title: 'Eksik alan', message: 'Code zorunludur.' });
      return;
    }
    const titleApi = buildTitleForApi(titleDrafts);
    if (!titleApi.some((t) => t != null && t !== '')) {
      showErrorToast({ title: 'Eksik alan', message: 'En az bir Title girilmelidir.' });
      return;
    }

    const createdAt = isEdit
      ? createdAtSnapshot && createdAtSnapshot.trim()
        ? createdAtSnapshot
        : new Date().toISOString()
      : new Date().toISOString();

    const body: Record<string, unknown> = isEdit
      ? {
          GroupType: groupTypeId,
          Code: code,
          Title: titleApi,
          IsActive: isActiveDraft,
          RowGuid: rowGuidSnapshot != null && rowGuidSnapshot.trim() ? rowGuidSnapshot.trim() : NULL,
          CreatedAt: createdAt,
          Id: editingId,
        }
      : {
          GroupType: groupTypeId,
          Code: code,
          Title: titleApi,
          IsActive: isActiveDraft,
          RowGuid: NULL,
          CreatedAt: createdAt,
          Id: -1,
        };

    setSaving(true);
    try {
      const resp = isEdit
        ? await apiPutJson<FirmGroupUpsertResponse>(`/api/Data/FirmGroup/${editingId!}`, {
            Body: body,
            Format: null,
          })
        : await apiPostJson<FirmGroupUpsertResponse>('/api/Data/FirmGroup', {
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
        message: isEdit ? 'Firma grubu güncellendi.' : 'Yeni firma grubu kaydedildi.',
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
            <MaterialIcons name="groups" size={20} color={PRIMARY} />
          </View>
          <Text style={styles.title}>Firma Grupları</Text>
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
              accessibilityLabel={`Firma grubu ${item.code}, düzenle`}>
              <View style={styles.cardMain}>
                <Text style={styles.code} numberOfLines={2}>
                  {item.code}
                </Text>
                <Text style={styles.name} numberOfLines={3}>
                  {item.title}
                </Text>
                <View style={styles.metaRow}>
                  <View style={styles.badge}>
                    <MaterialIcons name="category" size={14} color={PRIMARY} />
                    <Text style={styles.badgeText}>Grup türü: {item.groupTypeLabel}</Text>
                  </View>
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
                  {item.createdAt ? (
                    <View style={styles.badge}>
                      <MaterialIcons name="schedule" size={14} color={MUTED} />
                      <Text style={styles.badgeTextMuted} numberOfLines={1}>
                        {item.createdAt}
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
                <MaterialIcons name="groups" size={40} color={BORDER} />
                <Text style={styles.emptyTitle}>Kayıt yok</Text>
                <Text style={styles.emptySub}>Firma grubu bulunamadı.</Text>
              </View>
            )
          }
        />
      </View>

      <Pressable
        onPress={openCreate}
        style={[styles.fab, { bottom: 18 + insets.bottom }]}
        accessibilityRole="button"
        accessibilityLabel="Yeni firma grubu">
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
                {isEdit ? 'Firma grubu düzenle' : 'Firma grubu ekle'}
              </Text>
              <Pressable
                onPress={saveFirmGroup}
                disabled={saving}
                style={[styles.modalHeaderBtn, saving && styles.modalHeaderBtnDisabled]}
                accessibilityRole="button">
                {saving ? (
                  <ActivityIndicator color={PRIMARY} size="small" />
                ) : (
                  <Text style={styles.modalHeaderBtnPrimary}>Kaydet</Text>
                )}
              </Pressable>
            </View>
            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalScrollContent}
              keyboardShouldPersistTaps="handled">
              <View style={styles.activeRow}>
                <View style={styles.activeRowText}>
                  <Text style={styles.fieldLabelFirst}>Aktif</Text>
                  <Text style={styles.activeHint}>Kayıt kullanıma açık olsun</Text>
                </View>
                <Switch
                  value={isActiveDraft}
                  onValueChange={setIsActiveDraft}
                  trackColor={{ true: '#A5B4FC', false: '#E2E8F0' }}
                  thumbColor={isActiveDraft ? PRIMARY : '#F4F4F5'}
                />
              </View>

              <Text style={styles.fieldLabel}>Grup türü *</Text>
              <View style={styles.groupTypeRow}>
                {GROUP_TYPE_OPTIONS.map((opt) => {
                  const selected = groupTypeId === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => setGroupTypeId(opt.id)}
                      style={[styles.groupTypeChip, selected && styles.groupTypeChipSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}>
                      <Text
                        style={[
                          styles.groupTypeChipText,
                          selected && styles.groupTypeChipTextSelected,
                        ]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Code *</Text>
              <TextInput
                value={codeDraft}
                onChangeText={setCodeDraft}
                placeholder="Code"
                placeholderTextColor={MUTED}
                autoCapitalize="none"
                style={styles.fieldInput}
              />

              <View style={styles.titleBlockHeader}>
                <Text style={styles.fieldLabel}>Title *</Text>
                <Pressable onPress={addTitleField} style={styles.addTitleBtn} accessibilityRole="button">
                  <MaterialIcons name="add" size={18} color={PRIMARY} />
                  <Text style={styles.addTitleBtnText}>Title ekle</Text>
                </Pressable>
              </View>
              {titleDrafts.map((t, index) => (
                <View key={index} style={styles.titleRow}>
                  <TextInput
                    value={t}
                    onChangeText={(text) => setTitleAt(index, text)}
                    placeholder={`Title ${index + 1}`}
                    placeholderTextColor={MUTED}
                    style={styles.titleInput}
                  />
                  {titleDrafts.length > 1 ? (
                    <Pressable
                      onPress={() => removeTitleField(index)}
                      style={styles.titleRemove}
                      accessibilityLabel={`Title ${index + 1} kaldır`}
                      accessibilityRole="button">
                      <MaterialIcons name="remove-circle-outline" size={26} color="#B91C1C" />
                    </Pressable>
                  ) : (
                    <View style={styles.titleRemoveSpacer} />
                  )}
                </View>
              ))}
            </ScrollView>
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
  code: { color: PRIMARY, fontSize: 13, fontWeight: '900' },
  name: { color: TEXT, fontSize: 16, fontWeight: '800', marginTop: 4 },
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
  badgeTextMuted: { fontSize: 11, fontWeight: '700', color: MUTED, flex: 1 },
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
  modalScroll: { flex: 1 },
  modalScrollContent: { padding: 16, paddingBottom: 40 },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  activeRowText: { flex: 1 },
  activeHint: { fontSize: 12, fontWeight: '600', color: MUTED, marginTop: 2 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: MUTED,
    marginBottom: 6,
    marginTop: 12,
  },
  fieldLabelFirst: { fontSize: 12, fontWeight: '800', color: MUTED, marginBottom: 0 },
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
  groupTypeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  groupTypeChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  groupTypeChipSelected: {
    borderColor: PRIMARY,
    backgroundColor: '#EEF2FF',
  },
  groupTypeChipText: { fontSize: 14, fontWeight: '800', color: TEXT },
  groupTypeChipTextSelected: { color: PRIMARY },
  titleBlockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  addTitleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  addTitleBtnText: { fontSize: 13, fontWeight: '800', color: PRIMARY },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  titleInput: {
    flex: 1,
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
  titleRemove: { padding: 2 },
  titleRemoveSpacer: { width: 30 },
});
