import type { MedInvoiceRow } from '@/components/ameliyat-esleme/types';
import { formatIsoDateInputLocal, parseIsoDateInputLocal } from '@/components/ameliyat-esleme/utils';
import { EditableSheetHeaderTrailing } from '@/components/common/EditableSheetHeaderTrailing';
import { formatTrShortDate } from '@/components/ameliyat-operasyon/utils';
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
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { toastConfig, toastTopOffset } from '@/utils/toast';

import {
  BORDER,
  CARD,
  MUTED,
  PRIMARY,
  SUCCESS,
  SUCCESS_BG,
  SUCCESS_BORDER,
  TEXT,
} from './constants';
import type { MedDeliveryDApiRow } from './types';

type Props = {
  visible: boolean;
  onClose: () => void;
  selected: import('./types').TeslimFormRow | null;
  masterForm: import('./types').TeslimMasterForm;
  setMasterForm: React.Dispatch<React.SetStateAction<import('./types').TeslimMasterForm>>;
  onSaveMaster: () => void;
  savingMaster: boolean;
  deletingMaster: boolean;
  onDeleteMaster: () => void;
  deliveryLines: MedDeliveryDApiRow[];
  loadingLines: boolean;
  invoices: MedInvoiceRow[];
  loadingInvoices: boolean;
  invoiceError: string | null;
  faturaBelgeNo: string;
  setFaturaBelgeNo: (v: string) => void;
  onLinkInvoice: () => void;
  linking: boolean;
  onOpenLine: (line: MedDeliveryDApiRow) => void;
  detailLine: MedDeliveryDApiRow | null;
  detailBelgeNo: string;
  setDetailBelgeNo: (v: string) => void;
  onCloseLineDetail: () => void;
  onSaveLineDetail: () => void;
  onDeleteLine: () => void;
  savingLine: boolean;
  deletingLine: boolean;
  applyInvoiceToDetail: (inv: MedInvoiceRow) => void;
  applyInvoiceToLinkForm: (inv: MedInvoiceRow) => void;
};

