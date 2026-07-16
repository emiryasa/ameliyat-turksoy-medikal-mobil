import { useEffect, useMemo, useState } from 'react';

import {
  buildAndDynamicFilter,
  buildIsActiveClause,
} from '@/components/medikal-common/dynamicFilter';
import { apiDeleteJson, apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { showErrorToast, showSuccessToast } from '@/utils/toast';
import {
  EMPTY_FATURA_FILTERS,
  INVOICE_STATUS_BY_CODE,
  INVOICE_STATUS_BY_LABEL,
} from './constants';
import type {
  EslemeOpResponse,
  EslemeOpRow,
  FaturaFilters,
  FaturaFormData,
  FaturaRow,
  HastaneItem,
  MedInvoiceApiResponse,
  MedInvoiceApiRow,
} from './types';
import { EMPTY_FATURA_FORM_DATA } from './types';

const NULL = '[[NULL]]';

const PAGE_SIZE = 20;
type HastaneSearchResponse = {
  Result?: Array<{ Id?: number; Name?: string; Code?: string }>;
};

type MedOpSummaryResponse = {
  Result?: {
    Data?: Array<{
      Id?: number;
      DocNo?: string;
      HospitalName?: string;
      StartDate?: string;
      PatientFirstName?: string;
      PatientLastName?: string;
      PatientIdentityNo?: string;
      Status?: number;
    }>;
  };
};

function escapeCSharp(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function buildContains(field: string, needle: string): string {
  const n = escapeCSharp(needle.trim().toLowerCase().replace(/ı/g, 'i').replace(/İ/g, 'i'));
  const fieldPath = field.replace(/\?\./g, '.');
  const parts = fieldPath.split('.');
  const checks: string[] = [];
  let cur = parts[0];
  for (let i = 1; i < parts.length; i++) {
    cur = `${cur}.${parts[i]}`;
    checks.push(`${cur} != null`);
  }
  const allChecks = checks.join(' && ');
  return `(${allChecks} && ${fieldPath}.ToLower().Replace("ı", "i").Replace("İ", "i").Contains("${n}"))`;
}

function toIsoStart(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).toISOString();
}
function toIsoEnd(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).toISOString();
}

function buildFilters(f: FaturaFilters) {
  const conditions: string[] = [];
  if (f.docNo.trim()) conditions.push(buildContains('x?.DocNo', f.docNo.trim()));
  if (f.patientName.trim()) conditions.push(buildContains('x?.PatientName', f.patientName.trim()));
  if (f.hospitalName.trim()) conditions.push(buildContains('x?.HospitalName', f.hospitalName.trim()));
  if (f.tenderNo.trim()) conditions.push(buildContains('x?.TenderNo', f.tenderNo.trim()));
  if (f.status !== 'Tümü') {
    const sc = INVOICE_STATUS_BY_LABEL[f.status];
    if (typeof sc === 'number') conditions.push(`x.Status == ${sc}`);
  }
  if (f.docDateFrom)
    conditions.push(`(x.DocDate != null && x.DocDate >= DateTime.Parse("${escapeCSharp(toIsoStart(f.docDateFrom))}"))`);
  if (f.docDateTo)
    conditions.push(`(x.DocDate != null && x.DocDate <= DateTime.Parse("${escapeCSharp(toIsoEnd(f.docDateTo))}"))`);
  if (!conditions.length) return [];
  return [{ Property: 'x', Operator: 'dynamic' as const, Value: conditions.map((c) => `(${c})`).join(' && ') }];
}

function mapRow(it: MedInvoiceApiRow): FaturaRow {
  return {
    id: it.Id,
    docNo: it.DocNo ?? String(it.Id),
    docDate: it.DocDate ? new Date(it.DocDate) : null,
    patientName: it.PatientName ?? '',
    hospitalId: it.HospitalId ?? null,
    hospitalName: it.HospitalName ?? '',
    tenderNo: it.TenderNo ?? '',
    totalAmount: it.TotalAmount ?? null,
    expenseAmount: it.ExpenseAmount ?? null,
    note: it.Note ?? '',
    isDelivered: it.IsDelivered ?? false,
    isConsumed: it.IsConsumed ?? false,
    status: it.Status ?? null,
    statusLabel: INVOICE_STATUS_BY_CODE[it.Status ?? 0] ?? `Durum ${it.Status ?? ''}`,
    rowGuid: it.RowGuid ?? null,
    eslemeSayisi: 0,
  };
}

