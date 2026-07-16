import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type UnitApiRow = {
  UnitType?: number | null;
  Code?: string | null;
  Name?: string[] | string | null;
  RowGuid?: string | null;
  Id?: number | null;
};

type TaxRateApiRow = {
  TaxType?: number | null;
  Code?: string | null;
  Rate?: number | null;
  RowGuid?: string | null;
  Id?: number | null;
};

type LookupResponse<T> = {
  Result?: {
    Data?: T[] | null;
  } | null;
  Succeded?: boolean;
  Message?: string;
};

type EnumResponse = {
  Result?: EnumItem[] | null;
  Succeded?: boolean;
  Message?: string;
};

type EnumItem = {
  Id?: number | null;
  Text?: string[] | string | null;
};

type UnitRow = {
  id: number;
  code: string;
  name: string;
  unitType: number | null;
  rowGuid: string | null;
};

type TaxRateRow = {
  id: number;
  code: string;
  rate: number | null;
  taxType: number | null;
  rowGuid: string | null;
};

const TAX_TYPE_OPTIONS = [
  { value: 1, label: 'KDV' },
  { value: 2, label: 'ÖTV' },
] as const;

const PAGE_SIZE = 20;
const LIST_PAYLOAD = {
  Format: null,
  Filter: [] as unknown[],
  Sort: null,
  Page: {
    Size: PAGE_SIZE,
    TotalCount: -1,
    PageCount: 1,
    Number: 1,
  },
};

function mapUnitRow(it: UnitApiRow): UnitRow | null {
  if (typeof it.Id !== 'number') return null;
  const firstName =
    Array.isArray(it.Name) ? (it.Name[0] ?? '') : typeof it.Name === 'string' ? it.Name : '';
  return {
    id: it.Id,
    code: (it.Code ?? '').trim(),
    name: firstName.trim(),
    unitType: typeof it.UnitType === 'number' ? it.UnitType : null,
    rowGuid: typeof it.RowGuid === 'string' && it.RowGuid.trim() ? it.RowGuid.trim() : null,
  };
}

function mapTaxRateRow(it: TaxRateApiRow): TaxRateRow | null {
  if (typeof it.Id !== 'number') return null;
  return {
    id: it.Id,
    code: (it.Code ?? '').trim(),
    rate: typeof it.Rate === 'number' ? it.Rate : null,
    taxType: typeof it.TaxType === 'number' ? it.TaxType : null,
    rowGuid: typeof it.RowGuid === 'string' && it.RowGuid.trim() ? it.RowGuid.trim() : null,
  };
}

function formatRate(rate: number | null) {
  if (rate == null) return '-';
  const value = Number.isInteger(rate) ? String(rate) : rate.toFixed(2).replace('.', ',');
  return `%${value}`;
}

function enumLabel(text: EnumItem['Text']) {
  if (Array.isArray(text)) return (text[0] ?? '').trim();
  if (typeof text === 'string') return text.trim();
  return '';
}

function taxTypeLabel(taxType: number | null) {
  const found = TAX_TYPE_OPTIONS.find((x) => x.value === taxType);
  return found?.label ?? (taxType == null ? '-' : `Tip ${taxType}`);
}

function unitTypeDisplayLabel(unitType: number | null, map: Record<number, string>) {
  if (unitType == null) return '-';
  return map[unitType] ?? `Tip ${unitType}`;
}

function buildUnitTypeMap(resp: EnumResponse | null | undefined) {
  return (resp?.Result ?? []).reduce<Record<number, string>>((acc, item) => {
    if (typeof item?.Id === 'number') {
      const label = enumLabel(item.Text);
      acc[item.Id] = label || `Tip ${item.Id}`;
    }
    return acc;
  }, {});
}

function firstApiResult<T>(raw: T | T[] | null | undefined): T | null {
  if (raw == null) return null;
  return Array.isArray(raw) ? (raw[0] ?? null) : raw;
}

type UpsertResponse<T> = {
  Result?: T | T[] | null;
  Succeded?: boolean;
  Message?: string;
};

