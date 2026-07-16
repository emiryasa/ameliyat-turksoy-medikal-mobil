import {
  BG,
  BORDER,
  CARD,
  MUTED,
  PRIMARY,
  TEXT,
} from '@/components/fatura-esleme/constants';
import { EditableSheetHeaderTrailing } from '@/components/common/EditableSheetHeaderTrailing';
import type { MedItemGroupListResponse } from '@/components/medikal-urun-grubu/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { apiDeleteDataRow } from '@/utils/dataEntityDelete';
import { showErrorToast, showSuccessToast } from '@/utils/toast';

import { emptyMedItemTypeRow, type MedItemTypeRow, type MedItemTypeUpsertResponse } from './types';
import { mapMedItemTypeApiRow } from './useMedikalUrunTipi';

const NULL = '[[NULL]]';

type PickItem = { id: number; code: string; name: string };

type BrandListResponse = {
  Result?: {
    Data?: { Id?: number; Code?: string; Name?: string }[];
  };
  Succeded?: boolean;
};

type Props = {
  visible: boolean;
  mode: 'create' | 'edit';
  row: MedItemTypeRow | null;
  onClose: () => void;
  onSaved: (row: MedItemTypeRow) => void;
  onDeleted: (id: number) => void;
};

const MED_ITEM_GROUP_LIST_PAYLOAD = {
  Format: null as null,
  Filter: null as null,
  Sort: [{ Property: 'Name', Descending: false }],
  Page: { Size: 50, Number: 1 },
};

const BRAND_LIST_PAYLOAD = {
  Format: null as null,
  Filter: null as null,
  Sort: [{ Property: 'Name', Descending: false }],
  Page: { Size: 50, Number: 1 },
};

