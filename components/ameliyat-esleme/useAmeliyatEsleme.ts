import { useEffect, useMemo, useState } from "react";

import {
    buildAndDynamicFilter,
    buildIsActiveClause,
} from "@/components/medikal-common/dynamicFilter";
import { useAuth } from "@/providers/auth";
import {
    apiDeleteJson,
    apiPostJson,
    apiPutJson,
    assertSucceded,
    UnauthorizedError,
} from "@/utils/api";
import { showErrorToast, showSuccessToast } from "@/utils/toast";
import { EMPTY_ESLEME_FILTERS, EMPTY_FATURA_FORM } from "./constants";
import type {
    EslemeAmeliyatRow,
    EslemeFilters,
    FaturaForm,
    HastaneItem,
    HastaneSearchResponse,
    MedInvoiceOpResponse,
    MedInvoiceOpRow,
    MedInvoiceResponse,
    MedInvoiceRow,
    OpFullDetail,
} from "./types";
import { buildEslemeApiFilters } from "./utils";

type MedOpApiRow = {
  Id: number;
  PatientFullName?: string;
  PatientFirstName?: string;
  PatientLastName?: string;
  PatientIdentityNo?: string;
  DocNo?: string;
  HospitalId?: number;
  HospitalName?: string;
  PlanDate?: string;
  StartDate?: string;
  EndDate?: string;
  PreOpNotes?: string;
  Status?: number;
  RowGuid?: string;
  // full detail refs (present when DataInclude is used)
  Doctors?: {
    DoctorId?: number;
    DoctorFirstName?: string;
    DoctorLastName?: string;
  }[];
  Employees?: {
    EmployeeId?: number;
    EmployeeFirstName?: string;
    EmployeeLastName?: string;
  }[];
  ItemTypes?: { ItemTypeId?: number; ItemTypeName?: string }[];
  Images?: string[];
  Details?: {
    Id?: number;
    OpId?: number;
    ItemTypeId?: number;
    ItemType?: { Name?: string };
    ItemTypeName?: string;
    ItemDefinition?: string;
    Qty?: number;
    Images?: string[];
  }[];
};

type MedOpResponse = {
  Result?: {
    Data?: MedOpApiRow[];
    Page?: {
      Size?: number;
      TotalCount?: number;
      PageCount?: number;
      Number?: number;
    } | null;
  };
};

type MedOpPayload = {
  Format: { JsonIgnore: string; DataInclude: string };
  Filter: Array<{ Property: string; Operator: "dynamic"; Value: string }>;
  Sort: Array<{ Property: string; Descending: boolean }> | null;
  Page: { Size: number; TotalCount: number; PageCount: number; Number: number };
  CompanyId?: number;
};

const STATUS_BY_CODE: Record<number, string> = {
  10: "Planlandı",
  20: "Onay Bekliyor",
  30: "Fatura Bekliyor",
  40: "Teslim Bekliyor",
  50: "Teslim Edildi",
  101: "İptal Edildi",
};