function rowToFormData(row: FaturaRow): FaturaFormData {
  return {
    docNo: row.docNo,
    docDate: row.docDate,
    patientName: row.patientName,
    hastane: row.hospitalId && row.hospitalName
      ? { id: row.hospitalId, name: row.hospitalName }
      : null,
    tenderNo: row.tenderNo,
    totalAmount: row.totalAmount != null ? String(row.totalAmount) : '',
    expenseAmount: row.expenseAmount != null ? String(row.expenseAmount) : '',
    note: row.note,
    status: INVOICE_STATUS_BY_CODE[row.status ?? 0] ?? '',
    isDelivered: row.isDelivered,
    isConsumed: row.isConsumed,
  };
}

export function useFaturaEsleme() {
  const [rows, setRows] = useState<FaturaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(true);

  // Filters
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<FaturaFilters>(EMPTY_FATURA_FILTERS);
  const [filterDraft, setFilterDraft] = useState<FaturaFilters>(EMPTY_FATURA_FILTERS);
  const [filterDateDraft, setFilterDateDraft] = useState<{
    key: 'docDateFrom' | 'docDateTo';
    value: Date;
  } | null>(null);

  // Esleme sheet (matched operations)
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedFatura, setSelectedFatura] = useState<FaturaRow | null>(null);
  const [eslemeler, setEslemeler] = useState<EslemeOpRow[]>([]);
  const [loadingEslemeler, setLoadingEslemeler] = useState(false);

  // Hospital picker
  const [hastaneResults, setHastaneResults] = useState<HastaneItem[]>([]);
  const [hastanePrefetching, setHastanePrefetching] = useState(false);

  // Esleme CRUD states
  const [savingNewEsleme, setSavingNewEsleme] = useState(false);
  const [savingEslemeDetail, setSavingEslemeDetail] = useState(false);
  const [deletingEsleme, setDeletingEsleme] = useState(false);

  // Form (create / edit)
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FaturaFormData>(EMPTY_FATURA_FORM_DATA);
  const [saving, setSaving] = useState(false);
  const [deletingFatura, setDeletingFatura] = useState(false);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.docNo.trim()) n++;
    if (filters.patientName.trim()) n++;
    if (filters.hospitalName.trim()) n++;
    if (filters.tenderNo.trim()) n++;
    if (filters.docDateFrom) n++;
    if (filters.docDateTo) n++;
    if (filters.status !== 'Tümü') n++;
    return n;
  }, [filters]);

  function applyFilters(next: FaturaFilters) {
    setFilterOpen(false);
    setRows([]);
    setLoadingMore(false);
    setPageNumber(1);
    setPageCount(null);
    setHasMore(true);
    setFilters(next);
  }

  async function fetchPage(opts?: { page?: number; silent?: boolean; append?: boolean }) {
    const page = opts?.page ?? 1;
    const append = opts?.append ?? false;
    if (append) setLoadingMore(true);
    else if (!opts?.silent) setLoading(true);
    setError(null);
    try {
      const payload = {
        Format: null,
        Filter: buildFilters(filters),
        Sort: [{ Property: 'DocDate', Descending: true }],
        Page: { Size: PAGE_SIZE, TotalCount: -1, PageCount: 0, Number: page },
      };
      const resp = await apiPostJson<MedInvoiceApiResponse>('/api/Data/MedInvoice', payload);
      const data = resp?.Result?.Data ?? [];
      const pageInfo = resp?.Result?.PageInfo ?? null;
      const nextRows = data.map(mapRow);
      setRows((prev) => {
        const base = append ? prev : [];
        const merged = [...base, ...nextRows];
        const seen = new Set<number>();
        return merged.filter((r) => {
          if (seen.has(r.id)) return false;
          seen.add(r.id);
          return true;
        });
      });
      setPageNumber(page);
      const nextPageCount = pageInfo?.PageCount;
      setPageCount(typeof nextPageCount === 'number' && nextPageCount > 0 ? nextPageCount : null);
      if (nextRows.length === 0) setHasMore(false);
      else if (nextRows.length < PAGE_SIZE) setHasMore(false);
      else if (typeof nextPageCount === 'number' && nextPageCount > 0) setHasMore(page < nextPageCount);
      else setHasMore(true);
      if (nextRows.length > 0) fetchEslemeCounts(nextRows.map((r) => r.id));
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      setError(e instanceof Error ? e.message : 'Veri alınamadı.');
      if (!append) setRows([]);
    } finally {
      if (append) setLoadingMore(false);
      else if (!opts?.silent) setLoading(false);
    }
  }

  async function prefetchHastane() {
    setHastanePrefetching(true);
    try {
      const resp = await apiPostJson<HastaneSearchResponse>(
        '/api/medical/operation-search/search',
        {
          searchKey: '',
          table: 'Hospital',
          Filter: buildAndDynamicFilter([buildIsActiveClause(true)]),
        }
      );
      const items: HastaneItem[] = (resp?.Result ?? [])
        .filter((h) => h.Id && h.Name)
        .map((h) => ({ id: h.Id!, name: h.Name!, code: h.Code }));
      setHastaneResults(items);
    } catch {
      // Silently fail
    } finally {
      setHastanePrefetching(false);
    }
  }

  async function fetchEslemeCounts(invoiceIds: number[]) {
    if (!invoiceIds.length) return;
    try {
      const filterValue = invoiceIds.map((id) => `MedInvoiceOp.InvoiceId == ${id}`).join(' || ');
      const payload = {
        Format: null,
        Filter: [{ Operator: 'dynamic' as const, Property: 'MedInvoiceOp', Value: filterValue }],
        Sort: null,
        Page: { Size: 200, TotalCount: -1, PageCount: 1, Number: 1 },
      };
      const resp = await apiPostJson<EslemeOpResponse>('/api/Data/MedInvoiceOp', payload);
      const data = resp?.Result?.Data ?? [];
      const counts = new Map<number, number>();
      for (const row of data) counts.set(row.InvoiceId, (counts.get(row.InvoiceId) ?? 0) + 1);
      setRows((prev) => prev.map((r) => ({ ...r, eslemeSayisi: counts.get(r.id) ?? r.eslemeSayisi ?? 0 })));
    } catch {
      // Silently fail
    }
  }

  async function hydrateEslemeOps(rowsToHydrate: EslemeOpRow[]): Promise<EslemeOpRow[]> {
    const opIds = [...new Set(rowsToHydrate.map((r) => r.OpId).filter((id) => id > 0))];
    if (!opIds.length) return rowsToHydrate;

    try {
      const filterValue = opIds.map((id) => `x.Id == ${id}`).join(' || ');
      const resp = await apiPostJson<MedOpSummaryResponse>('/api/Data/MedOp', {
        Format: null,
        Filter: [{ Operator: 'dynamic' as const, Property: 'x', Value: filterValue }],
        Sort: null,
        Page: { Size: opIds.length, TotalCount: -1, PageCount: 1, Number: 1 },
      });
      const byId = new Map((resp?.Result?.Data ?? []).map((op) => [op.Id, op]));
      return rowsToHydrate.map((row) => {
        const op = byId.get(row.OpId);
        if (!op) return row;
        return {
          ...row,
          OpDocNo: row.OpDocNo || op.DocNo,
          OpStartDate: row.OpStartDate || op.StartDate,
          OpHospitalName: row.OpHospitalName || op.HospitalName,
          OpPatientFirstName: row.OpPatientFirstName || op.PatientFirstName,
          OpPatientLastName: row.OpPatientLastName || op.PatientLastName,
          OpPatientIdentityNo: row.OpPatientIdentityNo || op.PatientIdentityNo,
          OpStatus: row.OpStatus ?? op.Status,
        };
      });
    } catch {
      return rowsToHydrate;
    }
  }

  async function fetchEslemeler(invoiceId: number) {
    setLoadingEslemeler(true);
    setEslemeler([]);
    try {
      const payload = {
        Format: null,
        Filter: [{ Operator: 'dynamic' as const, Property: 'MedInvoiceOp', Value: `MedInvoiceOp.InvoiceId==${invoiceId}` }],
        Sort: null,
        Page: { Size: 50, TotalCount: -1, PageCount: 1, Number: 1 },
      };
      const resp = await apiPostJson<EslemeOpResponse>('/api/Data/MedInvoiceOp', payload);
      const data = resp?.Result?.Data ?? [];
      const hydrated = await hydrateEslemeOps(data);
      setEslemeler(hydrated);
      setRows((prev) => prev.map((r) => (r.id === invoiceId ? { ...r, eslemeSayisi: data.length } : r)));
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
    } finally {
      setLoadingEslemeler(false);
    }
  }

  function openSheet(row: FaturaRow) {
    setSelectedFatura(row);
    setSheetOpen(true);
    fetchEslemeler(row.id);
  }

  function closeSheet() {
    setSheetOpen(false);
    setSelectedFatura(null);
    setEslemeler([]);
  }

  function openFormCreate() {
    setFormMode('create');
    setEditingId(null);
    setForm(EMPTY_FATURA_FORM_DATA);
    setFormOpen(true);
  }

  function openFormEdit(row: FaturaRow) {
    setFormMode('edit');
    setEditingId(row.id);
    setForm(rowToFormData(row));
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
  }

  async function saveFatura() {
    if (saving || deletingFatura) return;
    if (!form.docNo.trim()) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Belge Numarası zorunludur.' });
      return;
    }
    setSaving(true);
    try {
      const totalAmount = parseFloat(form.totalAmount.replace(',', '.'));
      const expenseAmount = parseFloat(form.expenseAmount.replace(',', '.'));
      const statusCode = INVOICE_STATUS_BY_LABEL[form.status ?? ''];

      const body = {
        Id: formMode === 'edit' && editingId ? editingId : -1,
        HospitalId: form.hastane?.id ?? NULL,
        HospitalName: form.hastane?.name ?? NULL,
        PatientName: form.patientName.trim() || NULL,
        DocDate: form.docDate ? form.docDate.toISOString() : NULL,
        DocNo: form.docNo.trim(),
        TenderNo: form.tenderNo.trim() || NULL,
        TotalAmount: Number.isFinite(totalAmount) ? totalAmount : NULL,
        ExpenseAmount: Number.isFinite(expenseAmount) ? expenseAmount : NULL,
        Note: form.note.trim() || NULL,
        ...(formMode === 'edit' && {
          Status: typeof statusCode === 'number' ? statusCode : NULL,
          IsDelivered: form.isDelivered,
          IsConsumed: form.isConsumed,
        }),
      };

      let successMsg = '';
      if (formMode === 'create') {
        const resp = await apiPostJson<{ Succeded?: boolean; Message?: string }>(
          '/api/Data/MedInvoice/0',
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        successMsg = 'Fatura başarıyla oluşturuldu.';
      } else if (editingId) {
        const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
          `/api/Data/MedInvoice/${editingId}`,
          { Body: body, Format: null }
        );
        assertSucceded(resp);
        successMsg = 'Fatura başarıyla güncellendi.';
      }

      // Close modal first so its internal <Toast /> unmounts, then show on root Toast after animation
      closeForm();
      const title = formMode === 'create' ? 'Oluşturuldu' : 'Güncellendi';
      setTimeout(() => showSuccessToast({ title, message: successMsg }), 600);

      // Refresh list
      setRows([]);
      setHasMore(true);
      await fetchPage({ page: 1, silent: true, append: false });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Kaydedilemedi.' });
    } finally {
      setSaving(false);
    }
  }

  async function deleteFatura() {
    if (!editingId || saving || deletingFatura) return;
    const id = editingId;
    setDeletingFatura(true);
    try {
      const resp = await apiDeleteJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/MedInvoice/${id}`
      );
      assertSucceded(resp);
      setRows((prev) => prev.filter((row) => row.id !== id));
      if (selectedFatura?.id === id) closeSheet();
      closeForm();
      setTimeout(() => {
        showSuccessToast({ title: 'Silindi', message: 'Fatura kaydı silindi.' });
      }, 350);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Fatura silinemedi.' });
    } finally {
      setDeletingFatura(false);
    }
  }

  async function saveNewEsleme(opId: number, opDocNo: string, expenseAmount: number): Promise<void> {
    if (savingNewEsleme || !selectedFatura) return;
    setSavingNewEsleme(true);
    try {
      const body = {
        Id: -1,
        InvoiceId: selectedFatura.id,
        InvoiceDocNo: selectedFatura.docNo,
        InvoiceDocDate: NULL,
        InvoiceTotalAmount: NULL,
        OpId: opId,
        OpDocNo: opDocNo || NULL,
        OpStartDate: NULL,
        OpPatientFirstName: NULL,
        OpPatientLastName: NULL,
        OpPatientIdentityNo: NULL,
        ExpenseAmount: expenseAmount,
        LicenseId: NULL,
        RowGuid: NULL,
        CreatedBy: NULL,
        CreatedAt: NULL,
        UpdatedBy: NULL,
        UpdatedAt: NULL,
      };
      const resp = await apiPostJson<{ Succeded?: boolean; Message?: string }>(
        '/api/Data/MedInvoiceOp/0',
        { Body: body, Format: null }
      );
      assertSucceded(resp);
      await fetchEslemeler(selectedFatura.id);
      setTimeout(() => showSuccessToast({ title: 'Eşleme kaydedildi', message: 'Ameliyat-fatura eşlemesi oluşturuldu.' }), 80);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Kaydedilemedi.' });
      throw e;
    } finally {
      setSavingNewEsleme(false);
    }
  }

  async function updateEslemeRow(eslemeId: number, existingRow: import('./types').EslemeOpRow, expenseAmount: number): Promise<void> {
    if (savingEslemeDetail || !selectedFatura) return;
    setSavingEslemeDetail(true);
    try {
      const body = {
        InvoiceId: selectedFatura.id,
        InvoiceDocNo: selectedFatura.docNo,
        InvoiceDocDate: NULL,
        InvoiceTotalAmount: NULL,
        OpId: existingRow.OpId,
        OpDocNo: NULL,
        OpStartDate: NULL,
        OpPatientFirstName: NULL,
        OpPatientLastName: NULL,
        OpPatientIdentityNo: NULL,
        ExpenseAmount: expenseAmount,
        LicenseId: NULL,
        RowGuid: existingRow.RowGuid ?? NULL,
        CreatedBy: existingRow.CreatedBy ?? NULL,
        CreatedAt: existingRow.CreatedAt ?? NULL,
        UpdatedBy: NULL,
        UpdatedAt: NULL,
        Id: eslemeId,
      };
      const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/MedInvoiceOp/${eslemeId}`,
        { Body: body, Format: null }
      );
      assertSucceded(resp);
      await fetchEslemeler(selectedFatura.id);
      setTimeout(() => showSuccessToast({ title: 'Güncellendi', message: 'Eşleme başarıyla güncellendi.' }), 80);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Güncellenemedi.' });
      throw e;
    } finally {
      setSavingEslemeDetail(false);
    }
  }

  async function deleteEslemeRow(eslemeId: number): Promise<void> {
    if (deletingEsleme || !selectedFatura) return;
    setDeletingEsleme(true);
    try {
      const resp = await apiDeleteJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/MedInvoiceOp/${eslemeId}`,
        {}
      );
      assertSucceded(resp);
      await fetchEslemeler(selectedFatura.id);
      setTimeout(() => showSuccessToast({ title: 'Silindi', message: 'Eşleme kaydı silindi.' }), 80);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Silinemedi.' });
      throw e;
    } finally {
      setDeletingEsleme(false);
    }
  }

  async function onRefresh() {
    setRefreshing(true);
    try {
      setPageCount(null);
      setHasMore(true);
      await fetchPage({ page: 1, silent: true, append: false });
    } finally {
      setRefreshing(false);
    }
  }

  function onEndReached() {
    if (loading || refreshing || loadingMore) return;
    if (!hasMore) return;
    if (pageCount != null && pageNumber >= pageCount) return;
    fetchPage({ page: pageNumber + 1, silent: true, append: true });
  }

  useEffect(() => {
    prefetchHastane();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchPage({ page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  return {
    rows, loading, refreshing, loadingMore, error, hasMore,
    onRefresh, onEndReached,
    filterOpen, setFilterOpen,
    filters, filterDraft, setFilterDraft,
    activeFilterCount, applyFilters,
    filterDateDraft, setFilterDateDraft,
    sheetOpen, selectedFatura,
    eslemeler, loadingEslemeler,
    openSheet, closeSheet,
    hastaneResults, hastanePrefetching,
    formOpen, formMode, form, setForm,
    saving, saveFatura, deletingFatura, deleteFatura,
    openFormCreate, openFormEdit, closeForm,
    savingNewEsleme, savingEslemeDetail, deletingEsleme,
    saveNewEsleme, updateEslemeRow, deleteEslemeRow,
  };
}