export function MedItemTypeDetailSheet({ visible, mode, row, onClose, onSaved, onDeleted }: Props) {
  const insets = useSafeAreaInsets();
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draft, setDraft] = useState<MedItemTypeRow | null>(null);

  const [pickKind, setPickKind] = useState<'group' | 'brand' | null>(null);
  const [pickQuery, setPickQuery] = useState('');
  const [groupList, setGroupList] = useState<PickItem[]>([]);
  const [brandList, setBrandList] = useState<PickItem[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [loadingBrands, setLoadingBrands] = useState(false);

  const loadGroups = useCallback(async () => {
    setLoadingGroups(true);
    try {
      const resp = await apiPostJson<MedItemGroupListResponse>(
        '/api/Data/MedItemGroup',
        MED_ITEM_GROUP_LIST_PAYLOAD
      );
      const data = resp?.Result?.Data ?? [];
      const next: PickItem[] = data
        .filter((g) => typeof g.Id === 'number' && g.IsActive !== false)
        .map((g) => ({
          id: g.Id as number,
          code: g.Code ?? '',
          name: g.Name ?? '',
        }));
      setGroupList(next);
    } catch {
      setGroupList([]);
    } finally {
      setLoadingGroups(false);
    }
  }, []);

  const loadBrands = useCallback(async () => {
    setLoadingBrands(true);
    try {
      const resp = await apiPostJson<BrandListResponse>('/api/Data/Brand', BRAND_LIST_PAYLOAD);
      const data = resp?.Result?.Data ?? [];
      const next: PickItem[] = data
        .filter((b) => typeof b.Id === 'number')
        .map((b) => ({
          id: b.Id as number,
          code: b.Code ?? '',
          name: b.Name ?? '',
        }));
      setBrandList(next);
    } catch {
      setBrandList([]);
    } finally {
      setLoadingBrands(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      setPickKind(null);
      setPickQuery('');
      return;
    }
    void loadGroups();
    void loadBrands();
  }, [visible, loadGroups, loadBrands]);

  useEffect(() => {
    if (!visible) return;
    if (mode === 'create') {
      setDraft(emptyMedItemTypeRow());
      return;
    }
    if (row) setDraft({ ...row });
  }, [visible, mode, row]);

  function rowMerge(prev: MedItemTypeRow | null): MedItemTypeRow {
    if (prev) return prev;
    if (mode === 'create') return emptyMedItemTypeRow();
    return row!;
  }

  function applyPickItem(item: PickItem) {
    if (pickKind === 'group') {
      setDraft((p) => ({
        ...rowMerge(p),
        groupId: item.id,
        groupCode: item.code,
        groupName: item.name,
      }));
    } else if (pickKind === 'brand') {
      setDraft((p) => ({
        ...rowMerge(p),
        brandId: item.id,
        brandCode: item.code,
        brandName: item.name,
      }));
    }
    setPickKind(null);
    setPickQuery('');
  }

  function closePick() {
    setPickKind(null);
    setPickQuery('');
  }

  const filteredPickItems = useMemo(() => {
    const source = pickKind === 'group' ? groupList : pickKind === 'brand' ? brandList : [];
    const q = pickQuery.trim().toLowerCase().replace(/ı/g, 'i').replace(/İ/g, 'i');
    if (!q) return source;
    return source.filter(
      (it) =>
        it.name.toLowerCase().replace(/ı/g, 'i').includes(q) ||
        it.code.toLowerCase().replace(/ı/g, 'i').includes(q)
    );
  }, [pickKind, groupList, brandList, pickQuery]);

  const pickLoading = pickKind === 'group' ? loadingGroups : pickKind === 'brand' ? loadingBrands : false;

  function requestCloseMain() {
    if (pickKind) {
      closePick();
      return;
    }
    onClose();
  }

  async function executeDelete(recordId: number) {
    if (deleting || saving) return;
    setDeleting(true);
    try {
      await apiDeleteDataRow('MedItemType', recordId);
      onDeleted(recordId);
      showSuccessToast({ title: 'Silindi', message: 'Ürün tipi silindi.' });
      onClose();
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: 'Hata',
        message: e instanceof Error ? e.message : 'Silinemedi.',
      });
    } finally {
      setDeleting(false);
    }
  }

  function promptDelete() {
    if (mode !== 'edit' || !row) return;
    const label = `${row.name || row.code || ''}`.trim() || `#${row.id}`;
    Alert.alert('Kaydı sil', `"${label}" kaydı kalıcı olarak silinecek. Emin misiniz?`, [
      { text: 'İptal', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => void executeDelete(row.id) },
    ]);
  }

  async function save() {
    const current = draft ?? (mode === 'create' ? emptyMedItemTypeRow() : row);
    if (!current || saving || deleting) return;

    if (current.groupId == null || current.brandId == null) {
      showErrorToast({
        title: 'Eksik bilgi',
        message: 'Grup adı ve marka adı seçilmelidir.',
      });
      return;
    }
    if (!current.code.trim() || !current.name.trim()) {
      showErrorToast({
        title: 'Eksik bilgi',
        message: 'Tip kodu ve tip adı zorunludur.',
      });
      return;
    }

    const gid = current.groupId;
    const bid = current.brandId;

    setSaving(true);
    try {
      if (mode === 'create') {
        const body = {
          Id: -1,
          GroupId: gid,
          GroupCode: current.groupCode.trim() || NULL,
          GroupName: current.groupName.trim() || NULL,
          BrandId: bid,
          BrandCode: current.brandCode.trim() || NULL,
          BrandName: current.brandName.trim() || NULL,
          Code: current.code.trim() || NULL,
          Name: current.name.trim() || NULL,
          SearchString: NULL,
          RowGuid: NULL,
          CreatedBy: NULL,
          CreatedAt: NULL,
          UpdatedBy: NULL,
          UpdatedAt: NULL,
        };
        const resp = await apiPostJson<MedItemTypeUpsertResponse>('/api/Data/MedItemType/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const raw = resp?.Result;
        const apiRow = Array.isArray(raw) ? raw[0] : raw;
        if (!apiRow || typeof apiRow.Id !== 'number') {
          throw new Error('Sunucu yanıt vermedi.');
        }
        const mapped = mapMedItemTypeApiRow(apiRow);
        if (!mapped) throw new Error('Kayıt oluşturulamadı.');
        onSaved(mapped);
        showSuccessToast({ title: 'Oluşturuldu', message: 'Yeni ürün tipi kaydedildi.' });
      } else {
        const body = {
          Id: current.id,
          GroupId: gid,
          GroupCode: current.groupCode.trim() || NULL,
          GroupName: current.groupName.trim() || NULL,
          BrandId: bid,
          BrandCode: current.brandCode.trim() || NULL,
          BrandName: current.brandName.trim() || NULL,
          Code: current.code.trim() || NULL,
          Name: current.name.trim() || NULL,
          SearchString: current.searchString.trim() || NULL,
          RowGuid: current.rowGuid ?? NULL,
          CreatedBy: current.createdBy ?? NULL,
          CreatedAt: current.createdAt ?? NULL,
          UpdatedBy: current.updatedBy ?? NULL,
          UpdatedAt: current.updatedAt ?? NULL,
        };
        const resp = await apiPutJson<MedItemTypeUpsertResponse>(
          `/api/Data/MedItemType/${current.id}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        const raw = resp?.Result;
        const apiRow = Array.isArray(raw) ? raw[0] : raw;
        if (apiRow && typeof apiRow.Id === 'number') {
          const mapped = mapMedItemTypeApiRow(apiRow);
          if (mapped) {
            onSaved(mapped);
            showSuccessToast({ title: 'Kaydedildi', message: 'Ürün tipi güncellendi.' });
            onClose();
            return;
          }
        }
        onSaved({
          ...current,
          groupId: gid,
          brandId: bid,
          code: current.code.trim(),
          name: current.name.trim(),
        });
        showSuccessToast({ title: 'Kaydedildi', message: 'Ürün tipi güncellendi.' });
      }
      onClose();
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: 'Hata',
        message: e instanceof Error ? e.message : 'Kaydedilemedi.',
      });
    } finally {
      setSaving(false);
    }
  }

  const d = draft ?? (mode === 'create' ? emptyMedItemTypeRow() : row);
  if (!visible || !d) return null;

  const groupLabel =
    d.groupId != null && (d.groupName.trim() || d.groupCode.trim())
      ? `${d.groupName.trim()}${d.groupCode.trim() ? ` (${d.groupCode})` : ''}`
      : null;

  const brandLabel =
    d.brandId != null && (d.brandName.trim() || d.brandCode.trim())
      ? `${d.brandName.trim()}${d.brandCode.trim() ? ` (${d.brandCode})` : ''}`
      : null;

  const pickTitle = pickKind === 'group' ? 'Grup adı seç' : pickKind === 'brand' ? 'Marka adı seç' : '';

  return (
    <Modal transparent visible={visible} animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'} onRequestClose={requestCloseMain}>
      <View style={styles.modalRoot}>
        <KeyboardAvoidingView
          style={styles.keyboardAvoid}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.backdrop} onPress={requestCloseMain} />

          <View style={[styles.sheet, { paddingBottom: 12 + insets.bottom }]}>
            <View style={styles.handle} />

            <View style={styles.header}>
              <Pressable
                onPress={requestCloseMain}
                style={styles.headerBackBtn}
                accessibilityRole="button"
                accessibilityLabel="Geri">
                <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
              </Pressable>
              <Text style={styles.headerTitleCenter} numberOfLines={1}>
                {mode === 'create' ? 'Yeni ürün tipi' : 'Ürün tipi düzenle'}
              </Text>
              <EditableSheetHeaderTrailing
                showDelete={mode === 'edit'}
                saving={saving}
                deleting={deleting}
                onPressDelete={promptDelete}
                onPressSave={save}
              />
            </View>

            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.bodyContent}
              keyboardShouldPersistTaps="handled">
              <Text style={styles.metaLine}>
                {mode === 'create' ? 'Yeni kayıt' : `Kayıt no: ${d.id}`}
              </Text>

              <View style={styles.section}>
                <Text style={styles.label}>Kod</Text>
                <TextInput
                  value={d.code}
                  onChangeText={(code) => setDraft((p) => ({ ...rowMerge(p), code }))}
                  placeholder="ör. OKSİMETRE"
                  placeholderTextColor={MUTED}
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={[styles.label, styles.labelGap]}>İsim</Text>
                <TextInput
                  value={d.name}
                  onChangeText={(name) => setDraft((p) => ({ ...rowMerge(p), name }))}
                  placeholder="Görünen ad"
                  placeholderTextColor={MUTED}
                  style={styles.input}
                />

                <Text style={[styles.label, styles.labelGap]}>Grup adı</Text>
                <Pressable
                  onPress={() => {
                    setPickKind('group');
                    setPickQuery('');
                  }}
                  style={[styles.selectBtn, groupLabel ? styles.selectBtnFilled : null]}
                  accessibilityRole="button"
                  accessibilityLabel="Grup seç">
                  <MaterialIcons
                    name="folder"
                    size={18}
                    color={groupLabel ? PRIMARY : MUTED}
                  />
                  <Text
                    style={[styles.selectBtnText, !groupLabel && styles.selectBtnPlaceholder]}
                    numberOfLines={2}>
                    {groupLabel ?? 'Grup seçin'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={20} color={MUTED} />
                </Pressable>

                <Text style={[styles.label, styles.labelGap]}>Marka adı</Text>
                <Pressable
                  onPress={() => {
                    setPickKind('brand');
                    setPickQuery('');
                  }}
                  style={[styles.selectBtn, brandLabel ? styles.selectBtnFilled : null]}
                  accessibilityRole="button"
                  accessibilityLabel="Marka seç">
                  <MaterialIcons
                    name="sell"
                    size={18}
                    color={brandLabel ? PRIMARY : MUTED}
                  />
                  <Text
                    style={[styles.selectBtnText, !brandLabel && styles.selectBtnPlaceholder]}
                    numberOfLines={2}>
                    {brandLabel ?? 'Marka seçin'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={20} color={MUTED} />
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>

        {pickKind ? (
          <View style={styles.pickOverlay}>
            <Pressable style={styles.pickDim} onPress={closePick} />
            <View style={[styles.pickSheet, { paddingBottom: 16 + insets.bottom }]}>
              <View style={styles.pickSheetHeader}>
                <Pressable
                  onPress={closePick}
                  style={styles.headerBackBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Geri">
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.pickSheetTitleCenter} numberOfLines={1}>
                  {pickTitle}
                </Text>
                <View style={styles.headerBalanceSpacer} />
              </View>
              <View style={styles.pickSearch}>
                <MaterialIcons name="search" size={18} color={MUTED} />
                <TextInput
                  value={pickQuery}
                  onChangeText={setPickQuery}
                  placeholder="Kod veya ad ile ara…"
                  placeholderTextColor={MUTED}
                  style={styles.pickSearchInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {pickLoading ? (
                <View style={styles.pickLoading}>
                  <ActivityIndicator color={PRIMARY} />
                  <Text style={styles.pickLoadingText}>Yükleniyor…</Text>
                </View>
              ) : (
                <FlatList
                  data={filteredPickItems}
                  keyExtractor={(it) => String(it.id)}
                  style={styles.pickList}
                  keyboardShouldPersistTaps="handled"
                  ListEmptyComponent={<Text style={styles.pickEmpty}>Sonuç yok</Text>}
                  renderItem={({ item }) => {
                    const selected =
                      pickKind === 'group' ? d.groupId === item.id : d.brandId === item.id;
                    return (
                      <Pressable
                        onPress={() => applyPickItem(item)}
                        style={[styles.pickRow, selected && styles.pickRowSelected]}
                        accessibilityRole="button">
                        <MaterialIcons
                          name={pickKind === 'group' ? 'folder' : 'sell'}
                          size={18}
                          color={selected ? PRIMARY : MUTED}
                        />
                        <View style={styles.pickRowText}>
                          <Text
                            style={[styles.pickName, selected && styles.pickNameSelected]}
                            numberOfLines={2}>
                            {item.name || '—'}
                          </Text>
                          <Text style={styles.pickCode} numberOfLines={1}>
                            {item.code || '—'}
                          </Text>
                        </View>
                        {selected ? (
                          <MaterialIcons name="check-circle" size={20} color={PRIMARY} />
                        ) : null}
                      </Pressable>
                    );
                  }}
                />
              )}
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1 },
  keyboardAvoid: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: CARD,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 10,
    maxHeight: '92%',
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: BORDER,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 14,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  headerBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCenter: {
    flex: 1,
    color: TEXT,
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
    minWidth: 0,
  },
  headerBalanceSpacer: { width: 36, height: 36 },
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
  metaLine: { color: MUTED, fontSize: 12, fontWeight: '700', marginBottom: 12 },
  section: {
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BG,
    padding: 14,
  },
  label: { color: MUTED, fontSize: 12, fontWeight: '800' },
  labelGap: { marginTop: 6 },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
    color: TEXT,
  },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
  },
  selectBtnFilled: { borderColor: '#93C5FD' },
  selectBtnText: { flex: 1, fontSize: 14, fontWeight: '700', color: TEXT },
  selectBtnPlaceholder: { color: MUTED, fontWeight: '600' },
  pickOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    elevation: 100,
    flexDirection: 'column',
  },
  pickDim: {
    flex: 1,
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  pickSheet: {
    width: '100%',
    backgroundColor: CARD,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '78%',
    minHeight: 280,
    paddingTop: 12,
    elevation: 8,
  },
  pickSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  pickSheetTitleCenter: {
    flex: 1,
    fontSize: 16,
    fontWeight: '900',
    color: TEXT,
    textAlign: 'center',
    minWidth: 0,
  },
  pickSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BG,
  },
  pickSearchInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: TEXT,
    paddingVertical: 8,
  },
  pickList: { flexGrow: 0, maxHeight: 420 },
  pickLoading: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 10,
  },
  pickLoadingText: { color: MUTED, fontSize: 13, fontWeight: '600' },
  pickEmpty: {
    textAlign: 'center',
    color: MUTED,
    paddingVertical: 24,
    fontWeight: '600',
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  pickRowSelected: { backgroundColor: 'rgba(31,47,85,0.06)' },
  pickRowText: { flex: 1, minWidth: 0 },
  pickName: { fontSize: 15, fontWeight: '800', color: TEXT },
  pickNameSelected: { color: PRIMARY },
  pickCode: { fontSize: 12, fontWeight: '600', color: MUTED, marginTop: 2 },
});
