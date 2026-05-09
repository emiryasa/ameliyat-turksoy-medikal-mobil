import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BlurView } from 'expo-blur';
import React from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { toastConfig, toastTopOffset } from '@/utils/toast';
import { BORDER, CARD, MUTED, PRIMARY, TEXT } from './constants';
import { DatePickerOverlay } from './DatePickerOverlay';
import { DetailEditOverlay } from './DetailEditOverlay';
import { fetchImageAsDataUri } from './imageUtils';
import { SelectOverlay } from './SelectOverlay';
import type { AmeliyatRow, DetailItem, FormPickerKey, OperationForm, SearchItem, SearchTable } from './types';
import { formatIsoDateInput, formatTimeHHmm, removeById } from './utils';

const CHIP_SELECTED_BG = '#96B3D0';
const ADD_PILL_BG = '#F0F4F8';

type ChipIconName = React.ComponentProps<typeof MaterialIcons>['name'];

const chipSelectedWeb: ViewStyle = { width: 'fit-content' as ViewStyle['width'] };

function SelectionChipsRow({
  items,
  onRemove,
  onAdd,
  leadingIcon,
}: {
  items: { id: number; name: string }[];
  onRemove: (id: number) => void;
  onAdd: () => void;
  leadingIcon: ChipIconName;
}) {
  return (
    <View style={styles.selectionRowFlow}>
      {items.map((d) => (
        <View
          key={d.id}
          style={[styles.chipSelected, Platform.OS === 'web' ? chipSelectedWeb : null]}
        >
          <MaterialIcons name={leadingIcon} size={16} color="#FFFFFF" />
          <Text style={styles.chipSelectedText} numberOfLines={1}>
            {d.name}
          </Text>
          <Pressable onPress={() => onRemove(d.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Kaldır">
            <MaterialIcons name="close" size={16} color="#FFFFFF" />
          </Pressable>
        </View>
      ))}
      <Pressable onPress={onAdd} style={styles.addPill} accessibilityRole="button">
        <MaterialIcons name="add" size={20} color={PRIMARY} />
      </Pressable>
    </View>
  );
}

type DetailDraft = {
  itemTypeId: number | null;
  itemTypeName: string;
  itemDefinition: string;
  qty: string;
  images: string[];
  localImages: string[];
};

type Props = {
  visible: boolean;
  onClose: () => void;
  editing: AmeliyatRow | null;
  form: OperationForm;
  setForm: React.Dispatch<React.SetStateAction<OperationForm>>;
  formPicker: { key: FormPickerKey; value: Date } | null;
  setFormPicker: React.Dispatch<React.SetStateAction<{ key: FormPickerKey; value: Date } | null>>;
  onFormPickerConfirm: (key: FormPickerKey, value: Date) => void;
  openFormPicker: (key: FormPickerKey) => void;
  saving: boolean;
  onSave: () => void;
  // select overlay
  selectOpen: { table?: SearchTable; field?: string; title: string; multi: boolean } | null;
  setSelectOpen: React.Dispatch<React.SetStateAction<{ table?: SearchTable; field?: string; title: string; multi: boolean } | null>>;
  selectQuery: string;
  setSelectQuery: (v: string) => void;
  selectResults: SearchItem[];
  selectError: string | null;
  prefetching: boolean;
  openSelect: (table: SearchTable, title: string, multi: boolean) => void;
  handleSelectItem: (it: SearchItem) => void;
  isItemSelected: (it: SearchItem) => boolean;
  // detail edit
  detailEdit: DetailItem | null | 'new';
  detailDraft: DetailDraft | null;
  setDetailDraft: React.Dispatch<React.SetStateAction<DetailDraft | null>>;
  openDetailNew: () => void;
  openDetailEdit: (d: DetailItem) => void;
  closeDetailEdit: () => void;
  saveDetail: () => void;
  deleteDetail: (localId: string) => void;
  pickImages: (onPicked: (uris: string[]) => void) => void;
};

function getSelectedCount(selectOpen: { table?: SearchTable } | null, form: OperationForm): number {
  if (!selectOpen) return 0;
  if (selectOpen.table === 'Doctor') return form.doctors.length;
  if (selectOpen.table === 'Employee') return form.employees.length;
  return form.itemTypes.length;
}

export function OperasyonFormSheet({
  visible,
  onClose,
  editing,
  form,
  setForm,
  formPicker,
  setFormPicker,
  onFormPickerConfirm,
  openFormPicker,
  saving,
  onSave,
  selectOpen,
  setSelectOpen,
  selectQuery,
  setSelectQuery,
  selectResults,
  selectError,
  prefetching,
  openSelect,
  handleSelectItem,
  isItemSelected,
  detailEdit,
  detailDraft,
  setDetailDraft,
  openDetailNew,
  openDetailEdit,
  closeDetailEdit,
  saveDetail,
  deleteDetail,
  pickImages,
}: Props) {
  const insets = useSafeAreaInsets();
  const [imageCache, setImageCache] = React.useState<Record<string, string>>({});
  const [previewUri, setPreviewUri] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!visible) return;
    const targets = form.images.filter((guid) => !Object.prototype.hasOwnProperty.call(imageCache, guid));
    if (targets.length === 0) return;

    let cancelled = false;
    (async () => {
      const loaded = await Promise.all(
        targets.map(async (guid) => {
          try {
            const dataUri = await fetchImageAsDataUri(guid);
            return [guid, dataUri] as const;
          } catch {
            return [guid, ''] as const;
          }
        })
      );

      if (cancelled) return;
      setImageCache((prev) => {
        const next = { ...prev };
        for (const [guid, dataUri] of loaded) next[guid] = dataUri;
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [form.images, imageCache, visible]);

  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.select({ ios: 'padding', android: 'height' })}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Pressable onPress={onClose} style={styles.sheetBackBtn} accessibilityRole="button">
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
          <Pressable onPress={() => openSelect('Hospital', 'Hastane Seç', false)} style={styles.pillButton} accessibilityRole="button">
            <MaterialIcons name="apartment" size={18} color="#991B1B" />
            <Text style={styles.pillButtonText}>{form.hospital?.name ?? 'Hastane seç'}</Text>
          </Pressable>

          <View style={styles.formRow}>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="description" size={18} color={MUTED} />
              <TextInput
                value={form.belgeNo}
                onChangeText={(v) => setForm((p) => ({ ...p, belgeNo: v }))}
                placeholder="Belge No"
                placeholderTextColor={MUTED}
                style={styles.inputFlex}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>

          <Text style={styles.sectionHeader}>Planlanan Tarih</Text>
          <View style={styles.formRow}>
            <Pressable onPress={() => openFormPicker('planDate')} style={styles.dateInput} accessibilityRole="button">
              <Text style={[styles.dateText, !form.planDateTime ? styles.datePlaceholder : null]}>
                {form.planDateTime ? formatIsoDateInput(form.planDateTime) : 'Planlanan Tarih'}
              </Text>
              <MaterialIcons name="event" size={18} color={MUTED} />
            </Pressable>
            <Pressable onPress={() => openFormPicker('planTime')} style={styles.dateInput} accessibilityRole="button">
              <Text style={[styles.dateText, !form.planDateTime ? styles.datePlaceholder : null]}>
                {form.planDateTime ? formatTimeHHmm(form.planDateTime) : 'Planlanan Saat'}
              </Text>
              <MaterialIcons name="schedule" size={18} color={MUTED} />
            </Pressable>
          </View>

          <Text style={styles.sectionHeader}>Hasta Bilgileri</Text>
          <View style={styles.formRow}>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="person" size={18} color={MUTED} />
              <TextInput
                value={form.patientFullName}
                onChangeText={(v) => setForm((p) => ({ ...p, patientFullName: v }))}
                placeholder="Ad Soyad"
                placeholderTextColor={MUTED}
                style={styles.inputFlex}
              />
            </View>
            <View style={styles.inputWithIcon}>
              <MaterialIcons name="badge" size={18} color={MUTED} />
              <TextInput
                value={form.patientTckn}
                onChangeText={(v) => {
                  const sanitized = v.replace(/\D/g, '').slice(0, 11);
                  setForm((p) => ({ ...p, patientTckn: sanitized }));
                }}
                placeholder="Tckn"
                placeholderTextColor={MUTED}
                style={styles.inputFlex}
                keyboardType={Platform.select({ ios: 'number-pad', android: 'numeric' })}
                maxLength={11}
              />
            </View>
          </View>

          <Text style={styles.sectionHeader}>Doktorlar</Text>
          <SelectionChipsRow
            items={form.doctors}
            leadingIcon="person"
            onAdd={() => openSelect('Doctor', 'Doktor Seç', true)}
            onRemove={(id) => setForm((p) => ({ ...p, doctors: removeById(p.doctors, id) }))}
          />

          <Text style={styles.sectionHeader}>Teknisyenler</Text>
          <SelectionChipsRow
            items={form.employees}
            leadingIcon="handyman"
            onAdd={() => openSelect('Employee', 'Teknisyen Seç', true)}
            onRemove={(id) => setForm((p) => ({ ...p, employees: removeById(p.employees, id) }))}
          />

          <Text style={styles.sectionHeader}>Ürün Tipleri</Text>
          <SelectionChipsRow
            items={form.itemTypes}
            leadingIcon="handyman"
            onAdd={() => openSelect('ItemType', 'Ürün Tipi Seç', true)}
            onRemove={(id) => setForm((p) => ({ ...p, itemTypes: removeById(p.itemTypes, id) }))}
          />

          <Text style={styles.sectionHeader}>Operasyon Başlangıç Tarihi</Text>
          <View style={styles.formRow}>
            <Pressable onPress={() => openFormPicker('startDate')} style={styles.dateInput} accessibilityRole="button">
              <Text style={[styles.dateText, !form.startDateTime ? styles.datePlaceholder : null]}>
                {form.startDateTime ? formatIsoDateInput(form.startDateTime) : 'Başlangıç Tarihi'}
              </Text>
              <MaterialIcons name="event" size={18} color={MUTED} />
            </Pressable>
            <Pressable onPress={() => openFormPicker('startTime')} style={styles.dateInput} accessibilityRole="button">
              <Text style={[styles.dateText, !form.startDateTime ? styles.datePlaceholder : null]}>
                {form.startDateTime ? formatTimeHHmm(form.startDateTime) : 'Başlangıç Saati'}
              </Text>
              <MaterialIcons name="schedule" size={18} color={MUTED} />
            </Pressable>
          </View>

          <Text style={styles.sectionHeader}>Operasyon Bitiş Tarihi</Text>
          <View style={styles.formRow}>
            <Pressable onPress={() => openFormPicker('endDate')} style={styles.dateInput} accessibilityRole="button">
              <Text style={[styles.dateText, !form.endDateTime ? styles.datePlaceholder : null]}>
                {form.endDateTime ? formatIsoDateInput(form.endDateTime) : 'Bitiş Tarihi'}
              </Text>
              <MaterialIcons name="event" size={18} color={MUTED} />
            </Pressable>
            <Pressable onPress={() => openFormPicker('endTime')} style={styles.dateInput} accessibilityRole="button">
              <Text style={[styles.dateText, !form.endDateTime ? styles.datePlaceholder : null]}>
                {form.endDateTime ? formatTimeHHmm(form.endDateTime) : 'Bitiş Saati'}
              </Text>
              <MaterialIcons name="schedule" size={18} color={MUTED} />
            </Pressable>
          </View>

          <Text style={styles.sectionHeader}>Operasyon Öncesi Not</Text>
          <TextInput
            value={form.preOpNotes}
            onChangeText={(v) => setForm((p) => ({ ...p, preOpNotes: v }))}
            placeholder="Operasyon Öncesi Not"
            placeholderTextColor={MUTED}
            style={[styles.input, styles.inputMultiline]}
            multiline
          />

          <View style={styles.sectionDivider} />
          <Text style={styles.sectionHeader}>Fotoğraflar</Text>
          <View style={styles.photoGrid}>
            {form.localImages.map((uri, idx) => (
              <View key={uri + idx} style={styles.photoThumb}>
                <Pressable onPress={() => setPreviewUri(uri)} style={styles.photoTouchArea}>
                  <Image source={{ uri }} style={styles.photoImg} />
                </Pressable>
                <Pressable
                  onPress={() => setForm((p) => ({ ...p, localImages: p.localImages.filter((_, i) => i !== idx) }))}
                  style={styles.photoRemoveBtn}>
                  <MaterialIcons name="close" size={14} color="#fff" />
                </Pressable>
              </View>
            ))}
            {form.images.map((guid, idx) => (
              <View key={guid + idx} style={styles.photoThumb}>
                {imageCache[guid] ? (
                  <Pressable onPress={() => setPreviewUri(imageCache[guid])} style={styles.photoTouchArea}>
                    <Image source={{ uri: imageCache[guid] }} style={styles.photoImg} />
                  </Pressable>
                ) : (
                  <View style={styles.photoImgPlaceholder}>
                    {imageCache[guid] === '' ? (
                      <MaterialIcons name="broken-image" size={26} color={MUTED} />
                    ) : (
                      <ActivityIndicator color={PRIMARY} size="small" />
                    )}
                  </View>
                )}
                <Pressable
                  onPress={() => setForm((p) => ({ ...p, images: p.images.filter((_, i) => i !== idx) }))}
                  style={styles.photoRemoveBtn}>
                  <MaterialIcons name="close" size={14} color="#fff" />
                </Pressable>
              </View>
            ))}
            <Pressable
              onPress={() => pickImages((uris) => setForm((p) => ({ ...p, localImages: [...p.localImages, ...uris] })))}
              style={styles.photoAddBtn}
              accessibilityRole="button">
              <MaterialIcons name="add" size={32} color="#fff" />
            </Pressable>
          </View>

          <View style={styles.sectionDivider} />
          <View style={styles.detailsHeader}>
            <Text style={styles.sectionHeader}>Kullanılan Ürünler</Text>
            <Pressable onPress={openDetailNew} accessibilityRole="button">
              <Text style={styles.addRowText}>Satır Ekle</Text>
            </Pressable>
          </View>
          {form.details.length === 0 ? (
            <Text style={styles.emptyDetailText}>[Kullanılan Ürün seçilmedi]</Text>
          ) : (
            form.details.map((d) => (
              <Pressable key={d.localId} onPress={() => openDetailEdit(d)} style={styles.detailRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.detailRowTitle}>{d.itemTypeName || '—'}</Text>
                  {d.itemDefinition ? <Text style={styles.detailRowSub}>{d.itemDefinition}</Text> : null}
                </View>
                <Text style={styles.detailRowQty}>x{d.qty}</Text>
                <MaterialIcons name="chevron-right" size={20} color={MUTED} />
              </Pressable>
            ))
          )}

          <View style={styles.sheetActions}>
            <Pressable onPress={onClose} style={[styles.sheetBtn, styles.sheetBtnGhost]}>
              <Text style={styles.sheetBtnGhostText}>İptal</Text>
            </Pressable>
            <Pressable
              onPress={onSave}
              disabled={saving}
              style={[styles.sheetBtn, styles.sheetBtnPrimary, saving ? styles.sheetBtnDisabled : null]}>
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.sheetBtnPrimaryText}>Kaydet</Text>}
            </Pressable>
          </View>
          </ScrollView>

          {/* Detay düzenleme overlay */}
          <DetailEditOverlay
            detailEdit={detailEdit}
            detailDraft={detailDraft}
            setDetailDraft={setDetailDraft}
            onSave={saveDetail}
            onClose={closeDetailEdit}
            onDelete={deleteDetail}
            onPickImages={pickImages}
            onOpenItemTypeSelect={() => {
              setSelectQuery('');
              setSelectOpen({ title: 'Ürün Tipi Seçin', table: 'ItemType', field: '__detailItemType__', multi: false });
            }}
          />

          {/* Select overlay (iOS/web: absolute, Android: kendi Modal'ı var) */}
          <SelectOverlay
            selectOpen={selectOpen}
            onClose={() => setSelectOpen(null)}
            selectQuery={selectQuery}
            setSelectQuery={setSelectQuery}
            selectResults={selectResults}
            selectError={selectError}
            prefetching={prefetching}
            isItemSelected={isItemSelected}
            onSelectItem={handleSelectItem}
            selectedCount={getSelectedCount(selectOpen, form)}
          />

          {/* Date picker overlay */}
          <DatePickerOverlay
            formPicker={formPicker}
            setFormPicker={setFormPicker}
            onConfirm={onFormPickerConfirm}
          />
        </View>
        <Modal transparent visible={!!previewUri} animationType="fade" onRequestClose={() => setPreviewUri(null)}>
          <View style={styles.previewRoot}>
            <BlurView intensity={36} tint="dark" style={StyleSheet.absoluteFill} />
            <Pressable style={styles.previewBackdrop} onPress={() => setPreviewUri(null)}>
              <View style={styles.previewCard}>
                {previewUri ? <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" /> : null}
              </View>
            </Pressable>
          </View>
        </Modal>
        {visible ? <Toast config={toastConfig} topOffset={toastTopOffset} /> : null}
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
  formContent: { gap: 10, paddingBottom: 6 },
  formRow: { flexDirection: 'row', gap: 10 },
  sectionHeader: { marginTop: 6, color: TEXT, fontSize: 13, fontWeight: '900' },
  pillButton: {
    height: 44,
    borderRadius: 999,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pillButtonText: { color: '#7F1D1D', fontSize: 16, fontWeight: '900' },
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
  inputFlex: { flex: 1, color: TEXT, fontSize: 14, paddingVertical: 10, fontWeight: '700' },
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
  selectionRowFlow: {
    marginTop: 4,
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'flex-start',
    gap: 8,
  },
  chipSelected: {
    flexGrow: 0,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 36,
    backgroundColor: CHIP_SELECTED_BG,
  },
  chipSelectedText: {
    flexGrow: 0,
    flexShrink: 1,
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  addPill: {
    flexShrink: 0,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: ADD_PILL_BG,
    borderWidth: 1,
    borderColor: BORDER,
  },
  addRowText: { color: PRIMARY, fontSize: 14, fontWeight: '700' },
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
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  sectionDivider: { height: 1, backgroundColor: BORDER, marginVertical: 12 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  photoThumb: { width: 72, height: 72, borderRadius: 10, overflow: 'hidden' },
  photoTouchArea: { width: '100%', height: '100%' },
  photoImg: { width: '100%', height: '100%' },
  photoImgPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoRemoveBtn: {
    position: 'absolute',
    top: 3,
    right: 3,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 12,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAddBtn: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewRoot: { flex: 1 },
  previewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  previewCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '82%',
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: { width: '100%', height: '100%' },
  detailsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  emptyDetailText: { color: MUTED, fontSize: 13, fontStyle: 'italic', marginTop: 6, marginBottom: 4 },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    marginTop: 8,
    gap: 8,
  },
  detailRowTitle: { fontSize: 14, fontWeight: '700', color: TEXT },
  detailRowSub: { fontSize: 12, color: MUTED, marginTop: 2 },
  detailRowQty: { fontSize: 13, fontWeight: '700', color: PRIMARY },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  sheetBtn: { flex: 1, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sheetBtnGhost: { borderWidth: 1, borderColor: BORDER, backgroundColor: 'transparent' },
  sheetBtnGhostText: { color: MUTED, fontSize: 14, fontWeight: '800' },
  sheetBtnPrimary: { backgroundColor: PRIMARY },
  sheetBtnPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  sheetBtnDisabled: { opacity: 0.7 },
});
