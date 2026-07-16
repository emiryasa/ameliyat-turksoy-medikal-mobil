import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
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

import { BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/ameliyat-operasyon/constants';

import type { TatilFormDraft, TatilHolidayRow } from './types';

type Props = {
  visible: boolean;
  onClose: () => void;
  editing: TatilHolidayRow | null;
  form: TatilFormDraft;
  setForm: React.Dispatch<React.SetStateAction<TatilFormDraft>>;
  saving: boolean;
  onSave: () => void;
};

export function TatilFormSheet({ visible, onClose, editing, form, setForm, saving, onSave }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'}
      onRequestClose={() => {
        if (!saving) onClose();
      }}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}>
        <Pressable style={styles.backdrop} disabled={saving} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Pressable
              onPress={onClose}
              disabled={saving}
              style={styles.sheetBackBtn}
              accessibilityRole="button">
              <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
            </Pressable>
            <Text style={styles.sheetTitle}>{editing ? 'Düzenle' : 'Yeni Kayıt'}</Text>
            <View style={styles.sheetHeaderSide} />
          </View>

          <ScrollView
            style={styles.form}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
            <Text style={styles.sectionHeader}>Genel</Text>
            <View style={styles.formRow}>
              <View style={styles.inputWithIcon}>
                <MaterialIcons name="public" size={18} color={MUTED} />
                <TextInput
                  value={form.countryCode}
                  onChangeText={(v) => setForm((p) => ({ ...p, countryCode: v }))}
                  placeholder="Ülke kodu"
                  placeholderTextColor={MUTED}
                  style={styles.inputFlex}
                  autoCapitalize="characters"
                />
              </View>
            </View>
            <View style={styles.formRow}>
              <View style={styles.inputWithIcon}>
                <MaterialIcons name="event" size={18} color={MUTED} />
                <TextInput
                  value={form.holidayCode}
                  onChangeText={(v) => setForm((p) => ({ ...p, holidayCode: v }))}
                  placeholder="Tatil kodu *"
                  placeholderTextColor={MUTED}
                  style={styles.inputFlex}
                  autoCapitalize="none"
                />
              </View>
            </View>

            <Text style={styles.sectionHeader}>Tarih bileşenleri</Text>
            <View style={styles.formRow}>
              <TextInput
                value={form.dow}
                onChangeText={(v) => setForm((p) => ({ ...p, dow: v }))}
                placeholder="Haftanın günü"
                placeholderTextColor={MUTED}
                style={[styles.inputBare, styles.inputFlex]}
                keyboardType="number-pad"
              />
              <TextInput
                value={form.dom}
                onChangeText={(v) => setForm((p) => ({ ...p, dom: v }))}
                placeholder="Ayın günü"
                placeholderTextColor={MUTED}
                style={[styles.inputBare, styles.inputFlex]}
                keyboardType="number-pad"
              />
            </View>
            <View style={styles.formRow}>
              <TextInput
                value={form.month}
                onChangeText={(v) => setForm((p) => ({ ...p, month: v }))}
                placeholder="Ay"
                placeholderTextColor={MUTED}
                style={[styles.inputBare, styles.inputFlex]}
                keyboardType="number-pad"
              />
              <TextInput
                value={form.year}
                onChangeText={(v) => setForm((p) => ({ ...p, year: v }))}
                placeholder="Yıl"
                placeholderTextColor={MUTED}
                style={[styles.inputBare, styles.inputFlex]}
                keyboardType="number-pad"
              />
            </View>

            <Text style={styles.sectionHeader}>Metin</Text>
            <View style={styles.formRow}>
              <View style={styles.inputWithIcon}>
                <MaterialIcons name="label" size={18} color={MUTED} />
                <TextInput
                  value={form.name}
                  onChangeText={(v) => setForm((p) => ({ ...p, name: v }))}
                  placeholder="Ad"
                  placeholderTextColor={MUTED}
                  style={styles.inputFlex}
                />
              </View>
            </View>
            <View style={styles.formRow}>
              <View style={styles.inputWithIcon}>
                <MaterialIcons name="notes" size={18} color={MUTED} />
                <TextInput
                  value={form.description}
                  onChangeText={(v) => setForm((p) => ({ ...p, description: v }))}
                  placeholder="Açıklama"
                  placeholderTextColor={MUTED}
                  style={[styles.inputFlex, styles.inputMultiline]}
                  multiline
                />
              </View>
            </View>
            <View style={styles.formRow}>
              <View style={styles.inputWithIcon}>
                <MaterialIcons name="flag" size={18} color={MUTED} />
                <TextInput
                  value={form.countryName}
                  onChangeText={(v) => setForm((p) => ({ ...p, countryName: v }))}
                  placeholder="Country name"
                  placeholderTextColor={MUTED}
                  style={styles.inputFlex}
                />
              </View>
            </View>

            <Text style={styles.sectionHeader}>Seçenekler</Text>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Yarım gün</Text>
              <Switch value={form.halfDay} onValueChange={(v) => setForm((p) => ({ ...p, halfDay: v }))} />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Özel gün</Text>
              <Switch value={form.specialDay} onValueChange={(v) => setForm((p) => ({ ...p, specialDay: v }))} />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Aktif</Text>
              <Switch value={form.active} onValueChange={(v) => setForm((p) => ({ ...p, active: v }))} />
            </View>

            <View style={styles.sheetActions}>
              <Pressable onPress={onClose} style={[styles.sheetBtn, styles.sheetBtnGhost]} accessibilityRole="button">
                <Text style={styles.sheetBtnGhostText}>İptal</Text>
              </Pressable>
              <Pressable
                onPress={onSave}
                disabled={saving}
                style={[styles.sheetBtn, styles.sheetBtnPrimary, saving ? styles.sheetBtnDisabled : null]}>
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.sheetBtnPrimaryText}>Kaydet</Text>
                )}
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
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    maxHeight: '88%',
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
  formContent: { gap: 10, paddingBottom: 8 },
  formRow: { flexDirection: 'row', gap: 10 },
  sectionHeader: { marginTop: 6, color: TEXT, fontSize: 13, fontWeight: '900' },
  inputWithIcon: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputFlex: {
    flex: 1,
    color: TEXT,
    fontSize: 14,
    paddingVertical: 10,
    fontWeight: '700',
  },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  inputBare: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: TEXT,
    fontSize: 14,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingVertical: 6,
    paddingLeft: 12,
    paddingRight: 12,
    gap: 12,
  },
  switchLabel: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '700' },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  sheetBtn: { flex: 1, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sheetBtnGhost: { borderWidth: 1, borderColor: BORDER, backgroundColor: 'transparent' },
  sheetBtnGhostText: { color: MUTED, fontSize: 14, fontWeight: '800' },
  sheetBtnPrimary: { backgroundColor: PRIMARY },
  sheetBtnPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  sheetBtnDisabled: { opacity: 0.7 },
});
