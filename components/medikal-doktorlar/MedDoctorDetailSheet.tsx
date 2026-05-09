import {
  BG,
  BORDER,
  CARD,
  MUTED,
  PRIMARY,
  TEXT,
} from '@/components/fatura-esleme/constants';
import type { MedHospitalListResponse } from '@/components/medikal-hastane/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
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

import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';

import { DOCTOR_TITLE_OPTIONS } from './constants';
import {
  emptyMedDoctorRow,
  type MedDoctorRow,
  type MedDoctorUpsertResponse,
} from './types';
import { mapMedDoctorApiRow } from './useMedikalDoktorlar';

const NULL = '[[NULL]]';

type HospitalPickItem = { id: number; code: string; name: string };

type Props = {
  visible: boolean;
  mode: 'create' | 'edit';
  doctor: MedDoctorRow | null;
  onClose: () => void;
  onSaved: (row: MedDoctorRow) => void;
};

function normalizeTitle(t: number | null | undefined): 1 | 2 | 3 {
  if (t === 1 || t === 2 || t === 3) return t;
  return 1;
}

export function MedDoctorDetailSheet({ visible, mode, doctor, onClose, onSaved }: Props) {
  const insets = useSafeAreaInsets();
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<MedDoctorRow | null>(null);

  const [hospitalPickVisible, setHospitalPickVisible] = useState(false);
  const [hospitalQuery, setHospitalQuery] = useState('');
  const [hospitalList, setHospitalList] = useState<HospitalPickItem[]>([]);
  const [loadingHospitals, setLoadingHospitals] = useState(false);

  const loadHospitals = useCallback(async () => {
    setLoadingHospitals(true);
    try {
      const resp = await apiPostJson<MedHospitalListResponse>('/api/Data/MedHospital', {
        Format: null,
        Filter: null,
        Sort: [{ Property: 'Name', Descending: false }],
        Page: { Size: 50, Number: 1 },
      });
      const data = resp?.Result?.Data ?? [];
      const next: HospitalPickItem[] = data
        .filter((h) => typeof h.Id === 'number')
        .map((h) => ({
          id: h.Id as number,
          code: h.Code ?? '',
          name: h.Name ?? '',
        }));
      setHospitalList(next);
    } catch {
      setHospitalList([]);
    } finally {
      setLoadingHospitals(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      setHospitalPickVisible(false);
      setHospitalQuery('');
      return;
    }
    void loadHospitals();
  }, [visible, loadHospitals]);

  useEffect(() => {
    if (!visible) return;
    if (mode === 'create') {
      const e = emptyMedDoctorRow();
      setDraft({ ...e, title: normalizeTitle(e.title) });
      return;
    }
    if (doctor) {
      setDraft({
        ...doctor,
        title: normalizeTitle(doctor.title),
      });
    }
  }, [visible, mode, doctor]);

  function rowMerge(prev: MedDoctorRow | null): MedDoctorRow {
    if (prev) return prev;
    if (mode === 'create') return emptyMedDoctorRow();
    return doctor!;
  }

  function applyHospital(h: HospitalPickItem) {
    setDraft((p) => ({
      ...rowMerge(p),
      hospitalId: h.id,
      hospitalCode: h.code,
      hospitalName: h.name,
    }));
    setHospitalPickVisible(false);
    setHospitalQuery('');
  }

  const filteredHospitals = useMemo(() => {
    const q = hospitalQuery.trim().toLowerCase().replace(/ı/g, 'i').replace(/İ/g, 'i');
    if (!q) return hospitalList;
    return hospitalList.filter(
      (h) =>
        h.name.toLowerCase().replace(/ı/g, 'i').includes(q) ||
        h.code.toLowerCase().replace(/ı/g, 'i').includes(q)
    );
  }, [hospitalList, hospitalQuery]);

  function requestCloseMain() {
    if (hospitalPickVisible) {
      setHospitalPickVisible(false);
      return;
    }
    onClose();
  }

  async function save() {
    const current = draft ?? (mode === 'create' ? emptyMedDoctorRow() : doctor);
    if (!current || saving) return;

    if (current.title !== 1 && current.title !== 2 && current.title !== 3) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Ünvan seçin.' });
      return;
    }
    if (current.hospitalId == null) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Hastane seçin.' });
      return;
    }

    if (!current.code.trim() || !current.firstName.trim() || !current.lastName.trim()) {
      showErrorToast({
        title: 'Eksik bilgi',
        message: 'Kod, ad ve soyad zorunludur.',
      });
      return;
    }

    setSaving(true);
    try {
      const commonBase = {
        Code: current.code.trim() || NULL,
        FirstName: current.firstName.trim() || NULL,
        LastName: current.lastName.trim() || NULL,
        IsActive: current.isActive,
        Title: current.title,
        HospitalId: current.hospitalId,
        HospitalCode: current.hospitalCode.trim() || NULL,
        HospitalName: current.hospitalName.trim() || NULL,
      };

      if (mode === 'create') {
        const body = {
          ...commonBase,
          SearchString: NULL,
          Id: -1,
          RowGuid: NULL,
          CreatedBy: NULL,
          CreatedAt: NULL,
          UpdatedBy: NULL,
          UpdatedAt: NULL,
        };
        const resp = await apiPostJson<MedDoctorUpsertResponse>('/api/Data/MedDoctor/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const raw = resp?.Result;
        const apiRow = Array.isArray(raw) ? raw[0] : raw;
        if (!apiRow || typeof apiRow.Id !== 'number') {
          throw new Error('Sunucu yanıt vermedi.');
        }
        const mapped = mapMedDoctorApiRow(apiRow);
        if (!mapped) throw new Error('Kayıt oluşturulamadı.');
        onSaved(mapped);
        showSuccessToast({ title: 'Oluşturuldu', message: 'Yeni doktor kaydedildi.' });
      } else {
        const body = {
          ...commonBase,
          SearchString: current.searchString.trim() || NULL,
          Id: current.id,
          RowGuid: current.rowGuid ?? NULL,
          CreatedBy: current.createdBy ?? NULL,
          CreatedAt: current.createdAt ?? NULL,
          UpdatedBy: current.updatedBy ?? NULL,
          UpdatedAt: current.updatedAt ?? NULL,
        };
        const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
          `/api/Data/MedDoctor/${current.id}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        onSaved({
          ...current,
          title: current.title,
          hospitalId: current.hospitalId,
          code: current.code.trim(),
          firstName: current.firstName.trim(),
          lastName: current.lastName.trim(),
          hospitalCode: current.hospitalCode.trim(),
          hospitalName: current.hospitalName.trim(),
        });
        showSuccessToast({ title: 'Kaydedildi', message: 'Doktor güncellendi.' });
      }
      onClose();
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: 'Hata',
        message: e instanceof Error ? e.message : 'Kaydedilemedi.',
      });
    } finally {
      setSaving(false);
    }
  }

  const d = draft ?? (mode === 'create' ? emptyMedDoctorRow() : doctor);
  if (!visible || !d) return null;

  const hospitalLabel =
    d.hospitalId != null && (d.hospitalName.trim() || d.hospitalCode.trim())
      ? `${d.hospitalName.trim()}${d.hospitalCode.trim() ? ` (${d.hospitalCode})` : ''}`
      : null;

  function closeHospitalPicker() {
    setHospitalPickVisible(false);
    setHospitalQuery('');
  }

  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={requestCloseMain}>
      <View style={styles.modalRoot}>
        <KeyboardAvoidingView
          style={styles.keyboardAvoid}
          behavior={Platform.select({ ios: 'padding', android: 'height' })}>
          <Pressable style={styles.backdrop} onPress={requestCloseMain} />

          <View style={[styles.sheet, { paddingBottom: 12 + insets.bottom }]}>
            <View style={styles.handle} />

            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <MaterialIcons name="badge" size={18} color={PRIMARY} />
                <Text style={styles.headerTitle} numberOfLines={1}>
                  {mode === 'create' ? 'Yeni doktor' : 'Doktor düzenle'}
                </Text>
              </View>
              <View style={styles.headerActions}>
                <Pressable
                  onPress={save}
                  disabled={saving}
                  style={[styles.headerBtn, styles.headerBtnPrimary]}
                  accessibilityRole="button"
                  accessibilityLabel="Kaydet">
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <MaterialIcons name="save" size={18} color="#FFFFFF" />
                  )}
                </Pressable>
                <Pressable
                  onPress={requestCloseMain}
                  style={[styles.headerBtn, styles.headerBtnGhost]}
                  accessibilityRole="button"
                  accessibilityLabel="Kapat">
                  <MaterialIcons name="close" size={18} color={MUTED} />
                </Pressable>
              </View>
            </View>

            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.bodyContent}
              keyboardShouldPersistTaps="handled">
              <Text style={styles.metaLine}>
                {mode === 'create' ? 'Yeni kayıt' : `Kayıt no: ${d.id}`}
              </Text>

              <View style={styles.section}>
                <Text style={styles.label}>Kod</Text>
                <TextInput
                  value={d.code}
                  onChangeText={(code) => setDraft((p) => ({ ...rowMerge(p), code }))}
                  placeholder="ör. OMERASLAN"
                  placeholderTextColor={MUTED}
                  style={styles.input}
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
                <Text style={[styles.label, styles.labelGap]}>Ad</Text>
                <TextInput
                  value={d.firstName}
                  onChangeText={(firstName) => setDraft((p) => ({ ...rowMerge(p), firstName }))}
                  placeholderTextColor={MUTED}
                  style={styles.input}
                />
                <Text style={[styles.label, styles.labelGap]}>Soyad</Text>
                <TextInput
                  value={d.lastName}
                  onChangeText={(lastName) => setDraft((p) => ({ ...rowMerge(p), lastName }))}
                  placeholderTextColor={MUTED}
                  style={styles.input}
                />

                <Text style={[styles.label, styles.labelGap]}>Ünvan</Text>
                <View style={styles.typeRow}>
                  {DOCTOR_TITLE_OPTIONS.map((opt) => {
                    const sel = d.title === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        onPress={() =>
                          setDraft((p) => ({ ...rowMerge(p), title: opt.value }))
                        }
                        style={[styles.typeChip, sel && styles.typeChipOn]}
                        accessibilityRole="button">
                        <Text style={[styles.typeChipText, sel && styles.typeChipTextOn]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.label, styles.labelGap]}>Hastane</Text>
                <Pressable
                  onPress={() => setHospitalPickVisible(true)}
                  style={[
                    styles.selectBtn,
                    hospitalLabel ? styles.selectBtnFilled : null,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Hastane seç">
                  <MaterialIcons
                    name="local-hospital"
                    size={18}
                    color={hospitalLabel ? PRIMARY : MUTED}
                  />
                  <Text
                    style={[
                      styles.selectBtnText,
                      !hospitalLabel && styles.selectBtnPlaceholder,
                    ]}
                    numberOfLines={2}>
                    {hospitalLabel ?? 'Hastane seçin'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={20} color={MUTED} />
                </Pressable>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Aktif</Text>
                  <Switch
                    value={d.isActive}
                    onValueChange={(isActive) =>
                      setDraft((p) => ({ ...rowMerge(p), isActive }))
                    }
                    trackColor={{ false: BORDER, true: '#93C5FD' }}
                    thumbColor={d.isActive ? PRIMARY : '#F4F4F5'}
                  />
                </View>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>

        {hospitalPickVisible ? (
          <View style={styles.hospitalOverlay}>
            <Pressable style={styles.hospitalDim} onPress={closeHospitalPicker} />
            <View style={[styles.hospitalSheet, { paddingBottom: 16 + insets.bottom }]}>
              <View style={styles.hospitalSheetHeader}>
                <Text style={styles.hospitalSheetTitle}>Hastane seç</Text>
                <Pressable
                  onPress={closeHospitalPicker}
                  hitSlop={8}
                  accessibilityRole="button">
                  <MaterialIcons name="close" size={22} color={MUTED} />
                </Pressable>
              </View>
              <View style={styles.hospitalSearch}>
                <MaterialIcons name="search" size={18} color={MUTED} />
                <TextInput
                  value={hospitalQuery}
                  onChangeText={setHospitalQuery}
                  placeholder="Kod veya ad ile ara…"
                  placeholderTextColor={MUTED}
                  style={styles.hospitalSearchInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {loadingHospitals ? (
                <View style={styles.hospitalLoading}>
                  <ActivityIndicator color={PRIMARY} />
                  <Text style={styles.hospitalLoadingText}>Hastaneler yükleniyor…</Text>
                </View>
              ) : (
                <FlatList
                  data={filteredHospitals}
                  keyExtractor={(it) => String(it.id)}
                  style={styles.hospitalList}
                  keyboardShouldPersistTaps="handled"
                  ListEmptyComponent={
                    <Text style={styles.hospitalEmpty}>Sonuç yok</Text>
                  }
                  renderItem={({ item }) => {
                    const selected = d.hospitalId === item.id;
                    return (
                      <Pressable
                        onPress={() => applyHospital(item)}
                        style={[styles.hospitalRow, selected && styles.hospitalRowSelected]}
                        accessibilityRole="button">
                        <MaterialIcons
                          name="local-hospital"
                          size={18}
                          color={selected ? PRIMARY : MUTED}
                        />
                        <View style={styles.hospitalRowText}>
                          <Text
                            style={[styles.hospitalName, selected && styles.hospitalNameSelected]}
                            numberOfLines={2}>
                            {item.name || '—'}
                          </Text>
                          <Text style={styles.hospitalCode} numberOfLines={1}>
                            {item.code || '—'}
                          </Text>
                        </View>
                        {selected ? (
                          <MaterialIcons name="check-circle" size={20} color={PRIMARY} />
                        ) : null}
                      </Pressable>
                    );
                  }}
                />
              )}
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1 },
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
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  headerTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1 },
  headerActions: { flexDirection: 'row', gap: 8 },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnPrimary: { backgroundColor: PRIMARY },
  headerBtnGhost: { backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: BORDER },
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
  metaLine: { color: MUTED, fontSize: 12, fontWeight: '700', marginBottom: 12 },
  section: {
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BG,
    padding: 14,
  },
  label: { color: MUTED, fontSize: 12, fontWeight: '800' },
  labelGap: { marginTop: 6 },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
    color: TEXT,
  },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeChip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  typeChipOn: { borderColor: PRIMARY, backgroundColor: 'rgba(31,47,85,0.08)' },
  typeChipText: { fontSize: 14, fontWeight: '800', color: MUTED },
  typeChipTextOn: { color: PRIMARY },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    paddingHorizontal: 12,
  },
  selectBtnFilled: { borderColor: '#93C5FD' },
  selectBtnText: { flex: 1, fontSize: 14, fontWeight: '700', color: TEXT },
  selectBtnPlaceholder: { color: MUTED, fontWeight: '600' },
  switchRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: { color: TEXT, fontSize: 15, fontWeight: '700' },
  /** İkinci Modal kullanılmıyor: RN’de üst üste Modal genelde altta kalır; tek Modal içinde overlay. */
  hospitalOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    elevation: 100,
    flexDirection: 'column',
  },
  hospitalDim: {
    flex: 1,
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  hospitalSheet: {
    width: '100%',
    backgroundColor: CARD,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '78%',
    minHeight: 280,
    paddingTop: 12,
    elevation: 8,
  },
  hospitalSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  hospitalSheetTitle: { fontSize: 17, fontWeight: '900', color: TEXT },
  hospitalSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BG,
  },
  hospitalSearchInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: TEXT,
    paddingVertical: 8,
  },
  hospitalList: { flexGrow: 0, maxHeight: 420 },
  hospitalLoading: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 10,
  },
  hospitalLoadingText: { color: MUTED, fontSize: 13, fontWeight: '600' },
  hospitalEmpty: {
    textAlign: 'center',
    color: MUTED,
    paddingVertical: 24,
    fontWeight: '600',
  },
  hospitalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  hospitalRowSelected: { backgroundColor: 'rgba(31,47,85,0.06)' },
  hospitalRowText: { flex: 1, minWidth: 0 },
  hospitalName: { fontSize: 15, fontWeight: '800', color: TEXT },
  hospitalNameSelected: { color: PRIMARY },
  hospitalCode: { fontSize: 12, fontWeight: '600', color: MUTED, marginTop: 2 },
});
