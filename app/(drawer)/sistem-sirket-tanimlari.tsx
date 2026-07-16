import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/fatura-esleme/constants';
import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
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

function str(v: unknown): string {
  if (v == null) return '';
  return String(v).trim();
}

const API_NULL_STR = '[[NULL]]';

function fromApiNullableString(v: unknown): string {
  const t = str(v);
  return t === API_NULL_STR || t === '' ? '' : t;
}

function rowGuidFromApi(v: unknown): string | null {
  const t = str(v);
  if (!t || t === API_NULL_STR) return null;
  return t;
}

function toApiNullableString(formValue: string): string {
  const t = formValue.trim();
  return t === '' ? API_NULL_STR : t;
}

function branchListFromApi(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string') return fromApiNullableString(v);
  try {
    return JSON.stringify(v);
  } catch {
    return str(v);
  }
}

type CompanyApiRow = {
  Id?: number | null;
  Code?: string | null;
  Name?: string | null;
  Description?: string | null;
  TaxOffice?: string | null;
  TaxNumber?: string | null;
  BranchList?: unknown;
  LicenseId?: string | number | null;
  RowGuid?: string | null;
};

type LookupResponse<T> = {
  Result?: { Data?: T[] | null } | null;
  Succeded?: boolean;
  Message?: string;
};

type CompanyRow = {
  id: number;
  code: string;
  name: string;
  description: string;
  taxOffice: string;
  taxNumber: string;
  branchList: string;
  rowGuid: string | null;
};

type UpsertResponse<T> = {
  Result?: T | T[] | null;
  Succeded?: boolean;
  Message?: string;
};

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

function mapCompanyRow(it: CompanyApiRow): CompanyRow | null {
  if (typeof it.Id !== 'number') return null;
  return {
    id: it.Id,
    code: str(it.Code),
    name: str(it.Name),
    description: fromApiNullableString(it.Description),
    taxOffice: fromApiNullableString(it.TaxOffice),
    taxNumber: fromApiNullableString(it.TaxNumber),
    branchList: branchListFromApi(it.BranchList),
    rowGuid: rowGuidFromApi(it.RowGuid),
  };
}

function firstApiResult<T>(raw: T | T[] | null | undefined): T | null {
  if (raw == null) return null;
  return Array.isArray(raw) ? (raw[0] ?? null) : raw;
}

type BranchPlaceholderRow = { id: string };

/** Şube için API yok — sabit boş liste. */
const EMPTY_BRANCH_ROWS: BranchPlaceholderRow[] = [];

