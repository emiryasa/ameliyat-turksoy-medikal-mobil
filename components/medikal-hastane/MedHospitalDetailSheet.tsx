import {
  BG,
  BORDER,
  CARD,
  MUTED,
  PRIMARY,
  TEXT,
} from '@/components/fatura-esleme/constants';
import { EditableSheetHeaderTrailing } from '@/components/common/EditableSheetHeaderTrailing';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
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

import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { apiDeleteDataRow } from '@/utils/dataEntityDelete';
import { showErrorToast, showSuccessToast } from '@/utils/toast';

import { HOSPITAL_TYPE_OPTIONS } from './constants';
import { mapMedHospitalApiRow } from './useMedikalHastane';
import { emptyMedHospitalRow, type MedHospitalRow, type MedHospitalUpsertResponse } from './types';

const NULL = '[[NULL]]';

type Props = {
  visible: boolean;
  mode: 'create' | 'edit';
  hospital: MedHospitalRow | null;
  onClose: () => void;
  onSaved: (row: MedHospitalRow) => void;
  onDeleted: (id: number) => void;
};

function parseOptionalId(s: string): { ok: true; v: number | null } | { ok: false } {
  const t = s.trim();
  if (!t) return { ok: true, v: null };
  const n = Number.parseInt(t, 10);
  if (!Number.isFinite(n)) return { ok: false };
  return { ok: true, v: n };
}

