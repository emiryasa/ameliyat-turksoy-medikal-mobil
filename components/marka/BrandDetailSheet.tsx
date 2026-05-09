import {
  BG,
  BORDER,
  CARD,
  MUTED,
  PRIMARY,
  TEXT,
} from '@/components/fatura-esleme/constants';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { showErrorToast, showSuccessToast } from '@/utils/toast';

import { emptyBrandRow, type BrandRow, type BrandUpsertResponse } from './types';
import { mapBrandApiRow } from './useMarka';

const NULL = '[[NULL]]';

type Props = {
  visible: boolean;
  mode: 'create' | 'edit';
  row: BrandRow | null;
  onClose: () => void;
  onSaved: (row: BrandRow) => void;
};

export function BrandDetailSheet({ visible, mode, row, onClose, onSaved }: Props) {
  const insets = useSafeAreaInsets();
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<BrandRow | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (mode === 'create') {
      setDraft(emptyBrandRow());
      return;
    }
    if (row) setDraft({ ...row });
  }, [visible, mode, row]);

  function rowMerge(prev: BrandRow | null): BrandRow {
    if (prev) return prev;
    if (mode === 'create') return emptyBrandRow();
    return row!;
  }

  async function save() {
    const current = draft ?? (mode === 'create' ? emptyBrandRow() : row);
    if (!current || saving) return;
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
          SearchString: NULL,
          RowGuid: NULL,
          CreatedBy: NULL,
          CreatedAt: NULL,
          UpdatedBy: NULL,
          UpdatedAt: NULL,
        };
        const resp = await apiPostJson<BrandUpsertResponse>('/api/Data/Brand/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const raw = resp?.Result;
        const apiRow = Array.isArray(raw) ? raw[0] : raw;
        if (!apiRow || typeof apiRow.Id !== 'number') {
          throw new Error('Sunucu yanıt vermedi.');
        }
        const mapped = mapBrandApiRow(apiRow);
        if (!mapped) throw new Error('Kayıt oluşturulamadı.');
        onSaved(mapped);
        showSuccessToast({ title: 'Oluşturuldu', message: 'Yeni marka kaydedildi.' });
      } else {
        const body = {
          Id: current.id,
          Code: current.code.trim() || NULL,
          Name: current.name.trim() || NULL,
          SearchString: current.searchString.trim() || NULL,
          RowGuid: current.rowGuid ?? NULL,
          CreatedBy: current.createdBy ?? NULL,
          CreatedAt: current.createdAt ?? NULL,
          UpdatedBy: current.updatedBy ?? NULL,
          UpdatedAt: current.updatedAt ?? NULL,
        };
        const resp = await apiPutJson<BrandUpsertResponse>(
          `/api/Data/Brand/${current.id}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        const raw = resp?.Result;
        const apiRow = Array.isArray(raw) ? raw[0] : raw;
        if (apiRow && typeof apiRow.Id === 'number') {
          const mapped = mapBrandApiRow(apiRow);
          if (mapped) {
            onSaved(mapped);
            showSuccessToast({ title: 'Kaydedildi', message: 'Marka güncellendi.' });
            onClose();
            return;
          }
        }
        onSaved({
          ...current,
          code: current.code.trim(),
          name: current.name.trim(),
        });
        showSuccessToast({ title: 'Kaydedildi', message: 'Marka güncellendi.' });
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

  const d = draft ?? (mode === 'create' ? emptyBrandRow() : row);
  if (!visible || !d) return null;

  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.select({ ios: 'padding', android: 'height' })}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={[styles.sheet, { paddingBottom: 12 + insets.bottom }]}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <MaterialIcons name="sell" size={18} color={PRIMARY} />
              <Text style={styles.headerTitle} numberOfLines={1}>
                {mode === 'create' ? 'Yeni marka' : 'Marka düzenle'}
              </Text>
            </View>
            <View style={styles.headerActions}>
              <Pressable
                onPress={save}
                disabled={saving}
                style={[styles.headerBtn, styles.headerBtnPrimary]}
                accessibilityRole="button"
                accessibilityLabel="Kaydet">
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <MaterialIcons name="save" size={18} color="#FFFFFF" />
                )}
              </Pressable>
              <Pressable
                onPress={onClose}
                style={[styles.headerBtn, styles.headerBtnGhost]}
                accessibilityRole="button"
                accessibilityLabel="Kapat">
                <MaterialIcons name="close" size={18} color={MUTED} />
              </Pressable>
            </View>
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
                placeholder="ör. tipmed"
                placeholderTextColor={MUTED}
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={[styles.label, styles.labelSecond]}>Ad</Text>
              <TextInput
                value={d.name}
                onChangeText={(name) => setDraft((p) => ({ ...rowMerge(p), name }))}
                placeholder="Marka adı"
                placeholderTextColor={MUTED}
                style={styles.input}
              />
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
    paddingLeft: 8,
    paddingRight: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  headerTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1 },
  headerActions: { flexDirection: 'row', gap: 8 },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnPrimary: { backgroundColor: PRIMARY },
  headerBtnGhost: { backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: BORDER },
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
});
