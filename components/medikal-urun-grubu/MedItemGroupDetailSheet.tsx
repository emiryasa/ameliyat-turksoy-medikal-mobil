import {
  BG,
  BORDER,
  CARD,
  MUTED,
  PRIMARY,
  TEXT,
} from '@/components/fatura-esleme/constants';
import { EditableSheetHeaderTrailing } from '@/components/common/EditableSheetHeaderTrailing';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { apiDeleteDataRow } from '@/utils/dataEntityDelete';
import { showErrorToast, showSuccessToast } from '@/utils/toast';

import { emptyMedItemGroupRow, type MedItemGroupRow, type MedItemGroupUpsertResponse } from './types';
import { mapMedItemGroupApiRow } from './useMedikalUrunGrubu';

const NULL = '[[NULL]]';

type Props = {
  visible: boolean;
  mode: 'create' | 'edit';
  row: MedItemGroupRow | null;
  onClose: () => void;
  onSaved: (row: MedItemGroupRow) => void;
  onDeleted: (id: number) => void;
};

export function MedItemGroupDetailSheet({ visible, mode, row, onClose, onSaved, onDeleted }: Props) {
  const insets = useSafeAreaInsets();
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draft, setDraft] = useState<MedItemGroupRow | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (mode === 'create') {
      setDraft(emptyMedItemGroupRow());
      return;
    }
    if (row) setDraft({ ...row });
  }, [visible, mode, row]);

  function rowMerge(prev: MedItemGroupRow | null): MedItemGroupRow {
    if (prev) return prev;
    if (mode === 'create') return emptyMedItemGroupRow();
    return row!;
  }

  async function executeDelete(recordId: number) {
    if (deleting || saving) return;
    setDeleting(true);
    try {
      await apiDeleteDataRow('MedItemGroup', recordId);
      onDeleted(recordId);
      showSuccessToast({ title: 'Silindi', message: 'Ürün grubu silindi.' });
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
    const current = draft ?? (mode === 'create' ? emptyMedItemGroupRow() : row);
    if (!current || saving || deleting) return;
    if (!current.code.trim() || !current.name.trim()) {
      showErrorToast({
        title: 'Eksik bilgi',
        message: 'Kod ve ad zorunludur.',
      });
      return;
    }

    setSaving(true);
    try {
      if (mode === 'create') {
        const body = {
          Id: -1,
          Code: current.code.trim() || NULL,
          Name: current.name.trim() || NULL,
          IsActive: current.isActive,
          SearchString: NULL,
          RowGuid: NULL,
          CreatedBy: NULL,
          CreatedAt: NULL,
          UpdatedBy: NULL,
          UpdatedAt: NULL,
        };
        const resp = await apiPostJson<MedItemGroupUpsertResponse>('/api/Data/MedItemGroup/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const raw = resp?.Result;
        const apiRow = Array.isArray(raw) ? raw[0] : raw;
        if (!apiRow || typeof apiRow.Id !== 'number') {
          throw new Error('Sunucu yanıt vermedi.');
        }
        const mapped = mapMedItemGroupApiRow(apiRow);
        if (!mapped) throw new Error('Kayıt oluşturulamadı.');
        onSaved(mapped);
        showSuccessToast({ title: 'Oluşturuldu', message: 'Yeni ürün grubu kaydedildi.' });
      } else {
        const body = {
          Id: current.id,
          Code: current.code.trim() || NULL,
          Name: current.name.trim() || NULL,
          IsActive: current.isActive,
          SearchString: current.searchString.trim() || NULL,
          RowGuid: current.rowGuid ?? NULL,
          CreatedBy: current.createdBy ?? NULL,
          CreatedAt: current.createdAt ?? NULL,
          UpdatedBy: current.updatedBy ?? NULL,
          UpdatedAt: current.updatedAt ?? NULL,
        };
        const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
          `/api/Data/MedItemGroup/${current.id}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        onSaved({
          ...current,
          code: current.code.trim(),
          name: current.name.trim(),
        });
        showSuccessToast({ title: 'Kaydedildi', message: 'Ürün grubu güncellendi.' });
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

  const d = draft ?? (mode === 'create' ? emptyMedItemGroupRow() : row);
  if (!visible || !d) return null;

  return (
    <Modal transparent visible={visible} animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={[styles.sheet, { paddingBottom: 12 + insets.bottom }]}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <Pressable
              onPress={onClose}
              style={styles.headerBackBtn}
              accessibilityRole="button"
              accessibilityLabel="Geri">
              <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
            </Pressable>
            <Text style={styles.headerTitleCenter} numberOfLines={1}>
              {mode === 'create' ? 'Yeni ürün grubu' : 'Ürün grubu düzenle'}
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
                placeholder="ör. PROTEZ"
                placeholderTextColor={MUTED}
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={[styles.label, styles.labelSecond]}>Ad</Text>
              <TextInput
                value={d.name}
                onChangeText={(name) => setDraft((p) => ({ ...rowMerge(p), name }))}
                placeholder="Görünen ad"
                placeholderTextColor={MUTED}
                style={styles.input}
              />

              <View style={styles.switchRow}>
                <Text style={styles.label}>Aktif</Text>
                <Switch
                  value={d.isActive}
                  onValueChange={(isActive) => setDraft((p) => ({ ...rowMerge(p), isActive }))}
                  trackColor={{ false: BORDER, true: PRIMARY }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    maxHeight: '88%',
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
  labelSecond: { marginTop: 6 },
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
  switchRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
