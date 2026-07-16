import { useEffect, useMemo, useState } from 'react';

import type { MedInvoiceResponse, MedInvoiceRow } from '@/components/ameliyat-esleme/types';
import { apiDeleteJson, apiPostJson, apiPutJson, assertSucceded, UnauthorizedError } from '@/utils/api';
import { apiDeleteDataRow } from '@/utils/dataEntityDelete';
import { showErrorToast, showSuccessToast } from '@/utils/toast';

import { EMPTY_TESLIM_FILTERS } from './constants';
import type {
  MedDeliveryDApiRow,
  MedDeliveryDResponse,
  MedDeliveryMApiRow,
  MedDeliveryMResponse,
  TeslimFilters,
  TeslimFormRow,
  TeslimMasterForm,
} from './types';

const PAGE_SIZE = 30;
const NULL = '[[NULL]]';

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

function buildFilters(f: TeslimFilters) {
  const conditions: string[] = [];
  if (f.consignee.trim()) conditions.push(buildContains('x?.Consignee', f.consignee.trim()));
  if (f.consigner.trim()) conditions.push(buildContains('x?.Consigner', f.consigner.trim()));
  if (f.docDateFrom)
    conditions.push(`(x.DocDate != null && x.DocDate >= DateTime.Parse("${escapeCSharp(toIsoStart(f.docDateFrom))}"))`);
  if (f.docDateTo)
    conditions.push(`(x.DocDate != null && x.DocDate <= DateTime.Parse("${escapeCSharp(toIsoEnd(f.docDateTo))}"))`);
  if (f.approved === 'Teslim edildi') conditions.push('x.IsApproved == true');
  if (f.approved === 'Teslim edilmedi') conditions.push('x.IsApproved == false');
  if (!conditions.length) return [];
  return [{ Property: 'x', Operator: 'dynamic' as const, Value: conditions.map((c) => `(${c})`).join(' && ') }];
}

function mapRow(it: MedDeliveryMApiRow): TeslimFormRow {
  return {
    id: it.Id,
    rowGuid: it.RowGuid ?? null,
    docDate: it.DocDate ? new Date(it.DocDate) : null,
    consignee: it.Consignee ?? '',
    consigner: it.Consigner ?? '',
    tenderNo: it.TenderNo ?? '',
    isApproved: it.IsApproved ?? false,
    createdBy: it.CreatedBy ?? '',
    createdAt: it.CreatedAt ? new Date(it.CreatedAt) : null,
    updatedBy: it.UpdatedBy ?? '',
    updatedAt: it.UpdatedAt ? new Date(it.UpdatedAt) : null,
  };
}

function rowToMasterForm(row: TeslimFormRow): TeslimMasterForm {
  return {
    docDate: row.docDate,
    consigner: row.consigner,
    consignee: row.consignee,
    tenderNo: row.tenderNo,
    isApproved: row.isApproved,
  };
}

