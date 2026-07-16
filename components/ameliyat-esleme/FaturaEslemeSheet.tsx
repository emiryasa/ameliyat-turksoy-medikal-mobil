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
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { toastConfig, toastTopOffset } from '@/utils/toast';

import { formatTrShortDate } from '@/components/ameliyat-operasyon/utils';
import { AmeliyatDetailOverlay } from './AmeliyatDetailOverlay';
import { BORDER, CARD, MUTED, PRIMARY, SUCCESS, SUCCESS_BG, SUCCESS_BORDER, TEXT } from './constants';
import type { EslemeAmeliyatRow, FaturaForm, HastaneItem, MedInvoiceOpRow, MedInvoiceRow } from './types';
import { formatIsoDateInputLocal, parseIsoDateInputLocal } from './utils';

type EslemeDetailForm = {
  faturaBelgeNo: string;
  eslesenTutar: string;
  belgeTarihi: Date | null;
  belgeNumarasi: string;
  ihaleNo: string;
  tutar: string;
  hastaAdi: string;
  hastane: { id: number; name: string } | null;
  aciklama: string;
  eslesenMiktar: string;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  ameliyat: EslemeAmeliyatRow | null;
  faturaForm: FaturaForm;
  setFaturaForm: React.Dispatch<React.SetStateAction<FaturaForm>>;
  faturaBelgeNo: string;
  setFaturaBelgeNo: (v: string) => void;
  eslesenTutar: string;
  setEslesenTutar: (v: string) => void;
  saving: boolean;
  onSave: () => void;
  hastaneResults: HastaneItem[];
  hastanePrefetching: boolean;
  hastaneError: string | null;
  newFaturaExpanded: boolean;
  setNewFaturaExpanded: (v: boolean) => void;
  existingEslemeler: MedInvoiceOpRow[];
  loadingEslemeler: boolean;
  onSaveEslemeDetail: (existingRow: MedInvoiceOpRow, form: EslemeDetailForm) => Promise<void>;
  onDeleteEsleme: (id: number) => Promise<boolean>;
  savingDetail: boolean;
  deletingEsleme: boolean;
  invoices: MedInvoiceRow[];
  loadingInvoices: boolean;
  invoiceError: string | null;
  onCreateNewFatura: (form: import('./types').FaturaForm) => Promise<void>;
  savingNewFatura: boolean;
  opDetail: import('./types').OpFullDetail | null;
  loadingOpDetail: boolean;
  onOpenOpDetail: () => void;
  onEditAmeliyat: (opId: number) => void;
  onCloseOpDetail: () => void;
};