export function TeslimFormSheet({
  visible,
  onClose,
  selected,
  masterForm,
  setMasterForm,
  onSaveMaster,
  savingMaster,
  deletingMaster,
  onDeleteMaster,
  deliveryLines,
  loadingLines,
  invoices,
  loadingInvoices,
  invoiceError,
  faturaBelgeNo,
  setFaturaBelgeNo,
  onLinkInvoice,
  linking,
  onOpenLine,
  detailLine,
  detailBelgeNo,
  setDetailBelgeNo,
  onCloseLineDetail,
  onSaveLineDetail,
  onDeleteLine,
  savingLine,
  deletingLine,
  applyInvoiceToDetail,
  applyInvoiceToLinkForm,
}: Props) {
  const insets = useSafeAreaInsets();
  const [datePicker, setDatePicker] = useState(false);
  const [invoiceOverlay, setInvoiceOverlay] = useState<'main' | 'detail' | null>(null);
  const [invoiceQuery, setInvoiceQuery] = useState('');

  function openMasterDatePicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: masterForm.docDate ?? new Date(),
        mode: 'date',
        onChange: (e: DateTimePickerEvent, d?: Date) => {
          if (e.type === 'set' && d) setMasterForm((p) => ({ ...p, docDate: d }));
        },
      });
    } else {
      setDatePicker(true);
    }
  }

  const filteredInvoices = invoices.filter((inv) => {
    const q = invoiceQuery.trim().toLowerCase();
    if (!q) return true;
    return (inv.DocNo ?? '').toLowerCase().includes(q);
  });

  function promptDeleteMaster() {
    if (!selected) return;
    const label =
      [masterForm.consigner.trim(), masterForm.consignee.trim()].filter(Boolean).join(' · ') ||
      `Kayıt #${selected.id}`;
    Alert.alert(
      'Kaydı sil',
      `"${label}" teslim formu kalıcı olarak silinecek. Emin misiniz?`,
      [
        { text: 'İptal', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: () => void onDeleteMaster() },
      ]
    );
  }

  function handleRequestClose() {
    if (invoiceOverlay) {
      setInvoiceOverlay(null);
      return;
    }
    if (detailLine) {
      onCloseLineDetail();
      return;
    }
    if (datePicker) {
      setDatePicker(false);
      return;
    }
    onClose();
  }

  return (
    <Modal transparent visible={visible} animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'} onRequestClose={handleRequestClose}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={handleRequestClose} />

        <View style={[styles.sheet, { paddingBottom: 12 + insets.bottom }]}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <Pressable
              onPress={handleRequestClose}
              style={styles.headerBackBtn}
              accessibilityRole="button"
              accessibilityLabel="Geri">
              <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
            </Pressable>
            <Text style={styles.headerTitleCenter} numberOfLines={1}>
              Teslim formu
            </Text>
            <EditableSheetHeaderTrailing
              showDelete={!!selected}
              saving={savingMaster}
              deleting={deletingMaster}
              saveDisabled={!selected}
              onPressDelete={promptDeleteMaster}
              onPressSave={onSaveMaster}
            />
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            showsVerticalScrollIndicator={false}>
            {selected ? (
              <View style={styles.infoCard}>
                <View style={styles.infoCardRow}>
                  <MaterialIcons name="tag" size={15} color={PRIMARY} />
                  <Text style={styles.infoCardTitle}>Belge No · {selected.id}</Text>
                </View>
                <Text style={styles.infoCardSub} numberOfLines={1}>
                  {masterForm.isApproved ? 'Teslim edildi' : 'Teslim edilmedi'}
                </Text>
              </View>
            ) : null}

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Teslim bilgileri</Text>

              <View style={styles.field}>
                <Text style={styles.label}>Belge tarihi</Text>
                <Pressable onPress={openMasterDatePicker} style={styles.dateBtn} accessibilityRole="button">
                  <Text style={[styles.dateBtnText, !masterForm.docDate && styles.datePlaceholder]}>
                    {masterForm.docDate ? formatTrShortDate(masterForm.docDate) : 'Tarih seçin'}
                  </Text>
                  <MaterialIcons name="event" size={18} color={MUTED} />
                </Pressable>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Teslim eden</Text>
                <TextInput
                  value={masterForm.consigner}
                  onChangeText={(v) => setMasterForm((p) => ({ ...p, consigner: v }))}
                  placeholder="Teslim eden"
                  placeholderTextColor={MUTED}
                  style={styles.input}
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Teslim alan</Text>
                <TextInput
                  value={masterForm.consignee}
                  onChangeText={(v) => setMasterForm((p) => ({ ...p, consignee: v }))}
                  placeholder="Teslim alan"
                  placeholderTextColor={MUTED}
                  style={styles.input}
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>İhale no</Text>
                <TextInput
                  value={masterForm.tenderNo}
                  onChangeText={(v) => setMasterForm((p) => ({ ...p, tenderNo: v }))}
                  placeholder="İhale numarası"
                  placeholderTextColor={MUTED}
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.label}>Teslim edildi</Text>
                <Switch
                  value={masterForm.isApproved}
                  onValueChange={(v) => setMasterForm((p) => ({ ...p, isApproved: v }))}
                  trackColor={{ false: BORDER, true: '#C7D2FE' }}
                  thumbColor={masterForm.isApproved ? PRIMARY : '#f4f3f4'}
                />
              </View>
            </View>

            {loadingLines ? (
              <View style={styles.eslemelerLoadingWrap}>
                <ActivityIndicator size="small" color={PRIMARY} />
                <Text style={styles.eslemelerLoadingText}>Eşleşen faturalar yükleniyor...</Text>
              </View>
            ) : deliveryLines.length > 0 ? (
              <View style={styles.eslemelerSection}>
                <View style={styles.eslemelerHeader}>
                  <View style={styles.eslemelerIconWrap}>
                    <MaterialIcons name="link" size={14} color={SUCCESS} />
                  </View>
                  <Text style={styles.eslemelerTitle}>Eşleşmiş faturalar</Text>
                  <View style={styles.eslemelerCountBadge}>
                    <Text style={styles.eslemelerCountText}>{deliveryLines.length}</Text>
                  </View>
                </View>
                {deliveryLines.map((line) => (
                  <Pressable
                    key={line.Id}
                    onPress={() => onOpenLine(line)}
                    style={({ pressed }) => [styles.eslemeRow, pressed && styles.eslemeRowPressed]}>
                    <View style={styles.eslemeRowLeft}>
                      <View style={styles.eslemeDocNoRow}>
                        <MaterialIcons name="receipt" size={13} color={PRIMARY} />
                        <Text style={styles.eslemeDocNo} numberOfLines={1}>
                          {line.InvoiceDocNo ?? `#${line.InvoiceId}`}
                        </Text>
                      </View>
                      <Text style={styles.eslemeMeta}>Fatura Id · {line.InvoiceId}</Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={18} color={MUTED} />
                  </Pressable>
                ))}
              </View>
            ) : (
              <View style={styles.emptyEsleme}>
                <MaterialIcons name="receipt-long" size={28} color={BORDER} />
                <Text style={styles.emptyEslemeText}>Henüz bağlı fatura yok</Text>
              </View>
            )}

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Fatura bağla</Text>
              <View style={styles.field}>
                <Text style={styles.label}>Fatura belge no</Text>
                <Pressable
                  onPress={() => {
                    setInvoiceQuery('');
                    setInvoiceOverlay('main');
                  }}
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
              <Pressable
                onPress={onLinkInvoice}
                disabled={linking}
                style={[styles.linkBtn, linking && styles.linkBtnDisabled]}
                accessibilityRole="button">
                {linking ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <MaterialIcons name="add-link" size={18} color="#FFFFFF" />
                )}
                <Text style={styles.linkBtnText}>{linking ? 'Bağlanıyor...' : 'Faturayı bağla'}</Text>
              </Pressable>
            </View>
          </ScrollView>

          {datePicker && Platform.OS !== 'android' ? (
            <View style={styles.dateOverlay}>
              <View style={styles.dateOverlayHeader}>
                <Pressable onPress={() => setDatePicker(false)} style={styles.overlayBackBtn}>
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.dateOverlayTitle}>Belge tarihi</Text>
                <Pressable onPress={() => setDatePicker(false)} style={styles.dateConfirmBtn}>
                  <Text style={styles.dateConfirmBtnText}>Seç</Text>
                </Pressable>
              </View>
              {Platform.OS === 'web' ? (
                <View style={{ padding: 16 }}>
                  <TextInput
                    value={masterForm.docDate ? formatIsoDateInputLocal(masterForm.docDate) : ''}
                    onChangeText={(v) => {
                      const next = parseIsoDateInputLocal(v);
                      if (next) setMasterForm((p) => ({ ...p, docDate: next }));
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
                    value={masterForm.docDate ?? new Date()}
                    mode="date"
                    display="spinner"
                    style={{ width: 320 }}
                    onChange={(_e, d) => {
                      if (d) setMasterForm((p) => ({ ...p, docDate: d }));
                    }}
                  />
                </View>
              )}
            </View>
          ) : null}

          {detailLine ? (
            <View style={styles.overlayPanel}>
              <View style={styles.detailHeader}>
                <Pressable onPress={onCloseLineDetail} style={styles.overlayBackBtn} accessibilityRole="button">
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.overlayTitle}>Fatura eşlemesi</Text>
                <View style={styles.detailHeaderActions}>
                  <Pressable
                    onPress={onDeleteLine}
                    disabled={deletingLine || savingLine}
                    style={[styles.headerBtnSm, styles.headerBtnDanger]}
                    accessibilityRole="button">
                    {deletingLine ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <MaterialIcons name="delete-outline" size={18} color="#FFFFFF" />
                    )}
                  </Pressable>
                  <Pressable
                    onPress={onSaveLineDetail}
                    disabled={savingLine || deletingLine}
                    style={[styles.headerBtnSm, styles.headerBtnPrimary]}
                    accessibilityRole="button">
                    {savingLine ? (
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
                keyboardShouldPersistTaps="handled">
                <View style={styles.field}>
                  <Text style={styles.label}>Fatura belge no</Text>
                  <Pressable
                    onPress={() => {
                      setInvoiceQuery('');
                      setInvoiceOverlay('detail');
                    }}
                    style={[styles.selectBtn, detailBelgeNo ? styles.selectBtnFilled : null]}
                    accessibilityRole="button">
                    <MaterialIcons name="receipt" size={16} color={detailBelgeNo ? PRIMARY : MUTED} />
                    <Text
                      style={[styles.selectBtnText, !detailBelgeNo && styles.selectBtnPlaceholder]}
                      numberOfLines={1}>
                      {detailBelgeNo || 'Fatura seç...'}
                    </Text>
                    <MaterialIcons name="keyboard-arrow-down" size={20} color={MUTED} />
                  </Pressable>
                </View>
              </ScrollView>
            </View>
          ) : null}

          {invoiceOverlay ? (
            <View style={styles.invoiceOverlayPanel}>
              <View style={styles.overlayHeader}>
                <Pressable
                  onPress={() => setInvoiceOverlay(null)}
                  style={styles.overlayBackBtn}
                  accessibilityRole="button">
                  <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
                </Pressable>
                <Text style={styles.overlayTitle}>Fatura seç</Text>
                <View style={{ width: 36 }} />
              </View>
              <View style={styles.overlaySearch}>
                <MaterialIcons name="search" size={18} color={MUTED} />
                <TextInput
                  value={invoiceQuery}
                  onChangeText={setInvoiceQuery}
                  placeholder="Belge no ara..."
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
                    <Text style={styles.emptySub}>Sonuç yok</Text>
                  </View>
                ) : (
                  filteredInvoices.map((inv) => {
                    const isMain = invoiceOverlay === 'main';
                    const picked = isMain ? faturaBelgeNo === inv.DocNo : detailBelgeNo === inv.DocNo;
                    return (
                      <Pressable
                        key={inv.Id}
                        onPress={() => {
                          if (isMain) applyInvoiceToLinkForm(inv);
                          else applyInvoiceToDetail(inv);
                          setInvoiceOverlay(null);
                        }}
                        style={[styles.invoiceDocRowOnly, picked && styles.overlayRowSelected]}>
                        <MaterialIcons name="receipt" size={16} color={picked ? PRIMARY : MUTED} />
                        <Text style={[styles.invoiceDocNoOnly, picked && styles.invoiceDocNoSelected]} numberOfLines={1}>
                          {inv.DocNo}
                        </Text>
                        {picked ? (
                          <View style={styles.invoiceSelectedBadge}>
                            <MaterialIcons name="check" size={11} color="#FFFFFF" />
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </View>
          ) : null}
        </View>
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
  headerBtnSm: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnDanger: { backgroundColor: '#EF4444' },
  headerBtnPrimary: { backgroundColor: PRIMARY },
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: 16, paddingTop: 16, gap: 14, paddingBottom: 24 },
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
  section: {
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#FAFBFC',
    padding: 14,
  },
  sectionTitle: { color: TEXT, fontSize: 13, fontWeight: '900' },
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
  datePlaceholder: { color: MUTED },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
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
    gap: 8,
  },
  selectBtnFilled: { borderColor: PRIMARY, backgroundColor: '#F8FAFF' },
  selectBtnText: { flex: 1, color: TEXT, fontSize: 14, fontWeight: '600' },
  selectBtnPlaceholder: { color: MUTED },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: PRIMARY,
    borderRadius: 12,
    paddingVertical: 13,
  },
  linkBtnDisabled: { opacity: 0.6 },
  linkBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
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
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: SUCCESS_BORDER,
  },
  eslemeRowLeft: { flex: 1, gap: 4 },
  eslemeDocNoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  eslemeDocNo: { color: TEXT, fontSize: 13, fontWeight: '800', flex: 1 },
  eslemeMeta: { color: MUTED, fontSize: 11, fontWeight: '600', paddingLeft: 19 },
  eslemeRowPressed: { opacity: 0.72 },
  emptyEsleme: { alignItems: 'center', paddingVertical: 20, gap: 8 },
  emptyEslemeText: { color: MUTED, fontSize: 13, fontWeight: '700' },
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
    zIndex: 25,
    paddingBottom: 8,
    elevation: 12,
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
  dateOverlayTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  dateConfirmBtn: { paddingVertical: 4, paddingHorizontal: 6 },
  dateConfirmBtnText: { color: PRIMARY, fontSize: 14, fontWeight: '900' },
  overlayPanel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F5F7FB',
    zIndex: 28,
    elevation: 28,
    borderRadius: 20,
    overflow: 'hidden',
  },
  invoiceOverlayPanel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F5F7FB',
    zIndex: 35,
    elevation: 35,
    borderRadius: 20,
    overflow: 'hidden',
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
  overlayRowSelected: { backgroundColor: '#EEF2FF', borderColor: PRIMARY },
  loadingWrap: { paddingVertical: 24, alignItems: 'center', gap: 8 },
  loadingText: { color: MUTED, fontSize: 12, fontWeight: '800' },
  emptyWrap: { paddingTop: 24, alignItems: 'center', gap: 8 },
  emptyTitle: { color: TEXT, fontSize: 16, fontWeight: '900' },
  emptySub: { color: MUTED, fontSize: 13, textAlign: 'center' },
  invoiceDocRowOnly: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
  },
  invoiceDocNoOnly: { flex: 1, color: TEXT, fontSize: 15, fontWeight: '800' },
  invoiceDocNoSelected: { color: PRIMARY },
  invoiceSelectedBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: CARD,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  detailHeaderActions: { flexDirection: 'row', gap: 8 },
  detailContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32, gap: 14 },
});
