import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import React from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { format, parse } from 'date-fns';
import { tr } from 'date-fns/locale';
import { BORDER, CARD, INVOICE_STATUS_OPTIONS, MUTED, PRIMARY, TEXT } from './constants';
import type { FaturaFilters } from './types';

type DateKey = 'docDateFrom' | 'docDateTo';

type Props = {
  visible: boolean;
  onClose: () => void;
  filterDraft: FaturaFilters;
  setFilterDraft: React.Dispatch<React.SetStateAction<FaturaFilters>>;
  onApply: (f: FaturaFilters) => void;
  onClear: () => void;
  filterDateDraft: { key: DateKey; value: Date } | null;
  setFilterDateDraft: React.Dispatch<React.SetStateAction<{ key: DateKey; value: Date } | null>>;
};

function formatShort(d: Date) {
  return format(d, 'd MMM yyyy', { locale: tr });
}

function formatIso(d: Date) { return format(d, 'dd-MM-yyyy'); }
function parseIso(s: string): Date | null {
  const trimmed = s.trim();
  if (!trimmed) return null;
  const parsed = parse(trimmed, 'dd-MM-yyyy', new Date());
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function FaturaFilterSheet({
  visible, onClose, filterDraft, setFilterDraft,
  onApply, onClear, filterDateDraft, setFilterDateDraft,
}: Props) {
  const insets = useSafeAreaInsets();

  function openAndroidPicker(key: DateKey) {
    DateTimePickerAndroid.open({
      value: (filterDraft[key] as Date | null) ?? new Date(),
      mode: 'date',
      onChange: (e: DateTimePickerEvent, selected?: Date) => {
        if (e.type === 'set' && selected) setFilterDraft((p) => ({ ...p, [key]: selected }));
      },
    });
  }

  function openDatePicker(key: DateKey) {
    if (Platform.OS === 'android') { openAndroidPicker(key); return; }
    setFilterDateDraft({ key, value: filterDraft[key] ?? new Date() });
  }

  const isDatePickerOpen = filterDateDraft !== null;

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

            {/* Belge No */}
            <View style={styles.field}>
              <Text style={styles.label}>Belge Numarası</Text>
              <TextInput
                value={filterDraft.docNo}
                onChangeText={(v) => setFilterDraft((p) => ({ ...p, docNo: v }))}
                placeholder="Belge no ara..."
                placeholderTextColor={MUTED}
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Hasta Adı */}
            <View style={styles.field}>
              <Text style={styles.label}>Hasta Adı</Text>
              <TextInput
                value={filterDraft.patientName}
                onChangeText={(v) => setFilterDraft((p) => ({ ...p, patientName: v }))}
                placeholder="Hasta adı ara..."
                placeholderTextColor={MUTED}
                style={styles.input}
                autoCapitalize="words"
                autoCorrect={false}
              />
            </View>

            {/* Hastane */}
            <View style={styles.field}>
              <Text style={styles.label}>Hastane</Text>
              <TextInput
                value={filterDraft.hospitalName}
                onChangeText={(v) => setFilterDraft((p) => ({ ...p, hospitalName: v }))}
                placeholder="Hastane ara..."
                placeholderTextColor={MUTED}
                style={styles.input}
                autoCapitalize="words"
                autoCorrect={false}
              />
            </View>

            {/* İhale No */}
            <View style={styles.field}>
              <Text style={styles.label}>İhale No</Text>
              <TextInput
                value={filterDraft.tenderNo}
                onChangeText={(v) => setFilterDraft((p) => ({ ...p, tenderNo: v }))}
                placeholder="İhale no ara..."
                placeholderTextColor={MUTED}
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Belge Tarihi aralık */}
            <View style={styles.field}>
              <Text style={styles.label}>Belge Tarihi</Text>
              <View style={styles.dateRow}>
                <Pressable
                  onPress={() => openDatePicker('docDateFrom')}
                  style={[styles.dateBtn, filterDraft.docDateFrom && styles.dateBtnActive]}>
                  <Text style={[styles.dateBtnText, !filterDraft.docDateFrom && styles.datePlaceholder]}>
                    {filterDraft.docDateFrom ? formatShort(filterDraft.docDateFrom) : 'Başlangıç'}
                  </Text>
                  <MaterialIcons name="event" size={16} color={MUTED} />
                </Pressable>
                <Text style={styles.dateSep}>—</Text>
                <Pressable
                  onPress={() => openDatePicker('docDateTo')}
                  style={[styles.dateBtn, filterDraft.docDateTo && styles.dateBtnActive]}>
                  <Text style={[styles.dateBtnText, !filterDraft.docDateTo && styles.datePlaceholder]}>
                    {filterDraft.docDateTo ? formatShort(filterDraft.docDateTo) : 'Bitiş'}
                  </Text>
                  <MaterialIcons name="event" size={16} color={MUTED} />
                </Pressable>
              </View>
            </View>

            {/* Status */}
            <View style={styles.field}>
              <Text style={styles.label}>Fatura Durumu</Text>
              <View style={styles.chipRow}>
                {INVOICE_STATUS_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt}
                    onPress={() => setFilterDraft((p) => ({ ...p, status: opt }))}
                    style={[styles.chip, filterDraft.status === opt && styles.chipActive]}>
                    <Text style={[styles.chipText, filterDraft.status === opt && styles.chipTextActive]}>
                      {opt}
                    </Text>
                  </Pressable>
                ))}
              </View>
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

          {/* iOS Date picker overlay */}
          {isDatePickerOpen && Platform.OS !== 'android' ? (
            <View style={styles.dateOverlay}>
              <View style={styles.dateOverlayHeader}>
                <Pressable onPress={() => setFilterDateDraft(null)} style={styles.dateBackBtn}>
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.dateOverlayTitle}>
                  {filterDateDraft?.key === 'docDateFrom' ? 'Başlangıç Tarihi' : 'Bitiş Tarihi'}
                </Text>
                <Pressable
                  onPress={() => {
                    if (filterDateDraft) {
                      setFilterDraft((p) => ({ ...p, [filterDateDraft.key]: filterDateDraft.value }));
                    }
                    setFilterDateDraft(null);
                  }}
                  style={styles.dateConfirmBtn}>
                  <Text style={styles.dateConfirmBtnText}>Seç</Text>
                </Pressable>
              </View>
              {Platform.OS === 'web' ? (
                <View style={{ padding: 16 }}>
                  <TextInput
                    value={filterDateDraft ? formatIso(filterDateDraft.value) : ''}
                    onChangeText={(v) => {
                      const next = parseIso(v);
                      if (next && filterDateDraft) setFilterDateDraft({ ...filterDateDraft, value: next });
                    }}
                    placeholder="GG-AA-YYYY"
                    placeholderTextColor={MUTED}
                    style={styles.input}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              ) : (
                <View style={{ alignItems: 'center', width: '100%' }}>
                  <DateTimePicker
                    value={filterDateDraft?.value ?? new Date()}
                    mode="date"
                    display="spinner"
                    style={{ width: 320 }}
                    onChange={(_e, selected) => {
                      if (selected && filterDateDraft)
                        setFilterDateDraft({ ...filterDateDraft, value: selected });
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
  kav: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: CARD,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingTop: 10, maxHeight: '88%',
  },
  handle: {
    alignSelf: 'center', width: 44, height: 5,
    borderRadius: 999, backgroundColor: BORDER, marginBottom: 12,
  },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingLeft: 8, paddingRight: 12, paddingBottom: 10,
    borderBottomWidth: 1, borderBottomColor: BORDER,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  headerSide: { width: 36 },
  body: { flexGrow: 0 },
  bodyContent: { paddingTop: 16, gap: 14, paddingBottom: 8, paddingHorizontal: 16 },
  field: { gap: 6 },
  label: { color: MUTED, fontSize: 12, fontWeight: '800' },
  input: {
    minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: BORDER,
    backgroundColor: CARD, paddingHorizontal: 12, paddingVertical: 10,
    color: TEXT, fontSize: 14, fontWeight: '600',
  },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateBtn: {
    flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1,
    borderColor: BORDER, backgroundColor: CARD,
    paddingHorizontal: 12, paddingVertical: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  dateBtnActive: { borderColor: PRIMARY, backgroundColor: '#F8FAFF' },
  dateBtnText: { color: TEXT, fontSize: 13, fontWeight: '600' },
  datePlaceholder: { color: MUTED },
  dateSep: { color: MUTED, fontWeight: '700' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
    backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: BORDER,
  },
  chipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  chipText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  sheetBtn: { flex: 1, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sheetBtnGhost: { borderWidth: 1, borderColor: BORDER, backgroundColor: 'transparent' },
  sheetBtnGhostText: { color: MUTED, fontSize: 14, fontWeight: '800' },
  sheetBtnPrimary: { backgroundColor: PRIMARY },
  sheetBtnPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  // Date overlay
  dateOverlay: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: CARD, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    borderTopWidth: 1, borderColor: BORDER,
    zIndex: 20, paddingBottom: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08, shadowRadius: 10, elevation: 10,
  },
  dateOverlayHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingLeft: 8, paddingRight: 12, paddingTop: 16, paddingBottom: 14,
    borderBottomWidth: 1, borderBottomColor: BORDER,
  },
  dateBackBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center',
  },
  dateOverlayTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  dateConfirmBtn: { paddingVertical: 4, paddingHorizontal: 6 },
  dateConfirmBtnText: { color: PRIMARY, fontSize: 14, fontWeight: '900' },
});
