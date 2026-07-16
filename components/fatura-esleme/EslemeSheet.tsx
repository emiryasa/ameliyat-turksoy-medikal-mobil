import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { formatTrShortDate } from '@/components/ameliyat-operasyon/utils';
import { apiPostJson, UnauthorizedError } from '@/utils/api';
import { toastConfig, toastTopOffset } from '@/utils/toast';
import {
  BORDER, CARD, invoiceBadgePalette, MUTED, PRIMARY,
  SUCCESS, SUCCESS_BG, SUCCESS_BORDER, TEXT,
} from './constants';
import type { AmeliyatPickerRow, EslemeOpRow, FaturaRow } from './types';

type Props = {
  visible: boolean;
  onClose: () => void;
  fatura: FaturaRow | null;
  eslemeler: EslemeOpRow[];
  loadingEslemeler: boolean;
  savingNewEsleme: boolean;
  savingEslemeDetail: boolean;
  deletingEsleme: boolean;
  onSaveNew: (opId: number, opDocNo: string, expenseAmount: number) => Promise<void>;
  onUpdate: (eslemeId: number, row: EslemeOpRow, expenseAmount: number) => Promise<void>;
  onDelete: (eslemeId: number) => Promise<void>;
  onEditFatura: (fatura: FaturaRow) => void;
};

type MedOpApiResponse = {
  Result?: {
    Data?: Array<{
      Id?: number;
      DocNo?: string;
      PatientFirstName?: string;
      PatientLastName?: string;
      HospitalName?: string;
      StartDate?: string;
      Status?: number;
    }>;
  };
  Succeded?: boolean;
};

function mapOpRow(it: NonNullable<NonNullable<MedOpApiResponse['Result']>['Data']>[number]): AmeliyatPickerRow {
  return {
    id: it.Id ?? 0,
    docNo: it.DocNo ?? '',
    patientFirstName: it.PatientFirstName ?? '',
    patientLastName: it.PatientLastName ?? '',
    hospitalName: it.HospitalName ?? '',
    startDate: it.StartDate ? new Date(it.StartDate) : null,
    statusCode: it.Status ?? null,
  };
}

function formatAmount(v: number | null | undefined) {
  if (v == null) return '—';
  return v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
}