export function FaturaEslemeSheet({
  visible,
  onClose,
  ameliyat,
  faturaForm,
  setFaturaForm,
  faturaBelgeNo,
  setFaturaBelgeNo,
  eslesenTutar,
  setEslesenTutar,
  saving,
  onSave,
  hastaneResults,
  hastanePrefetching,
  hastaneError,
  newFaturaExpanded,
  setNewFaturaExpanded,
  existingEslemeler,
  loadingEslemeler,
  onSaveEslemeDetail,
  onDeleteEsleme,
  savingDetail,
  deletingEsleme,
  invoices,
  loadingInvoices,
  invoiceError,
  onCreateNewFatura,
  savingNewFatura,
  opDetail,
  loadingOpDetail,
  onOpenOpDetail,
  onEditAmeliyat,
  onCloseOpDetail,
}: Props) {
  const insets = useSafeAreaInsets();
  const [hastaneOverlay, setHastaneOverlay] = useState(false);
  const [hastaneQuery, setHastaneQuery] = useState('');
  const [datePicker, setDatePicker] = useState(false);

  // Detail overlay state
  const [detailEsleme, setDetailEsleme] = useState<MedInvoiceOpRow | null>(null);
  const [detailForm, setDetailForm] = useState<EslemeDetailForm>({
    faturaBelgeNo: '', eslesenTutar: '', belgeTarihi: null,
    belgeNumarasi: '', ihaleNo: '', tutar: '',
    hastaAdi: '', hastane: null, aciklama: '', eslesenMiktar: '',
  });
  const [detailDatePicker, setDetailDatePicker] = useState(false);
  const [detailHastaneOverlay, setDetailHastaneOverlay] = useState(false);
  const [detailHastaneQuery, setDetailHastaneQuery] = useState('');

  // Invoice picker state (for main form and detail form)
  const [invoiceOverlay, setInvoiceOverlay] = useState<'main' | 'detail' | null>(null);
  const [invoiceQuery, setInvoiceQuery] = useState('');

  function openDetail(e: MedInvoiceOpRow) {
    setDetailEsleme(e);
    setDetailForm({
      faturaBelgeNo: e.InvoiceDocNo ?? '',
      eslesenTutar: e.ExpenseAmount != null ? String(e.ExpenseAmount) : '',
      belgeTarihi: e.InvoiceDocDate ? new Date(e.InvoiceDocDate) : null,
      belgeNumarasi: e.InvoiceDocNo ?? '',
      ihaleNo: '',
      tutar: e.InvoiceTotalAmount != null ? String(e.InvoiceTotalAmount) : '',
      hastaAdi: `${e.OpPatientFirstName ?? ''} ${e.OpPatientLastName ?? ''}`.trim(),
      hastane: null,
      aciklama: '',
      eslesenMiktar: e.ExpenseAmount != null ? String(e.ExpenseAmount) : '',
    });
  }

  function closeDetail() {
    setDetailEsleme(null);
    setDetailDatePicker(false);
    setDetailHastaneOverlay(false);
  }

  function openDetailDatePicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: detailForm.belgeTarihi ?? new Date(),
        mode: 'date',
        onChange: (e: DateTimePickerEvent, selected?: Date) => {
          if (e.type === 'set' && selected) setDetailForm((p) => ({ ...p, belgeTarihi: selected }));
        },
      });
    } else {
      setDetailDatePicker(true);
    }
  }

  const filteredDetailHastane = hastaneResults.filter((h) => {
    if (!detailHastaneQuery.trim()) return true;
    return (h.Name ?? '').toLowerCase().includes(detailHastaneQuery.trim().toLowerCase());
  });

  const filteredInvoices = invoices.filter((inv) => {
    const q = invoiceQuery.trim().toLowerCase();
    if (!q) return true;
    const haystack = [inv.DocNo, inv.HospitalName, inv.PatientName, inv.SearchString]
      .filter(Boolean).join(' ').toLowerCase();
    return haystack.includes(q);
  });

  function applyInvoiceToMainForm(inv: MedInvoiceRow) {
    setFaturaBelgeNo(inv.DocNo ?? '');
    setFaturaForm((p) => ({
      ...p,
      belgeTarihi: inv.DocDate ? new Date(inv.DocDate) : p.belgeTarihi,
      belgeNumarasi: inv.DocNo ?? p.belgeNumarasi,
      ihaleNo: inv.TenderNo ?? p.ihaleNo,
      tutar: inv.TotalAmount != null ? String(inv.TotalAmount) : p.tutar,
      hastaAdi: inv.PatientName ?? p.hastaAdi,
      hastane:
        inv.HospitalId && inv.HospitalName
          ? { id: inv.HospitalId, name: inv.HospitalName }
          : p.hastane,
      aciklama: inv.Note ?? p.aciklama,
      eslesenMiktar: inv.ExpenseAmount != null ? String(inv.ExpenseAmount) : p.eslesenMiktar,
    }));
  }

  function applyInvoiceToDetailForm(inv: MedInvoiceRow) {
    setDetailForm((p) => ({
      ...p,
      faturaBelgeNo: inv.DocNo ?? p.faturaBelgeNo,
      belgeTarihi: inv.DocDate ? new Date(inv.DocDate) : p.belgeTarihi,
      belgeNumarasi: inv.DocNo ?? p.belgeNumarasi,
      ihaleNo: inv.TenderNo ?? p.ihaleNo,
      tutar: inv.TotalAmount != null ? String(inv.TotalAmount) : p.tutar,
      hastaAdi: inv.PatientName ?? p.hastaAdi,
      hastane:
        inv.HospitalId && inv.HospitalName
          ? { id: inv.HospitalId, name: inv.HospitalName }
          : p.hastane,
      aciklama: inv.Note ?? p.aciklama,
      eslesenMiktar: inv.ExpenseAmount != null ? String(inv.ExpenseAmount) : p.eslesenMiktar,
    }));
  }

  async function handleSaveDetail() {
    if (!detailEsleme) return;
    await onSaveEslemeDetail(detailEsleme, detailForm);
    closeDetail();
  }

  function promptUnlinkEsleme(e: MedInvoiceOpRow) {
    if (deletingEsleme) return;
    const doc = (e.InvoiceDocNo ?? '').trim() || `Eşleme #${e.Id}`;
    Alert.alert(
      'Eşlemeyi kaldır',
      `"${doc}" faturası ile ameliyat arasındaki eşleme kaldırılacak. Emin misiniz?`,
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Kaldır',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const ok = await onDeleteEsleme(e.Id);
              if (ok && detailEsleme?.Id === e.Id) closeDetail();
            })();
          },
        },
      ]
    );
  }

  function handleDeleteDetail() {
    if (!detailEsleme || deletingEsleme) return;
    promptUnlinkEsleme(detailEsleme);
  }

  function openDatePicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: faturaForm.belgeTarihi ?? new Date(),
        mode: 'date',
        onChange: (e: DateTimePickerEvent, selected?: Date) => {
          if (e.type === 'set' && selected) {
            setFaturaForm((p) => ({ ...p, belgeTarihi: selected }));
          }
        },
      });
    } else {
      setDatePicker(true);
    }
  }

  const filteredHastane = hastaneResults.filter((h) => {
    if (!hastaneQuery.trim()) return true;
    const q = hastaneQuery.trim().toLowerCase();
    const name = (h.Name ?? '').toLowerCase();
    return name.includes(q);
  });

  function handleRequestClose() {
    if (invoiceOverlay) { setInvoiceOverlay(null); return; }
    if (detailHastaneOverlay) { setDetailHastaneOverlay(false); return; }
    if (detailDatePicker) { setDetailDatePicker(false); return; }
    if (detailEsleme) { closeDetail(); return; }
    if (opDetail || loadingOpDetail) { onCloseOpDetail(); return; }
    if (hastaneOverlay) { setHastaneOverlay(false); return; }
    if (datePicker) { setDatePicker(false); return; }
    onClose();
  }

  return (
    <Modal transparent visible={visible} animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'} onRequestClose={handleRequestClose}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}>
        <Pressable style={styles.backdrop} onPress={handleRequestClose} />

        <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.header}>
            <Pressable
              onPress={handleRequestClose}
              style={styles.headerBackBtn}
              accessibilityRole="button"
              accessibilityLabel="Geri">
              <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
            </Pressable>
            <Text style={styles.headerTitleCenter} numberOfLines={2}>
              Ameliyat-Fatura Eşlemeleri
            </Text>
            <Pressable
              onPress={onSave}
              disabled={saving}
              style={[styles.headerSaveBtn, saving && styles.headerSaveBtnDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Kaydet">
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.headerSaveBtnText}>Kaydet</Text>
              )}
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={[styles.bodyContent, { paddingBottom: 8 }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            showsVerticalScrollIndicator={false}>

            {/* Ameliyat Info Card — tappable to open full detail */}
            {ameliyat ? (
              <Pressable
                onPress={onOpenOpDetail}
                style={({ pressed }) => [styles.infoCard, pressed && { opacity: 0.75 }]}
                accessibilityRole="button"
                accessibilityLabel="Ameliyat detayını gör">
                <View style={styles.infoCardRow}>
                  <MaterialIcons name="local-hospital" size={15} color={PRIMARY} />
                  <Text style={styles.infoCardTitle} numberOfLines={1}>
                    {ameliyat.hastane}
                  </Text>
                  <MaterialIcons name="chevron-right" size={16} color={PRIMARY} />
                </View>
                <Text style={styles.infoCardSub} numberOfLines={1}>
                  {ameliyat.hastaAdi} {ameliyat.hastaSoyad}
                  {ameliyat.hastaTckn ? ` · ${ameliyat.hastaTckn}` : ''}
                </Text>
                <View style={styles.infoCardMeta}>
                  {ameliyat.belgeNo ? (
                    <View style={styles.metaPill}>
                      <Text style={styles.metaPillText}>{ameliyat.belgeNo}</Text>
                    </View>
                  ) : null}
                  {ameliyat.planlananTarih ? (
                    <View style={styles.metaPill}>
                      <MaterialIcons name="event" size={11} color={MUTED} />
                      <Text style={styles.metaPillText}>
                        {formatTrShortDate(ameliyat.planlananTarih)}
                      </Text>
                    </View>
                  ) : null}
                  <View style={[styles.metaPill, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}>
                    <MaterialIcons name="info-outline" size={11} color={PRIMARY} />
                    <Text style={[styles.metaPillText, { color: PRIMARY }]}>Detayları gör</Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => onEditAmeliyat(ameliyat.opId)}
                  style={styles.editAmeliyatBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Ameliyat detayını düzenle">
                  <MaterialIcons name="edit" size={16} color={PRIMARY} />
                  <Text style={styles.editAmeliyatBtnText}>Ameliyatı Düzenle</Text>
                  <MaterialIcons name="chevron-right" size={18} color={MUTED} />
                </Pressable>
              </Pressable>
            ) : null}

            {/* Mevcut Eşlemeler */}
            {loadingEslemeler ? (
              <View style={styles.eslemelerLoadingWrap}>
                <ActivityIndicator size="small" color={PRIMARY} />
                <Text style={styles.eslemelerLoadingText}>Eşlemeler yükleniyor...</Text>
              </View>
            ) : existingEslemeler.length > 0 ? (
              <View style={styles.eslemelerSection}>
                <View style={styles.eslemelerHeader}>
                  <View style={styles.eslemelerIconWrap}>
                    <MaterialIcons name="link" size={14} color={SUCCESS} />
                  </View>
                  <Text style={styles.eslemelerTitle}>
                    Mevcut Eşlemeler
                  </Text>
                  <View style={styles.eslemelerCountBadge}>
                    <Text style={styles.eslemelerCountText}>{existingEslemeler.length}</Text>
                  </View>
                </View>

                {existingEslemeler.map((e) => {
                  const docDate = e.InvoiceDocDate ? new Date(e.InvoiceDocDate) : null;
                  const totalAmount = e.InvoiceTotalAmount?.toLocaleString('tr-TR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });
                  const expenseAmount = e.ExpenseAmount?.toLocaleString('tr-TR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });
                  return (
                    <View key={e.Id} style={styles.eslemeRow}>
                      <Pressable
                        onPress={() => openDetail(e)}
                        disabled={deletingEsleme}
                        style={({ pressed }) => [
                          styles.eslemeRowMain,
                          pressed && styles.eslemeRowPressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Eşleme detayı">
                        <View style={styles.eslemeRowLeft}>
                          <View style={styles.eslemeDocNoRow}>
                            <MaterialIcons name="receipt" size={13} color={PRIMARY} />
                            <Text style={styles.eslemeDocNo} numberOfLines={1}>
                              {e.InvoiceDocNo}
                            </Text>
                          </View>
                          {docDate ? (
                            <Text style={styles.eslemeDate}>{formatTrShortDate(docDate)}</Text>
                          ) : null}
                        </View>
                        <View style={styles.eslemeRowRight}>
                          <View style={styles.eslemeAmountRow}>
                            <Text style={styles.eslemeAmountLabel}>Tutar</Text>
                            <Text style={styles.eslemeAmount}>{totalAmount} ₺</Text>
                          </View>
                          <View style={[styles.eslemeAmountRow, styles.eslemeExpenseRow]}>
                            <Text style={styles.eslemeExpenseLabel}>Eşleşen</Text>
                            <Text style={styles.eslemeExpense}>{expenseAmount} ₺</Text>
                          </View>
                        </View>
                        <MaterialIcons name="chevron-right" size={16} color={MUTED} />
                      </Pressable>
                      <Pressable
                        onPress={() => promptUnlinkEsleme(e)}
                        disabled={deletingEsleme}
                        style={[styles.eslemeUnlinkBtn, deletingEsleme && styles.eslemeUnlinkBtnDimmed]}
                        accessibilityRole="button"
                        accessibilityLabel="Eşlemeyi kaldır"
                        hitSlop={8}>
                        <MaterialIcons name="delete-outline" size={20} color="#DC2626" />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : null}

            {/* Fatura Seç */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Fatura Seç</Text>

              <View style={styles.field}>
                    <Text style={styles.label}>Fatura Belge No</Text>
                    <Pressable
                      onPress={() => { setInvoiceQuery(''); setInvoiceOverlay('main'); }}
                      style={[styles.selectBtn, faturaBelgeNo ? styles.selectBtnFilled : null]}
                      accessibilityRole="button">
                      <MaterialIcons name="receipt" size={16} color={faturaBelgeNo ? PRIMARY : MUTED} />
                      <Text
                        style={[styles.selectBtnText, !faturaBelgeNo && styles.selectBtnPlaceholder]}
                        numberOfLines={1}>
                        {faturaBelgeNo || 'Fatura seç veya ara...'}
                      </Text>
                      <MaterialIcons name="keyboard-arrow-down" size={20} color={MUTED} />
                    </Pressable>
                  </View>

              <View style={styles.field}>
                <Text style={styles.label}>Eşleşen Tutar</Text>
                <TextInput
                  value={eslesenTutar}
                  onChangeText={setEslesenTutar}
                  placeholder="0.00"
                  placeholderTextColor={MUTED}
                  style={styles.input}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            {/* Yeni Fatura */}
            <Pressable
              onPress={() => setNewFaturaExpanded(!newFaturaExpanded)}
              style={styles.expandHeader}
              accessibilityRole="button">
              <View style={styles.expandHeaderLeft}>
                <View style={styles.expandIcon}>
                  <MaterialIcons
                    name={newFaturaExpanded ? 'remove' : 'add'}
                    size={18}
                    color={PRIMARY}
                  />
                </View>
                <Text style={styles.expandHeaderTitle}>Yeni Fatura Oluştur</Text>
              </View>
              <MaterialIcons
                name={newFaturaExpanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
                size={20}
                color={MUTED}
              />
            </Pressable>

            {newFaturaExpanded ? (
              <View style={styles.section}>
                <View style={styles.field}>
                  <Text style={styles.label}>Belge Tarihi</Text>
                  <Pressable onPress={openDatePicker} style={styles.dateBtn} accessibilityRole="button">
                    <Text style={[styles.dateBtnText, !faturaForm.belgeTarihi && styles.datePlaceholder]}>
                      {faturaForm.belgeTarihi
                        ? formatTrShortDate(faturaForm.belgeTarihi)
                        : 'Tarih seçin'}
                    </Text>
                    <MaterialIcons name="event" size={18} color={MUTED} />
                  </Pressable>
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Belge Numarası</Text>
                  <TextInput
                    value={faturaForm.belgeNumarasi}
                    onChangeText={(v) => setFaturaForm((p) => ({ ...p, belgeNumarasi: v }))}
                    placeholder="Belge numarası"
                    placeholderTextColor={MUTED}
                    style={styles.input}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>İhale No</Text>
                  <TextInput
                    value={faturaForm.ihaleNo}
                    onChangeText={(v) => setFaturaForm((p) => ({ ...p, ihaleNo: v }))}
                    placeholder="İhale numarası"
                    placeholderTextColor={MUTED}
                    style={styles.input}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Tutar</Text>
                  <TextInput
                    value={faturaForm.tutar}
                    onChangeText={(v) => setFaturaForm((p) => ({ ...p, tutar: v }))}
                    placeholder="0.00"
                    placeholderTextColor={MUTED}
                    style={styles.input}
                    keyboardType="decimal-pad"
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Hasta Adı</Text>
                  <TextInput
                    value={faturaForm.hastaAdi}
                    onChangeText={(v) => setFaturaForm((p) => ({ ...p, hastaAdi: v }))}
                    placeholder="Hasta adı soyadı"
                    placeholderTextColor={MUTED}
                    style={styles.input}
                    autoCapitalize="words"
                    autoCorrect={false}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Hastane</Text>
                  <Pressable
                    onPress={() => {
                      setHastaneQuery('');
                      setHastaneOverlay(true);
                    }}
                    style={styles.selectBtn}
                    accessibilityRole="button">
                    <Text
                      style={[styles.selectBtnText, !faturaForm.hastane && styles.selectBtnPlaceholder]}
                      numberOfLines={1}>
                      {faturaForm.hastane ? faturaForm.hastane.name : 'Hastane seçin'}
                    </Text>
                    <MaterialIcons name="keyboard-arrow-down" size={20} color={MUTED} />
                  </Pressable>
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Açıklama</Text>
                  <TextInput
                    value={faturaForm.aciklama}
                    onChangeText={(v) => setFaturaForm((p) => ({ ...p, aciklama: v }))}
                    placeholder="Açıklama (isteğe bağlı)"
                    placeholderTextColor={MUTED}
                    style={[styles.input, styles.inputMultiline]}
                    multiline
                    numberOfLines={3}
                    autoCapitalize="sentences"
                    autoCorrect={false}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Eşleşen Miktar</Text>
                  <TextInput
                    value={faturaForm.eslesenMiktar}
                    onChangeText={(v) => setFaturaForm((p) => ({ ...p, eslesenMiktar: v }))}
                    placeholder="0.00"
                    placeholderTextColor={MUTED}
                    style={styles.input}
                    keyboardType="decimal-pad"
                  />
                </View>

                <Pressable
                  onPress={() => onCreateNewFatura(faturaForm)}
                  disabled={savingNewFatura}
                  style={[styles.createFaturaBtn, savingNewFatura && styles.createFaturaBtnDisabled]}
                  accessibilityRole="button">
                  {savingNewFatura ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <MaterialIcons name="add-circle-outline" size={18} color="#FFFFFF" />
                  )}
                  <Text style={styles.createFaturaBtnText}>
                    {savingNewFatura ? 'Kaydediliyor...' : 'Fatura Oluştur'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

          </ScrollView>

          {/* iOS date picker overlay */}
          {datePicker && Platform.OS !== 'android' ? (
            <View style={styles.dateOverlay}>
              <View style={styles.dateOverlayHeader}>
                <Pressable
                  onPress={() => setDatePicker(false)}
                  style={styles.dateOverlayBackBtn}
                  accessibilityRole="button">
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.dateOverlayTitle}>Belge Tarihi Seç</Text>
                <Pressable
                  onPress={() => setDatePicker(false)}
                  style={styles.dateConfirmBtn}
                  accessibilityRole="button">
                  <Text style={styles.dateConfirmBtnText}>Seç</Text>
                </Pressable>
              </View>
              {Platform.OS === 'web' ? (
                <View style={styles.webDateWrap}>
                  <TextInput
                    value={faturaForm.belgeTarihi ? formatIsoDateInputLocal(faturaForm.belgeTarihi) : ''}
                    onChangeText={(v) => {
                      const next = parseIsoDateInputLocal(v);
                      if (next) setFaturaForm((p) => ({ ...p, belgeTarihi: next }));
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
                    value={faturaForm.belgeTarihi ?? new Date()}
                    mode="date"
                    display="spinner"
                    style={{ width: 320 }}
                    onChange={(_e, selected) => {
                      if (selected) setFaturaForm((p) => ({ ...p, belgeTarihi: selected }));
                    }}
                  />
                </View>
              )}
            </View>
          ) : null}

          {/* Hastane select overlay */}
          {hastaneOverlay ? (
            <View style={styles.overlayPanel}>
              <View style={styles.overlayHeader}>
                <Pressable
                  onPress={() => setHastaneOverlay(false)}
                  style={styles.overlayBackBtn}
                  accessibilityRole="button">
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.overlayTitle}>Hastane Seç</Text>
                <View style={{ width: 36 }} />
              </View>

              <View style={styles.overlaySearch}>
                <MaterialIcons name="search" size={18} color={MUTED} />
                <TextInput
                  value={hastaneQuery}
                  onChangeText={setHastaneQuery}
                  placeholder="Hastane ara..."
                  placeholderTextColor={MUTED}
                  style={styles.overlaySearchInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus
                />
                {hastaneQuery.length > 0 ? (
                  <Pressable onPress={() => setHastaneQuery('')} accessibilityRole="button">
                    <MaterialIcons name="backspace" size={16} color={MUTED} />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.overlayList}
                keyboardShouldPersistTaps="handled">
                {hastanePrefetching ? (
                  <View style={styles.loadingWrap}>
                    <ActivityIndicator color={PRIMARY} />
                    <Text style={styles.loadingText}>Yükleniyor...</Text>
                  </View>
                ) : hastaneError ? (
                  <View style={styles.emptyWrap}>
                    <Text style={styles.emptyTitle}>Hata</Text>
                    <Text style={styles.emptySub}>{hastaneError}</Text>
                  </View>
                ) : filteredHastane.length === 0 ? (
                  <View style={styles.emptyWrap}>
                    <MaterialIcons name="search-off" size={32} color={BORDER} />
                    <Text style={styles.emptySub}>Sonuç bulunamadı</Text>
                  </View>
                ) : (
                  filteredHastane.map((h) => {
                    const selected = faturaForm.hastane?.id === h.Id;
                    const name = h.Name ?? h.ShortName ?? `#${h.Id}`;
                    return (
                      <Pressable
                        key={h.Id}
                        onPress={() => {
                          setFaturaForm((p) => ({
                            ...p,
                            hastane: { id: h.Id, name },
                          }));
                          setHastaneOverlay(false);
                        }}
                        style={[styles.overlayRow, selected && styles.overlayRowSelected]}>
                        <View style={[styles.overlayAvatar, selected && styles.overlayAvatarSelected]}>
                          <Text style={[styles.overlayAvatarText, selected && styles.overlayAvatarTextSelected]}>
                            {name.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.overlayRowTitle, selected && styles.overlayRowTitleSelected]}>
                            {name}
                          </Text>
                          {h.Code ? (
                            <Text style={styles.overlayRowSub}>{h.Code}</Text>
                          ) : null}
                        </View>
                        <View style={[styles.overlayCheck, selected && styles.overlayCheckSelected]}>
                          {selected ? <MaterialIcons name="check" size={14} color="#FFFFFF" /> : null}
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </View>
          ) : null}

          {/* Eşleme Detail Overlay */}
          {detailEsleme ? (
            <View style={styles.overlayPanel}>
              {/* Detail Header */}
              <View style={styles.detailHeader}>
                <Pressable onPress={closeDetail} style={styles.overlayBackBtn} accessibilityRole="button">
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.overlayTitle}>Eşleme Detayı</Text>
                <View style={styles.detailHeaderActions}>
                  <Pressable
                    onPress={handleDeleteDetail}
                    disabled={deletingEsleme || savingDetail}
                    style={[styles.headerBtn, styles.headerBtnDanger]}
                    accessibilityRole="button"
                    accessibilityLabel="Sil">
                    {deletingEsleme ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <MaterialIcons name="delete-outline" size={18} color="#FFFFFF" />
                    )}
                  </Pressable>
                  <Pressable
                    onPress={handleSaveDetail}
                    disabled={savingDetail || deletingEsleme}
                    style={[styles.headerBtn, styles.headerBtnPrimary]}
                    accessibilityRole="button"
                    accessibilityLabel="Kaydet">
                    {savingDetail ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <MaterialIcons name="save" size={18} color="#FFFFFF" />
                    )}
                  </Pressable>
                </View>
              </View>

              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.detailContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                showsVerticalScrollIndicator={false}>

                {/* Eşleme Bilgileri */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Eşleme Bilgileri</Text>

                  <View style={styles.field}>
                    <Text style={styles.label}>Fatura Belge No</Text>
                    <Pressable
                      onPress={() => { setInvoiceQuery(''); setInvoiceOverlay('detail'); }}
                      style={[styles.selectBtn, detailForm.faturaBelgeNo ? styles.selectBtnFilled : null]}
                      accessibilityRole="button">
                      <MaterialIcons name="receipt" size={16} color={detailForm.faturaBelgeNo ? PRIMARY : MUTED} />
                      <Text
                        style={[styles.selectBtnText, !detailForm.faturaBelgeNo && styles.selectBtnPlaceholder]}
                        numberOfLines={1}>
                        {detailForm.faturaBelgeNo || 'Fatura seç veya ara...'}
                      </Text>
                      <MaterialIcons name="keyboard-arrow-down" size={20} color={MUTED} />
                    </Pressable>
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>Eşleşen Tutar</Text>
                    <TextInput
                      value={detailForm.eslesenTutar}
                      onChangeText={(v) => setDetailForm((p) => ({ ...p, eslesenTutar: v }))}
                      placeholder="0.00"
                      placeholderTextColor={MUTED}
                      style={styles.input}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>

                {/* Fatura Detayı - fully editable */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Fatura Detayı</Text>

                  <View style={styles.field}>
                    <Text style={styles.label}>Belge Tarihi</Text>
                    <Pressable onPress={openDetailDatePicker} style={styles.dateBtn} accessibilityRole="button">
                      <Text style={[styles.dateBtnText, !detailForm.belgeTarihi && styles.datePlaceholder]}>
                        {detailForm.belgeTarihi ? formatTrShortDate(detailForm.belgeTarihi) : 'Tarih seçin'}
                      </Text>
                      <MaterialIcons name="event" size={18} color={MUTED} />
                    </Pressable>
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>Belge Numarası</Text>
                    <TextInput
                      value={detailForm.belgeNumarasi}
                      onChangeText={(v) => setDetailForm((p) => ({ ...p, belgeNumarasi: v }))}
                      placeholder="Belge numarası"
                      placeholderTextColor={MUTED}
                      style={styles.input}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>İhale No</Text>
                    <TextInput
                      value={detailForm.ihaleNo}
                      onChangeText={(v) => setDetailForm((p) => ({ ...p, ihaleNo: v }))}
                      placeholder="İhale numarası"
                      placeholderTextColor={MUTED}
                      style={styles.input}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>Tutar</Text>
                    <TextInput
                      value={detailForm.tutar}
                      onChangeText={(v) => setDetailForm((p) => ({ ...p, tutar: v }))}
                      placeholder="0.00"
                      placeholderTextColor={MUTED}
                      style={styles.input}
                      keyboardType="decimal-pad"
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>Hasta Adı</Text>
                    <TextInput
                      value={detailForm.hastaAdi}
                      onChangeText={(v) => setDetailForm((p) => ({ ...p, hastaAdi: v }))}
                      placeholder="Hasta adı soyadı"
                      placeholderTextColor={MUTED}
                      style={styles.input}
                      autoCapitalize="words"
                      autoCorrect={false}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>Hastane</Text>
                    <Pressable
                      onPress={() => { setDetailHastaneQuery(''); setDetailHastaneOverlay(true); }}
                      style={styles.selectBtn}
                      accessibilityRole="button">
                      <Text style={[styles.selectBtnText, !detailForm.hastane && styles.selectBtnPlaceholder]} numberOfLines={1}>
                        {detailForm.hastane ? detailForm.hastane.name : 'Hastane seçin'}
                      </Text>
                      <MaterialIcons name="keyboard-arrow-down" size={20} color={MUTED} />
                    </Pressable>
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>Açıklama</Text>
                    <TextInput
                      value={detailForm.aciklama}
                      onChangeText={(v) => setDetailForm((p) => ({ ...p, aciklama: v }))}
                      placeholder="Açıklama (isteğe bağlı)"
                      placeholderTextColor={MUTED}
                      style={[styles.input, styles.inputMultiline]}
                      multiline
                      numberOfLines={3}
                      autoCapitalize="sentences"
                      autoCorrect={false}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>Eşleşen Miktar</Text>
                    <TextInput
                      value={detailForm.eslesenMiktar}
                      onChangeText={(v) => setDetailForm((p) => ({ ...p, eslesenMiktar: v }))}
                      placeholder="0.00"
                      placeholderTextColor={MUTED}
                      style={styles.input}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>

                {/* Meta */}
                {(detailEsleme.CreatedBy || detailEsleme.CreatedAt) ? (
                  <View style={styles.detailMeta}>
                    {detailEsleme.CreatedBy ? (
                      <Text style={styles.detailMetaText}>Oluşturan: {detailEsleme.CreatedBy}</Text>
                    ) : null}
                    {detailEsleme.CreatedAt ? (
                      <Text style={styles.detailMetaText}>
                        Tarih: {formatTrShortDate(new Date(detailEsleme.CreatedAt))}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </ScrollView>

              {/* Detail date picker overlay */}
              {detailDatePicker && Platform.OS !== 'android' ? (
                <View style={styles.dateOverlay}>
                  <View style={styles.dateOverlayHeader}>
                    <Pressable onPress={() => setDetailDatePicker(false)} style={styles.dateOverlayBackBtn} accessibilityRole="button">
                      <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                    </Pressable>
                    <Text style={styles.dateOverlayTitle}>Belge Tarihi Seç</Text>
                    <Pressable onPress={() => setDetailDatePicker(false)} style={styles.dateConfirmBtn} accessibilityRole="button">
                      <Text style={styles.dateConfirmBtnText}>Seç</Text>
                    </Pressable>
                  </View>
                  {Platform.OS === 'web' ? (
                    <View style={styles.webDateWrap}>
                      <TextInput
                        value={detailForm.belgeTarihi ? formatIsoDateInputLocal(detailForm.belgeTarihi) : ''}
                        onChangeText={(v) => {
                          const next = parseIsoDateInputLocal(v);
                          if (next) setDetailForm((p) => ({ ...p, belgeTarihi: next }));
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
                        value={detailForm.belgeTarihi ?? new Date()}
                        mode="date"
                        display="spinner"
                        style={{ width: 320 }}
                        onChange={(_e, selected) => {
                          if (selected) setDetailForm((p) => ({ ...p, belgeTarihi: selected }));
                        }}
                      />
                    </View>
                  )}
                </View>
              ) : null}

              {/* Detail hastane overlay */}
              {detailHastaneOverlay ? (
                <View style={styles.overlayPanel}>
                  <View style={styles.overlayHeader}>
                    <Pressable onPress={() => setDetailHastaneOverlay(false)} style={styles.overlayBackBtn} accessibilityRole="button">
                      <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                    </Pressable>
                    <Text style={styles.overlayTitle}>Hastane Seç</Text>
                    <View style={{ width: 36 }} />
                  </View>
                  <View style={styles.overlaySearch}>
                    <MaterialIcons name="search" size={18} color={MUTED} />
                    <TextInput
                      value={detailHastaneQuery}
                      onChangeText={setDetailHastaneQuery}
                      placeholder="Hastane ara..."
                      placeholderTextColor={MUTED}
                      style={styles.overlaySearchInput}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoFocus
                    />
                    {detailHastaneQuery.length > 0 ? (
                      <Pressable onPress={() => setDetailHastaneQuery('')} accessibilityRole="button">
                        <MaterialIcons name="backspace" size={16} color={MUTED} />
                      </Pressable>
                    ) : null}
                  </View>
                  <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.overlayList} keyboardShouldPersistTaps="handled">
                    {filteredDetailHastane.length === 0 ? (
                      <View style={styles.emptyWrap}>
                        <MaterialIcons name="search-off" size={32} color={BORDER} />
                        <Text style={styles.emptySub}>Sonuç bulunamadı</Text>
                      </View>
                    ) : (
                      filteredDetailHastane.map((h) => {
                        const selected = detailForm.hastane?.id === h.Id;
                        const name = h.Name ?? h.ShortName ?? `#${h.Id}`;
                        return (
                          <Pressable
                            key={h.Id}
                            onPress={() => {
                              setDetailForm((p) => ({ ...p, hastane: { id: h.Id, name } }));
                              setDetailHastaneOverlay(false);
                            }}
                            style={[styles.overlayRow, selected && styles.overlayRowSelected]}>
                            <View style={[styles.overlayAvatar, selected && styles.overlayAvatarSelected]}>
                              <Text style={[styles.overlayAvatarText, selected && styles.overlayAvatarTextSelected]}>
                                {name.charAt(0).toUpperCase()}
                              </Text>
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.overlayRowTitle, selected && styles.overlayRowTitleSelected]}>{name}</Text>
                              {h.Code ? <Text style={styles.overlayRowSub}>{h.Code}</Text> : null}
                            </View>
                            <View style={[styles.overlayCheck, selected && styles.overlayCheckSelected]}>
                              {selected ? <MaterialIcons name="check" size={14} color="#FFFFFF" /> : null}
                            </View>
                          </Pressable>
                        );
                      })
                    )}
                  </ScrollView>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Ameliyat Detail Overlay — read-only */}
          <AmeliyatDetailOverlay
            visible={!!(opDetail || loadingOpDetail)}
            detail={opDetail}
            loading={loadingOpDetail}
            onClose={onCloseOpDetail}
          />

          {/* Invoice Picker Overlay — rendered last so it appears above all other overlays */}
          {invoiceOverlay ? (
            <View style={styles.invoiceOverlayPanel}>
              <View style={styles.overlayHeader}>
                <Pressable
                  onPress={() => setInvoiceOverlay(null)}
                  style={styles.overlayBackBtn}
                  accessibilityRole="button">
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.overlayTitle}>Fatura Seç</Text>
                <View style={{ width: 36 }} />
              </View>

              <View style={styles.overlaySearch}>
                <MaterialIcons name="search" size={18} color={MUTED} />
                <TextInput
                  value={invoiceQuery}
                  onChangeText={setInvoiceQuery}
                  placeholder="Belge no, hasta, hastane..."
                  placeholderTextColor={MUTED}
                  style={styles.overlaySearchInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus
                />
                {invoiceQuery.length > 0 ? (
                  <Pressable onPress={() => setInvoiceQuery('')} accessibilityRole="button">
                    <MaterialIcons name="backspace" size={16} color={MUTED} />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.overlayList}
                keyboardShouldPersistTaps="handled">
                {loadingInvoices ? (
                  <View style={styles.loadingWrap}>
                    <ActivityIndicator color={PRIMARY} />
                    <Text style={styles.loadingText}>Yükleniyor...</Text>
                  </View>
                ) : invoiceError ? (
                  <View style={styles.emptyWrap}>
                    <Text style={styles.emptyTitle}>Hata</Text>
                    <Text style={styles.emptySub}>{invoiceError}</Text>
                  </View>
                ) : filteredInvoices.length === 0 ? (
                  <View style={styles.emptyWrap}>
                    <MaterialIcons name="search-off" size={32} color={BORDER} />
                    <Text style={styles.emptySub}>Sonuç bulunamadı</Text>
                  </View>
                ) : (
                  filteredInvoices.map((inv) => {
                    const isMain = invoiceOverlay === 'main';
                    const selected = isMain
                      ? faturaBelgeNo === inv.DocNo
                      : detailForm.faturaBelgeNo === inv.DocNo;
                    const docDate = inv.DocDate ? new Date(inv.DocDate) : null;
                    return (
                      <Pressable
                        key={inv.Id}
                        onPress={() => {
                          if (isMain) applyInvoiceToMainForm(inv);
                          else applyInvoiceToDetailForm(inv);
                          setInvoiceOverlay(null);
                        }}
                        style={[styles.invoiceRow, selected && styles.overlayRowSelected]}>
                        <View style={styles.invoiceRowMain}>
                          <View style={styles.invoiceDocNoRow}>
                            <MaterialIcons name="receipt" size={14} color={selected ? PRIMARY : MUTED} />
                            <Text style={[styles.invoiceDocNo, selected && styles.invoiceDocNoSelected]}>
                              {inv.DocNo}
                            </Text>
                            {selected ? (
                              <View style={styles.invoiceSelectedBadge}>
                                <MaterialIcons name="check" size={11} color="#FFFFFF" />
                              </View>
                            ) : null}
                          </View>
                          <View style={styles.invoiceMeta}>
                            {inv.HospitalName ? (
                              <View style={styles.invoiceMetaItem}>
                                <MaterialIcons name="local-hospital" size={11} color={MUTED} />
                                <Text style={styles.invoiceMetaText} numberOfLines={1}>{inv.HospitalName}</Text>
                              </View>
                            ) : null}
                            {inv.PatientName ? (
                              <View style={styles.invoiceMetaItem}>
                                <MaterialIcons name="person" size={11} color={MUTED} />
                                <Text style={styles.invoiceMetaText} numberOfLines={1}>{inv.PatientName}</Text>
                              </View>
                            ) : null}
                            {docDate ? (
                              <Text style={styles.invoiceMetaDate}>{formatTrShortDate(docDate)}</Text>
                            ) : null}
                          </View>
                        </View>
                        <View style={styles.invoiceRowRight}>
                          {inv.TotalAmount != null ? (
                            <Text style={styles.invoiceAmount}>
                              {inv.TotalAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺
                            </Text>
                          ) : null}
                          {inv.TenderNo ? (
                            <Text style={styles.invoiceTenderNo}>{inv.TenderNo}</Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </View>
          ) : null}
        </View>
        {/* Toast inside Modal so it's visible above the modal on iOS */}
        <Toast config={toastConfig} topOffset={toastTopOffset} />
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
    paddingHorizontal: 0,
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
  // Header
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
  headerSaveBtn: {
    minWidth: 72,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSaveBtnDisabled: { opacity: 0.55 },
  headerSaveBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnPrimary: { backgroundColor: PRIMARY },
  // Body
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: 16, paddingTop: 16, gap: 14 },
  // Info card
  infoCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
    padding: 14,
    gap: 4,
  },
  infoCardRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoCardTitle: { color: TEXT, fontSize: 15, fontWeight: '900', flex: 1 },
  infoCardSub: { color: MUTED, fontSize: 12, fontWeight: '600', paddingLeft: 21 },
  infoCardMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, paddingLeft: 21 },
  editAmeliyatBtn: {
    marginTop: 10,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editAmeliyatBtnText: { flex: 1, color: PRIMARY, fontSize: 13, fontWeight: '900' },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: BORDER,
  },
  metaPillText: { color: TEXT, fontSize: 11, fontWeight: '700' },
  // Section
  section: {
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#FAFBFC',
    padding: 14,
  },
  sectionTitle: { color: TEXT, fontSize: 13, fontWeight: '900' },
  // Field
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
  inputFlex: { flex: 1 },
  inputMultiline: { minHeight: 80, textAlignVertical: 'top' },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  inputIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Date
  dateBtn: {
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
  },
  dateBtnText: { color: TEXT, fontSize: 14, fontWeight: '600' },
  datePlaceholder: { color: MUTED, fontWeight: '600' },
  // Select button
  selectBtn: {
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
    gap: 8,
  },
  selectBtnText: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '600' },
  selectBtnPlaceholder: { color: MUTED, fontWeight: '600' },
  // Expand header
  expandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  expandHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  expandIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandHeaderTitle: { color: TEXT, fontSize: 14, fontWeight: '900' },
  // Date overlay
  dateOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: CARD,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: BORDER,
    zIndex: 20,
    paddingBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 10,
  },
  dateOverlayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  dateOverlayBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateOverlayTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  dateConfirmBtn: { paddingVertical: 4, paddingHorizontal: 6 },
  dateConfirmBtnText: { color: PRIMARY, fontSize: 14, fontWeight: '900' },
  webDateWrap: { padding: 16, gap: 8 },
  webDateHint: { color: MUTED, fontSize: 12, fontWeight: '800' },
  // Overlay panel (hastane select, detail)
  overlayPanel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F5F7FB',
    zIndex: 20,
    elevation: 20,
    borderRadius: 20,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  // Invoice picker — always above all other overlays
  invoiceOverlayPanel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F5F7FB',
    zIndex: 30,
    elevation: 30,
    borderRadius: 20,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  overlayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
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
  overlaySearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 10,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
  },
  overlaySearchInput: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '600', paddingVertical: 0 },
  overlayList: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  overlayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
  },
  overlayRowSelected: { backgroundColor: '#EEF2FF', borderColor: PRIMARY },
  overlayAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayAvatarSelected: { backgroundColor: '#C7D2FE' },
  overlayAvatarText: { color: MUTED, fontSize: 15, fontWeight: '900' },
  overlayAvatarTextSelected: { color: PRIMARY },
  overlayRowTitle: { color: TEXT, fontSize: 14, fontWeight: '700' },
  overlayRowTitleSelected: { color: PRIMARY, fontWeight: '900' },
  overlayRowSub: { color: MUTED, fontSize: 12, marginTop: 2, fontWeight: '600' },
  overlayCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayCheckSelected: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  // Loading / empty states
  loadingWrap: { paddingVertical: 24, alignItems: 'center', gap: 8 },
  loadingText: { color: MUTED, fontSize: 12, fontWeight: '800' },
  emptyWrap: { paddingTop: 24, alignItems: 'center', gap: 8 },
  emptyTitle: { color: TEXT, fontSize: 16, fontWeight: '900' },
  emptySub: { color: MUTED, fontSize: 13, textAlign: 'center' },
  // Mevcut eşlemeler
  eslemelerLoadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: BORDER,
  },
  eslemelerLoadingText: { color: MUTED, fontSize: 13, fontWeight: '700' },
  eslemelerSection: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: SUCCESS_BORDER,
    backgroundColor: SUCCESS_BG,
    overflow: 'hidden',
  },
  eslemelerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: SUCCESS_BORDER,
  },
  eslemelerIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eslemelerTitle: { color: SUCCESS, fontSize: 13, fontWeight: '900', flex: 1 },
  eslemelerCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: SUCCESS,
  },
  eslemelerCountText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  eslemeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: SUCCESS_BORDER,
  },
  eslemeRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingLeft: 14,
    paddingVertical: 12,
    paddingRight: 4,
    minWidth: 0,
  },
  eslemeUnlinkBtn: {
    width: 44,
    height: 44,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  eslemeUnlinkBtnDimmed: { opacity: 0.45 },
  eslemeRowLeft: { flex: 1, gap: 4 },
  eslemeDocNoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  eslemeDocNo: { color: TEXT, fontSize: 13, fontWeight: '800', flex: 1 },
  eslemeDate: { color: MUTED, fontSize: 11, fontWeight: '600' },
  eslemeRowRight: { alignItems: 'flex-end', gap: 4 },
  eslemeAmountRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  eslemeExpenseRow: { marginTop: 2 },
  eslemeAmountLabel: { color: MUTED, fontSize: 10, fontWeight: '700' },
  eslemeAmount: { color: TEXT, fontSize: 13, fontWeight: '800' },
  eslemeExpenseLabel: { color: SUCCESS, fontSize: 10, fontWeight: '700' },
  eslemeExpense: { color: SUCCESS, fontSize: 13, fontWeight: '900' },
  eslemeRowPressed: { opacity: 0.7 },
  selectBtnFilled: { borderColor: PRIMARY, backgroundColor: '#F8FAFF' },
  // Invoice picker rows
  invoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
  },
  invoiceRowMain: { flex: 1, gap: 6 },
  invoiceDocNoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  invoiceDocNo: { color: TEXT, fontSize: 14, fontWeight: '800', flex: 1 },
  invoiceDocNoSelected: { color: PRIMARY },
  invoiceSelectedBadge: {
    width: 18, height: 18, borderRadius: 9,
    backgroundColor: PRIMARY, alignItems: 'center', justifyContent: 'center',
  },
  invoiceMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 20 },
  invoiceMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  invoiceMetaText: { color: MUTED, fontSize: 11, fontWeight: '600', maxWidth: 140 },
  invoiceMetaDate: { color: MUTED, fontSize: 11, fontWeight: '600' },
  invoiceRowRight: { alignItems: 'flex-end', gap: 3, flexShrink: 0 },
  invoiceAmount: { color: TEXT, fontSize: 13, fontWeight: '900' },
  invoiceTenderNo: { color: MUTED, fontSize: 10, fontWeight: '700' },
  // Detail overlay
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: CARD,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  detailHeaderActions: { flexDirection: 'row', gap: 8 },
  headerBtnDanger: { backgroundColor: '#EF4444' },
  detailContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32, gap: 14 },
  detailInfoCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
    padding: 14,
    gap: 6,
  },
  detailInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailInfoLabel: { color: MUTED, fontSize: 11, fontWeight: '800' },
  detailInfoValue: { color: TEXT, fontSize: 16, fontWeight: '900', paddingLeft: 20 },
  detailSection: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#FAFBFC',
    padding: 14,
    gap: 12,
  },
  detailSectionTitle: { color: TEXT, fontSize: 13, fontWeight: '900' },
  detailKvGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  detailKv: { width: '47%' },
  detailK: { color: MUTED, fontSize: 11, fontWeight: '800' },
  detailV: { color: TEXT, fontSize: 13, marginTop: 3, fontWeight: '700' },
  detailMeta: { gap: 4, paddingHorizontal: 4 },
  detailMetaText: { color: MUTED, fontSize: 11, fontWeight: '600' },
  // New fatura create button
  createFaturaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: PRIMARY,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    marginTop: 4,
  },
  createFaturaBtnDisabled: { opacity: 0.6 },
  createFaturaBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
