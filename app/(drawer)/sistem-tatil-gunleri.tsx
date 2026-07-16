import { BG, BORDER, CARD, MUTED, PRIMARY, TEXT } from '@/components/ameliyat-operasyon/constants';
import { TatilCard } from '@/components/holiday/TatilCard';
import { TatilFilterSheet } from '@/components/holiday/TatilFilterSheet';
import { TatilFormSheet } from '@/components/holiday/TatilFormSheet';
import {
  EMPTY_TATIL_FILTERS,
  EMPTY_TATIL_FORM,
  type TatilFilters,
  type TatilFormDraft,
  type TatilHolidayRow,
} from '@/components/holiday/types';
import { apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { ActivityIndicator, FlatList, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const API_NULL_STR = '[[NULL]]';

function str(v: unknown): string {
  if (v == null) return '';
  return String(v).trim();
}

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

function num(v: unknown): number | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function parseOptionalInt(form: string): number | null {
  const t = form.trim();
  if (t === '') return null;
  const n = parseInt(t, 10);
  return Number.isFinite(n) ? n : null;
}

function intToEdit(n: number | null): string {
  return n == null ? '' : String(n);
}

type HolidayApiRow = {
  Id?: number | null;
  CountryCode?: string | null;
  Code?: string | null;
  HolidayCode?: string | null;
  DayOfWeek?: number | null;
  WeekDay?: number | null;
  Day?: number | null;
  DayOfMonth?: number | null;
  Month?: number | null;
  MonthNumber?: number | null;
  Year?: number | null;
  YearNumber?: number | null;
  Name?: string | null;
  Title?: string | null;
  Description?: string | null;
  HalfDay?: boolean | null;
  IsHalfDay?: boolean | null;
  SpecialDay?: boolean | null;
  IsSpecialDay?: boolean | null;
  Active?: boolean | null;
  IsActive?: boolean | null;
  CountryName?: string | null;
  LicenseId?: string | number | null;
  RowGuid?: string | null;
};

type LookupResponse<T> = {
  Result?: { Data?: T[] | null } | null;
  Succeded?: boolean;
  Message?: string;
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

function pickHolidayCode(it: HolidayApiRow): string {
  return fromApiNullableString(it.HolidayCode ?? it.Code);
}

function pickDayOfWeek(it: HolidayApiRow): number | null {
  return num(it.DayOfWeek ?? it.WeekDay ?? it.Day);
}

function pickDayOfMonth(it: HolidayApiRow): number | null {
  return num(it.DayOfMonth);
}

function pickMonth(it: HolidayApiRow): number | null {
  return num(it.Month ?? it.MonthNumber);
}

function pickYear(it: HolidayApiRow): number | null {
  return num(it.Year ?? it.YearNumber);
}

function pickName(it: HolidayApiRow): string {
  return fromApiNullableString(it.Name ?? it.Title);
}

function pickIsHalf(it: HolidayApiRow): boolean {
  return it.HalfDay === true || it.IsHalfDay === true;
}

function pickIsSpecial(it: HolidayApiRow): boolean {
  return it.SpecialDay === true || it.IsSpecialDay === true;
}

function pickIsActive(it: HolidayApiRow): boolean {
  return it.Active !== false && it.IsActive !== false;
}

function mapHolidayRow(it: HolidayApiRow): TatilHolidayRow | null {
  if (typeof it.Id !== 'number') return null;
  return {
    id: it.Id,
    countryCode: fromApiNullableString(it.CountryCode),
    holidayCode: pickHolidayCode(it),
    dayOfWeek: pickDayOfWeek(it),
    dayOfMonth: pickDayOfMonth(it),
    month: pickMonth(it),
    year: pickYear(it),
    name: pickName(it),
    description: fromApiNullableString(it.Description),
    isHalfDay: pickIsHalf(it),
    isSpecialDay: pickIsSpecial(it),
    isActive: pickIsActive(it),
    countryName: fromApiNullableString(it.CountryName),
    rowGuid: rowGuidFromApi(it.RowGuid),
  };
}

function firstApiResult<T>(raw: T | T[] | null | undefined): T | null {
  if (raw == null) return null;
  return Array.isArray(raw) ? (raw[0] ?? null) : raw;
}

function rowToForm(r: TatilHolidayRow): TatilFormDraft {
  return {
    countryCode: r.countryCode,
    holidayCode: r.holidayCode,
    dow: intToEdit(r.dayOfWeek),
    dom: intToEdit(r.dayOfMonth),
    month: intToEdit(r.month),
    year: intToEdit(r.year),
    name: r.name,
    description: r.description,
    halfDay: r.isHalfDay,
    specialDay: r.isSpecialDay,
    active: r.isActive,
    countryName: r.countryName,
  };
}

function countActiveFilters(f: TatilFilters): number {
  let n = 0;
  if (f.activeOnly !== 'all') n += 1;
  if (f.countryCode.trim()) n += 1;
  if (f.holidayCode.trim()) n += 1;
  if (f.name.trim()) n += 1;
  if (f.countryName.trim()) n += 1;
  if (f.dow.trim()) n += 1;
  if (f.dom.trim()) n += 1;
  if (f.month.trim()) n += 1;
  if (f.year.trim()) n += 1;
  return n;
}

function filterVisible(rows: TatilHolidayRow[], f: TatilFilters): TatilHolidayRow[] {
  const cc = f.countryCode.trim().toLocaleLowerCase('tr-TR');
  const hc = f.holidayCode.trim().toLocaleLowerCase('tr-TR');
  const nm = f.name.trim().toLocaleLowerCase('tr-TR');
  const cn = f.countryName.trim().toLocaleLowerCase('tr-TR');
  const dowQ = f.dow.trim();
  const domQ = f.dom.trim();
  const moQ = f.month.trim();
  const yrQ = f.year.trim();
  const act = f.activeOnly;
  return rows.filter((x) => {
    if (cc && !x.countryCode.toLocaleLowerCase('tr-TR').includes(cc)) return false;
    if (hc && !x.holidayCode.toLocaleLowerCase('tr-TR').includes(hc)) return false;
    if (nm && !x.name.toLocaleLowerCase('tr-TR').includes(nm)) return false;
    if (cn && !x.countryName.toLocaleLowerCase('tr-TR').includes(cn)) return false;
    if (dowQ && String(x.dayOfWeek ?? '') !== dowQ) return false;
    if (domQ && String(x.dayOfMonth ?? '') !== domQ) return false;
    if (moQ && String(x.month ?? '') !== moQ) return false;
    if (yrQ && String(x.year ?? '') !== yrQ) return false;
    if (act === 'yes' && !x.isActive) return false;
    if (act === 'no' && x.isActive) return false;
    return true;
  });
}

export default function SistemTatilGunleri() {
  const insets = useSafeAreaInsets();
  const [holidays, setHolidays] = React.useState<TatilHolidayRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [filters, setFilters] = React.useState<TatilFilters>(EMPTY_TATIL_FILTERS);
  const [filterDraft, setFilterDraft] = React.useState<TatilFilters>(EMPTY_TATIL_FILTERS);
  const [filterOpen, setFilterOpen] = React.useState(false);

  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TatilHolidayRow | null>(null);
  const [form, setForm] = React.useState<TatilFormDraft>(EMPTY_TATIL_FORM);
  const [saving, setSaving] = React.useState(false);

  const activeFilterCount = React.useMemo(() => countActiveFilters(filters), [filters]);
  const visible = React.useMemo(() => filterVisible(holidays, filters), [holidays, filters]);

  const fetchList = React.useCallback(async () => {
    setError(null);
    const resp = await apiPostJson<LookupResponse<HolidayApiRow>>('/api/Data/Holiday', LIST_PAYLOAD);
    assertSucceded(resp);
    setHolidays((resp?.Result?.Data ?? []).map(mapHolidayRow).filter((r): r is TatilHolidayRow => r != null));
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        await fetchList();
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Veriler alınamadı.');
          setHolidays([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchList]);

  function applyFilters(next: TatilFilters) {
    setFilters(next);
  }

  async function onRefresh() {
    setRefreshing(true);
    try {
      await fetchList();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Liste yenilenemedi.';
      setError(msg);
      showErrorToast({ title: 'Hata', message: msg });
    } finally {
      setRefreshing(false);
    }
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_TATIL_FORM);
    setSheetOpen(true);
  }

  function openEdit(item: TatilHolidayRow) {
    setEditing(item);
    setForm(rowToForm(item));
    setSheetOpen(true);
  }

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setForm(EMPTY_TATIL_FORM);
  }

  async function saveHoliday() {
    const hCode = form.holidayCode.trim();
    if (!hCode) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Tatil kodu zorunludur.' });
      return;
    }
    const bodyCommon = {
      CountryCode: toApiNullableString(form.countryCode),
      Code: hCode,
      DayOfWeek: parseOptionalInt(form.dow),
      DayOfMonth: parseOptionalInt(form.dom),
      Month: parseOptionalInt(form.month),
      Year: parseOptionalInt(form.year),
      Name: toApiNullableString(form.name),
      Description: toApiNullableString(form.description),
      IsHalfDay: form.halfDay,
      IsSpecialDay: form.specialDay,
      IsActive: form.active,
      CountryName: toApiNullableString(form.countryName),
      LicenseId: API_NULL_STR,
    };
    const auditNulls = {
      CreatedBy: API_NULL_STR,
      CreatedAt: API_NULL_STR,
      UpdatedBy: API_NULL_STR,
      UpdatedAt: API_NULL_STR,
    };
    setSaving(true);
    try {
      if (editing == null) {
        const body = { ...bodyCommon, ...auditNulls, RowGuid: API_NULL_STR, Id: -1 };
        const resp = await apiPostJson<UpsertResponse<HolidayApiRow>>('/api/Data/Holiday/0', {
          Body: body,
          Format: null,
        });
        assertSucceded(resp);
        const apiRow = firstApiResult(resp?.Result);
        const mapped = apiRow ? mapHolidayRow(apiRow) : null;
        if (!mapped) throw new Error('Sunucu yanıt vermedi.');
        setHolidays((prev) => {
          const rest = prev.filter((x) => x.id !== mapped.id);
          return [mapped, ...rest];
        });
        showSuccessToast({ title: 'Oluşturuldu', message: 'Tatil kaydedildi.' });
      } else {
        const body = {
          ...bodyCommon,
          ...auditNulls,
          RowGuid: editing.rowGuid ? editing.rowGuid : API_NULL_STR,
          Id: editing.id,
        };
        const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
          `/api/Data/Holiday/${editing.id}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        const nextRow: TatilHolidayRow = {
          ...editing,
          countryCode: form.countryCode.trim(),
          holidayCode: hCode,
          dayOfWeek: parseOptionalInt(form.dow),
          dayOfMonth: parseOptionalInt(form.dom),
          month: parseOptionalInt(form.month),
          year: parseOptionalInt(form.year),
          name: form.name.trim(),
          description: form.description.trim(),
          isHalfDay: form.halfDay,
          isSpecialDay: form.specialDay,
          isActive: form.active,
          countryName: form.countryName.trim(),
        };
        setHolidays((prev) => prev.map((x) => (x.id === nextRow.id ? nextRow : x)));
        showSuccessToast({ title: 'Kaydedildi', message: 'Tatil güncellendi.' });
      }
      closeSheet();
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Kayıt başarısız.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Tatil Günleri</Text>
            <View style={styles.titleActions}>
              {activeFilterCount ? (
                <Pressable
                  onPress={() => {
                    setFilterDraft(EMPTY_TATIL_FILTERS);
                    applyFilters(EMPTY_TATIL_FILTERS);
                  }}
                  style={styles.clearFiltersBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Filtreleri temizle">
                  <MaterialIcons name="replay" size={18} color={PRIMARY} />
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => {
                  setFilterDraft(filters);
                  setFilterOpen(true);
                }}
                style={[styles.filterButton, activeFilterCount ? styles.filterButtonCompact : styles.filterButtonWide]}
                accessibilityRole="button">
                <MaterialIcons name="tune" size={18} color={PRIMARY} />
                <Text style={styles.filterButtonText}>Filtrele{activeFilterCount ? ` (${activeFilterCount})` : ''}</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <FlatList
          data={visible}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[styles.listContent, { paddingBottom: 120 + insets.bottom }]}
          refreshing={refreshing}
          onRefresh={() => void onRefresh()}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          renderItem={({ item }) => <TatilCard item={item} onPress={openEdit} />}
          ListEmptyComponent={
            loading ? (
              <View style={styles.empty}>
                <ActivityIndicator />
                <Text style={styles.emptySub}>Yükleniyor...</Text>
              </View>
            ) : (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>{error ? 'Hata' : 'Kayıt yok'}</Text>
                <Text style={styles.emptySub}>
                  {error ? error : 'Filtreleri temizleyip tekrar deneyin.'}
                </Text>
              </View>
            )
          }
        />

        <TatilFilterSheet
          visible={filterOpen}
          onClose={() => setFilterOpen(false)}
          filterDraft={filterDraft}
          setFilterDraft={setFilterDraft}
          onApply={(f) => applyFilters({ ...f })}
          onClear={() => setFilterDraft(EMPTY_TATIL_FILTERS)}
        />

        <Pressable
          onPress={openCreate}
          style={[styles.fab, { bottom: 18 + insets.bottom }]}
          accessibilityRole="button"
          accessibilityLabel="Yeni tatil">
          <MaterialIcons name="add" size={28} color="#FFFFFF" />
        </Pressable>

        <TatilFormSheet
          visible={sheetOpen}
          onClose={() => {
            if (!saving) closeSheet();
          }}
          editing={editing}
          form={form}
          setForm={setForm}
          saving={saving}
          onSave={() => void saveHoliday()}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  container: { flex: 1, backgroundColor: BG },
  header: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    backgroundColor: BG,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: TEXT, fontSize: 20, fontWeight: '900' },
  titleActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  clearFiltersBtn: {
    height: 36,
    width: 36,
    borderRadius: 18,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButton: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterButtonWide: { minWidth: 132, paddingHorizontal: 16, justifyContent: 'center' },
  filterButtonCompact: { minWidth: 0 },
  filterButtonText: { color: PRIMARY, fontSize: 13, fontWeight: '900' },
  listContent: { padding: 16, paddingBottom: 120 },
  sep: { height: 10 },
  empty: { paddingTop: 24, alignItems: 'center' },
  emptyTitle: { color: TEXT, fontSize: 16, fontWeight: '900' },
  emptySub: { color: MUTED, fontSize: 13, marginTop: 6, textAlign: 'center' },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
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
});