function escapeCSharp(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function buildContainsOp(needle: string): string {
  const n = escapeCSharp(needle.trim().toLowerCase().replace(/ı/g, 'i').replace(/İ/g, 'i'));
  return `(x?.DocNo != null && x.DocNo.ToLower().Contains("${n}") || ` +
    `x?.PatientFirstName != null && x.PatientFirstName.ToLower().Replace("ı","i").Contains("${n}") || ` +
    `x?.PatientLastName != null && x.PatientLastName.ToLower().Replace("ı","i").Contains("${n}"))`;
}

export function EslemeSheet({
  visible, onClose,
  fatura, eslemeler, loadingEslemeler,
  savingNewEsleme, savingEslemeDetail, deletingEsleme,
  onSaveNew, onUpdate, onDelete, onEditFatura,
}: Props) {
  const insets = useSafeAreaInsets();

  // Detail edit overlay
  const [detailRow, setDetailRow] = useState<EslemeOpRow | null>(null);
  const [detailAmount, setDetailAmount] = useState('');

  // New esleme overlay
  const [newOpen, setNewOpen] = useState(false);
  const [newAmount, setNewAmount] = useState('');
  const [selectedOp, setSelectedOp] = useState<AmeliyatPickerRow | null>(null);

  // Op search overlay
  const [opSearchOpen, setOpSearchOpen] = useState(false);
  const [opSearch, setOpSearch] = useState('');
  const [opResults, setOpResults] = useState<AmeliyatPickerRow[]>([]);
  const [loadingOps, setLoadingOps] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const p = invoiceBadgePalette(fatura?.status);

  const searchOps = useCallback(async (q: string) => {
    setLoadingOps(true);
    try {
      const statusExpr = 'x.Status==20';
      const filterValue = q.trim()
        ? `${statusExpr} && (${buildContainsOp(q)})`
        : statusExpr;
      const resp = await apiPostJson<MedOpApiResponse>('/api/Data/MedOp', {
        Format: null,
        Filter: [{ Operator: 'dynamic' as const, Property: 'x', Value: filterValue }],
        Sort: null,
        Page: { Size: 1000000, TotalCount: -1, PageCount: -1, Number: 1 },
      });
      setOpResults((resp?.Result?.Data ?? []).map(mapOpRow));
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
    } finally {
      setLoadingOps(false);
    }
  }, []);

  function onOpSearchChange(q: string) {
    setOpSearch(q);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => searchOps(q), 400);
  }

  function openOpSearch() {
    setOpSearch('');
    setOpResults([]);
    setOpSearchOpen(true);
    setTimeout(() => searchOps(''), 100);
  }

  function openDetail(row: EslemeOpRow) {
    setDetailRow(row);
    setDetailAmount(row.ExpenseAmount != null ? String(row.ExpenseAmount) : '');
  }

  function closeDetail() {
    setDetailRow(null);
    setDetailAmount('');
  }

  function openNew() {
    setSelectedOp(null);
    setNewAmount('');
    setNewOpen(true);
  }

  function closeNew() {
    setNewOpen(false);
    setSelectedOp(null);
    setNewAmount('');
  }

  function handleMainClose() {
    if (opSearchOpen) { setOpSearchOpen(false); return; }
    if (newOpen) { closeNew(); return; }
    if (detailRow) { closeDetail(); return; }
    onClose();
  }

  async function handleSaveNew() {
    if (!selectedOp) return;
    const amount = parseFloat(newAmount.replace(',', '.'));
    if (!Number.isFinite(amount) || amount <= 0) return;
    try {
      await onSaveNew(selectedOp.id, selectedOp.docNo, amount);
      closeNew();
    } catch {
      // toast shown by parent
    }
  }

  async function handleUpdate() {
    if (!detailRow) return;
    const amount = parseFloat(detailAmount.replace(',', '.'));
    if (!Number.isFinite(amount) || amount < 0) return;
    try {
      await onUpdate(detailRow.Id, detailRow, amount);
      closeDetail();
    } catch {
      // toast shown by parent
    }
  }

  function handleDelete() {
    if (!detailRow) return;
    Alert.alert(
      'Eşlemeyi Sil',
      `"${detailRow.OpDocNo || `Op #${detailRow.OpId}`}" ameliyat eşlemesi silinecek. Emin misiniz?`,
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            try {
              await onDelete(detailRow.Id);
              closeDetail();
            } catch {
              // toast shown by parent
            }
          },
        },
      ]
    );
  }

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'}
      onRequestClose={handleMainClose}>
      <Pressable style={styles.backdrop} onPress={handleMainClose} />
      <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
        <View style={styles.handle} />

        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={handleMainClose}
            style={styles.headerBackBtn}
            accessibilityRole="button"
            accessibilityLabel="Geri">
            <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
          </Pressable>
          <Text style={styles.headerTitleCenter} numberOfLines={1}>
            {fatura?.docNo || 'Fatura Detayı'}
          </Text>
          <Pressable onPress={openNew} style={styles.addBtn} accessibilityRole="button">
            <MaterialIcons name="add" size={18} color={PRIMARY} />
            <Text style={styles.addBtnText}>Eşle</Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">

          {/* Fatura Info Card */}
          {fatura ? (
            <View style={styles.faturaCard}>
              <View style={styles.faturaCardRow}>
                <MaterialIcons name="receipt" size={15} color={PRIMARY} />
                <Text style={styles.faturaCardTitle} numberOfLines={1}>{fatura.docNo}</Text>
                <View style={[styles.statusBadge, { backgroundColor: p.bg, borderColor: p.border }]}>
                  <Text style={[styles.statusBadgeText, { color: p.text }]}>{fatura.statusLabel}</Text>
                </View>
              </View>
              {fatura.patientName ? (
                <Text style={styles.faturaCardSub}>{fatura.patientName}</Text>
              ) : null}
              <View style={styles.faturaCardMeta}>
                {fatura.docDate ? (
                  <View style={styles.metaPill}>
                    <MaterialIcons name="event" size={11} color={MUTED} />
                    <Text style={styles.metaPillText}>{formatTrShortDate(fatura.docDate)}</Text>
                  </View>
                ) : null}
                {fatura.hospitalName ? (
                  <View style={styles.metaPill}>
                    <MaterialIcons name="local-hospital" size={11} color={MUTED} />
                    <Text style={styles.metaPillText} numberOfLines={1}>{fatura.hospitalName}</Text>
                  </View>
                ) : null}
                {fatura.totalAmount != null ? (
                  <View style={styles.metaPill}>
                    <MaterialIcons name="payments" size={11} color={MUTED} />
                    <Text style={styles.metaPillText}>{formatAmount(fatura.totalAmount)}</Text>
                  </View>
                ) : null}
              </View>
              {fatura.note ? (
                <Text style={styles.faturaNote} numberOfLines={2}>{fatura.note}</Text>
              ) : null}
              <Pressable
                onPress={() => onEditFatura(fatura)}
                style={({ pressed }) => [styles.faturaEditBtn, pressed && { opacity: 0.75 }]}
                accessibilityRole="button"
                accessibilityLabel="Fatura detaylarını düzenle">
                <MaterialIcons name="edit" size={16} color={PRIMARY} />
                <Text style={styles.faturaEditBtnText}>Fatura Detaylarını Düzenle</Text>
                <MaterialIcons name="chevron-right" size={18} color={MUTED} />
              </Pressable>
            </View>
          ) : null}

          {/* Eşlenen Ameliyatlar */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconWrap}>
                <MaterialIcons name="medical-services" size={14} color={PRIMARY} />
              </View>
              <Text style={styles.sectionTitle}>Eşlenen Ameliyatlar</Text>
              {eslemeler.length > 0 ? (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{eslemeler.length}</Text>
                </View>
              ) : null}
            </View>

            {loadingEslemeler ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator size="small" color={PRIMARY} />
                <Text style={styles.loadingText}>Eşlemeler yükleniyor...</Text>
              </View>
            ) : eslemeler.length === 0 ? (
              <View style={styles.emptyWrap}>
                <MaterialIcons name="link-off" size={32} color={BORDER} />
                <Text style={styles.emptyTitle}>Eşleme Yok</Text>
                <Text style={styles.emptySub}>Bu faturaya henüz ameliyat eşlenmemiş.</Text>
              </View>
            ) : (
              eslemeler.map((row, index) => {
                const startDate = row.OpStartDate ? new Date(row.OpStartDate) : null;
                const isLast = index === eslemeler.length - 1;
                const patientName = `${row.OpPatientFirstName ?? ''} ${row.OpPatientLastName ?? ''}`.trim();
                return (
                  <Pressable
                    key={row.Id}
                    onPress={() => openDetail(row)}
                    style={({ pressed }) => [
                      styles.eslemeCard,
                      !isLast && styles.eslemeCardGap,
                      pressed && styles.eslemeCardPressed,
                    ]}>
                    <View style={styles.eslemeCardTop}>
                      <View style={styles.eslemeIconWrap}>
                        <MaterialIcons name="medical-services" size={16} color={PRIMARY} />
                      </View>
                      <View style={styles.eslemeLeft}>
                        <Text style={styles.eslemeDocNo} numberOfLines={1}>
                          {row.OpDocNo || `Ameliyat #${row.OpId}`}
                        </Text>
                        {patientName ? (
                          <Text style={styles.eslemePatient} numberOfLines={1}>{patientName}</Text>
                        ) : null}
                        {row.OpHospitalName ? (
                          <Text style={styles.eslemeHospital} numberOfLines={1}>{row.OpHospitalName}</Text>
                        ) : null}
                      </View>
                      <MaterialIcons name="chevron-right" size={18} color={MUTED} />
                    </View>

                    <View style={styles.eslemeCardMeta}>
                      {startDate ? (
                        <View style={styles.eslemeMetaPill}>
                          <MaterialIcons name="event" size={11} color={MUTED} />
                          <Text style={styles.eslemeMetaText}>{formatTrShortDate(startDate)}</Text>
                        </View>
                      ) : null}
                      {row.ExpenseAmount != null ? (
                        <View style={[styles.eslemeMetaPill, styles.eslemeAmountPill]}>
                          <Text style={styles.eslemeAmountLabel}>Eşleşen</Text>
                          <Text style={styles.eslemeAmount}>{formatAmount(row.ExpenseAmount)}</Text>
                        </View>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>

          {/* Total */}
          {eslemeler.length > 0 ? (
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Toplam Eşleşen Tutar</Text>
              <Text style={styles.totalAmount}>
                {formatAmount(eslemeler.reduce((s, r) => s + (r.ExpenseAmount ?? 0), 0))}
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {/* ── DETAIL EDIT OVERLAY ── */}
        {detailRow ? (
          <View style={styles.overlay}>
            <View style={styles.overlayHeader}>
              <Pressable onPress={closeDetail} style={styles.overlayBack}>
                <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
              </Pressable>
              <Text style={styles.overlayTitle}>Eşleme Düzenle</Text>
              <Pressable
                onPress={handleDelete}
                disabled={deletingEsleme}
                style={styles.overlayDeleteBtn}>
                {deletingEsleme
                  ? <ActivityIndicator size="small" color="#DC2626" />
                  : <MaterialIcons name="delete-outline" size={20} color="#DC2626" />}
              </Pressable>
            </View>

            <ScrollView style={styles.overlayBody} contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
              {/* Op info (read-only) */}
              <View style={styles.infoCard}>
                <View style={styles.infoRow}>
                  <MaterialIcons name="medical-services" size={14} color={PRIMARY} />
                  <Text style={styles.infoLabel}>Ameliyat</Text>
                  <Text style={styles.infoValue} numberOfLines={1}>
                    {detailRow.OpDocNo || `Op #${detailRow.OpId}`}
                  </Text>
                </View>
                {(detailRow.OpPatientFirstName || detailRow.OpPatientLastName) ? (
                  <View style={styles.infoRow}>
                    <MaterialIcons name="person" size={14} color={MUTED} />
                    <Text style={styles.infoLabel}>Hasta</Text>
                    <Text style={styles.infoValue} numberOfLines={1}>
                      {`${detailRow.OpPatientFirstName ?? ''} ${detailRow.OpPatientLastName ?? ''}`.trim()}
                    </Text>
                  </View>
                ) : null}
                {detailRow.OpStartDate ? (
                  <View style={styles.infoRow}>
                    <MaterialIcons name="event" size={14} color={MUTED} />
                    <Text style={styles.infoLabel}>Tarih</Text>
                    <Text style={styles.infoValue}>
                      {formatTrShortDate(new Date(detailRow.OpStartDate))}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Editable expense amount */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Eşleşen Tutar</Text>
                <TextInput
                  value={detailAmount}
                  onChangeText={(v) => setDetailAmount(v.replace(/[^0-9.,]/g, ''))}
                  placeholder="0,00"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                  keyboardType="decimal-pad"
                  autoFocus
                />
              </View>

              <Pressable
                onPress={handleUpdate}
                disabled={savingEslemeDetail}
                style={[styles.saveBtn, savingEslemeDetail && styles.saveBtnDisabled]}>
                {savingEslemeDetail
                  ? <ActivityIndicator size="small" color="#FFF" />
                  : <><MaterialIcons name="check" size={18} color="#FFF" /><Text style={styles.saveBtnText}>Kaydet</Text></>}
              </Pressable>
            </ScrollView>
          </View>
        ) : null}

        {/* ── NEW ESLEME OVERLAY ── */}
        {newOpen ? (
          <View style={styles.overlay}>
            <View style={styles.overlayHeader}>
              <Pressable onPress={closeNew} style={styles.overlayBack}>
                <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
              </Pressable>
              <Text style={styles.overlayTitle}>Yeni Eşleme</Text>
              <View style={{ width: 36 }} />
            </View>

            <ScrollView style={styles.overlayBody} contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">

              {/* Fatura reference */}
              {fatura ? (
                <View style={styles.infoCard}>
                  <View style={styles.infoRow}>
                    <MaterialIcons name="receipt" size={14} color={PRIMARY} />
                    <Text style={styles.infoLabel}>Fatura</Text>
                    <Text style={styles.infoValue} numberOfLines={1}>{fatura.docNo}</Text>
                  </View>
                  {fatura.totalAmount != null ? (
                    <View style={styles.infoRow}>
                      <MaterialIcons name="payments" size={14} color={MUTED} />
                      <Text style={styles.infoLabel}>Tutar</Text>
                      <Text style={styles.infoValue}>{formatAmount(fatura.totalAmount)}</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Op picker */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Ameliyat <Text style={{ color: '#DC2626' }}>*</Text></Text>
                <Pressable onPress={openOpSearch} style={styles.pickerBtn}>
                  {selectedOp ? (
                    <View style={styles.selectedOpWrap}>
                      <Text style={styles.selectedOpDocNo} numberOfLines={1}>{selectedOp.docNo}</Text>
                      <Text style={styles.selectedOpPatient} numberOfLines={1}>
                        {`${selectedOp.patientFirstName} ${selectedOp.patientLastName}`.trim()}
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.pickerPlaceholder}>Ameliyat seçin...</Text>
                  )}
                  <MaterialIcons name="expand-more" size={18} color={MUTED} />
                </Pressable>
              </View>

              {/* Expense amount */}
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Eşleşen Tutar <Text style={{ color: '#DC2626' }}>*</Text></Text>
                <TextInput
                  value={newAmount}
                  onChangeText={(v) => setNewAmount(v.replace(/[^0-9.,]/g, ''))}
                  placeholder="0,00"
                  placeholderTextColor={MUTED}
                  style={styles.fieldInput}
                  keyboardType="decimal-pad"
                />
              </View>

              <Pressable
                onPress={handleSaveNew}
                disabled={savingNewEsleme || !selectedOp}
                style={[styles.saveBtn, (savingNewEsleme || !selectedOp) && styles.saveBtnDisabled]}>
                {savingNewEsleme
                  ? <ActivityIndicator size="small" color="#FFF" />
                  : <><MaterialIcons name="link" size={18} color="#FFF" /><Text style={styles.saveBtnText}>Eşle ve Kaydet</Text></>}
              </Pressable>
            </ScrollView>

            {/* ── OP SEARCH OVERLAY (inside new esleme) ── */}
            {opSearchOpen ? (
              <View style={styles.opSearchOverlay}>
                <View style={styles.overlayHeader}>
                  <Pressable onPress={() => setOpSearchOpen(false)} style={styles.overlayBack}>
                    <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                  </Pressable>
                  <Text style={styles.overlayTitle}>Ameliyat Seç</Text>
                  <View style={{ width: 36 }} />
                </View>
                <View style={styles.searchBox}>
                  <MaterialIcons name="search" size={16} color={MUTED} />
                  <TextInput
                    value={opSearch}
                    onChangeText={onOpSearchChange}
                    placeholder="Belge no veya hasta adı ara..."
                    placeholderTextColor={MUTED}
                    style={styles.searchInput}
                    autoFocus
                    autoCorrect={false}
                    autoCapitalize="none"
                  />
                  {loadingOps ? <ActivityIndicator size="small" color={PRIMARY} /> : null}
                </View>
                <ScrollView style={styles.opList} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                  {opResults.length === 0 && !loadingOps ? (
                    <Text style={styles.emptyText}>Sonuç bulunamadı.</Text>
                  ) : (
                    opResults.map((op) => {
                      const isSelected = selectedOp?.id === op.id;
                      return (
                        <Pressable
                          key={op.id}
                          onPress={() => {
                            setSelectedOp(op);
                            setOpSearchOpen(false);
                          }}
                          style={({ pressed }) => [
                            styles.opItem,
                            isSelected && styles.opItemSelected,
                            pressed && { opacity: 0.8 },
                          ]}>
                          <View style={styles.opItemLeft}>
                            <View style={styles.opItemDocRow}>
                              <MaterialIcons name="medical-services" size={13} color={PRIMARY} />
                              <Text style={styles.opItemDocNo} numberOfLines={1}>{op.docNo || `Op #${op.id}`}</Text>
                            </View>
                            {(op.patientFirstName || op.patientLastName) ? (
                              <Text style={styles.opItemPatient} numberOfLines={1}>
                                {`${op.patientFirstName} ${op.patientLastName}`.trim()}
                              </Text>
                            ) : null}
                            {op.hospitalName ? (
                              <Text style={styles.opItemHospital} numberOfLines={1}>{op.hospitalName}</Text>
                            ) : null}
                            {op.startDate ? (
                              <Text style={styles.opItemDate}>{formatTrShortDate(op.startDate)}</Text>
                            ) : null}
                          </View>
                          {isSelected ? <MaterialIcons name="check" size={18} color={PRIMARY} /> : null}
                        </Pressable>
                      );
                    })
                  )}
                </ScrollView>
              </View>
            ) : null}
          </View>
        ) : null}

      </View>
      <Toast config={toastConfig} topOffset={toastTopOffset} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: CARD, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingTop: 10, maxHeight: '92%',
  },
  handle: {
    alignSelf: 'center', width: 44, height: 5,
    borderRadius: 999, backgroundColor: BORDER, marginBottom: 12,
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
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 999, backgroundColor: '#EEF2FF',
    borderWidth: 1, borderColor: '#C7D2FE',
  },
  addBtnText: { color: PRIMARY, fontSize: 13, fontWeight: '800' },
  body: { flex: 1 },
  bodyContent: { padding: 16, gap: 14, paddingBottom: 8 },
  // Fatura card
  faturaCard: {
    borderRadius: 14, borderWidth: 1, borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF', padding: 14, gap: 6,
  },
  faturaCardRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  faturaCardTitle: { color: TEXT, fontSize: 15, fontWeight: '900', flex: 1 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1, flexShrink: 0 },
  statusBadgeText: { fontSize: 10, fontWeight: '900' },
  faturaCardSub: { color: MUTED, fontSize: 12, fontWeight: '600', paddingLeft: 23 },
  faturaCardMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingLeft: 23 },
  faturaNote: { color: MUTED, fontSize: 12, fontWeight: '600', fontStyle: 'italic', paddingLeft: 23 },
  faturaEditBtn: {
    marginTop: 6,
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
  faturaEditBtnText: { flex: 1, color: PRIMARY, fontSize: 13, fontWeight: '900' },
  metaPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: BORDER,
  },
  metaPillText: { color: TEXT, fontSize: 11, fontWeight: '700' },
  // Section
  section: {
    borderRadius: 14, borderWidth: 1,
    borderColor: SUCCESS_BORDER, backgroundColor: SUCCESS_BG, overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: SUCCESS_BORDER,
  },
  sectionIconWrap: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center',
  },
  sectionTitle: { color: SUCCESS, fontSize: 13, fontWeight: '900', flex: 1 },
  countBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: SUCCESS },
  countBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  loadingWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 16, paddingHorizontal: 14 },
  loadingText: { color: MUTED, fontSize: 13, fontWeight: '700' },
  emptyWrap: { paddingVertical: 24, alignItems: 'center', gap: 6 },
  emptyTitle: { color: TEXT, fontSize: 15, fontWeight: '900' },
  emptySub: { color: MUTED, fontSize: 12, textAlign: 'center' },
  // Esleme cards
  eslemeCard: {
    marginHorizontal: 12,
    marginVertical: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: SUCCESS_BORDER,
    backgroundColor: CARD,
    gap: 10,
  },
  eslemeCardGap: { marginBottom: 0 },
  eslemeCardPressed: { opacity: 0.75 },
  eslemeCardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eslemeIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eslemeLeft: { flex: 1, minWidth: 0, gap: 3 },
  eslemeDocNo: { color: TEXT, fontSize: 14, fontWeight: '900' },
  eslemePatient: { color: TEXT, fontSize: 13, fontWeight: '700' },
  eslemeHospital: { color: MUTED, fontSize: 12, fontWeight: '600' },
  eslemeCardMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  eslemeMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: BORDER,
  },
  eslemeMetaText: { color: MUTED, fontSize: 11, fontWeight: '700' },
  eslemeAmountPill: { backgroundColor: '#F0FDF4', borderColor: SUCCESS_BORDER },
  eslemeAmountLabel: { color: SUCCESS, fontSize: 10, fontWeight: '700' },
  eslemeAmount: { color: SUCCESS, fontSize: 12, fontWeight: '900' },
  // Total
  totalRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#F0FDF4', borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: SUCCESS_BORDER,
  },
  totalLabel: { color: SUCCESS, fontSize: 13, fontWeight: '800' },
  totalAmount: { color: SUCCESS, fontSize: 16, fontWeight: '900' },
  // Overlays
  overlay: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
    backgroundColor: CARD, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    zIndex: 10,
  },
  overlayHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 18, paddingBottom: 14,
    borderBottomWidth: 1, borderBottomColor: BORDER,
  },
  overlayBack: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center',
  },
  overlayTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  overlayDeleteBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA',
    alignItems: 'center', justifyContent: 'center',
  },
  overlayBody: { flex: 1 },
  // Info card
  infoCard: {
    borderRadius: 12, borderWidth: 1, borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF', padding: 12, gap: 8,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoLabel: { color: MUTED, fontSize: 12, fontWeight: '700', width: 56 },
  infoValue: { color: TEXT, fontSize: 13, fontWeight: '700', flex: 1 },
  // Field
  field: { gap: 6 },
  fieldLabel: { color: MUTED, fontSize: 12, fontWeight: '800' },
  fieldInput: {
    minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: BORDER,
    backgroundColor: CARD, paddingHorizontal: 14, paddingVertical: 12,
    color: TEXT, fontSize: 15, fontWeight: '700',
  },
  // Save btn
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: PRIMARY, borderRadius: 12, paddingVertical: 14, marginTop: 4,
  },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  // Picker btn (op select)
  pickerBtn: {
    minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: BORDER,
    backgroundColor: CARD, paddingHorizontal: 14, paddingVertical: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
  },
  selectedOpWrap: { flex: 1 },
  selectedOpDocNo: { color: TEXT, fontSize: 14, fontWeight: '800' },
  selectedOpPatient: { color: MUTED, fontSize: 12, fontWeight: '600', marginTop: 2 },
  pickerPlaceholder: { color: MUTED, fontSize: 14, flex: 1 },
  // Op search overlay
  opSearchOverlay: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
    backgroundColor: '#F5F7FB', zIndex: 20,
  },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    margin: 12, paddingHorizontal: 12,
    backgroundColor: CARD, borderRadius: 12, borderWidth: 1.5, borderColor: BORDER, minHeight: 44,
  },
  searchInput: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '600', paddingVertical: 10 },
  opList: { flex: 1, paddingHorizontal: 8 },
  opItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 14, paddingVertical: 12,
    borderRadius: 12, marginBottom: 2,
  },
  opItemSelected: { backgroundColor: '#EEF2FF' },
  opItemLeft: { flex: 1, gap: 3 },
  opItemDocRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  opItemDocNo: { color: TEXT, fontSize: 14, fontWeight: '800', flex: 1 },
  opItemPatient: { color: MUTED, fontSize: 12, fontWeight: '600', paddingLeft: 19 },
  opItemHospital: { color: MUTED, fontSize: 11, fontWeight: '600', paddingLeft: 19 },
  opItemDate: { color: MUTED, fontSize: 11, paddingLeft: 19 },
  emptyText: { color: MUTED, fontSize: 14, textAlign: 'center', padding: 24 },
  // New esleme
  ...(Platform.OS === 'ios' ? {} : {}),
});
