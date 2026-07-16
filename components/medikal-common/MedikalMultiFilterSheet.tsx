import {
  BORDER,
  CARD,
  MUTED,
  PRIMARY,
  TEXT,
} from '@/components/fatura-esleme/constants';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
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

import type { MedikalFilterChipGroup, MedikalFilterField } from './medikalFilterField';

export type { MedikalFilterChipGroup, MedikalFilterField };

type Props<T extends Record<string, string>> = {
  visible: boolean;
  onClose: () => void;
  filterDraft: T;
  setFilterDraft: React.Dispatch<React.SetStateAction<T>>;
  fields: MedikalFilterField[];
  /** Opsiyonel chip satırları (ör. aktif / pasif). */
  chipGroups?: MedikalFilterChipGroup[];
  onApply: (f: T) => void;
  onClear: () => void;
};

export function MedikalMultiFilterSheet<T extends Record<string, string>>({
  visible,
  onClose,
  filterDraft,
  setFilterDraft,
  fields,
  chipGroups,
  onApply,
  onClear,
}: Props<T>) {
  const insets = useSafeAreaInsets();

  return (
    <Modal transparent visible={visible} animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Pressable onPress={onClose} style={styles.backBtn} accessibilityRole="button">
              <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
            </Pressable>
            <Text style={styles.headerTitle}>Filtreler</Text>
            <View style={styles.headerSide} />
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {fields.map((field) => (
              <View key={field.key} style={styles.field}>
                <Text style={styles.label}>{field.label}</Text>
                <TextInput
                  value={filterDraft[field.key] ?? ''}
                  onChangeText={(v) =>
                    setFilterDraft((p) => ({ ...p, [field.key]: v } as T))
                  }
                  placeholder={field.placeholder}
                  placeholderTextColor={MUTED}
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            ))}

            {chipGroups?.map((group) => (
              <View key={group.key} style={styles.chipSection}>
                <Text style={styles.label}>{group.label}</Text>
                <View style={styles.chipRow}>
                  {group.options.map((opt) => {
                    const raw = filterDraft[group.key as keyof T];
                    const cur =
                      group.key === 'activeStatus'
                        ? String(raw === undefined || raw === '' ? 'all' : raw)
                        : String(raw ?? '');
                    const selected = cur === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        onPress={() =>
                          setFilterDraft((p) => ({ ...p, [group.key]: opt.value } as T))
                        }
                        style={[styles.chip, selected && styles.chipActive]}
                        accessibilityRole="button">
                        <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}

            <View style={styles.sheetActions}>
              <Pressable onPress={onClear} style={[styles.sheetBtn, styles.sheetBtnGhost]}>
                <Text style={styles.sheetBtnGhostText}>Temizle</Text>
              </Pressable>
              <Pressable
                onPress={() => onApply(filterDraft)}
                style={[styles.sheetBtn, styles.sheetBtnPrimary]}>
                <Text style={styles.sheetBtnPrimaryText}>Uygula</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  kav: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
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
    paddingLeft: 8,
    paddingRight: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  headerSide: { width: 36 },
  body: { flexGrow: 0 },
  bodyContent: { paddingTop: 16, gap: 14, paddingBottom: 8, paddingHorizontal: 16 },
  field: { gap: 6 },
  label: { color: MUTED, fontSize: 12, fontWeight: '800' },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: TEXT,
    fontSize: 14,
    fontWeight: '600',
  },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  sheetBtn: { flex: 1, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sheetBtnGhost: { borderWidth: 1, borderColor: BORDER, backgroundColor: 'transparent' },
  sheetBtnGhostText: { color: MUTED, fontSize: 14, fontWeight: '800' },
  sheetBtnPrimary: { backgroundColor: PRIMARY },
  sheetBtnPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  chipSection: { gap: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: BORDER,
  },
  chipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  chipText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
});
