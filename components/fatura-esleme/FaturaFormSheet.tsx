import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { EditableSheetHeaderTrailing } from '@/components/common/EditableSheetHeaderTrailing';
import { toastConfig, toastTopOffset } from '@/utils/toast';
import { format, parse } from 'date-fns';
import { tr } from 'date-fns/locale';
import {
  BORDER, CARD,
  INVOICE_STATUS_BY_LABEL, INVOICE_STATUS_OPTIONS,
  invoiceBadgePalette,
  MUTED, PRIMARY, TEXT,
} from './constants';
import type { FaturaFormData, HastaneItem } from './types';

type Props = {
  visible: boolean;
  mode: 'create' | 'edit';
  form: FaturaFormData;
  setForm: React.Dispatch<React.SetStateAction<FaturaFormData>>;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
  saving: boolean;
  deleting: boolean;
  hastaneResults: HastaneItem[];
  hastanePrefetching: boolean;
};

function formatShort(d: Date) { return format(d, 'd MMM yyyy', { locale: tr }); }
function formatIso(d: Date) { return format(d, 'dd-MM-yyyy'); }
function parseIso(s: string): Date | null {
  const trimmed = s.trim();
  if (!trimmed) return null;
  const parsed = parse(trimmed, 'dd-MM-yyyy', new Date());
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function FaturaFormSheet({
  visible, mode, form, setForm,
  onClose, onSave, onDelete, saving, deleting,
  hastaneResults, hastanePrefetching,
}: Props) {
  const insets = useSafeAreaInsets();
  const [dateDraft, setDateDraft] = useState<Date | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [hastaneOverlayOpen, setHastaneOverlayOpen] = useState(false);
  const [hastaneSearch, setHastaneSearch] = useState('');
  const [statusPickerOpen, setStatusPickerOpen] = useState(false);

  const isEdit = mode === 'edit';

  function openDatePicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: form.docDate ?? new Date(),
        mode: 'date',
        onChange: (e: DateTimePickerEvent, selected?: Date) => {
          if (e.type === 'set' && selected) setForm((p) => ({ ...p, docDate: selected }));
        },
      });
    } else {
      setDateDraft(form.docDate ?? new Date());
      setDatePickerOpen(true);
    }
  }

  const filteredHastane = hastaneSearch.trim()
    ? hastaneResults.filter((h) =>
        h.name.toLowerCase().replace(/ı/g, 'i').includes(
          hastaneSearch.toLowerCase().replace(/ı/g, 'i')
        )
      )
    : hastaneResults;

  const statusBadge = invoiceBadgePalette(INVOICE_STATUS_BY_LABEL[form.status ?? '']);

  function handleRequestClose() {
    if (statusPickerOpen) { setStatusPickerOpen(false); return; }
    if (hastaneOverlayOpen) { setHastaneOverlayOpen(false); return; }
    if (datePickerOpen) { setDatePickerOpen(false); return; }
    onClose();
  }

  function promptDelete() {
    if (!isEdit || deleting) return;
    const label = form.docNo.trim() || 'Bu fatura';
    Alert.alert(
      'Faturayı sil',
      `"${label}" faturası kalıcı olarak silinecek. Emin misiniz?`,
      [
        { text: 'İptal', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: onDelete },
      ]
    );
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'}
      onRequestClose={handleRequestClose}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>

          {/* Header */}
          <View style={[styles.header, { paddingTop: Math.max(insets.top, 16) }]}>
            <Pressable onPress={handleRequestClose} style={styles.backBtn} accessibilityRole="button">
              <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
            </Pressable>
            <Text style={styles.headerTitle}>
              {isEdit ? 'Fatura Düzenle' : 'Yeni Fatura'}
            </Text>
            <EditableSheetHeaderTrailing
              showDelete={isEdit}
              saving={saving}
              deleting={deleting}
              onPressDelete={promptDelete}
              onPressSave={onSave}
            />
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>

            {/* Belge No */}
            <View style={styles.field}>
              <Text style={styles.label}>Belge Numarası <Text style={styles.req}>*</Text></Text>
              <TextInput
                value={form.docNo}
                onChangeText={(v) => setForm((p) => ({ ...p, docNo: v }))}
                placeholder="Belge numarası girin"
                placeholderTextColor={MUTED}
                style={styles.input}
                autoCapitalize="characters"
                autoCorrect={false}
              />
            </View>

            {/* Belge Tarihi */}
            <View style={styles.field}>
              <Text style={styles.label}>Belge Tarihi</Text>
              <Pressable
                onPress={openDatePicker}
                style={[styles.input, styles.pickerRow]}>
                <Text style={[styles.pickerText, !form.docDate && styles.placeholder]}>
                  {form.docDate ? formatShort(form.docDate) : 'Tarih seçin'}
                </Text>
                <MaterialIcons name="event" size={18} color={MUTED} />
              </Pressable>
            </View>

            {/* Hasta Adı */}
            <View style={styles.field}>
              <Text style={styles.label}>Hasta Adı</Text>
              <TextInput
                value={form.patientName}
                onChangeText={(v) => setForm((p) => ({ ...p, patientName: v }))}
                placeholder="Hasta adı girin"
                placeholderTextColor={MUTED}
                style={styles.input}
                autoCapitalize="words"
                autoCorrect={false}
              />
            </View>

            {/* Hastane */}
            <View style={styles.field}>
              <Text style={styles.label}>Hastane</Text>
              <Pressable
                onPress={() => { setHastaneSearch(''); setHastaneOverlayOpen(true); }}
                style={[styles.input, styles.pickerRow]}>
                {hastanePrefetching
                  ? <ActivityIndicator size="small" color={MUTED} />
                  : <Text style={[styles.pickerText, !form.hastane && styles.placeholder]} numberOfLines={1}>
                      {form.hastane?.name ?? 'Hastane seçin'}
                    </Text>}
                <MaterialIcons name="expand-more" size={18} color={MUTED} />
              </Pressable>
            </View>

            {/* İhale No */}
            <View style={styles.field}>
              <Text style={styles.label}>İhale No</Text>
              <TextInput
                value={form.tenderNo}
                onChangeText={(v) => setForm((p) => ({ ...p, tenderNo: v }))}
                placeholder="İhale no girin"
                placeholderTextColor={MUTED}
                style={styles.input}
                autoCapitalize="characters"
                autoCorrect={false}
              />
            </View>

            {/* Tutar */}
            <View style={styles.field}>
              <Text style={styles.label}>Tutar</Text>
              <TextInput
                value={form.totalAmount}
                onChangeText={(v) => setForm((p) => ({ ...p, totalAmount: v.replace(/[^0-9.,]/g, '') }))}
                placeholder="0,00"
                placeholderTextColor={MUTED}
                style={styles.input}
                keyboardType="decimal-pad"
              />
            </View>

            {/* Açıklama */}
            <View style={styles.field}>
              <Text style={styles.label}>Açıklama</Text>
              <TextInput
                value={form.note}
                onChangeText={(v) => setForm((p) => ({ ...p, note: v }))}
                placeholder="Açıklama girin"
                placeholderTextColor={MUTED}
                style={[styles.input, styles.inputMultiline]}
                multiline
                numberOfLines={3}
                autoCapitalize="sentences"
              />
            </View>

            {/* Eşleşen Miktar */}
            <View style={styles.field}>
              <Text style={styles.label}>Eşleşen Miktar</Text>
              <TextInput
                value={form.expenseAmount}
                onChangeText={(v) => setForm((p) => ({ ...p, expenseAmount: v.replace(/[^0-9.,]/g, '') }))}
                placeholder="0,00"
                placeholderTextColor={MUTED}
                style={styles.input}
                keyboardType="decimal-pad"
              />
            </View>

            {/* Fatura Durumu (edit only) */}
            {isEdit ? (
              <View style={styles.field}>
                <Text style={styles.label}>Fatura Durumu</Text>
                <Pressable
                  onPress={() => setStatusPickerOpen(true)}
                  style={[styles.input, styles.pickerRow]}>
                  {form.status ? (
                    <View style={[styles.statusChip, { backgroundColor: statusBadge.bg, borderColor: statusBadge.border }]}>
                      <Text style={[styles.statusChipText, { color: statusBadge.text }]}>{form.status}</Text>
                    </View>
                  ) : (
                    <Text style={styles.placeholder}>Durum seçin</Text>
                  )}
                  <MaterialIcons name="expand-more" size={18} color={MUTED} />
                </Pressable>
              </View>
            ) : null}

          </ScrollView>

          {/* iOS Date picker overlay */}
          {datePickerOpen && Platform.OS !== 'android' ? (
            <View style={styles.overlay}>
              <View style={styles.overlayHeader}>
                <Pressable onPress={() => setDatePickerOpen(false)} style={styles.overlayBack}>
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.overlayTitle}>Belge Tarihi</Text>
                <Pressable
                  onPress={() => {
                    if (dateDraft) setForm((p) => ({ ...p, docDate: dateDraft }));
                    setDatePickerOpen(false);
                  }}
                  style={styles.overlayConfirm}>
                  <Text style={styles.overlayConfirmText}>Seç</Text>
                </Pressable>
              </View>
              {Platform.OS === 'web' ? (
                <View style={{ padding: 16 }}>
                  <TextInput
                    value={dateDraft ? formatIso(dateDraft) : ''}
                    onChangeText={(v) => { const d = parseIso(v); if (d) setDateDraft(d); }}
                    placeholder="GG-AA-YYYY"
                    placeholderTextColor={MUTED}
                    style={styles.input}
                    autoCapitalize="none"
                  />
                </View>
              ) : (
                <View style={{ alignItems: 'center', width: '100%' }}>
                  <DateTimePicker
                    value={dateDraft ?? new Date()}
                    mode="date"
                    display="spinner"
                    style={{ width: 320 }}
                    onChange={(_, selected) => { if (selected) setDateDraft(selected); }}
                  />
                </View>
              )}
            </View>
          ) : null}

          {/* Hastane picker overlay */}
          {hastaneOverlayOpen ? (
            <View style={styles.overlayFull}>
              <View style={[styles.overlayHeader, { paddingTop: Math.max(insets.top, 16) }]}>
                <Pressable onPress={() => setHastaneOverlayOpen(false)} style={styles.overlayBack}>
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.overlayTitle}>Hastane Seç</Text>
                {form.hastane ? (
                  <Pressable
                    onPress={() => { setForm((p) => ({ ...p, hastane: null })); setHastaneOverlayOpen(false); }}
                    style={styles.overlayClear}>
                    <Text style={styles.overlayClearText}>Temizle</Text>
                  </Pressable>
                ) : <View style={{ width: 60 }} />}
              </View>
              <View style={styles.searchWrap}>
                <MaterialIcons name="search" size={16} color={MUTED} />
                <TextInput
                  value={hastaneSearch}
                  onChangeText={setHastaneSearch}
                  placeholder="Hastane ara..."
                  placeholderTextColor={MUTED}
                  style={styles.searchInput}
                  autoFocus
                  autoCorrect={false}
                  autoCapitalize="none"
                />
              </View>
              <ScrollView
                style={styles.overlayList}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                {hastanePrefetching ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color={PRIMARY} />
                    <Text style={styles.loadingText}>Yükleniyor...</Text>
                  </View>
                ) : filteredHastane.length === 0 ? (
                  <Text style={styles.emptyText}>Sonuç bulunamadı.</Text>
                ) : (
                  filteredHastane.map((h) => {
                    const selected = form.hastane?.id === h.id;
                    return (
                      <Pressable
                        key={h.id}
                        onPress={() => {
                          setForm((p) => ({ ...p, hastane: { id: h.id, name: h.name } }));
                          setHastaneOverlayOpen(false);
                        }}
                        style={[styles.overlayItem, selected && styles.overlayItemSelected]}>
                        <Text style={[styles.overlayItemText, selected && styles.overlayItemTextSelected]}
                          numberOfLines={2}>
                          {h.name}
                        </Text>
                        {selected ? <MaterialIcons name="check" size={16} color={PRIMARY} /> : null}
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </View>
          ) : null}

          {/* Status picker overlay */}
          {statusPickerOpen ? (
            <View style={styles.overlayFull}>
              <View style={[styles.overlayHeader, { paddingTop: Math.max(insets.top, 16) }]}>
                <Pressable onPress={() => setStatusPickerOpen(false)} style={styles.overlayBack}>
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.overlayTitle}>Fatura Durumu</Text>
                <View style={{ width: 60 }} />
              </View>
              <ScrollView style={styles.overlayList} showsVerticalScrollIndicator={false}>
                {INVOICE_STATUS_OPTIONS.filter((s) => s !== 'Tümü').map((opt) => {
                  const palette = invoiceBadgePalette(INVOICE_STATUS_BY_LABEL[opt]);
                  const selected = form.status === opt;
                  return (
                    <Pressable
                      key={opt}
                      onPress={() => { setForm((p) => ({ ...p, status: opt })); setStatusPickerOpen(false); }}
                      style={[styles.overlayItem, selected && styles.overlayItemSelected]}>
                      <View style={[styles.statusChip, { backgroundColor: palette.bg, borderColor: palette.border }]}>
                        <Text style={[styles.statusChipText, { color: palette.text }]}>{opt}</Text>
                      </View>
                      {selected ? <MaterialIcons name="check" size={16} color={PRIMARY} /> : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

        </View>
      </KeyboardAvoidingView>
      <Toast config={toastConfig} topOffset={toastTopOffset} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  kav: { flex: 1 },
  sheet: {
    flex: 1, backgroundColor: '#F5F7FB',
  },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: CARD, paddingLeft: 8, paddingRight: 16, paddingBottom: 14,
    borderBottomWidth: 1, borderBottomColor: BORDER,
    gap: 12,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { color: TEXT, fontSize: 17, fontWeight: '900', flex: 1 },
  saveBtn: {
    paddingHorizontal: 18, paddingVertical: 9,
    borderRadius: 999, backgroundColor: PRIMARY,
    flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 80, justifyContent: 'center',
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  body: { flex: 1 },
  bodyContent: { padding: 16, gap: 14, paddingBottom: 24 },
  field: { gap: 6 },
  label: { color: MUTED, fontSize: 12, fontWeight: '800' },
  req: { color: '#DC2626' },
  input: {
    minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: BORDER,
    backgroundColor: CARD, paddingHorizontal: 14, paddingVertical: 12,
    color: TEXT, fontSize: 14, fontWeight: '600',
  },
  inputMultiline: { minHeight: 80, textAlignVertical: 'top' },
  pickerRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  pickerText: { color: TEXT, fontSize: 14, fontWeight: '600', flex: 1 },
  placeholder: { color: MUTED },
  statusChip: {
    paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, borderWidth: 1,
  },
  statusChipText: { fontSize: 12, fontWeight: '800' },
  switchRow: {
    flexDirection: 'row', gap: 14,
    backgroundColor: CARD, borderRadius: 14,
    borderWidth: 1.5, borderColor: BORDER, padding: 14,
  },
  switchItem: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  switchLabel: { color: TEXT, fontSize: 13, fontWeight: '700' },
  // Overlays
  overlay: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: CARD, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    borderTopWidth: 1, borderColor: BORDER,
    zIndex: 20, paddingBottom: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1, shadowRadius: 10, elevation: 10,
  },
  overlayFull: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
    backgroundColor: '#F5F7FB', zIndex: 30,
  },
  overlayHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingLeft: 8, paddingRight: 16, paddingBottom: 14,
    backgroundColor: CARD, borderBottomWidth: 1, borderBottomColor: BORDER,
  },
  overlayBack: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center',
  },
  overlayTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  overlayConfirm: { paddingVertical: 4, paddingHorizontal: 6 },
  overlayConfirmText: { color: PRIMARY, fontSize: 14, fontWeight: '900' },
  overlayClear: { paddingVertical: 4, paddingHorizontal: 6 },
  overlayClearText: { color: '#DC2626', fontSize: 13, fontWeight: '700' },
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    margin: 12, paddingHorizontal: 12,
    backgroundColor: CARD, borderRadius: 12, borderWidth: 1.5, borderColor: BORDER,
    minHeight: 44,
  },
  searchInput: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '600', paddingVertical: 10 },
  overlayList: { flex: 1, paddingHorizontal: 8 },
  overlayItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 14,
    borderRadius: 12, marginBottom: 2,
  },
  overlayItemSelected: { backgroundColor: '#EEF2FF' },
  overlayItemText: { color: TEXT, fontSize: 14, fontWeight: '600', flex: 1, marginRight: 8 },
  overlayItemTextSelected: { color: PRIMARY, fontWeight: '800' },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  loadingText: { color: MUTED, fontSize: 13, fontWeight: '700' },
  emptyText: { color: MUTED, fontSize: 14, textAlign: 'center', padding: 24 },
});