export default function FizikselBirimTanimlari() {
  const insets = useSafeAreaInsets();
  const [units, setUnits] = React.useState<UnitRow[]>([]);
  const [taxRates, setTaxRates] = React.useState<TaxRateRow[]>([]);
  const [unitTypeMap, setUnitTypeMap] = React.useState<Record<number, string>>({});
  const [loading, setLoading] = React.useState(true);
  const [refreshingUnits, setRefreshingUnits] = React.useState(false);
  const [refreshingTax, setRefreshingTax] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [filterSheet, setFilterSheet] = React.useState<'unit' | 'tax' | null>(null);
  const [unitFilterUnitTypeId, setUnitFilterUnitTypeId] = React.useState<number | null>(null);
  const [unitFilterCode, setUnitFilterCode] = React.useState('');
  const [unitFilterName, setUnitFilterName] = React.useState('');
  const [taxFilterTaxType, setTaxFilterTaxType] = React.useState<number | null>(null);
  const [taxFilterCode, setTaxFilterCode] = React.useState('');
  const [taxFilterRate, setTaxFilterRate] = React.useState('');

  const [unitEditorOpen, setUnitEditorOpen] = React.useState(false);
  const [taxEditorOpen, setTaxEditorOpen] = React.useState(false);
  const [editingUnit, setEditingUnit] = React.useState<UnitRow | null>(null);
  const [editingTaxRate, setEditingTaxRate] = React.useState<TaxRateRow | null>(null);
  const [unitCodeDraft, setUnitCodeDraft] = React.useState('');
  const [unitNameDraft, setUnitNameDraft] = React.useState('');
  const [unitTypeDraft, setUnitTypeDraft] = React.useState<number | null>(null);
  const [taxCodeDraft, setTaxCodeDraft] = React.useState('');
  const [taxRateDraft, setTaxRateDraft] = React.useState('');
  const [taxTypeDraft, setTaxTypeDraft] = React.useState<number>(1);
  const [taxSaving, setTaxSaving] = React.useState(false);
  const [unitSaving, setUnitSaving] = React.useState(false);
  const [unitFormMode, setUnitFormMode] = React.useState<'create' | 'edit'>('edit');
  const [taxFormMode, setTaxFormMode] = React.useState<'create' | 'edit'>('edit');

  const fetchAll = React.useCallback(async () => {
    setError(null);
    const [unitResp, taxResp, unitTypeResp] = await Promise.all([
      apiPostJson<LookupResponse<UnitApiRow>>('/api/Data/Unit', LIST_PAYLOAD),
      apiPostJson<LookupResponse<TaxRateApiRow>>('/api/Data/TaxRate', LIST_PAYLOAD),
      apiPostJson<EnumResponse>('/api/data/enum/enum:Base.UnitType', LIST_PAYLOAD),
    ]);
    assertSucceded(unitResp);
    assertSucceded(taxResp);
    assertSucceded(unitTypeResp);
    const nextUnits = (unitResp?.Result?.Data ?? []).map(mapUnitRow).filter((r): r is UnitRow => r != null);
    const nextTaxRates = (taxResp?.Result?.Data ?? [])
      .map(mapTaxRateRow)
      .filter((r): r is TaxRateRow => r != null);
    setUnits(nextUnits);
    setTaxRates(nextTaxRates);
    setUnitTypeMap(buildUnitTypeMap(unitTypeResp));
  }, []);

  const refreshUnitsOnly = React.useCallback(async () => {
    setError(null);
    const [unitResp, unitTypeResp] = await Promise.all([
      apiPostJson<LookupResponse<UnitApiRow>>('/api/Data/Unit', LIST_PAYLOAD),
      apiPostJson<EnumResponse>('/api/data/enum/enum:Base.UnitType', LIST_PAYLOAD),
    ]);
    assertSucceded(unitResp);
    assertSucceded(unitTypeResp);
    const nextUnits = (unitResp?.Result?.Data ?? []).map(mapUnitRow).filter((r): r is UnitRow => r != null);
    setUnits(nextUnits);
    setUnitTypeMap(buildUnitTypeMap(unitTypeResp));
  }, []);

  const refreshTaxOnly = React.useCallback(async () => {
    setError(null);
    const taxResp = await apiPostJson<LookupResponse<TaxRateApiRow>>('/api/Data/TaxRate', LIST_PAYLOAD);
    assertSucceded(taxResp);
    const nextTaxRates = (taxResp?.Result?.Data ?? [])
      .map(mapTaxRateRow)
      .filter((r): r is TaxRateRow => r != null);
    setTaxRates(nextTaxRates);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        await fetchAll();
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Veriler alınamadı.');
          setUnits([]);
          setTaxRates([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  async function onRefreshUnits() {
    setRefreshingUnits(true);
    try {
      await refreshUnitsOnly();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Birimler yenilenemedi.';
      setError(msg);
      showErrorToast({ title: 'Hata', message: msg });
    } finally {
      setRefreshingUnits(false);
    }
  }

  async function onRefreshTax() {
    setRefreshingTax(true);
    try {
      await refreshTaxOnly();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'KDV listesi yenilenemedi.';
      setError(msg);
      showErrorToast({ title: 'Hata', message: msg });
    } finally {
      setRefreshingTax(false);
    }
  }

  const visibleUnits = React.useMemo(() => {
    const codeQ = unitFilterCode.trim().toLocaleLowerCase('tr-TR');
    const nameQ = unitFilterName.trim().toLocaleLowerCase('tr-TR');
    const typeId = unitFilterUnitTypeId;
    if (!codeQ && !nameQ && typeId == null) return units;
    return units.filter((x) => {
      if (typeId != null && x.unitType !== typeId) return false;
      if (codeQ && !x.code.toLocaleLowerCase('tr-TR').includes(codeQ)) return false;
      if (nameQ && !x.name.toLocaleLowerCase('tr-TR').includes(nameQ)) return false;
      return true;
    });
  }, [unitFilterCode, unitFilterName, unitFilterUnitTypeId, units]);

  const unitTypeOptions = React.useMemo(
    () =>
      Object.entries(unitTypeMap)
        .map(([id, label]) => ({ value: Number(id), label }))
        .filter((x) => Number.isFinite(x.value))
        .sort((a, b) => a.value - b.value),
    [unitTypeMap]
  );

  const visibleTaxRates = React.useMemo(() => {
    const codeQ = taxFilterCode.trim().toLocaleLowerCase('tr-TR');
    const rateQ = taxFilterRate.trim().replace(',', '.');
    const taxTypeId = taxFilterTaxType;
    if (!codeQ && !rateQ && taxTypeId == null) return taxRates;
    return taxRates.filter((x) => {
      if (taxTypeId != null && x.taxType !== taxTypeId) return false;
      if (codeQ && !x.code.toLocaleLowerCase('tr-TR').includes(codeQ)) return false;
      if (rateQ) {
        if (x.rate == null) return false;
        const asNum = Number(rateQ);
        if (Number.isFinite(asNum)) {
          if (Math.abs(x.rate - asNum) > 1e-6) return false;
        } else if (!String(x.rate).toLowerCase().includes(rateQ.toLowerCase())) {
          return false;
        }
      }
      return true;
    });
  }, [taxFilterCode, taxFilterRate, taxFilterTaxType, taxRates]);

  function openUnitCreate() {
    setUnitFormMode('create');
    setEditingUnit(null);
    setUnitCodeDraft('');
    setUnitNameDraft('');
    setUnitTypeDraft(unitTypeOptions[0]?.value ?? null);
    setUnitEditorOpen(true);
  }

  function openUnitEditor(item: UnitRow) {
    setUnitFormMode('edit');
    setEditingUnit(item);
    setUnitCodeDraft(item.code);
    setUnitNameDraft(item.name);
    const fallbackType = unitTypeOptions[0]?.value ?? null;
    setUnitTypeDraft(item.unitType != null ? item.unitType : fallbackType);
    setUnitEditorOpen(true);
  }

  async function saveUnitEdit() {
    if (unitTypeDraft == null) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Birim tipi seçin.' });
      return;
    }
    const code = unitCodeDraft.trim();
    if (!code) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Kod zorunludur.' });
      return;
    }
    const nameText = unitNameDraft.trim() || code;
    setUnitSaving(true);
    try {
      if (unitFormMode === 'create') {
        const body = {
          UnitType: unitTypeDraft,
          Code: code,
          Name: [nameText],
          RowGuid: '',
          Id: -1,
        };
        const resp = await apiPostJson<UpsertResponse<UnitApiRow>>('/api/Data/Unit/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const apiRow = firstApiResult(resp?.Result);
        const mapped = apiRow ? mapUnitRow(apiRow) : null;
        if (!mapped) throw new Error('Sunucu yanıt vermedi.');
        setUnits((prev) => {
          const rest = prev.filter((u) => u.id !== mapped.id);
          return [mapped, ...rest];
        });
        setUnitEditorOpen(false);
        showSuccessToast({ title: 'Oluşturuldu', message: 'Yeni birim kaydedildi.' });
        return;
      }
      if (!editingUnit) return;
      const body = {
        UnitType: unitTypeDraft,
        Code: code,
        Name: [nameText],
        RowGuid: editingUnit.rowGuid ?? '',
        Id: editingUnit.id,
      };
      const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/Unit/${editingUnit.id}`,
        { Body: body, Format: null }
      );
      assertSucceded(resp);
      const next: UnitRow = {
        ...editingUnit,
        code,
        name: nameText,
        unitType: unitTypeDraft,
      };
      setUnits((prev) => prev.map((u) => (u.id === next.id ? next : u)));
      setUnitEditorOpen(false);
      showSuccessToast({ title: 'Kaydedildi', message: 'Birim güncellendi.' });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: 'Hata',
        message: e instanceof Error ? e.message : 'Kayıt başarısız.',
      });
    } finally {
      setUnitSaving(false);
    }
  }

  function openTaxCreate() {
    setTaxFormMode('create');
    setEditingTaxRate(null);
    setTaxCodeDraft('');
    setTaxRateDraft('');
    setTaxTypeDraft(1);
    setTaxEditorOpen(true);
  }

  function openTaxEditor(item: TaxRateRow) {
    setTaxFormMode('edit');
    setEditingTaxRate(item);
    setTaxCodeDraft(item.code);
    setTaxRateDraft(item.rate == null ? '' : String(item.rate));
    setTaxTypeDraft(item.taxType === 2 ? 2 : 1);
    setTaxEditorOpen(true);
  }

  async function saveTaxEdit() {
    const normalized = taxRateDraft.trim().replace(',', '.');
    const numericRate = normalized ? Number(normalized) : NaN;
    if (!Number.isFinite(numericRate)) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Geçerli bir oran girin.' });
      return;
    }
    const code = taxCodeDraft.trim();
    if (!code) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Kod zorunludur.' });
      return;
    }
    setTaxSaving(true);
    try {
      if (taxFormMode === 'create') {
        const body = {
          TaxType: taxTypeDraft,
          Code: code,
          Rate: numericRate,
          RowGuid: '',
          Id: -1,
        };
        const resp = await apiPostJson<UpsertResponse<TaxRateApiRow>>('/api/Data/TaxRate/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const apiRow = firstApiResult(resp?.Result);
        const mapped = apiRow ? mapTaxRateRow(apiRow) : null;
        if (!mapped) throw new Error('Sunucu yanıt vermedi.');
        setTaxRates((prev) => {
          const rest = prev.filter((x) => x.id !== mapped.id);
          return [mapped, ...rest];
        });
        setTaxEditorOpen(false);
        showSuccessToast({ title: 'Oluşturuldu', message: 'Yeni KDV oranı kaydedildi.' });
        return;
      }
      if (!editingTaxRate) return;
      const body = {
        TaxType: taxTypeDraft,
        Code: code,
        Rate: numericRate,
        RowGuid: editingTaxRate.rowGuid ?? '',
        Id: editingTaxRate.id,
      };
      const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/TaxRate/${editingTaxRate.id}`,
        { Body: body, Format: null }
      );
      assertSucceded(resp);
      const next: TaxRateRow = {
        ...editingTaxRate,
        code,
        rate: numericRate,
        taxType: taxTypeDraft,
      };
      setTaxRates((prev) => prev.map((x) => (x.id === next.id ? next : x)));
      setTaxEditorOpen(false);
      showSuccessToast({ title: 'Kaydedildi', message: 'KDV oranı güncellendi.' });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: 'Hata',
        message: e instanceof Error ? e.message : 'Kayıt başarısız.',
      });
    } finally {
      setTaxSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.container, { paddingBottom: insets.bottom + 10 }]}>
        <View style={styles.header}>
          <View style={styles.titleWrap}>
            <View style={styles.titleIconWrap}>
              <MaterialIcons name="view-column" size={18} color={PRIMARY} />
            </View>
            <Text style={styles.title}>Birim Tanımları</Text>
          </View>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={16} color="#B91C1C" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.cardsWrap}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleWrap}>
                <MaterialIcons name="inventory-2" size={17} color={PRIMARY} />
                <Text style={styles.cardTitle}>Birim Tanımları</Text>
              </View>
              <View style={styles.cardHeaderRight}>
                <Pressable
                  onPress={() => setFilterSheet('unit')}
                  style={styles.cardFilterButton}
                  accessibilityRole="button"
                  accessibilityLabel="Birim listesini filtrele">
                  <MaterialIcons name="tune" size={16} color={PRIMARY} />
                  <Text style={styles.cardFilterButtonText}>Filtrele</Text>
                </Pressable>
                <Text style={styles.countText}>{units.length}</Text>
              </View>
            </View>
            <FlatList
              data={visibleUnits}
              keyExtractor={(item) => String(item.id)}
              refreshing={refreshingUnits}
              onRefresh={() => void onRefreshUnits()}
              contentContainerStyle={styles.listContentWithFab}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              renderItem={({ item }) => (
                <Pressable
                  style={({ pressed }) => [styles.listRowCard, pressed && styles.listRowCardPressed]}
                  onPress={() => openUnitEditor(item)}
                  accessibilityRole="button">
                  <View style={styles.rowBody}>
                    <View style={styles.rowLeft}>
                      <Text style={styles.code}>{item.code || '-'}</Text>
                      <Text style={styles.name}>{item.name || '-'}</Text>
                    </View>
                    <Text style={styles.badge} numberOfLines={1}>
                      {unitTypeDisplayLabel(item.unitType, unitTypeMap)}
                    </Text>
                  </View>
                  <View style={styles.rowFooter}>
                    <View style={styles.footerAction}>
                      <MaterialIcons name="edit" size={14} color={PRIMARY} />
                      <Text style={styles.footerActionText}>Düzenle</Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={18} color={MUTED} />
                  </View>
                </Pressable>
              )}
              ListEmptyComponent={
                loading ? (
                  <View style={styles.empty}>
                    <ActivityIndicator color={PRIMARY} />
                    <Text style={styles.emptyText}>Yükleniyor...</Text>
                  </View>
                ) : (
                  <View style={styles.empty}>
                    <MaterialIcons name="inbox" size={28} color={BORDER} />
                    <Text style={styles.emptyText}>Birim kaydı bulunamadı.</Text>
                  </View>
                )
              }
            />
            <Pressable
              onPress={openUnitCreate}
              style={styles.cardFab}
              accessibilityRole="button"
              accessibilityLabel="Yeni birim ekle">
              <MaterialIcons name="add" size={24} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleWrap}>
                <MaterialIcons name="percent" size={17} color={PRIMARY} />
                <Text style={styles.cardTitle}>KDV Oranları</Text>
              </View>
              <View style={styles.cardHeaderRight}>
                <Pressable
                  onPress={() => setFilterSheet('tax')}
                  style={styles.cardFilterButton}
                  accessibilityRole="button"
                  accessibilityLabel="KDV listesini filtrele">
                  <MaterialIcons name="tune" size={16} color={PRIMARY} />
                  <Text style={styles.cardFilterButtonText}>Filtrele</Text>
                </Pressable>
                <Text style={styles.countText}>{taxRates.length}</Text>
              </View>
            </View>
            <FlatList
              data={visibleTaxRates}
              keyExtractor={(item) => String(item.id)}
              refreshing={refreshingTax}
              onRefresh={() => void onRefreshTax()}
              contentContainerStyle={styles.listContentWithFab}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              renderItem={({ item }) => (
                <Pressable
                  style={({ pressed }) => [styles.listRowCard, pressed && styles.listRowCardPressed]}
                  onPress={() => openTaxEditor(item)}
                  accessibilityRole="button">
                  <View style={styles.rowBody}>
                    <View style={styles.rowLeft}>
                      <Text style={styles.code}>{item.code || '-'}</Text>
                      <Text style={styles.name}>Vergi Tipi: {taxTypeLabel(item.taxType)}</Text>
                    </View>
                    <Text style={styles.rate}>{formatRate(item.rate)}</Text>
                  </View>
                  <View style={styles.rowFooter}>
                    <View style={styles.footerAction}>
                      <MaterialIcons name="edit" size={14} color={PRIMARY} />
                      <Text style={styles.footerActionText}>Düzenle</Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={18} color={MUTED} />
                  </View>
                </Pressable>
              )}
              ListEmptyComponent={
                loading ? (
                  <View style={styles.empty}>
                    <ActivityIndicator color={PRIMARY} />
                    <Text style={styles.emptyText}>Yükleniyor...</Text>
                  </View>
                ) : (
                  <View style={styles.empty}>
                    <MaterialIcons name="inbox" size={28} color={BORDER} />
                    <Text style={styles.emptyText}>KDV oranı bulunamadı.</Text>
                  </View>
                )
              }
            />
            <Pressable
              onPress={openTaxCreate}
              style={styles.cardFab}
              accessibilityRole="button"
              accessibilityLabel="Yeni KDV oranı ekle">
              <MaterialIcons name="add" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>

      <Modal
        visible={filterSheet != null}
        transparent
        animationType="fade"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        onRequestClose={() => setFilterSheet(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setFilterSheet(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalSheetTitle}>
                {filterSheet === 'unit' ? 'Birim filtreleri' : 'KDV filtreleri'}
              </Text>
              <Pressable onPress={() => setFilterSheet(null)} style={styles.modalCloseBtn}>
                  <MaterialIcons name="replay" size={18} color={PRIMARY} />
              </Pressable>
            </View>
            <ScrollView
              style={styles.filterSheetScroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {filterSheet === 'unit' ? (
                <>
                  <Text style={styles.inputLabel}>Birim tipi</Text>
                  <View style={styles.filterChipRow}>
                    <Pressable
                      onPress={() => setUnitFilterUnitTypeId(null)}
                      style={[
                        styles.filterChip,
                        unitFilterUnitTypeId == null ? styles.filterChipActive : null,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Tüm birim tipleri">
                      <Text
                        style={[
                          styles.filterChipText,
                          unitFilterUnitTypeId == null ? styles.filterChipTextActive : null,
                        ]}>
                        Tümü
                      </Text>
                    </Pressable>
                    {unitTypeOptions.map((opt) => {
                      const selected = unitFilterUnitTypeId === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          onPress={() => setUnitFilterUnitTypeId(opt.value)}
                          style={[styles.filterChip, selected ? styles.filterChipActive : null]}
                          accessibilityRole="button"
                          accessibilityLabel={opt.label}>
                          <Text
                            style={[styles.filterChipText, selected ? styles.filterChipTextActive : null]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.inputLabel}>Kod</Text>
                  <TextInput
                    value={unitFilterCode}
                    onChangeText={setUnitFilterCode}
                    placeholder="Örn: ADET"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                    autoCapitalize="characters"
                  />
                  <Text style={styles.inputLabel}>Ad</Text>
                  <TextInput
                    value={unitFilterName}
                    onChangeText={setUnitFilterName}
                    placeholder="Örn: Adet"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                </>
              ) : filterSheet === 'tax' ? (
                <>
                  <Text style={styles.inputLabel}>Vergi tipi</Text>
                  <View style={styles.filterChipRow}>
                    <Pressable
                      onPress={() => setTaxFilterTaxType(null)}
                      style={[
                        styles.filterChip,
                        taxFilterTaxType == null ? styles.filterChipActive : null,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Tüm vergi tipleri">
                      <Text
                        style={[
                          styles.filterChipText,
                          taxFilterTaxType == null ? styles.filterChipTextActive : null,
                        ]}>
                        Tümü
                      </Text>
                    </Pressable>
                    {TAX_TYPE_OPTIONS.map((opt) => {
                      const selected = taxFilterTaxType === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          onPress={() => setTaxFilterTaxType(opt.value)}
                          style={[styles.filterChip, selected ? styles.filterChipActive : null]}
                          accessibilityRole="button"
                          accessibilityLabel={opt.label}>
                          <Text
                            style={[styles.filterChipText, selected ? styles.filterChipTextActive : null]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.inputLabel}>Kod</Text>
                  <TextInput
                    value={taxFilterCode}
                    onChangeText={setTaxFilterCode}
                    placeholder="Örn: KDV18"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                    autoCapitalize="characters"
                  />
                  <Text style={styles.inputLabel}>Oran</Text>
                  <TextInput
                    value={taxFilterRate}
                    onChangeText={setTaxFilterRate}
                    placeholder="Örn: 18 veya 18,5"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                    keyboardType="decimal-pad"
                  />
                </>
              ) : null}
            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => {
                  if (filterSheet === 'unit') {
                    setUnitFilterUnitTypeId(null);
                    setUnitFilterCode('');
                    setUnitFilterName('');
                  } else if (filterSheet === 'tax') {
                    setTaxFilterTaxType(null);
                    setTaxFilterCode('');
                    setTaxFilterRate('');
                  }
                }}
                style={styles.clearBtn}>
                <Text style={styles.clearBtnText}>Temizle</Text>
              </Pressable>
              <Pressable onPress={() => setFilterSheet(null)} style={styles.applyBtn}>
                <Text style={styles.applyBtnText}>Uygula</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={unitEditorOpen}
        transparent
        animationType="fade"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        onRequestClose={() => setUnitEditorOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setUnitEditorOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>
              {unitFormMode === 'create' ? 'Yeni Birim' : 'Birim Düzenle'}
            </Text>
            <Text style={styles.inputLabel}>Kod</Text>
            <TextInput value={unitCodeDraft} onChangeText={setUnitCodeDraft} style={styles.input} />
            <Text style={styles.inputLabel}>Ad</Text>
            <TextInput value={unitNameDraft} onChangeText={setUnitNameDraft} style={styles.input} />
            <Text style={styles.inputLabel}>Birim tipi</Text>
            {unitTypeOptions.length > 0 ? (
              <View style={styles.enumChipGrid}>
                {unitTypeOptions.map((option) => {
                  const selected = unitTypeDraft === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => setUnitTypeDraft(option.value)}
                      style={[styles.enumChip, selected ? styles.enumChipActive : null]}
                      accessibilityRole="button"
                      accessibilityLabel={option.label}>
                      <Text style={[styles.enumChipText, selected ? styles.enumChipTextActive : null]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <Text style={styles.enumEmptyHint}>Birim tipleri yüklenemedi. Sayfayı yenileyin.</Text>
            )}
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setUnitEditorOpen(false)}
                disabled={unitSaving}
                style={[styles.clearBtn, unitSaving ? styles.btnDisabled : null]}>
                <Text style={styles.clearBtnText}>Vazgeç</Text>
              </Pressable>
              <Pressable
                onPress={() => void saveUnitEdit()}
                disabled={unitSaving}
                style={[styles.applyBtn, unitSaving ? styles.btnDisabled : null]}>
                {unitSaving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.applyBtnText}>Kaydet</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={taxEditorOpen}
        transparent
        animationType="fade"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        onRequestClose={() => setTaxEditorOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setTaxEditorOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>
              {taxFormMode === 'create' ? 'Yeni KDV Oranı' : 'KDV Oranı Düzenle'}
            </Text>
            <Text style={styles.inputLabel}>Kod</Text>
            <TextInput value={taxCodeDraft} onChangeText={setTaxCodeDraft} style={styles.input} />
            <Text style={styles.inputLabel}>Oran</Text>
            <TextInput
              value={taxRateDraft}
              onChangeText={setTaxRateDraft}
              style={styles.input}
              keyboardType="decimal-pad"
            />
            <Text style={styles.inputLabel}>Vergi tipi</Text>
            <View style={styles.taxTypeOptions}>
              {TAX_TYPE_OPTIONS.map((option) => {
                const selected = taxTypeDraft === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => setTaxTypeDraft(option.value)}
                    style={[styles.taxTypeChip, selected ? styles.taxTypeChipActive : null]}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}>
                    <Text style={[styles.taxTypeChipText, selected ? styles.taxTypeChipTextActive : null]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setTaxEditorOpen(false)}
                disabled={taxSaving}
                style={[styles.clearBtn, taxSaving ? styles.btnDisabled : null]}>
                <Text style={styles.clearBtnText}>Vazgeç</Text>
              </Pressable>
              <Pressable
                onPress={() => void saveTaxEdit()}
                disabled={taxSaving}
                style={[styles.applyBtn, taxSaving ? styles.btnDisabled : null]}>
                {taxSaving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.applyBtnText}>Kaydet</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  container: { flex: 1, backgroundColor: BG, paddingHorizontal: 16, paddingTop: 14 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: TEXT, fontSize: 20, fontWeight: '900' },
  modalSheetTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1 },
  filterSheetScroll: { maxHeight: 360 },
  filterChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#F8FAFC',
  },
  filterChipActive: {
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
  },
  filterChipText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  filterChipTextActive: {
    color: PRIMARY,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    padding: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  modalCloseBtn: {
    height: 36,
    width: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { color: TEXT, fontSize: 16, fontWeight: '900', marginBottom: 8 },
  inputLabel: { color: MUTED, fontSize: 12, fontWeight: '700', marginTop: 6, marginBottom: 4 },
  input: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#F8FAFC',
    color: TEXT,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  taxTypeOptions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  taxTypeChip: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  taxTypeChipActive: {
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
  },
  taxTypeChipText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '800',
  },
  taxTypeChipTextActive: {
    color: PRIMARY,
  },
  enumChipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  enumChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#F8FAFC',
  },
  enumChipActive: {
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
  },
  enumChipText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  enumChipTextActive: {
    color: PRIMARY,
  },
  enumEmptyHint: {
    color: MUTED,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 12 },
  clearBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  clearBtnText: { color: '#334155', fontSize: 13, fontWeight: '800' },
  applyBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
    backgroundColor: PRIMARY,
  },
  applyBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  btnDisabled: { opacity: 0.65 },
  errorBox: {
    marginBottom: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: { flex: 1, color: '#B91C1C', fontSize: 12, fontWeight: '600' },
  cardsWrap: { flex: 1, gap: 10 },
  card: {
    flex: 1,
    minHeight: 0,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    overflow: 'hidden',
    position: 'relative',
  },
  cardHeader: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { color: TEXT, fontSize: 14, fontWeight: '900' },
  cardHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardFilterButton: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardFilterButtonText: { color: PRIMARY, fontSize: 12, fontWeight: '900' },
  countText: { color: MUTED, fontSize: 12, fontWeight: '700' },
  listContentWithFab: { padding: 10, paddingBottom: 68, flexGrow: 1 },
  cardFab: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: PRIMARY,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  sep: { height: 8 },
  listRowCard: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    backgroundColor: '#FCFDFF',
    overflow: 'hidden',
  },
  listRowCardPressed: { opacity: 0.92 },
  rowBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 10,
  },
  rowFooter: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerAction: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerActionText: { color: PRIMARY, fontSize: 13, fontWeight: '800' },
  rowLeft: { flex: 1, minWidth: 0 },
  code: { color: PRIMARY, fontSize: 12, fontWeight: '900' },
  name: { color: TEXT, fontSize: 13, fontWeight: '600', marginTop: 2 },
  unitTip: { color: MUTED, fontSize: 12, fontWeight: '600', marginTop: 4 },
  badge: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    overflow: 'hidden',
  },
  rate: {
    color: '#065F46',
    fontSize: 12,
    fontWeight: '900',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    backgroundColor: '#ECFDF5',
    overflow: 'hidden',
  },
  empty: {
    flex: 1,
    minHeight: 90,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyText: { color: MUTED, fontSize: 12, fontWeight: '600', textAlign: 'center' },
});
