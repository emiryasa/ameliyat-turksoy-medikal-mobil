import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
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

import { BORDER, CARD, MUTED, PRIMARY, TEXT } from './constants';
import type { Filters } from './types';
import { formatIsoDateInput, formatTrShortDate, parseIsoDateInput } from './utils';

type Props = {
  visible: boolean;
  onClose: () => void;
  filterDraft: Filters;
  setFilterDraft: React.Dispatch<React.SetStateAction<Filters>>;
  onApply: (f: Filters) => void;
  onClear: () => void;
  statusOptions: string[];
  filterDateDraft: { key: 'startDateFrom' | 'endDateTo' | 'planDateFrom' | 'planDateTo'; value: Date } | null;
  setFilterDateDraft: React.Dispatch<React.SetStateAction<{ key: 'startDateFrom' | 'endDateTo' | 'planDateFrom' | 'planDateTo'; value: Date } | null>>;
};

export function FilterSheet({
  visible,
  onClose,
  filterDraft,
  setFilterDraft,
  onApply,
  onClear,
  statusOptions,
  filterDateDraft,
  setFilterDateDraft,
}: Props) {
  const insets = useSafeAreaInsets();

  function openAndroidPicker(key: 'startDateFrom' | 'endDateTo' | 'planDateFrom' | 'planDateTo') {
    DateTimePickerAndroid.open({
      value: (filterDraft[key] as Date | null) ?? new Date(),
      mode: 'date',
      onChange: (e: DateTimePickerEvent, selected?: Date) => {
        if (e.type === 'set' && selected) setFilterDraft((p) => ({ ...p, [key]: selected }));
      },
    });
  }

  function openIosPicker(key: 'startDateFrom' | 'endDateTo' | 'planDateFrom' | 'planDateTo') {
    setFilterDateDraft({ key, value: (filterDraft[key] as Date | null) ?? new Date() });
  }

  function openDatePicker(key: 'startDateFrom' | 'endDateTo' | 'planDateFrom' | 'planDateTo') {
    if (Platform.OS === 'android') openAndroidPicker(key);
    else openIosPicker(key);
  }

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
            <Text style={styles.sheetTitle}>Filtreler</Text>
            <View style={styles.sheetHeaderSide} />
          </View>

          <ScrollView
            style={styles.form}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
          <TextInput
            value={filterDraft.patientName}
            onChangeText={(v) => setFilterDraft((p) => ({ ...p, patientName: v }))}
            placeholder="Hasta adı / soyadı"
            placeholderTextColor={MUTED}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <TextInput
            value={filterDraft.docNo}
            onChangeText={(v) => setFilterDraft((p) => ({ ...p, docNo: v }))}
            placeholder="Belge no"
            placeholderTextColor={MUTED}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <TextInput
            value={filterDraft.hospitalName}
            onChangeText={(v) => setFilterDraft((p) => ({ ...p, hospitalName: v }))}
            placeholder="Hastane adı"
            placeholderTextColor={MUTED}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <View style={styles.formRow}>
            <Pressable onPress={() => openDatePicker('startDateFrom')} style={styles.dateInput} accessibilityRole="button">
              <Text style={[styles.dateText, !filterDraft.startDateFrom ? styles.datePlaceholder : null]}>
                {filterDraft.startDateFrom ? formatTrShortDate(filterDraft.startDateFrom) : 'Başlangıç Tarihi (min)'}
              </Text>
              <MaterialIcons name="event" size={18} color={MUTED} />
            </Pressable>

            <Pressable onPress={() => openDatePicker('endDateTo')} style={styles.dateInput} accessibilityRole="button">
              <Text style={[styles.dateText, !filterDraft.endDateTo ? styles.datePlaceholder : null]}>
                {filterDraft.endDateTo ? formatTrShortDate(filterDraft.endDateTo) : 'Bitiş Tarihi (max)'}
              </Text>
              <MaterialIcons name="event" size={18} color={MUTED} />
            </Pressable>
          </View>

          <Text style={styles.sectionHeader}>Planlanan Tarih</Text>
          <View style={styles.formRow}>
            <Pressable onPress={() => openDatePicker('planDateFrom')} style={styles.dateInput} accessibilityRole="button">
              <Text style={[styles.dateText, !filterDraft.planDateFrom ? styles.datePlaceholder : null]}>
                {filterDraft.planDateFrom ? formatTrShortDate(filterDraft.planDateFrom) : 'Plan Tarihi (min)'}
              </Text>
              <MaterialIcons name="event" size={18} color={MUTED} />
            </Pressable>

            <Pressable onPress={() => openDatePicker('planDateTo')} style={styles.dateInput} accessibilityRole="button">
              <Text style={[styles.dateText, !filterDraft.planDateTo ? styles.datePlaceholder : null]}>
                {filterDraft.planDateTo ? formatTrShortDate(filterDraft.planDateTo) : 'Plan Tarihi (max)'}
              </Text>
              <MaterialIcons name="event" size={18} color={MUTED} />
            </Pressable>
          </View>

          <Text style={styles.sectionHeader}>Operasyon Not</Text>
          <TextInput
            value={filterDraft.preOpNotes}
            onChangeText={(v) => setFilterDraft((p) => ({ ...p, preOpNotes: v }))}
            placeholder="Not içeriği ara..."
            placeholderTextColor={MUTED}
            style={styles.input}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <View style={styles.filtersRow}>
            {statusOptions.map((s) => {
              const active = s === filterDraft.status;
              return (
                <Pressable
                  key={s}
                  onPress={() => setFilterDraft((p) => ({ ...p, status: s as Filters['status'] }))}
                  style={[styles.chip, active ? styles.chipActive : null]}>
                  <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{s}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.sheetActions}>
            <Pressable onPress={onClear} style={[styles.sheetBtn, styles.sheetBtnGhost]}>
              <Text style={styles.sheetBtnGhostText}>Temizle</Text>
            </Pressable>
            <Pressable onPress={() => onApply(filterDraft)} style={[styles.sheetBtn, styles.sheetBtnPrimary]}>
              <Text style={styles.sheetBtnPrimaryText}>Uygula</Text>
            </Pressable>
          </View>
          </ScrollView>

          {filterDateDraft && Platform.OS !== 'android' ? (
            <View style={styles.overlayPicker}>
              <View style={styles.overlayHeader}>
                <Pressable onPress={() => setFilterDateDraft(null)} style={styles.overlayBackBtn} accessibilityRole="button">
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.overlayTitle}>Tarih Seç</Text>
                <Pressable
                  onPress={() => {
                    setFilterDraft((p) => ({ ...p, [filterDateDraft.key]: filterDateDraft.value }));
                    setFilterDateDraft(null);
                  }}
                  style={styles.iosPickerBtn}>
                  <Text style={[styles.iosPickerBtnText, styles.iosPickerBtnTextPrimary]}>Seç</Text>
                </Pressable>
              </View>

            {Platform.OS === 'web' ? (
              <View style={styles.webDateWrap}>
                <TextInput
                  value={formatIsoDateInput(filterDateDraft.value)}
                  onChangeText={(v) => {
                    const next = parseIsoDateInput(v);
                    if (next) setFilterDateDraft((p) => (p ? { ...p, value: next } : p));
                  }}
                  placeholder="GG-AA-YYYY"
                  placeholderTextColor={MUTED}
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={styles.webDateHint}>Format: GG-AA-YYYY</Text>
              </View>
            ) : (
              <View style={{ alignItems: 'center', width: '100%' }}>
                <DateTimePicker
                  value={filterDateDraft.value}
                  mode="date"
                  display="spinner"
                  style={{ width: 320 }}
                  onChange={(_e, selected) => {
                    if (selected) setFilterDateDraft((p) => (p ? { ...p, value: selected } : p));
                  }}
                />
              </View>
            )}
            </View>
          ) : null}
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
    paddingBottom: 16,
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
  formRow: { flexDirection: 'row', gap: 10 },
  input: {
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
  },
  dateInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dateText: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '700' },
  datePlaceholder: { color: MUTED, fontWeight: '700' },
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
  overlayPicker: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    zIndex: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: BORDER,
    paddingBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 10,
  },
  overlayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 8,
    paddingRight: 12,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: CARD,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  overlayBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  iosPickerBtn: { paddingVertical: 4, paddingHorizontal: 6 },
  iosPickerBtnText: { color: MUTED, fontSize: 14, fontWeight: '900' },
  iosPickerBtnTextPrimary: { color: PRIMARY },
  webDateWrap: { padding: 12, gap: 8 },
  webDateHint: { color: MUTED, fontSize: 12, fontWeight: '800' },
});
