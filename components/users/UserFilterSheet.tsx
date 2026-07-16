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

import { BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/ameliyat-operasyon/constants';

import type { UserFilters } from './types';

type Props = {
  visible: boolean;
  onClose: () => void;
  filterDraft: UserFilters;
  setFilterDraft: React.Dispatch<React.SetStateAction<UserFilters>>;
  onApply: (f: UserFilters) => void;
  onClear: () => void;
};

export function UserFilterSheet({
  visible,
  onClose,
  filterDraft,
  setFilterDraft,
  onApply,
  onClear,
}: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal transparent visible={visible} animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Pressable onPress={onClose} style={styles.sheetBackBtn} accessibilityRole="button">
              <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
            </Pressable>
            <Text style={styles.sheetTitle}>Sütun filtreleri</Text>
            <View style={styles.sheetHeaderSide} />
          </View>

          <ScrollView
            style={styles.form}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
            <Text style={styles.sectionHeader}>Etkinleştirilmiş</Text>
            <View style={styles.filtersRow}>
              {(
                [
                  { k: 'all' as const, t: 'Tümü' },
                  { k: 'yes' as const, t: 'Evet' },
                  { k: 'no' as const, t: 'Hayır' },
                ] as const
              ).map(({ k, t }) => {
                const selected = filterDraft.enabledOnly === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => setFilterDraft((p) => ({ ...p, enabledOnly: k }))}
                    style={[styles.chip, selected ? styles.chipActive : null]}
                    accessibilityRole="button">
                    <Text style={[styles.chipText, selected ? styles.chipTextActive : null]}>{t}</Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={filterDraft.userName}
              onChangeText={(v) => setFilterDraft((p) => ({ ...p, userName: v }))}
              placeholder="Kullanıcı adı"
              placeholderTextColor={MUTED}
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TextInput
              value={filterDraft.firstName}
              onChangeText={(v) => setFilterDraft((p) => ({ ...p, firstName: v }))}
              placeholder="İlk ad"
              placeholderTextColor={MUTED}
              style={styles.input}
            />
            <TextInput
              value={filterDraft.lastName}
              onChangeText={(v) => setFilterDraft((p) => ({ ...p, lastName: v }))}
              placeholder="Soyad"
              placeholderTextColor={MUTED}
              style={styles.input}
            />
            <TextInput
              value={filterDraft.email}
              onChangeText={(v) => setFilterDraft((p) => ({ ...p, email: v }))}
              placeholder="E-posta"
              placeholderTextColor={MUTED}
              style={styles.input}
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
            />

            <View style={styles.sheetActions}>
              <Pressable
                onPress={() => {
                  onClear();
                }}
                style={[styles.sheetBtn, styles.sheetBtnGhost]}>
                <Text style={styles.sheetBtnGhostText}>Temizle</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  onApply(filterDraft);
                  onClose();
                }}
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
  keyboardAvoid: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: CARD,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingTop: 10,
    maxHeight: '85%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: BORDER,
    marginBottom: 10,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingLeft: 8,
    paddingRight: 12,
  },
  sheetBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetHeaderSide: { width: 36 },
  sheetTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  form: { flexGrow: 0 },
  formContent: { gap: 10, paddingBottom: 6, paddingHorizontal: 16 },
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
  },
  sectionHeader: { marginTop: 6, color: TEXT, fontSize: 13, fontWeight: '900' },
  filtersRow: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  chipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  chipText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  sheetBtn: { flex: 1, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sheetBtnGhost: { borderWidth: 1, borderColor: BORDER, backgroundColor: 'transparent' },
  sheetBtnGhostText: { color: MUTED, fontSize: 14, fontWeight: '800' },
  sheetBtnPrimary: { backgroundColor: PRIMARY },
  sheetBtnPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