export default function SistemSirketTanimlari() {
  const insets = useSafeAreaInsets();
  const [companies, setCompanies] = React.useState<CompanyRow[]>([]);
  const [loadingCompany, setLoadingCompany] = React.useState(true);
  const [refreshingCompany, setRefreshingCompany] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [filterSheet, setFilterSheet] = React.useState<'company' | 'branch' | null>(null);

  const [coFilterCode, setCoFilterCode] = React.useState('');
  const [coFilterName, setCoFilterName] = React.useState('');
  const [coFilterDesc, setCoFilterDesc] = React.useState('');
  const [coFilterTaxOffice, setCoFilterTaxOffice] = React.useState('');
  const [coFilterTaxNumber, setCoFilterTaxNumber] = React.useState('');
  const [coFilterBranchList, setCoFilterBranchList] = React.useState('');

  const [brFilterCode, setBrFilterCode] = React.useState('');
  const [brFilterName, setBrFilterName] = React.useState('');
  const [brFilterDesc, setBrFilterDesc] = React.useState('');
  const [brFilterCompanyName, setBrFilterCompanyName] = React.useState('');

  const [companyEditorOpen, setCompanyEditorOpen] = React.useState(false);
  const [companyMode, setCompanyMode] = React.useState<'create' | 'edit'>('edit');
  const [editingCompany, setEditingCompany] = React.useState<CompanyRow | null>(null);
  const [coCode, setCoCode] = React.useState('');
  const [coName, setCoName] = React.useState('');
  const [coDescription, setCoDescription] = React.useState('');
  const [coTaxOffice, setCoTaxOffice] = React.useState('');
  const [coTaxNumber, setCoTaxNumber] = React.useState('');
  const [coBranchList, setCoBranchList] = React.useState('');
  const [companySaving, setCompanySaving] = React.useState(false);

  const fetchCompanies = React.useCallback(async () => {
    setError(null);
    const resp = await apiPostJson<LookupResponse<CompanyApiRow>>('/api/Data/Company', LIST_PAYLOAD);
    assertSucceded(resp);
    setCompanies((resp?.Result?.Data ?? []).map(mapCompanyRow).filter((r): r is CompanyRow => r != null));
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingCompany(true);
      try {
        await fetchCompanies();
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Veriler alınamadı.');
          setCompanies([]);
        }
      } finally {
        if (!cancelled) setLoadingCompany(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchCompanies]);

  async function onRefreshCompany() {
    setRefreshingCompany(true);
    try {
      await fetchCompanies();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Liste yenilenemedi.';
      setError(msg);
      showErrorToast({ title: 'Hata', message: msg });
    } finally {
      setRefreshingCompany(false);
    }
  }

  const visibleCompanies = React.useMemo(() => {
    const cq = coFilterCode.trim().toLocaleLowerCase('tr-TR');
    const nq = coFilterName.trim().toLocaleLowerCase('tr-TR');
    const dq = coFilterDesc.trim().toLocaleLowerCase('tr-TR');
    const oq = coFilterTaxOffice.trim().toLocaleLowerCase('tr-TR');
    const tq = coFilterTaxNumber.trim().toLocaleLowerCase('tr-TR');
    const bq = coFilterBranchList.trim().toLocaleLowerCase('tr-TR');
    return companies.filter((x) => {
      if (cq && !x.code.toLocaleLowerCase('tr-TR').includes(cq)) return false;
      if (nq && !x.name.toLocaleLowerCase('tr-TR').includes(nq)) return false;
      if (dq && !x.description.toLocaleLowerCase('tr-TR').includes(dq)) return false;
      if (oq && !x.taxOffice.toLocaleLowerCase('tr-TR').includes(oq)) return false;
      if (tq && !x.taxNumber.toLocaleLowerCase('tr-TR').includes(tq)) return false;
      if (bq && !x.branchList.toLocaleLowerCase('tr-TR').includes(bq)) return false;
      return true;
    });
  }, [
    companies,
    coFilterBranchList,
    coFilterCode,
    coFilterDesc,
    coFilterName,
    coFilterTaxNumber,
    coFilterTaxOffice,
  ]);

  function openCompanyCreate() {
    setCompanyMode('create');
    setEditingCompany(null);
    setCoCode('');
    setCoName('');
    setCoDescription('');
    setCoTaxOffice('');
    setCoTaxNumber('');
    setCoBranchList('');
    setCompanyEditorOpen(true);
  }

  function openCompanyEdit(item: CompanyRow) {
    setCompanyMode('edit');
    setEditingCompany(item);
    setCoCode(item.code);
    setCoName(item.name);
    setCoDescription(item.description);
    setCoTaxOffice(item.taxOffice);
    setCoTaxNumber(item.taxNumber);
    setCoBranchList(item.branchList);
    setCompanyEditorOpen(true);
  }

  async function saveCompany() {
    const code = coCode.trim();
    if (!code) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Kod zorunludur.' });
      return;
    }
    const nameText = coName.trim() || code;
    const bodyCommon = {
      Code: code,
      Name: nameText,
      Description: toApiNullableString(coDescription),
      TaxOffice: toApiNullableString(coTaxOffice),
      TaxNumber: toApiNullableString(coTaxNumber),
      BranchList: toApiNullableString(coBranchList),
      LicenseId: API_NULL_STR,
    };
    const auditNulls = {
      CreatedBy: API_NULL_STR,
      CreatedAt: API_NULL_STR,
      UpdatedBy: API_NULL_STR,
      UpdatedAt: API_NULL_STR,
    };
    setCompanySaving(true);
    try {
      if (companyMode === 'create') {
        const body = {
          ...bodyCommon,
          ...auditNulls,
          RowGuid: API_NULL_STR,
          Id: -1,
        };
        const resp = await apiPostJson<UpsertResponse<CompanyApiRow>>('/api/Data/Company/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const apiRow = firstApiResult(resp?.Result);
        const mapped = apiRow ? mapCompanyRow(apiRow) : null;
        if (!mapped) throw new Error('Sunucu yanıt vermedi.');
        setCompanies((prev) => {
          const rest = prev.filter((x) => x.id !== mapped.id);
          return [mapped, ...rest];
        });
        showSuccessToast({ title: 'Oluşturuldu', message: 'Şirket kaydedildi.' });
      } else {
        if (!editingCompany) return;
        const body = {
          ...bodyCommon,
          ...auditNulls,
          RowGuid: editingCompany.rowGuid ? editingCompany.rowGuid : API_NULL_STR,
          Id: editingCompany.id,
        };
        const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
          `/api/Data/Company/${editingCompany.id}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        const next: CompanyRow = {
          ...editingCompany,
          code,
          name: nameText,
          description: coDescription.trim(),
          taxOffice: coTaxOffice.trim(),
          taxNumber: coTaxNumber.trim(),
          branchList: coBranchList.trim(),
        };
        setCompanies((prev) => prev.map((x) => (x.id === next.id ? next : x)));
        showSuccessToast({ title: 'Kaydedildi', message: 'Şirket güncellendi.' });
      }
      setCompanyEditorOpen(false);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Kayıt başarısız.' });
    } finally {
      setCompanySaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.container, { paddingBottom: insets.bottom + 10 }]}>
        <View style={styles.header}>
          <View style={styles.titleWrap}>
            <View style={styles.titleIconWrap}>
              <MaterialIcons name="business" size={18} color={PRIMARY} />
            </View>
            <Text style={styles.title}>Şirket Tanımı</Text>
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
                <MaterialIcons name="domain" size={17} color={PRIMARY} />
                <Text style={styles.cardTitle}>Şirket Tanımı</Text>
              </View>
              <View style={styles.cardHeaderRight}>
                <Pressable
                  onPress={() => setFilterSheet('company')}
                  style={styles.cardFilterButton}
                  accessibilityRole="button"
                  accessibilityLabel="Şirketleri filtrele">
                  <MaterialIcons name="tune" size={16} color={PRIMARY} />
                  <Text style={styles.cardFilterButtonText}>Filtrele</Text>
                </Pressable>
                <Text style={styles.countText}>{companies.length}</Text>
              </View>
            </View>
            <FlatList
              data={visibleCompanies}
              keyExtractor={(item) => String(item.id)}
              refreshing={refreshingCompany}
              onRefresh={() => void onRefreshCompany()}
              contentContainerStyle={styles.listContentWithFab}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              renderItem={({ item }) => (
                <Pressable style={styles.row} onPress={() => openCompanyEdit(item)} accessibilityRole="button">
                  <View style={styles.rowLeft}>
                    <Text style={styles.code}>{item.code || '-'}</Text>
                    <Text style={styles.name}>{item.name || '-'}</Text>
                    <Text style={styles.unitTip} numberOfLines={2}>
                      {[
                        item.description ? item.description : null,
                        item.taxOffice ? `Vergi dairesi: ${item.taxOffice}` : null,
                        item.taxNumber ? `VN: ${item.taxNumber}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </Text>
                    {item.branchList ? (
                      <Text style={styles.unitTip} numberOfLines={1}>
                        Şubeler: {item.branchList}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.rate} numberOfLines={1}>
                    {item.taxNumber || '—'}
                  </Text>
                </Pressable>
              )}
              ListEmptyComponent={
                loadingCompany ? (
                  <View style={styles.empty}>
                    <ActivityIndicator color={PRIMARY} />
                    <Text style={styles.emptyText}>Yükleniyor...</Text>
                  </View>
                ) : (
                  <View style={styles.empty}>
                    <MaterialIcons name="inbox" size={28} color={BORDER} />
                    <Text style={styles.emptyText}>Şirket kaydı bulunamadı.</Text>
                  </View>
                )
              }
            />
            <Pressable
              onPress={openCompanyCreate}
              style={styles.cardFab}
              accessibilityRole="button"
              accessibilityLabel="Yeni şirket">
              <MaterialIcons name="add" size={24} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleWrap}>
                <MaterialIcons name="store" size={17} color={PRIMARY} />
                <Text style={styles.cardTitle}>Şube Tanımı</Text>
              </View>
              <View style={styles.cardHeaderRight}>
                <Pressable
                  onPress={() => setFilterSheet('branch')}
                  style={styles.cardFilterButton}
                  accessibilityRole="button"
                  accessibilityLabel="Şubeleri filtrele">
                  <MaterialIcons name="tune" size={16} color={PRIMARY} />
                  <Text style={styles.cardFilterButtonText}>Filtrele</Text>
                </Pressable>
                <Text style={styles.countText}>{EMPTY_BRANCH_ROWS.length}</Text>
              </View>
            </View>
            <FlatList
              data={EMPTY_BRANCH_ROWS}
              keyExtractor={(item) => item.id}
              refreshing={false}
              contentContainerStyle={styles.listContentNoFab}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
              renderItem={() => <View />}
              ListEmptyComponent={
                <View style={styles.empty}>
                  <MaterialIcons name="inbox" size={28} color={BORDER} />
                  <Text style={styles.emptyText}>Şube listesi yakında API ile eklenecek.</Text>
                </View>
              }
            />
          </View>
        </View>
      </View>

      <Modal
        transparent
        visible={filterSheet != null}
        animationType="slide"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        onRequestClose={() => setFilterSheet(null)}>
        <KeyboardAvoidingView
          style={styles.filterKav}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.filterBackdrop} onPress={() => setFilterSheet(null)} />
          <View style={[styles.filterPanel, { paddingBottom: 20 + insets.bottom }]}>
            <View style={styles.filterPanelHandle} />
            <View style={styles.filterPanelHeader}>
              <Pressable
                onPress={() => setFilterSheet(null)}
                style={styles.filterPanelBackBtn}
                accessibilityRole="button"
                accessibilityLabel="Geri">
                <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
              </Pressable>
              <Text style={styles.filterPanelHeaderTitle} numberOfLines={1}>
                {filterSheet === 'company' ? 'Şirket filtresi' : 'Şube filtresi'}
              </Text>
              <View style={styles.filterPanelHeaderSide} />
            </View>

            <ScrollView
              style={styles.filterPanelBody}
              contentContainerStyle={styles.filterPanelBodyContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {filterSheet === 'company' ? (
                <>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>Kod</Text>
                    <TextInput
                      value={coFilterCode}
                      onChangeText={setCoFilterCode}
                      placeholder="Kod ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                      autoCapitalize="none"
                    />
                  </View>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>Ad</Text>
                    <TextInput
                      value={coFilterName}
                      onChangeText={setCoFilterName}
                      placeholder="Ad ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                    />
                  </View>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>Description</Text>
                    <TextInput
                      value={coFilterDesc}
                      onChangeText={setCoFilterDesc}
                      placeholder="Açıklama ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                    />
                  </View>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>TaxOffice</Text>
                    <TextInput
                      value={coFilterTaxOffice}
                      onChangeText={setCoFilterTaxOffice}
                      placeholder="Vergi dairesi ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                    />
                  </View>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>TaxNumber</Text>
                    <TextInput
                      value={coFilterTaxNumber}
                      onChangeText={setCoFilterTaxNumber}
                      placeholder="Vergi no ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                    />
                  </View>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>BranchList</Text>
                    <TextInput
                      value={coFilterBranchList}
                      onChangeText={setCoFilterBranchList}
                      placeholder="Şube listesi ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                    />
                  </View>
                </>
              ) : filterSheet === 'branch' ? (
                <>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>Kod</Text>
                    <TextInput
                      value={brFilterCode}
                      onChangeText={setBrFilterCode}
                      placeholder="Kod ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                      autoCapitalize="none"
                    />
                  </View>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>Ad</Text>
                    <TextInput
                      value={brFilterName}
                      onChangeText={setBrFilterName}
                      placeholder="Ad ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                    />
                  </View>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>Description</Text>
                    <TextInput
                      value={brFilterDesc}
                      onChangeText={setBrFilterDesc}
                      placeholder="Açıklama ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                    />
                  </View>
                  <View style={styles.filterFieldBlock}>
                    <Text style={styles.filterFieldLabel}>CompanyName</Text>
                    <TextInput
                      value={brFilterCompanyName}
                      onChangeText={setBrFilterCompanyName}
                      placeholder="Şirket adı ara"
                      placeholderTextColor={MUTED}
                      style={styles.filterPanelInput}
                    />
                  </View>
                </>
              ) : null}

              <View style={styles.filterPanelSheetActions}>
                <Pressable
                  onPress={() => {
                    if (filterSheet === 'company') {
                      setCoFilterCode('');
                      setCoFilterName('');
                      setCoFilterDesc('');
                      setCoFilterTaxOffice('');
                      setCoFilterTaxNumber('');
                      setCoFilterBranchList('');
                    } else if (filterSheet === 'branch') {
                      setBrFilterCode('');
                      setBrFilterName('');
                      setBrFilterDesc('');
                      setBrFilterCompanyName('');
                    }
                  }}
                  style={[styles.filterPanelSheetBtn, styles.filterPanelSheetBtnGhost]}>
                  <Text style={styles.filterPanelSheetBtnGhostText}>Temizle</Text>
                </Pressable>
                <Pressable
                  onPress={() => setFilterSheet(null)}
                  style={[styles.filterPanelSheetBtn, styles.filterPanelSheetBtnPrimary]}>
                  <Text style={styles.filterPanelSheetBtnPrimaryText}>Uygula</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={companyEditorOpen}
        animationType="slide"
        statusBarTranslucent={Platform.OS === 'android'}
        navigationBarTranslucent={Platform.OS === 'android'}
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (!companySaving) setCompanyEditorOpen(false);
        }}>
        <View style={styles.formSheetWrap}>
          <KeyboardAvoidingView
            style={styles.formSheetRoot}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
            <View style={styles.formSheetHeader}>
              <Pressable
                onPress={() => {
                  if (!companySaving) setCompanyEditorOpen(false);
                }}
                style={styles.formSheetBackBtn}
                accessibilityRole="button"
                accessibilityLabel="Geri">
                <MaterialIcons name="arrow-back" size={20} color={PRIMARY} />
              </Pressable>
              <Text style={styles.formSheetHeaderTitle} numberOfLines={1}>
                {companyMode === 'create' ? 'Yeni Şirket' : 'Şirket Düzenle'}
              </Text>
              <Pressable
                onPress={() => void saveCompany()}
                disabled={companySaving}
                style={[styles.formSheetHeaderBtn, companySaving ? styles.formSheetHeaderBtnDisabled : null]}
                accessibilityRole="button">
                {companySaving ? (
                  <ActivityIndicator color={PRIMARY} size="small" />
                ) : (
                  <Text style={styles.formSheetHeaderBtnPrimary}>Kaydet</Text>
                )}
              </Pressable>
            </View>
            <ScrollView
              style={styles.formSheetScroll}
              contentContainerStyle={styles.formSheetScrollContent}
              keyboardShouldPersistTaps="handled">
              <Text style={[styles.formFieldLabel, styles.formFieldLabelFirst]}>Kod *</Text>
              <TextInput
                value={coCode}
                onChangeText={setCoCode}
                style={styles.formFieldInput}
                autoCapitalize="none"
                placeholder="Code"
                placeholderTextColor={MUTED}
              />
              <Text style={styles.formFieldLabel}>Ad</Text>
              <TextInput
                value={coName}
                onChangeText={setCoName}
                style={styles.formFieldInput}
                placeholder="Name"
                placeholderTextColor={MUTED}
              />
              <Text style={styles.formFieldLabel}>Description</Text>
              <TextInput
                value={coDescription}
                onChangeText={setCoDescription}
                style={styles.formFieldInput}
                placeholder="Description"
                placeholderTextColor={MUTED}
              />
              <Text style={styles.formFieldLabel}>TaxOffice</Text>
              <TextInput
                value={coTaxOffice}
                onChangeText={setCoTaxOffice}
                style={styles.formFieldInput}
                placeholder="TaxOffice"
                placeholderTextColor={MUTED}
              />
              <Text style={styles.formFieldLabel}>TaxNumber</Text>
              <TextInput
                value={coTaxNumber}
                onChangeText={setCoTaxNumber}
                style={styles.formFieldInput}
                placeholder="TaxNumber"
                placeholderTextColor={MUTED}
              />
              <Text style={styles.formFieldLabel}>BranchList</Text>
              <TextInput
                value={coBranchList}
                onChangeText={setCoBranchList}
                style={[styles.formFieldInput, styles.formFieldInputMultiline]}
                placeholder="BranchList (metin veya JSON)"
                placeholderTextColor={MUTED}
                multiline
              />
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  container: { flex: 1, backgroundColor: BG, paddingHorizontal: 16, paddingTop: 14 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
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
  filterKav: { flex: 1, justifyContent: 'flex-end' },
  filterBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  filterPanel: {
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
  filterPanelHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: BORDER,
    marginBottom: 12,
  },
  filterPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 8,
    paddingRight: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  filterPanelBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPanelHeaderTitle: { color: TEXT, fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  filterPanelHeaderSide: { width: 36 },
  filterPanelBody: { flexGrow: 0 },
  filterPanelBodyContent: { paddingTop: 16, gap: 14, paddingBottom: 8, paddingHorizontal: 16 },
  filterFieldBlock: { gap: 6 },
  filterFieldLabel: { color: MUTED, fontSize: 12, fontWeight: '800' },
  filterPanelInput: {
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
  filterPanelSheetActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  filterPanelSheetBtn: { flex: 1, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  filterPanelSheetBtnGhost: { borderWidth: 1, borderColor: BORDER, backgroundColor: 'transparent' },
  filterPanelSheetBtnGhostText: { color: MUTED, fontSize: 14, fontWeight: '800' },
  filterPanelSheetBtnPrimary: { backgroundColor: PRIMARY },
  filterPanelSheetBtnPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  formSheetWrap: { flex: 1 },
  formSheetRoot: { flex: 1, backgroundColor: BG },
  formSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 8,
    paddingRight: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    backgroundColor: CARD,
  },
  formSheetBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formSheetHeaderBtn: { minWidth: 72, paddingVertical: 8, paddingHorizontal: 4 },
  formSheetHeaderBtnDisabled: { opacity: 0.5 },
  formSheetHeaderTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: TEXT,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 4,
  },
  formSheetHeaderBtnPrimary: { fontSize: 16, fontWeight: '900', color: PRIMARY, textAlign: 'right' },
  formSheetScroll: { flex: 1 },
  formSheetScrollContent: { padding: 16, paddingBottom: 40 },
  formFieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: MUTED,
    marginBottom: 6,
    marginTop: 12,
  },
  formFieldLabelFirst: { marginTop: 0 },
  formFieldInput: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontSize: 15,
    fontWeight: '600',
    color: TEXT,
    backgroundColor: CARD,
  },
  formFieldInputMultiline: { minHeight: 88, textAlignVertical: 'top' },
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
  listContentNoFab: { padding: 10, paddingBottom: 16, flexGrow: 1 },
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
  row: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: '#FCFDFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowLeft: { flex: 1, minWidth: 0 },
  code: { color: PRIMARY, fontSize: 12, fontWeight: '900' },
  name: { color: TEXT, fontSize: 13, fontWeight: '600', marginTop: 2 },
  unitTip: { color: MUTED, fontSize: 11, fontWeight: '600', marginTop: 4 },
  rate: {
    color: '#065F46',
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    backgroundColor: '#ECFDF5',
    overflow: 'hidden',
    maxWidth: '28%',
  },
  empty: {
    flex: 1,
    minHeight: 90,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyText: { color: MUTED, fontSize: 12, fontWeight: '600', textAlign: 'center', paddingHorizontal: 12 },
});