export function useTeslimFormlari() {
  const [rows, setRows] = useState<TeslimFormRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<TeslimFilters>(EMPTY_TESLIM_FILTERS);
  const [filterDraft, setFilterDraft] = useState<TeslimFilters>(EMPTY_TESLIM_FILTERS);
  const [filterDateDraft, setFilterDateDraft] = useState<{
    key: 'docDateFrom' | 'docDateTo';
    value: Date;
  } | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedTeslim, setSelectedTeslim] = useState<TeslimFormRow | null>(null);
  const [masterForm, setMasterForm] = useState<TeslimMasterForm>({
    docDate: null,
    consigner: '',
    consignee: '',
    tenderNo: '',
    isApproved: false,
  });

  const [deliveryLines, setDeliveryLines] = useState<MedDeliveryDApiRow[]>([]);
  const [loadingLines, setLoadingLines] = useState(false);

  const [invoices, setInvoices] = useState<MedInvoiceRow[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);

  const [faturaBelgeNo, setFaturaBelgeNo] = useState('');
  const [linking, setLinking] = useState(false);
  const [savingMaster, setSavingMaster] = useState(false);
  const [deletingMaster, setDeletingMaster] = useState(false);

  const [detailLine, setDetailLine] = useState<MedDeliveryDApiRow | null>(null);
  const [detailBelgeNo, setDetailBelgeNo] = useState('');
  const [savingLine, setSavingLine] = useState(false);
  const [deletingLine, setDeletingLine] = useState(false);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.consignee.trim()) n++;
    if (filters.consigner.trim()) n++;
    if (filters.docDateFrom) n++;
    if (filters.docDateTo) n++;
    if (filters.approved !== 'Tümü') n++;
    return n;
  }, [filters]);

  function applyFilters(next: TeslimFilters) {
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
        Format: null as null,
        Filter: buildFilters(filters),
        Sort: [{ Property: 'DocDate', Descending: true }],
        Page: { Size: PAGE_SIZE, TotalCount: -1, PageCount: 0, Number: page },
      };
      const resp = await apiPostJson<MedDeliveryMResponse>('/api/Data/MedDeliveryM', payload);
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
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      setError(e instanceof Error ? e.message : 'Veri alınamadı.');
      if (!append) setRows([]);
    } finally {
      if (append) setLoadingMore(false);
      else if (!opts?.silent) setLoading(false);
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

  async function prefetchInvoices() {
    if (loadingInvoices) return;
    setLoadingInvoices(true);
    setInvoiceError(null);
    try {
      const resp = await apiPostJson<MedInvoiceResponse>('/api/Data/MedInvoice', {
        Format: null,
        Filter: [{ Operator: 'dynamic' as const, Property: 'x', Value: 'x.Status == 20' }],
        Sort: null,
        Page: { Size: 1_000_000, TotalCount: -1, PageCount: -1, Number: 1 },
      });
      setInvoices(resp?.Result?.Data ?? []);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      setInvoiceError(e instanceof Error ? e.message : 'Fatura listesi alınamadı.');
    } finally {
      setLoadingInvoices(false);
    }
  }

  async function fetchDeliveryLines(deliveryMId: number) {
    setLoadingLines(true);
    setDeliveryLines([]);
    try {
      const payload = {
        Format: null as null,
        Filter: [
          {
            Operator: 'dynamic' as const,
            Property: 'MedDeliveryD',
            Value: `MedDeliveryD.DeliveryMId==${deliveryMId}`,
          },
        ],
        Sort: [{ Property: 'Invoice.DocNo', Descending: true }],
        Page: { Size: 50, TotalCount: -1, PageCount: 1, Number: 1 },
      };
      const resp = await apiPostJson<MedDeliveryDResponse>('/api/Data/MedDeliveryD', payload);
      setDeliveryLines(resp?.Result?.Data ?? []);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      setDeliveryLines([]);
    } finally {
      setLoadingLines(false);
    }
  }

  function openSheet(row: TeslimFormRow) {
    setSelectedTeslim(row);
    setMasterForm(rowToMasterForm(row));
    setFaturaBelgeNo('');
    setDetailLine(null);
    setDetailBelgeNo('');
    setSheetOpen(true);
    void fetchDeliveryLines(row.id);
    void prefetchInvoices();
  }

  function closeSheet() {
    setSheetOpen(false);
    setSelectedTeslim(null);
    setDeliveryLines([]);
    setDetailLine(null);
    setDetailBelgeNo('');
    setFaturaBelgeNo('');
  }

  function openLineDetail(line: MedDeliveryDApiRow) {
    setDetailLine(line);
    setDetailBelgeNo(line.InvoiceDocNo ?? '');
  }

  function closeLineDetail() {
    setDetailLine(null);
    setDetailBelgeNo('');
  }

  function mergeListRow(id: number, patch: Partial<TeslimFormRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setSelectedTeslim((cur) => (cur && cur.id === id ? { ...cur, ...patch } : cur));
  }

  async function saveMaster() {
    if (!selectedTeslim || savingMaster || deletingMaster) return;
    setSavingMaster(true);
    try {
      const body = {
        DocDate: masterForm.docDate ? masterForm.docDate.toISOString() : NULL,
        Consigner: masterForm.consigner.trim() || NULL,
        Consignee: masterForm.consignee.trim() || NULL,
        TenderNo: masterForm.tenderNo.trim() || NULL,
        IsApproved: masterForm.isApproved,
        RowGuid: selectedTeslim.rowGuid ?? NULL,
        CreatedBy: selectedTeslim.createdBy || NULL,
        CreatedAt: selectedTeslim.createdAt ? selectedTeslim.createdAt.toISOString() : NULL,
        UpdatedBy: NULL,
        UpdatedAt: NULL,
        Id: selectedTeslim.id,
      };
      const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/MedDeliveryM/${selectedTeslim.id}`,
        { Body: body, Format: null }
      );
      assertSucceded(resp);
      mergeListRow(selectedTeslim.id, {
        docDate: masterForm.docDate,
        consigner: masterForm.consigner,
        consignee: masterForm.consignee,
        tenderNo: masterForm.tenderNo,
        isApproved: masterForm.isApproved,
      });
      showSuccessToast({ title: 'Kaydedildi', message: 'Teslim formu güncellendi.' });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Kaydedilemedi.' });
    } finally {
      setSavingMaster(false);
    }
  }

  async function deleteMaster() {
    if (!selectedTeslim || deletingMaster || savingMaster) return;
    const masterId = selectedTeslim.id;
    setDeletingMaster(true);
    try {
      await apiDeleteDataRow('MedDeliveryM', masterId);
      setRows((prev) => prev.filter((r) => r.id !== masterId));
      showSuccessToast({ title: 'Silindi', message: 'Teslim formu silindi.' });
      closeSheet();
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Silinemedi.' });
    } finally {
      setDeletingMaster(false);
    }
  }

  async function linkInvoice() {
    if (!selectedTeslim || linking) return;
    const docNo = faturaBelgeNo.trim();
    if (!docNo) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Lütfen bir fatura seçin.' });
      return;
    }
    const invoice = invoices.find((inv) => inv.DocNo === docNo);
    if (!invoice) {
      showErrorToast({
        title: 'Fatura bulunamadı',
        message: 'Seçilen fatura listede yok. Sayfayı yenileyip tekrar deneyin.',
      });
      return;
    }
    if (deliveryLines.some((l) => l.InvoiceId === invoice.Id)) {
      showErrorToast({ title: 'Zaten ekli', message: 'Bu fatura bu teslim formuna zaten bağlı.' });
      return;
    }
    setLinking(true);
    try {
      const body = {
        DeliveryMId: selectedTeslim.id,
        InvoiceId: invoice.Id,
        InvoiceDocNo: invoice.DocNo ?? NULL,
        RowGuid: NULL,
        CreatedBy: NULL,
        CreatedAt: NULL,
        UpdatedBy: NULL,
        UpdatedAt: NULL,
        Id: -1,
      };
      const resp = await apiPostJson<{ Result?: MedDeliveryDApiRow; Succeded?: boolean; Message?: string }>(
        '/api/Data/MedDeliveryD/0',
        { Body: body, Format: null }
      );
      assertSucceded(resp);
      setFaturaBelgeNo('');
      await fetchDeliveryLines(selectedTeslim.id);
      showSuccessToast({ title: 'Eklendi', message: 'Fatura teslim formuna bağlandı.' });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Bağlanamadı.' });
    } finally {
      setLinking(false);
    }
  }

  async function saveLineDetail() {
    if (!selectedTeslim || !detailLine || savingLine) return;
    const docNo = detailBelgeNo.trim();
    if (!docNo) {
      showErrorToast({ title: 'Eksik bilgi', message: 'Fatura belge numarası gerekli.' });
      return;
    }
    const invoice = invoices.find((inv) => inv.DocNo === docNo);
    if (!invoice) {
      showErrorToast({
        title: 'Fatura bulunamadı',
        message: 'Seçilen fatura listede yok.',
      });
      return;
    }
    if (
      invoice.Id !== detailLine.InvoiceId &&
      deliveryLines.some((l) => l.Id !== detailLine.Id && l.InvoiceId === invoice.Id)
    ) {
      showErrorToast({ title: 'Çakışma', message: 'Bu fatura zaten başka bir satırda bağlı.' });
      return;
    }
    setSavingLine(true);
    try {
      const body = {
        DeliveryMId: detailLine.DeliveryMId,
        InvoiceId: invoice.Id,
        InvoiceDocNo: invoice.DocNo ?? NULL,
        RowGuid: detailLine.RowGuid ?? NULL,
        CreatedBy: detailLine.CreatedBy ?? NULL,
        CreatedAt: detailLine.CreatedAt ?? NULL,
        UpdatedBy: NULL,
        UpdatedAt: NULL,
        Id: detailLine.Id,
      };
      const resp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/MedDeliveryD/${detailLine.Id}`,
        { Body: body, Format: null }
      );
      assertSucceded(resp);
      closeLineDetail();
      await fetchDeliveryLines(selectedTeslim.id);
      showSuccessToast({ title: 'Güncellendi', message: 'Fatura eşlemesi güncellendi.' });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Güncellenemedi.' });
    } finally {
      setSavingLine(false);
    }
  }

  async function deleteLine() {
    if (!detailLine || deletingLine) return;
    const deliveryMId = selectedTeslim?.id;
    const removedId = detailLine.Id;
    setDeletingLine(true);
    try {
      const resp = await apiDeleteJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/MedDeliveryD/${detailLine.Id}`,
        {}
      );
      assertSucceded(resp);
      closeLineDetail();
      if (deliveryMId) await fetchDeliveryLines(deliveryMId);
      showSuccessToast({ title: 'Silindi', message: `Eşleme #${removedId} kaldırıldı.` });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({ title: 'Hata', message: e instanceof Error ? e.message : 'Silinemedi.' });
    } finally {
      setDeletingLine(false);
    }
  }

  function applyInvoiceToDetail(inv: MedInvoiceRow) {
    setDetailBelgeNo(inv.DocNo ?? '');
  }

  function applyInvoiceToLinkForm(inv: MedInvoiceRow) {
    setFaturaBelgeNo(inv.DocNo ?? '');
  }

  useEffect(() => {
    fetchPage({ page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  return {
    rows,
    loading,
    refreshing,
    loadingMore,
    error,
    onRefresh,
    onEndReached,
    filterOpen,
    setFilterOpen,
    filters,
    filterDraft,
    setFilterDraft,
    activeFilterCount,
    applyFilters,
    filterDateDraft,
    setFilterDateDraft,
    sheetOpen,
    selectedTeslim,
    masterForm,
    setMasterForm,
    openSheet,
    closeSheet,
    saveMaster,
    savingMaster,
    deleteMaster,
    deletingMaster,
    deliveryLines,
    loadingLines,
    invoices,
    loadingInvoices,
    invoiceError,
    faturaBelgeNo,
    setFaturaBelgeNo,
    linkInvoice,
    linking,
    detailLine,
    detailBelgeNo,
    setDetailBelgeNo,
    openLineDetail,
    closeLineDetail,
    saveLineDetail,
    deleteLine,
    savingLine,
    deletingLine,
    applyInvoiceToDetail,
    applyInvoiceToLinkForm,
    prefetchInvoices,
  };
}