export function MedHospitalDetailSheet({ visible, mode, hospital, onClose, onSaved, onDeleted }: Props) {
  const insets = useSafeAreaInsets();
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draft, setDraft] = useState<MedHospitalRow | null>(null);
  const [firmIdText, setFirmIdText] = useState('');
  const [zoneIdText, setZoneIdText] = useState('');

  useEffect(() => {
    if (!visible) return;
    if (mode === 'create') {
      setDraft(emptyMedHospitalRow());
      setFirmIdText('');
      setZoneIdText('');
      return;
    }
    if (hospital) {
      const typeOk =
        hospital.type === 1 || hospital.type === 2 || hospital.type === 3 ? hospital.type : 1;
      setDraft({ ...hospital, type: typeOk });
      setFirmIdText(hospital.firmId != null ? String(hospital.firmId) : '');
      setZoneIdText(hospital.zoneId != null ? String(hospital.zoneId) : '');
    }
  }, [visible, mode, hospital]);

  function rowMerge(prev: MedHospitalRow | null): MedHospitalRow {
    if (prev) return prev;
    if (mode === 'create') return emptyMedHospitalRow();
    return hospital!;
  }

  async function executeDelete(recordId: number) {
    if (deleting || saving) return;
    setDeleting(true);
    try {
      await apiDeleteDataRow('MedHospital', recordId);
      onDeleted(recordId);
      showSuccessToast({ title: 'Silindi', message: 'Hastane kaydı silindi.' });
      onClose();
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: 'Hata',
        message: e instanceof Error ? e.message : 'Silinemedi.',
      });
    } finally {
      setDeleting(false);
    }
  }

  function promptDelete() {
    if (mode !== 'edit' || !hospital) return;
    const label =
      `${hospital.name || hospital.shortName || hospital.code || ''}`.trim() || `#${hospital.id}`;
    Alert.alert(
      'Kaydı sil',
      `"${label}" kaydı kalıcı olarak silinecek. Emin misiniz?`,
      [
        { text: 'İptal', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: () => void executeDelete(hospital.id) },
      ]
    );
  }

  async function save() {
    const current =
      draft ?? (mode === 'create' ? emptyMedHospitalRow() : hospital);
    if (!current || saving || deleting) return;
    const firm = parseOptionalId(firmIdText);
    const zone = parseOptionalId(zoneIdText);
    if (!firm.ok || !zone.ok) {
      showErrorToast({
        title: 'Geçersiz değer',
        message: 'Firma Id ve Bölge Id yalnızca sayı veya boş olmalıdır.',
      });
      return;
    }
    if (!current.code.trim() || !current.name.trim() || !current.shortName.trim()) {
      showErrorToast({
        title: 'Eksik bilgi',
        message: 'Kod, ad ve kısa ad zorunludur.',
      });
      return;
    }
    if (current.type !== 1 && current.type !== 2 && current.type !== 3) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Hastane tipini seçin.' });
      return;
    }

    setSaving(true);
    try {
      const common = {
        Code: current.code.trim() || NULL,
        Name: current.name.trim() || NULL,
        ShortName: current.shortName.trim() || NULL,
        TaxOffice: current.taxOffice.trim() || NULL,
        TaxNumber: current.taxNumber.trim() || NULL,
        City: current.city.trim() || NULL,
        District: current.district.trim() || NULL,
        Address: current.address.trim() || NULL,
        Description: current.description.trim() || NULL,
        Email: current.email.trim() || NULL,
        FirmId: firm.v != null ? firm.v : NULL,
        FirmCode: current.firmCode.trim() || NULL,
        FirmName: current.firmName.trim() || NULL,
        ZoneId: zone.v != null ? zone.v : NULL,
        ZoneCode: current.zoneCode.trim() || NULL,
        ZoneName: current.zoneName.trim() || NULL,
        IsActive: current.isActive,
        Type: current.type,
        SearchString: current.searchString.trim() || NULL,
      };

      if (mode === 'create') {
        const body = {
          ...common,
          Id: -1,
          RowGuid: NULL,
          CreatedBy: NULL,
          CreatedAt: NULL,
          UpdatedBy: NULL,
          UpdatedAt: NULL,
        };
        const resp = await apiPostJson<MedHospitalUpsertResponse>(
          '/api/Data/MedHospital/0',
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        const raw = resp?.Result;
        const apiRow = Array.isArray(raw) ? raw[0] : raw;
        if (!apiRow || typeof apiRow.Id !== 'number') {
          throw new Error('Sunucu yanıt vermedi.');
        }
        const mapped = mapMedHospitalApiRow(apiRow);
        if (!mapped) throw new Error('Kayıt oluşturulamadı.');
        onSaved(mapped);
        showSuccessToast({ title: 'Oluşturuldu', message: 'Yeni hastane kaydedildi.' });
      } else {
        const body = {
          ...common,
          Id: current.id,
          RowGuid: current.rowGuid ?? NULL,
          CreatedBy: current.createdBy ?? NULL,
          CreatedAt: current.createdAt ?? NULL,
          UpdatedBy: current.updatedBy ?? NULL,
          UpdatedAt: current.updatedAt ?? NULL,
        };
        const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
          `/api/Data/MedHospital/${current.id}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);

        const next: MedHospitalRow = {
          ...current,
          firmId: firm.v,
          zoneId: zone.v,
        };
        onSaved(next);
        showSuccessToast({ title: 'Kaydedildi', message: 'Hastane bilgileri güncellendi.' });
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

  const d = draft ?? (mode === 'create' ? emptyMedHospitalRow() : hospital);
  if (!visible || !d) return null;

  return (
    <Modal transparent visible={visible} animationType="slide"
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={[styles.sheet, { paddingBottom: 12 + insets.bottom }]}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <Pressable
              onPress={onClose}
              style={styles.headerBackBtn}
              accessibilityRole="button"
              accessibilityLabel="Geri">
              <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
            </Pressable>
            <Text style={styles.headerTitleCenter} numberOfLines={1}>
              {mode === 'create' ? 'Yeni hastane' : 'Hastane düzenle'}
            </Text>
            <EditableSheetHeaderTrailing
              showDelete={mode === 'edit'}
              saving={saving}
              deleting={deleting}
              onPressDelete={promptDelete}
              onPressSave={save}
            />
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled">
            <Text style={styles.metaLine}>
              {mode === 'create' ? 'Yeni kayıt' : `Kayıt no: ${d.id}`}
            </Text>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Temel</Text>
              <Field
                label="Kod"
                value={d.code}
                onChangeText={(code) =>
                  setDraft((p) => ({ ...rowMerge(p), code }))
                }
              />
              <Field
                label="Ad"
                value={d.name}
                onChangeText={(name) =>
                  setDraft((p) => ({ ...rowMerge(p), name }))
                }
              />
              <Field
                label="Kısa ad"
                value={d.shortName}
                onChangeText={(shortName) =>
                  setDraft((p) => ({ ...rowMerge(p), shortName }))
                }
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Hastane tipi</Text>
              <View style={styles.typeRow}>
                {HOSPITAL_TYPE_OPTIONS.map((opt) => {
                  const sel = d.type === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() =>
                        setDraft((p) => ({ ...rowMerge(p), type: opt.value }))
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
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Durum</Text>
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

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Vergi</Text>
              <Field
                label="Vergi dairesi"
                value={d.taxOffice}
                onChangeText={(taxOffice) =>
                  setDraft((p) => ({ ...rowMerge(p), taxOffice }))
                }
              />
              <Field
                label="Vergi no"
                value={d.taxNumber}
                onChangeText={(taxNumber) =>
                  setDraft((p) => ({ ...rowMerge(p), taxNumber }))
                }
                keyboardType="numbers-and-punctuation"
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Adres</Text>
              <Field
                label="Şehir"
                value={d.city}
                onChangeText={(city) =>
                  setDraft((p) => ({ ...rowMerge(p), city }))
                }
              />
              <Field
                label="İlçe"
                value={d.district}
                onChangeText={(district) =>
                  setDraft((p) => ({ ...rowMerge(p), district }))
                }
              />
              <Field
                label="Adres"
                value={d.address}
                onChangeText={(address) =>
                  setDraft((p) => ({ ...rowMerge(p), address }))
                }
                multiline
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>İletişim ve not</Text>
              <Field
                label="E-posta"
                value={d.email}
                onChangeText={(email) =>
                  setDraft((p) => ({ ...rowMerge(p), email }))
                }
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <Field
                label="Açıklama"
                value={d.description}
                onChangeText={(description) =>
                  setDraft((p) => ({ ...rowMerge(p), description }))
                }
                multiline
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Firma</Text>
              <Field
                label="Firma Id"
                value={firmIdText}
                onChangeText={setFirmIdText}
                keyboardType="number-pad"
              />
              <Field
                label="Firma kodu"
                value={d.firmCode}
                onChangeText={(firmCode) =>
                  setDraft((p) => ({ ...rowMerge(p), firmCode }))
                }
              />
              <Field
                label="Firma adı"
                value={d.firmName}
                onChangeText={(firmName) =>
                  setDraft((p) => ({ ...rowMerge(p), firmName }))
                }
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Bölge</Text>
              <Field
                label="Bölge Id"
                value={zoneIdText}
                onChangeText={setZoneIdText}
                keyboardType="number-pad"
              />
              <Field
                label="Bölge kodu"
                value={d.zoneCode}
                onChangeText={(zoneCode) =>
                  setDraft((p) => ({ ...rowMerge(p), zoneCode }))
                }
              />
              <Field
                label="Bölge adı"
                value={d.zoneName}
                onChangeText={(zoneName) =>
                  setDraft((p) => ({ ...rowMerge(p), zoneName }))
                }
              />
            </View>

          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({
  label,
  value,
  onChangeText,
  multiline,
  keyboardType,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  multiline?: boolean;
  keyboardType?: 'default' | 'email-address' | 'numbers-and-punctuation' | 'number-pad';
  autoCapitalize?: 'none' | 'sentences';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={MUTED}
        style={[styles.input, multiline && styles.inputMultiline]}
        multiline={!!multiline}
        keyboardType={keyboardType ?? 'default'}
        autoCapitalize={autoCapitalize ?? 'sentences'}
      />
    </View>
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
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: 16, paddingTop: 12, gap: 14, paddingBottom: 28 },
  metaLine: { color: MUTED, fontSize: 12, fontWeight: '700' },
  section: {
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BG,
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
    fontSize: 14,
    fontWeight: '600',
    color: TEXT,
  },
  inputMultiline: { minHeight: 88, paddingTop: 10, textAlignVertical: 'top' },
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: { color: TEXT, fontSize: 15, fontWeight: '700' },
});