export function useAmeliyatEsleme() {
  const { activeCompany } = useAuth();
  const [rows, setRows] = useState<EslemeAmeliyatRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<EslemeFilters>(EMPTY_ESLEME_FILTERS);
  const [filterDraft, setFilterDraft] =
    useState<EslemeFilters>(EMPTY_ESLEME_FILTERS);
  const [filterDateDraft, setFilterDateDraft] = useState<{
    key: "startDateFrom" | "endDateTo" | "planDateFrom" | "planDateTo";
    value: Date;
  } | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedAmeliyat, setSelectedAmeliyat] =
    useState<EslemeAmeliyatRow | null>(null);
  const [faturaBelgeNo, setFaturaBelgeNo] = useState("");
  const [eslesenTutar, setEslesenTutar] = useState("");
  const [faturaForm, setFaturaForm] = useState<FaturaForm>(EMPTY_FATURA_FORM);
  const [newFaturaExpanded, setNewFaturaExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingDetail, setSavingDetail] = useState(false);
  const [deletingEsleme, setDeletingEsleme] = useState(false);
  const [savingNewFatura, setSavingNewFatura] = useState(false);

  const [hastaneResults, setHastaneResults] = useState<HastaneItem[]>([]);
  const [hastanePrefetching, setHastanePrefetching] = useState(false);
  const [hastaneError, setHastaneError] = useState<string | null>(null);

  const [invoices, setInvoices] = useState<MedInvoiceRow[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);

  const [existingEslemeler, setExistingEslemeler] = useState<MedInvoiceOpRow[]>(
    [],
  );
  const [loadingEslemeler, setLoadingEslemeler] = useState(false);

  const [opDetail, setOpDetail] = useState<OpFullDetail | null>(null);
  const [loadingOpDetail, setLoadingOpDetail] = useState(false);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.patientName.trim()) n += 1;
    if (filters.docNo.trim()) n += 1;
    if (filters.hospitalName.trim()) n += 1;
    if (filters.startDateFrom) n += 1;
    if (filters.endDateTo) n += 1;
    if (filters.planDateFrom) n += 1;
    if (filters.planDateTo) n += 1;
    if (filters.preOpNotes.trim()) n += 1;
    if (filters.status !== "Tümü") n += 1;
    return n;
  }, [filters]);

  function applyFilters(next: EslemeFilters) {
    setFilterOpen(false);
    setRows([]);
    setLoadingMore(false);
    setPageNumber(1);
    setPageCount(null);
    setHasMore(true);
    setFilters(next);
  }

  function resolveStatusLabel(code: number | null | undefined): string {
    if (code == null) return "Fatura Bekliyor";
    return STATUS_BY_CODE[code] ?? "Fatura Bekliyor";
  }

  async function fetchPage(opts?: {
    page?: number;
    silent?: boolean;
    append?: boolean;
  }) {
    const page = opts?.page ?? 1;
    const append = opts?.append ?? false;
    if (append) setLoadingMore(true);
    else if (!opts?.silent) setLoading(true);
    setError(null);
    try {
      const PAGE_SIZE = 20;
      const payload: MedOpPayload = {
        Format: {
          JsonIgnore: "Doctor;ItemType;Employee",
          DataInclude: "Doctors;Employees;ItemTypes",
        },
        Filter: buildEslemeApiFilters(filters),
        Sort: [{ Property: "Hospital.Name", Descending: true }],
        Page: { Size: PAGE_SIZE, TotalCount: 0, PageCount: 0, Number: page },
        ...(activeCompany?.Id ? { CompanyId: activeCompany.Id } : {}),
      };

      const resp = await apiPostJson<MedOpResponse>("/api/Data/MedOp", payload);
      const data = resp?.Result?.Data ?? [];
      const pageInfo = resp?.Result?.Page ?? null;

      const nextRows: EslemeAmeliyatRow[] = data.map((it) => {
        const first = it.PatientFirstName ?? "";
        const last = it.PatientLastName ?? "";
        const full = it.PatientFullName ?? `${first} ${last}`.trim();
        const [safeFirst, ...rest] = full.trim().split(/\s+/);
        const safeLast = rest.join(" ");
        return {
          opId: it.Id,
          id: String(it.Id ?? it.RowGuid ?? Math.random()),
          hastaAdi: safeFirst || first || "-",
          hastaSoyad: safeLast || last || "",
          hastane: it.HospitalName ?? "-",
          hospitalId: it.HospitalId ?? null,
          planlananTarih: it.PlanDate ? new Date(it.PlanDate) : null,
          durum: resolveStatusLabel(it.Status ?? null),
          belgeNo: it.DocNo ?? String(it.Id ?? ""),
          hastaTckn: it.PatientIdentityNo ?? "",
          baslangicTarihi: it.StartDate ? new Date(it.StartDate) : null,
          opOncesiNot: it.PreOpNotes ?? "",
          bitisTarihi: it.EndDate ? new Date(it.EndDate) : null,
          statusCode: it.Status ?? null,
          rowGuid: it.RowGuid ?? null,
          eslemeSayisi: 0,
        };
      });

      setRows((prev) => {
        const base = append ? prev : [];
        const merged = [...base, ...nextRows];
        const seen = new Set<string>();
        return merged.filter((r) => {
          if (seen.has(r.id)) return false;
          seen.add(r.id);
          return true;
        });
      });

      // Fetch eşleme counts for newly loaded rows (fire-and-forget)
      const newOpIds = nextRows.map((r) => r.opId);
      if (newOpIds.length) fetchEslemeCounts(newOpIds);

      setPageNumber(page);
      const nextPageCount = pageInfo?.PageCount;
      setPageCount(
        typeof nextPageCount === "number" && nextPageCount > 0
          ? nextPageCount
          : null,
      );

      if (nextRows.length === 0) {
        setHasMore(false);
      } else if (nextRows.length < PAGE_SIZE) {
        setHasMore(false);
      } else if (typeof nextPageCount === "number" && nextPageCount > 0) {
        setHasMore(page < nextPageCount);
      } else {
        setHasMore(true);
      }
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      setError(e instanceof Error ? e.message : "Veri alınamadı.");
      if (!append) setRows([]);
    } finally {
      if (append) setLoadingMore(false);
      else if (!opts?.silent) setLoading(false);
    }
  }

  async function prefetchHastane() {
    setHastanePrefetching(true);
    setHastaneError(null);
    try {
      const resp = await apiPostJson<HastaneSearchResponse>(
        "/api/medical/operation-search/search",
        {
          searchKey: "",
          table: "Hospital",
          Filter: buildAndDynamicFilter([buildIsActiveClause(true)]),
        },
      );
      setHastaneResults(resp?.Result ?? []);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      setHastaneError(
        e instanceof Error ? e.message : "Hastane listesi alınamadı.",
      );
    } finally {
      setHastanePrefetching(false);
    }
  }

  async function prefetchInvoices() {
    setLoadingInvoices(true);
    setInvoiceError(null);
    try {
      const resp = await apiPostJson<MedInvoiceResponse>(
        "/api/Data/MedInvoice",
        {
          Format: null,
          Filter: null,
          Sort: [{ Property: "DocNo", Descending: false }],
          Page: { Size: 200, Number: 1 },
        },
      );
      setInvoices(resp?.Result?.Data ?? []);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      setInvoiceError(
        e instanceof Error ? e.message : "Fatura listesi alınamadı.",
      );
    } finally {
      setLoadingInvoices(false);
    }
  }

  useEffect(() => {
    prefetchHastane();
    prefetchInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchPage({ page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  useEffect(() => {
    fetchPage({ page: 1, silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompany?.Id]);

  async function fetchEslemeCounts(opIds: number[]) {
    if (!opIds.length) return;
    try {
      const filterValue = opIds
        .map((id) => `MedInvoiceOp.OpId == ${id}`)
        .join(" || ");
      const payload = {
        Format: null,
        Filter: [
          { Operator: "dynamic", Property: "MedInvoiceOp", Value: filterValue },
        ],
        Sort: null,
        Page: { Size: 200, TotalCount: -1, PageCount: 1, Number: 1 },
      };
      const resp = await apiPostJson<MedInvoiceOpResponse>(
        "/api/Data/MedInvoiceOp",
        payload,
      );
      const data = resp?.Result?.Data ?? [];
      const counts = new Map<number, number>();
      for (const row of data)
        counts.set(row.OpId, (counts.get(row.OpId) ?? 0) + 1);
      setRows((prev) =>
        prev.map((r) => ({ ...r, eslemeSayisi: counts.get(r.opId) ?? 0 })),
      );
    } catch {
      // Silently fail — badges stay at 0
    }
  }

  async function fetchExistingEslemeler(opId: number) {
    setLoadingEslemeler(true);
    setExistingEslemeler([]);
    try {
      const payload = {
        Format: null,
        Filter: [
          {
            Operator: "dynamic",
            Property: "MedInvoiceOp",
            Value: `MedInvoiceOp.OpId==${opId}`,
          },
        ],
        Sort: null,
        Page: { Size: 20, TotalCount: -1, PageCount: 1, Number: 1 },
      };
      const resp = await apiPostJson<MedInvoiceOpResponse>(
        "/api/Data/MedInvoiceOp",
        payload,
      );
      const data = resp?.Result?.Data ?? [];
      setExistingEslemeler(data);
      // Update the badge count on the card row
      setRows((prev) =>
        prev.map((r) =>
          r.opId === opId ? { ...r, eslemeSayisi: data.length } : r,
        ),
      );
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      // Silently fail — UI shows empty state
    } finally {
      setLoadingEslemeler(false);
    }
  }

  function openEsleme(row: EslemeAmeliyatRow) {
    setSelectedAmeliyat(row);
    setFaturaBelgeNo("");
    setEslesenTutar("");
    setFaturaForm({
      ...EMPTY_FATURA_FORM,
      hastaAdi: `${row.hastaAdi} ${row.hastaSoyad}`.trim(),
      hastane:
        row.hastane && row.hospitalId
          ? { id: row.hospitalId, name: row.hastane }
          : null,
    });
    setNewFaturaExpanded(false);
    setSheetOpen(true);
    fetchExistingEslemeler(row.opId);
  }

  function closeSheet() {
    setSheetOpen(false);
    setSelectedAmeliyat(null);
    setExistingEslemeler([]);
  }

  async function onSave() {
    if (saving) return;
    if (!selectedAmeliyat) return;

    const docNo = faturaBelgeNo.trim();
    if (!docNo) {
      showErrorToast({
        title: "Eksik bilgi",
        message: "Lütfen listeden bir fatura seçin.",
      });
      return;
    }

    const invoice = invoices.find((inv) => inv.DocNo === docNo);
    if (!invoice) {
      showErrorToast({
        title: "Fatura bulunamadı",
        message:
          "Seçilen fatura artık listede yok. Sayfayı yenileyip tekrar deneyin.",
      });
      return;
    }

    setSaving(true);
    try {
      const NULL = "[[NULL]]";
      const expenseAmount = parseFloat(eslesenTutar.replace(",", "."));
      const body = {
        InvoiceDocNo: invoice.DocNo,
        InvoiceDocDate: NULL,
        InvoiceTotalAmount: NULL,
        OpDocNo: NULL,
        OpStartDate: NULL,
        OpPatientIdentityNo: NULL,
        OpPatientFirstName: NULL,
        OpPatientLastName: NULL,
        ExpenseAmount: Number.isFinite(expenseAmount) ? expenseAmount : 0,
        InvoiceId: invoice.Id,
        OpId: selectedAmeliyat.opId,
        LicenseId: NULL,
        RowGuid: NULL,
        CreatedBy: NULL,
        CreatedAt: NULL,
        UpdatedBy: NULL,
        UpdatedAt: NULL,
        Id: -1,
      };
      const resp = await apiPostJson<{
        Result?: MedInvoiceOpRow;
        Succeded?: boolean;
        Message?: string;
      }>("/api/Data/MedInvoiceOp/0", { Body: body, Format: null });
      assertSucceded(resp);

      await fetchExistingEslemeler(selectedAmeliyat.opId);

      setFaturaBelgeNo("");
      setEslesenTutar("");
      setFaturaForm({
        ...EMPTY_FATURA_FORM,
        hastaAdi:
          `${selectedAmeliyat.hastaAdi} ${selectedAmeliyat.hastaSoyad}`.trim(),
        hastane:
          selectedAmeliyat.hastane && selectedAmeliyat.hospitalId
            ? {
                id: selectedAmeliyat.hospitalId,
                name: selectedAmeliyat.hastane,
              }
            : null,
      });
      setNewFaturaExpanded(false);

      showSuccessToast({
        title: "Eşleme kaydedildi",
        message: "Ameliyat-fatura eşlemesi başarıyla oluşturuldu.",
      });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: "Kayıt hatası",
        message: e instanceof Error ? e.message : "Kaydedilemedi.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function onSaveEslemeDetail(
    existingRow: MedInvoiceOpRow,
    form: {
      faturaBelgeNo: string;
      eslesenTutar: string;
      belgeTarihi: Date | null;
      belgeNumarasi: string;
      ihaleNo: string;
      tutar: string;
      hastaAdi: string;
      hastane: { id: number; name: string } | null;
      aciklama: string;
      eslesenMiktar: string;
    },
  ) {
    if (savingDetail) return;
    setSavingDetail(true);
    try {
      const NULL = "[[NULL]]";
      const expenseAmount = parseFloat(form.eslesenTutar.replace(",", "."));

      // Resolve InvoiceId — use newly selected invoice if different, else keep existing
      const selectedInvoice = invoices.find(
        (inv) => inv.DocNo === form.faturaBelgeNo.trim(),
      );
      const invoiceId = selectedInvoice?.Id ?? existingRow.InvoiceId;
      const invoiceDocNo =
        (selectedInvoice?.DocNo ?? form.faturaBelgeNo.trim()) ||
        existingRow.InvoiceDocNo;

      // Update MedInvoiceOp via PUT
      const opBody = {
        InvoiceDocNo: invoiceDocNo,
        InvoiceDocDate: NULL,
        InvoiceTotalAmount: NULL,
        OpDocNo: NULL,
        OpStartDate: NULL,
        OpPatientIdentityNo: NULL,
        OpPatientFirstName: NULL,
        OpPatientLastName: NULL,
        ExpenseAmount: Number.isFinite(expenseAmount)
          ? expenseAmount
          : existingRow.ExpenseAmount,
        InvoiceId: invoiceId,
        OpId: existingRow.OpId,
        LicenseId: NULL,
        RowGuid: existingRow.RowGuid ?? NULL,
        CreatedBy: existingRow.CreatedBy ?? NULL,
        CreatedAt: existingRow.CreatedAt ?? NULL,
        UpdatedBy: NULL,
        UpdatedAt: NULL,
        Id: existingRow.Id,
      };
      const opResp = await apiPutJson<{ Succeded?: boolean; Message?: string }>(
        `/api/Data/MedInvoiceOp/${existingRow.Id}`,
        { Body: opBody, Format: null },
      );
      assertSucceded(opResp);

      // Update MedInvoice fields if anything changed
      const invoiceTutar = parseFloat(form.tutar.replace(",", "."));
      const invoiceEslesenMiktar = parseFloat(
        form.eslesenMiktar.replace(",", "."),
      );
      const invoiceBody = {
        DocNo: form.belgeNumarasi.trim() || invoiceDocNo,
        DocDate: form.belgeTarihi ? form.belgeTarihi.toISOString() : NULL,
        PatientName: form.hastaAdi.trim() || NULL,
        HospitalId: form.hastane?.id ?? NULL,
        HospitalName: form.hastane?.name ?? NULL,
        TenderNo: form.ihaleNo.trim() || NULL,
        TotalAmount: Number.isFinite(invoiceTutar) ? invoiceTutar : NULL,
        ExpenseAmount: Number.isFinite(invoiceEslesenMiktar)
          ? invoiceEslesenMiktar
          : NULL,
        Note: form.aciklama.trim() || NULL,
        RowGuid: NULL,
        CreatedBy: NULL,
        CreatedAt: NULL,
        UpdatedBy: NULL,
        UpdatedAt: NULL,
        Id: invoiceId,
      };
      const invResp = await apiPutJson<{
        Succeded?: boolean;
        Message?: string;
      }>(`/api/Data/MedInvoice/${invoiceId}`, {
        Body: invoiceBody,
        Format: null,
      });
      assertSucceded(invResp);

      if (selectedAmeliyat) await fetchExistingEslemeler(selectedAmeliyat.opId);
      // Refresh invoices so updated DocNo reflects everywhere
      await prefetchInvoices();
      showSuccessToast({
        title: "Güncellendi",
        message: "Fatura eşlemesi başarıyla güncellendi.",
      });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: "Hata",
        message: e instanceof Error ? e.message : "Güncellenemedi.",
      });
    } finally {
      setSavingDetail(false);
    }
  }

  async function onDeleteEsleme(id: number): Promise<boolean> {
    if (deletingEsleme) return false;
    setDeletingEsleme(true);
    try {
      const delResp = await apiDeleteJson<{
        Succeded?: boolean;
        Message?: string;
      }>(`/api/Data/MedInvoiceOp/${id}`, {});
      assertSucceded(delResp);
      if (selectedAmeliyat) await fetchExistingEslemeler(selectedAmeliyat.opId);
      showSuccessToast({
        title: "Eşleme kaldırıldı",
        message: "Fatura eşlemesi silindi.",
      });
      return true;
    } catch (e) {
      if (e instanceof UnauthorizedError) return false;
      showErrorToast({
        title: "Hata",
        message: e instanceof Error ? e.message : "Silinemedi.",
      });
      return false;
    } finally {
      setDeletingEsleme(false);
    }
  }

  async function createNewFatura(form: FaturaForm) {
    if (savingNewFatura) return;
    if (!form.belgeNumarasi.trim()) {
      showErrorToast({
        title: "Eksik bilgi",
        message: "Belge Numarası zorunludur.",
      });
      return;
    }
    setSavingNewFatura(true);
    try {
      const NULL = "[[NULL]]";
      const totalAmount = parseFloat(form.tutar.replace(",", "."));
      const expenseAmount = parseFloat(form.eslesenMiktar.replace(",", "."));
      const body = {
        Id: -1,
        HospitalId: form.hastane?.id ?? NULL,
        HospitalName: form.hastane?.name ?? NULL,
        PatientName: form.hastaAdi.trim() || NULL,
        DocDate: form.belgeTarihi ? form.belgeTarihi.toISOString() : NULL,
        DocNo: form.belgeNumarasi.trim(),
        TenderNo: form.ihaleNo.trim() || NULL,
        TotalAmount: Number.isFinite(totalAmount) ? totalAmount : NULL,
        ExpenseAmount: Number.isFinite(expenseAmount) ? expenseAmount : NULL,
        Note: form.aciklama.trim() || NULL,
      };
      const resp = await apiPostJson<{
        Result?: MedInvoiceRow;
        Succeded?: boolean;
        Message?: string;
      }>("/api/Data/MedInvoice/0", { Body: body, Format: null });
      assertSucceded(resp);
      // Refresh invoice list so the new invoice is immediately selectable
      await prefetchInvoices();
      // Auto-select the newly created invoice in the main form
      if (resp?.Result) {
        const created = resp.Result;
        setFaturaBelgeNo(created.DocNo ?? form.belgeNumarasi.trim());
        setEslesenTutar("");
      }
      setNewFaturaExpanded(false);
      showSuccessToast({
        title: "Fatura oluşturuldu",
        message: "Yeni fatura başarıyla kaydedildi.",
      });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: "Hata",
        message: e instanceof Error ? e.message : "Fatura oluşturulamadı.",
      });
    } finally {
      setSavingNewFatura(false);
    }
  }

  async function fetchOpDetail(opId: number) {
    setLoadingOpDetail(true);
    setOpDetail(null);
    try {
      const payload = {
        Format: {
          JsonIgnore: "Doctor;ItemType;Employee",
          DataInclude:
            "Details;Details.ItemType;Doctors;Doctors.Doctor;Employees;Employees.Employee;ItemTypes;ItemTypes.ItemType",
        },
        Filter: [
          {
            Operator: "dynamic" as const,
            Property: "MedOp",
            Value: `MedOp.Id==${opId}`,
          },
        ],
        Sort: null,
        Page: { Size: 1, TotalCount: -1, PageCount: 1, Number: 1 },
      };
      const resp = await apiPostJson<MedOpResponse>("/api/Data/MedOp", payload);
      const it = resp?.Result?.Data?.[0];
      if (!it) return;
      const first = it.PatientFirstName ?? "";
      const last = it.PatientLastName ?? "";
      const full = it.PatientFullName ?? `${first} ${last}`.trim();
      const [safeFirst, ...rest] = full.trim().split(/\s+/);
      const detail: OpFullDetail = {
        opId: it.Id,
        belgeNo: it.DocNo ?? String(it.Id),
        hastane: it.HospitalName ?? "",
        hospitalId: it.HospitalId ?? null,
        hastaAdi: safeFirst || first || "",
        hastaSoyad: rest.join(" ") || last || "",
        hastaTckn: it.PatientIdentityNo ?? "",
        planlananTarih: it.PlanDate ? new Date(it.PlanDate) : null,
        baslangicTarihi: it.StartDate ? new Date(it.StartDate) : null,
        bitisTarihi: it.EndDate ? new Date(it.EndDate) : null,
        opOncesiNot: it.PreOpNotes ?? "",
        durum: STATUS_BY_CODE[it.Status ?? 0] ?? `Durum ${it.Status ?? ""}`,
        doctors: (it.Doctors ?? [])
          .filter((d) => d.DoctorId)
          .map((d) => ({
            id: d.DoctorId!,
            name: `${d.DoctorFirstName ?? ""} ${d.DoctorLastName ?? ""}`.trim(),
          })),
        employees: (it.Employees ?? [])
          .filter((e) => e.EmployeeId)
          .map((e) => ({
            id: e.EmployeeId!,
            name: `${e.EmployeeFirstName ?? ""} ${e.EmployeeLastName ?? ""}`.trim(),
          })),
        itemTypes: (it.ItemTypes ?? [])
          .filter((t) => t.ItemTypeId)
          .map((t) => ({ id: t.ItemTypeId!, name: t.ItemTypeName ?? "" })),
        images: it.Images ?? [],
        details: (it.Details ?? []).map((d) => ({
          id: d.Id ?? 0,
          itemTypeName: d.ItemType?.Name ?? d.ItemTypeName ?? "",
          itemDefinition: d.ItemDefinition ?? "",
          qty: d.Qty ?? 1,
          images: d.Images ?? [],
        })),
      };
      setOpDetail(detail);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      // Silently fail — detail just won't open
    } finally {
      setLoadingOpDetail(false);
    }
  }

  function closeOpDetail() {
    setOpDetail(null);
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

  return {
    rows,
    loading,
    refreshing,
    loadingMore,
    error,
    hasMore,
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
    selectedAmeliyat,
    faturaBelgeNo,
    setFaturaBelgeNo,
    eslesenTutar,
    setEslesenTutar,
    faturaForm,
    setFaturaForm,
    newFaturaExpanded,
    setNewFaturaExpanded,
    saving,
    onSave,
    openEsleme,
    closeSheet,
    hastaneResults,
    hastanePrefetching,
    hastaneError,
    existingEslemeler,
    loadingEslemeler,
    onSaveEslemeDetail,
    onDeleteEsleme,
    savingDetail,
    deletingEsleme,
    invoices,
    loadingInvoices,
    invoiceError,
    createNewFatura,
    savingNewFatura,
    opDetail,
    loadingOpDetail,
    fetchOpDetail,
    closeOpDetail,
  };
}
