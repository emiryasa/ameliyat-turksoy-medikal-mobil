import {
    DateTimePickerAndroid,
    type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActionSheetIOS, Alert, Platform } from "react-native";

import { useAuth } from "@/providers/auth";
import {
    buildAndDynamicFilter,
    buildIsActiveClause,
} from "@/components/medikal-common/dynamicFilter";
import {
    apiGetJson,
    apiPostJson,
    apiPutJson,
    assertSucceded,
    UnauthorizedError,
} from "@/utils/api";
import { apiDeleteDataRow } from "@/utils/dataEntityDelete";
import { showErrorToast, showSuccessToast } from "@/utils/toast";
import {
    DEFAULT_STATUS_BY_CODE,
    DEFAULT_STATUS_BY_LABEL,
    DEFAULT_STATUS_OPTIONS,
    EMPTY_FILTERS,
    EMPTY_FORM,
    NULL,
} from "./constants";
import type {
    AmeliyatRow,
    DetailItem,
    Filters,
    FormPickerKey,
    MedOpPayload,
    MedOpResponse,
    MedOpUpsertPayload,
    MedOpUpsertResponse,
    OperationForm,
    SearchItem,
    SearchResponse,
    SearchTable,
    SelectedRef,
} from "./types";
import {
    addUnique,
    buildApiFilters,
    formatServerDateTime,
    mergeDatePart,
    mergeTimePart,
    removeById,
    resolveItemName,
} from "./utils";

type EnumItem = {
  Id?: number;
  Text?: string[];
  Value?: string;
};

type EnumResponse = {
  Result?: EnumItem[];
};

const ACTIVE_ONLY_SEARCH_TABLES = new Set<SearchTable>([
  "Hospital",
  "Doctor",
  "Employee",
  "ItemType",
]);

function isActiveSearchItem(table: SearchTable, item: SearchItem): boolean {
  if (!ACTIVE_ONLY_SEARCH_TABLES.has(table)) return true;
  return item.IsActive !== false;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return globalThis.btoa(binary);
}

function isDataUriImage(value: string): boolean {
  return /^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(value);
}

async function ensureImageDataUri(value: string): Promise<string> {
  if (isDataUriImage(value)) return value;

  const res = await fetch(value);
  if (!res.ok) throw new Error("Secilen gorsel okunamadi.");
  const contentType =
    res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
  const bytes = new Uint8Array(await res.arrayBuffer());
  return `data:${contentType};base64,${bytesToBase64(bytes)}`;
}

export function useAmeliyatOperasyon() {
  const { activeCompany } = useAuth();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<AmeliyatRow | null>(null);

  const [form, setForm] = useState<OperationForm>(EMPTY_FORM);
  const [formPicker, setFormPicker] = useState<{
    key: FormPickerKey;
    value: Date;
  } | null>(null);
  const [filterDateDraft, setFilterDateDraft] = useState<{
    key: "startDateFrom" | "endDateTo" | "planDateFrom" | "planDateTo";
    value: Date;
  } | null>(null);

  const [rows, setRows] = useState<AmeliyatRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [statusByCode, setStatusByCode] = useState<Record<number, string>>(
    DEFAULT_STATUS_BY_CODE,
  );
  const [statusByLabel, setStatusByLabel] = useState<Record<string, number>>(
    DEFAULT_STATUS_BY_LABEL,
  );
  const [statusOptions, setStatusOptions] = useState<string[]>(
    DEFAULT_STATUS_OPTIONS,
  );

  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [filterDraft, setFilterDraft] = useState<Filters>(EMPTY_FILTERS);

  const [selectOpen, setSelectOpen] = useState<{
    table?: SearchTable;
    field?: string;
    title: string;
    multi: boolean;
    current?: SelectedRef[];
  } | null>(null);
  const [selectQuery, setSelectQuery] = useState("");
  const [selectError, setSelectError] = useState<string | null>(null);
  const [prefetching, setPrefetching] = useState(false);
  const catalogRequestIdRef = useRef(0);
  const [catalog, setCatalog] = useState<Record<SearchTable, SearchItem[]>>({
    Hospital: [],
    Doctor: [],
    Employee: [],
    ItemType: [],
  });

  const [detailEdit, setDetailEdit] = useState<DetailItem | null | "new">(null);
  const [detailDraft, setDetailDraft] = useState<{
    itemTypeId: number | null;
    itemTypeName: string;
    itemDefinition: string;
    qty: string;
    images: string[];
    localImages: string[];
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [deletingOp, setDeletingOp] = useState(false);
  const [approvalOpId, setApprovalOpId] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const selectResults = useMemo(() => {
    if (!selectOpen) return [];
    let base = catalog[selectOpen.table ?? "ItemType"] ?? [];
    if (selectOpen.field === "__detailItemType__") {
      const allowed = new Set(form.itemTypes.map((it) => it.id));
      base = base.filter((it) => allowed.has(it.Id));
    }
    const q = selectQuery.trim().toLowerCase();
    if (!q) return base;
    const norm = (s: string) =>
      s.toLowerCase().replace(/ı/g, "i").replace(/İ/g, "i");
    const nq = norm(q);
    return base.filter((it) => {
      const hay = norm(
        [resolveItemName(it), it.Code, it.ShortName, it.SearchString]
          .filter(Boolean)
          .join(" "),
      );
      return hay.includes(nq);
    });
  }, [catalog, form.itemTypes, selectOpen, selectQuery]);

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

  function applyFilters(next: Filters) {
    setFilterOpen(false);
    setRows([]);
    setLoadingMore(false);
    setPageNumber(1);
    setPageCount(null);
    setHasMore(true);
    setFilters(next);
  }

  async function prefetchStatusEnum() {
    try {
      const resp = await apiGetJson<EnumResponse>(
        "/api/data/enum/enum:Medical.MedOpStatus",
      );
      const rows = resp?.Result ?? [];
      if (!rows.length) return;
      const nextByCode: Record<number, string> = {};
      const nextByLabel: Record<string, number> = {};
      const nextOptions: string[] = ["Tümü"];
      for (const row of rows) {
        const code = row.Id;
        const label = row.Text?.[0]?.trim();
        if (typeof code !== "number" || !label) continue;
        nextByCode[code] = label;
        nextByLabel[label] = code;
        nextOptions.push(label);
      }
      if (Object.keys(nextByCode).length > 0) {
        setStatusByCode(nextByCode);
        setStatusByLabel(nextByLabel);
        setStatusOptions(nextOptions);
      }
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      // Fallback defaults are already loaded, ignore enum fetch error.
    }
  }

  function resolveStatusLabel(code: number | null | undefined): string {
    return statusByCode[code ?? 30] ?? statusByCode[30] ?? "Fatura Bekliyor";
  }

  async function loadCatalog(table: SearchTable) {
    const requestId = ++catalogRequestIdRef.current;
    setPrefetching(true);
    setSelectError(null);
    setCatalog((prev) => ({ ...prev, [table]: [] }));
    try {
      const resp = await apiPostJson<SearchResponse>(
        "/api/medical/operation-search/search",
        {
          searchKey: "",
          table,
          Filter: ACTIVE_ONLY_SEARCH_TABLES.has(table)
            ? buildAndDynamicFilter([buildIsActiveClause(true)])
            : [],
        },
      );
      if (requestId !== catalogRequestIdRef.current) return;
      const activeItems = (resp?.Result ?? []).filter((item) =>
        isActiveSearchItem(table, item),
      );
      setCatalog((prev) => ({ ...prev, [table]: activeItems }));
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      if (requestId !== catalogRequestIdRef.current) return;
      setSelectError(e instanceof Error ? e.message : "Katalog çekilemedi.");
    } finally {
      if (requestId === catalogRequestIdRef.current) setPrefetching(false);
    }
  }

  useEffect(() => {
    prefetchStatusEnum();
  }, []);

  function openSelect(
    table: SearchTable,
    title: string,
    multi: boolean,
    field?: string,
  ) {
    setSelectQuery("");
    setSelectOpen({ table, title, multi, field });
    void loadCatalog(table);
  }

  function retrySelect() {
    if (!selectOpen?.table) return;
    void loadCatalog(selectOpen.table);
  }

  function openFormPicker(key: FormPickerKey) {
    const current =
      key === "planDate" || key === "planTime"
        ? form.planDateTime
        : key === "startDate" || key === "startTime"
          ? form.startDateTime
          : form.endDateTime;

    const value = current ?? new Date();

    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value,
        mode: key.endsWith("Time") ? "time" : "date",
        onChange: (e: DateTimePickerEvent, selected?: Date) => {
          if (e.type !== "set" || !selected) return;
          setForm((p) => {
            if (key === "planDate")
              return {
                ...p,
                planDateTime: mergeDatePart(p.planDateTime, selected),
              };
            if (key === "planTime")
              return {
                ...p,
                planDateTime: mergeTimePart(p.planDateTime, selected),
              };
            if (key === "startDate")
              return {
                ...p,
                startDateTime: mergeDatePart(p.startDateTime, selected),
              };
            if (key === "startTime")
              return {
                ...p,
                startDateTime: mergeTimePart(p.startDateTime, selected),
              };
            if (key === "endDate")
              return {
                ...p,
                endDateTime: mergeDatePart(p.endDateTime, selected),
              };
            return {
              ...p,
              endDateTime: mergeTimePart(p.endDateTime, selected),
            };
          });
        },
      });
      return;
    }

    setFormPicker({ key, value });
  }

  function closeSheet() {
    setSheetOpen(false);
    setFormPicker(null);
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
          DataInclude:
            "Details;Details.ItemType;Doctors;Doctors.Doctor;Employees;Employees.Employee;ItemTypes;ItemTypes.ItemType",
        },
        Filter: buildApiFilters(filters, statusByLabel),
        Sort: [{ Property: "Hospital.Name", Descending: true }],
        Page: { Size: PAGE_SIZE, TotalCount: 0, PageCount: 0, Number: page },
        ...(activeCompany?.Id ? { CompanyId: activeCompany.Id } : {}),
      };

      const resp = await apiPostJson<MedOpResponse>("/api/Data/MedOp", payload);
      const data = resp?.Result?.Data ?? [];
      const pageInfo = resp?.Result?.Page ?? null;

      const nextRows: AmeliyatRow[] = data.map((it) => {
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
          createdBy: it.CreatedBy ?? null,
          createdAt: it.CreatedAt ?? null,
          updatedBy: it.UpdatedBy ?? null,
          updatedAt: it.UpdatedAt ?? null,
          customSearch: it.CustomSearch ?? null,
          patientFullName: full || null,
          doctorRefs: it.Doctors ?? [],
          employeeRefs: it.Employees ?? [],
          itemTypeRefs: it.ItemTypes ?? [],
          detailRefs: it.Details ?? [],
          imageRefs: it.Images ?? [],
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
    } finally {
      if (append) setLoadingMore(false);
      else if (!opts?.silent) setLoading(false);
    }
  }

  useEffect(() => {
    fetchPage({ page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  useEffect(() => {
    fetchPage({ page: 1, silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompany?.Id]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setSheetOpen(true);
  }

  function openEdit(row: AmeliyatRow) {
    setEditing(row);
    setForm({
      ...EMPTY_FORM,
      belgeNo: row.belgeNo ?? "",
      hospital: row.hastane
        ? { id: row.hospitalId ?? 0, name: row.hastane }
        : null,
      patientFullName:
        row.patientFullName ??
        `${row.hastaAdi ?? ""} ${row.hastaSoyad ?? ""}`.trim(),
      patientTckn: row.hastaTckn ?? "",
      planDateTime: row.planlananTarih,
      startDateTime: row.baslangicTarihi,
      endDateTime: row.bitisTarihi,
      preOpNotes: row.opOncesiNot ?? "",
      doctors: (row.doctorRefs ?? [])
        .filter((d) => (d.DoctorId ?? 0) > 0)
        .map((d) => ({
          id: d.DoctorId!,
          name: `${d.DoctorFirstName ?? ""} ${d.DoctorLastName ?? ""}`.trim(),
        })),
      employees: (row.employeeRefs ?? [])
        .filter((e) => (e.EmployeeId ?? 0) > 0)
        .map((e) => ({
          id: e.EmployeeId!,
          name: `${e.EmployeeFirstName ?? ""} ${e.EmployeeLastName ?? ""}`.trim(),
        })),
      itemTypes: (row.itemTypeRefs ?? [])
        .filter((t) => (t.ItemTypeId ?? 0) > 0)
        .map((t) => ({ id: t.ItemTypeId!, name: t.ItemTypeName ?? "" })),
      images: row.imageRefs ?? [],
      localImages: [],
      details: (row.detailRefs ?? []).map((d: any) => ({
        localId: String(d.Id ?? Math.random()),
        id: d.Id ?? 0,
        opId: d.OpId ?? row.opId,
        itemTypeId: d.ItemTypeId ?? null,
        itemTypeName: d.ItemTypeName ?? "",
        itemDefinition: d.ItemDefinition ?? "",
        qty: d.Qty ?? 1,
        images: Array.isArray(d.Images) ? d.Images : [],
        localImages: [],
        rowGuid: d.RowGuid,
      })),
    });
    setSheetOpen(true);
  }

  function openDetailNew() {
    setDetailEdit("new");
    setDetailDraft({
      itemTypeId: null,
      itemTypeName: "",
      itemDefinition: "",
      qty: "1",
      images: [],
      localImages: [],
    });
  }

  function openDetailEdit(d: DetailItem) {
    setDetailEdit(d);
    setDetailDraft({
      itemTypeId: d.itemTypeId,
      itemTypeName: d.itemTypeName,
      itemDefinition: d.itemDefinition,
      qty: String(d.qty),
      images: d.images,
      localImages: d.localImages,
    });
  }

  function closeDetailEdit() {
    setDetailEdit(null);
    setDetailDraft(null);
  }

  function saveDetail() {
    if (!detailDraft) return;
    const qty = parseInt(detailDraft.qty, 10);
    const next: DetailItem = {
      localId:
        detailEdit === "new"
          ? String(Date.now())
          : (detailEdit as DetailItem).localId,
      id: detailEdit === "new" ? 0 : (detailEdit as DetailItem).id,
      opId:
        detailEdit === "new"
          ? (editing?.opId ?? 0)
          : (detailEdit as DetailItem).opId,
      itemTypeId: detailDraft.itemTypeId,
      itemTypeName: detailDraft.itemTypeName,
      itemDefinition: detailDraft.itemDefinition,
      qty: Number.isFinite(qty) && qty > 0 ? qty : 1,
      images: detailDraft.images,
      localImages: detailDraft.localImages,
      rowGuid:
        detailEdit === "new" ? undefined : (detailEdit as DetailItem).rowGuid,
    };
    setForm((p) => {
      if (detailEdit === "new") return { ...p, details: [...p.details, next] };
      return {
        ...p,
        details: p.details.map((d) => (d.localId === next.localId ? next : d)),
      };
    });
    closeDetailEdit();
  }

  function deleteDetail(localId: string) {
    setForm((p) => ({
      ...p,
      details: p.details.filter((d) => d.localId !== localId),
    }));
    closeDetailEdit();
  }

  function imageAssetsToUris(assets: ImagePicker.ImagePickerAsset[]): string[] {
    return assets.map((asset) =>
      asset.base64
        ? `data:${asset.mimeType ?? "image/jpeg"};base64,${asset.base64}`
        : asset.uri,
    );
  }

  async function takePhoto(onPicked: (uris: string[]) => void) {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        showErrorToast({
          title: "İzin gerekli",
          message: "Fotoğraf çekmek için kamera izni vermelisiniz.",
        });
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        base64: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets.length > 0) {
        onPicked(imageAssetsToUris(result.assets));
      }
    } catch {
      showErrorToast({
        title: "Kamera açılamadı",
        message: "Kamera şu anda kullanılamıyor. Lütfen tekrar deneyin.",
      });
    }
  }

  async function openGallery(onPicked: (uris: string[]) => void) {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showErrorToast({
          title: "İzin gerekli",
          message: "Fotoğraf seçmek için galeri erişimine izin vermelisiniz.",
        });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        base64: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets.length > 0) {
        onPicked(imageAssetsToUris(result.assets));
      }
    } catch {
      showErrorToast({
        title: "Galeri açılamadı",
        message: "Fotoğraflar şu anda açılamıyor. Lütfen tekrar deneyin.",
      });
    }
  }

  function pickImages(onPicked: (uris: string[]) => void) {
    const openCamera = () => void takePhoto(onPicked);
    const openPhotoGallery = () => void openGallery(onPicked);

    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: "Fotoğraf Ekle",
          options: ["Kamera", "Galeri", "İptal"],
          cancelButtonIndex: 2,
        },
        (buttonIndex) => {
          if (buttonIndex === 0) openCamera();
          if (buttonIndex === 1) openPhotoGallery();
        },
      );
      return;
    }

    Alert.alert("Fotoğraf Ekle", "Fotoğrafın kaynağını seçin.", [
      { text: "İptal", style: "cancel" },
      { text: "Galeri", onPress: openPhotoGallery },
      { text: "Kamera", onPress: openCamera },
    ]);
  }

  async function onSave(nextStatus?: 20 | 30) {
    if (saving || deletingOp) return;
    setSaveError(null);
    if (editing && (editing.statusCode ?? 20) >= 30) {
      const message =
        "Onaylanmış operasyonu düzenlemek için önce onayı kaldırın.";
      setSaveError(message);
      showErrorToast({ title: "Kayıt düzenlenemez", message });
      return;
    }
    if (!form.hospital?.id) {
      const message = "Lütfen hastane seçin.";
      setSaveError(message);
      showErrorToast({ title: "Kayıt tamamlanamadı", message });
      return;
    }

    const full = form.patientFullName.trim();
    const [first, ...rest] = full.split(/\s+/);
    const last = rest.join(" ");

    setSaving(true);
    try {
      const isEdit = !!editing;
      const [formLocalImages, detailImageMap] = await Promise.all([
        Promise.all(form.localImages.map((img) => ensureImageDataUri(img))),
        Promise.all(
          form.details.map(async (d) => ({
            localId: d.localId,
            images: await Promise.all(
              d.localImages.map((img) => ensureImageDataUri(img)),
            ),
          })),
        ),
      ]);
      const detailLocalImagesById = new Map(
        detailImageMap.map((x) => [x.localId, x.images]),
      );

      const buildDoctors = () => {
        if (!isEdit) return form.doctors.map((d) => ({ DoctorId: d.id }));
        return form.doctors.map((d) => {
          const raw = editing!.doctorRefs?.find((r) => r.DoctorId === d.id);
          return raw ?? { DoctorId: d.id, OpId: editing!.opId };
        });
      };
      const buildEmployees = () => {
        if (!isEdit) return form.employees.map((e) => ({ EmployeeId: e.id }));
        return form.employees.map((e) => {
          const raw = editing!.employeeRefs?.find((r) => r.EmployeeId === e.id);
          return raw ?? { EmployeeId: e.id, OpId: editing!.opId };
        });
      };
      const buildItemTypes = () => {
        if (!isEdit) return form.itemTypes.map((t) => ({ ItemTypeId: t.id }));
        return form.itemTypes.map((t) => {
          const raw = editing!.itemTypeRefs?.find((r) => r.ItemTypeId === t.id);
          return raw ?? { ItemTypeId: t.id, OpId: editing!.opId };
        });
      };

      const baseFields = {
        CompanyId: activeCompany?.Id ?? NULL,
        PatientFirstName: first || NULL,
        PatientLastName: last || NULL,
        PatientIdentityNo: form.patientTckn?.trim() || NULL,
        DocNo: form.belgeNo?.trim() || NULL,
        HospitalId: form.hospital.id,
        HospitalName: form.hospital.name,
        PlanDate: form.planDateTime
          ? formatServerDateTime(form.planDateTime)
          : NULL,
        StartDate: form.startDateTime
          ? formatServerDateTime(form.startDateTime)
          : NULL,
        EndDate: form.endDateTime
          ? formatServerDateTime(form.endDateTime)
          : NULL,
        Details: form.details.map((d) => ({
          Id: d.id,
          OpId: d.opId,
          ItemTypeId: d.itemTypeId,
          ItemTypeName: d.itemTypeName,
          ItemDefinition: d.itemDefinition,
          Qty: d.qty,
          Images: [
            ...d.images,
            ...(detailLocalImagesById.get(d.localId) ?? []),
          ],
          ...(d.rowGuid ? { RowGuid: d.rowGuid } : {}),
        })),
        Doctors: buildDoctors(),
        Employees: buildEmployees(),
        ItemTypes: buildItemTypes(),
        Images: [...form.images, ...formLocalImages],
        Format: {
          JsonIgnore: "Doctor;ItemType;Employee",
          DataInclude:
            "Details;Details.ItemType;Doctors;Doctors.Doctor;Employees;Employees.Employee;ItemTypes;ItemTypes.ItemType",
        },
        SubEntities: "Details;Doctors;Employees;ItemTypes",
      };

      const payload: MedOpUpsertPayload = isEdit
        ? {
            ...baseFields,
            PatientFullName: full || NULL,
            Status: nextStatus ?? editing!.statusCode ?? 20,
            RowGuid: editing!.rowGuid ?? NULL,
            CustomSearch: editing!.customSearch ?? NULL,
            CreatedBy: editing!.createdBy ?? NULL,
            CreatedAt: editing!.createdAt ?? NULL,
            UpdatedBy: editing!.updatedBy ?? NULL,
            UpdatedAt: editing!.updatedAt ?? NULL,
            Id: editing!.opId,
            ...(form.preOpNotes?.trim()
              ? { PreOpNotes: form.preOpNotes.trim() }
              : {}),
          }
        : {
            ...baseFields,
            PreOpNotes: form.preOpNotes?.trim() || NULL,
            PostOpNotes: NULL,
            Status: 20,
            RowGuid: NULL,
            CustomSearch: NULL,
            CreatedBy: NULL,
            CreatedAt: NULL,
            UpdatedBy: NULL,
            UpdatedAt: NULL,
            Id: -1,
            Invoices: NULL,
            LicenseId: NULL,
          };

      const { SubEntities, Format, ...bodyPayload } = payload;
      const requestBody = { Body: bodyPayload, SubEntities, Format };
      const resp = isEdit
        ? await apiPutJson<MedOpUpsertResponse>(
            `/api/Data/MedOp/${editing!.opId}`,
            requestBody,
          )
        : await apiPostJson<MedOpUpsertResponse>(
            "/api/Data/MedOp/0",
            requestBody,
          );
      if (resp?.Succeded === false)
        throw new Error(resp.Message || "Kaydedilemedi.");
      const r = resp?.Result;
      if (!r?.Id) throw new Error("Sunucu cevap vermedi.");

      const next: AmeliyatRow = {
        opId: r.Id,
        id: String(r.Id),
        hastaAdi: r.PatientFirstName ?? first ?? "-",
        hastaSoyad: r.PatientLastName ?? last ?? "",
        hastane: r.HospitalName ?? form.hospital.name,
        hospitalId: r.HospitalId ?? form.hospital.id,
        planlananTarih: r.PlanDate ? new Date(r.PlanDate) : form.planDateTime,
        durum: resolveStatusLabel(
          r.Status ?? (editing ? nextStatus ?? editing.statusCode : 20),
        ),
        belgeNo: r.DocNo ?? form.belgeNo,
        hastaTckn: r.PatientIdentityNo ?? form.patientTckn,
        baslangicTarihi: r.StartDate
          ? new Date(r.StartDate)
          : form.startDateTime,
        opOncesiNot: r.PreOpNotes ?? form.preOpNotes,
        bitisTarihi: r.EndDate ? new Date(r.EndDate) : form.endDateTime,
        statusCode: r.Status ?? (editing ? nextStatus ?? editing.statusCode : 20),
        rowGuid: r.RowGuid ?? editing?.rowGuid ?? null,
        createdBy: r.CreatedBy ?? editing?.createdBy ?? null,
        createdAt: r.CreatedAt ?? editing?.createdAt ?? null,
        updatedBy: r.UpdatedBy ?? null,
        updatedAt: r.UpdatedAt ?? null,
        customSearch: r.CustomSearch ?? null,
        patientFullName: r.PatientFullName ?? (full || null),
        doctorRefs: r.Doctors ?? editing?.doctorRefs ?? [],
        employeeRefs: r.Employees ?? editing?.employeeRefs ?? [],
        itemTypeRefs: r.ItemTypes ?? editing?.itemTypeRefs ?? [],
        detailRefs: r.Details ?? editing?.detailRefs ?? [],
        imageRefs: r.Images ?? editing?.imageRefs ?? [],
      };

      setRows((prev) => {
        if (editing)
          return prev.map((x) => (x.opId === editing.opId ? next : x));
        return [next, ...prev];
      });
      closeSheet();
      setTimeout(() => {
        showSuccessToast({
          title: editing ? "Kayıt güncellendi" : "Kayıt oluşturuldu",
          message: editing
            ? "Operasyon kaydı başarıyla güncellendi."
            : "Yeni operasyon kaydı başarıyla oluşturuldu.",
        });
      }, 350);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      const message = e instanceof Error ? e.message : "Kaydedilemedi.";
      setSaveError(message);
      showErrorToast({ title: "Kayıt hatası", message });
    } finally {
      setSaving(false);
    }
  }

  async function deleteOperation() {
    if (!editing || saving || deletingOp) return;
    const opId = editing.opId;
    setDeletingOp(true);
    try {
      await apiDeleteDataRow("MedOp", opId);
      setRows((prev) => prev.filter((x) => x.opId !== opId));
      closeSheet();
      setTimeout(() => {
        showSuccessToast({
          title: "Silindi",
          message: "Operasyon kaydı başarıyla silindi.",
        });
      }, 350);
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: "Hata",
        message: e instanceof Error ? e.message : "Silinemedi.",
      });
    } finally {
      setDeletingOp(false);
    }
  }

  async function hasInvoiceMatch(opId: number): Promise<boolean> {
    const resp = await apiPostJson<{
      Result?: { Data?: { Id?: number }[] };
      Succeded?: boolean;
      Message?: string;
    }>("/api/Data/MedInvoiceOp", {
      Format: null,
      Filter: [
        {
          Operator: "dynamic",
          Property: "MedInvoiceOp",
          Value: `MedInvoiceOp.OpId==${opId}`,
        },
      ],
      Sort: null,
      Page: { Size: 1, TotalCount: -1, PageCount: 1, Number: 1 },
    });
    assertSucceded(resp);
    return (resp?.Result?.Data?.length ?? 0) > 0;
  }

  function buildStatusUpdateBody(row: AmeliyatRow, status: 20 | 30) {
    return {
      CompanyId: activeCompany?.Id ?? NULL,
      PatientFullName:
        row.patientFullName ??
        (`${row.hastaAdi} ${row.hastaSoyad}`.trim() || NULL),
      PatientFirstName: row.hastaAdi || NULL,
      PatientLastName: row.hastaSoyad || NULL,
      PatientIdentityNo: row.hastaTckn || NULL,
      DocNo: row.belgeNo || NULL,
      HospitalId: row.hospitalId ?? NULL,
      HospitalName: row.hastane || NULL,
      PlanDate: row.planlananTarih
        ? formatServerDateTime(row.planlananTarih)
        : NULL,
      StartDate: row.baslangicTarihi
        ? formatServerDateTime(row.baslangicTarihi)
        : NULL,
      EndDate: row.bitisTarihi
        ? formatServerDateTime(row.bitisTarihi)
        : NULL,
      PreOpNotes: row.opOncesiNot || NULL,
      Details: row.detailRefs ?? [],
      Doctors: row.doctorRefs ?? [],
      Employees: row.employeeRefs ?? [],
      ItemTypes: row.itemTypeRefs ?? [],
      Images: row.imageRefs ?? [],
      Status: status,
      RowGuid: row.rowGuid ?? NULL,
      CustomSearch: row.customSearch ?? NULL,
      CreatedBy: row.createdBy ?? NULL,
      CreatedAt: row.createdAt ?? NULL,
      UpdatedBy: row.updatedBy ?? NULL,
      UpdatedAt: row.updatedAt ?? NULL,
      Id: row.opId,
    };
  }

  async function toggleApproval(row: AmeliyatRow) {
    if (approvalOpId != null) return;
    const currentStatus = row.statusCode;
    if (currentStatus !== 20 && currentStatus !== 30) return;

    setApprovalOpId(row.opId);
    try {
      if (currentStatus === 30 && (await hasInvoiceMatch(row.opId))) {
        showErrorToast({
          title: "Onay kaldırılamadı",
          message:
            "Bu operasyon bir faturayla eşleştirildiği için onayı kaldırılamaz.",
        });
        return;
      }

      const nextStatus: 20 | 30 = currentStatus === 20 ? 30 : 20;
      const body = buildStatusUpdateBody(row, nextStatus);
      const resp = await apiPutJson<{
        Succeded?: boolean;
        Message?: string;
      }>(`/api/Data/MedOp/${row.opId}`, {
        Body: body,
        SubEntities: "Details;Doctors;Employees;ItemTypes",
        Format: {
          JsonIgnore: "Doctor;ItemType;Employee",
          DataInclude:
            "Details;Details.ItemType;Doctors;Doctors.Doctor;Employees;Employees.Employee;ItemTypes;ItemTypes.ItemType",
        },
      });
      assertSucceded(resp);

      setRows((prev) =>
        prev.map((item) =>
          item.opId === row.opId
            ? {
                ...item,
                statusCode: nextStatus,
                durum: resolveStatusLabel(nextStatus),
              }
            : item,
        ),
      );
      setEditing((current) =>
        current?.opId === row.opId
          ? {
              ...current,
              statusCode: nextStatus,
              durum: resolveStatusLabel(nextStatus),
            }
          : current,
      );
      showSuccessToast({
        title: nextStatus === 30 ? "Operasyon onaylandı" : "Onay kaldırıldı",
        message:
          nextStatus === 30
            ? "Operasyon Fatura Bekliyor durumuna geçirildi."
            : "Operasyon Onay Bekliyor durumuna geçirildi.",
      });
    } catch (e) {
      if (e instanceof UnauthorizedError) return;
      showErrorToast({
        title: currentStatus === 20 ? "Onaylanamadı" : "Onay kaldırılamadı",
        message: e instanceof Error ? e.message : "İşlem tamamlanamadı.",
      });
    } finally {
      setApprovalOpId(null);
    }
  }

  function handleSelectItem(it: SearchItem) {
    const displayName = resolveItemName(it);
    const ref: SelectedRef = { id: it.Id, name: displayName };

    if (selectOpen?.field === "__detailItemType__") {
      const isAllowed = form.itemTypes.some((x) => x.id === it.Id);
      if (!isAllowed) return;
      setDetailDraft((p) =>
        p ? { ...p, itemTypeId: it.Id, itemTypeName: displayName } : p,
      );
      setSelectOpen(null);
      return;
    }

    setForm((p) => {
      if (selectOpen?.table === "Hospital") return { ...p, hospital: ref };
      const isSelected =
        selectOpen?.table === "Doctor"
          ? p.doctors.some((d) => d.id === it.Id)
          : selectOpen?.table === "Employee"
            ? p.employees.some((e) => e.id === it.Id)
            : p.itemTypes.some((t) => t.id === it.Id);

      if (selectOpen?.table === "Doctor")
        return {
          ...p,
          doctors: isSelected
            ? removeById(p.doctors, it.Id)
            : addUnique(p.doctors, ref),
        };
      if (selectOpen?.table === "Employee")
        return {
          ...p,
          employees: isSelected
            ? removeById(p.employees, it.Id)
            : addUnique(p.employees, ref),
        };
      return {
        ...p,
        itemTypes: isSelected
          ? removeById(p.itemTypes, it.Id)
          : addUnique(p.itemTypes, ref),
      };
    });

    if (!selectOpen?.multi) setSelectOpen(null);
  }

  function isItemSelected(it: SearchItem): boolean {
    if (selectOpen?.field === "__detailItemType__")
      return detailDraft?.itemTypeId === it.Id;
    if (selectOpen?.table === "Hospital") return form.hospital?.id === it.Id;
    if (selectOpen?.table === "Doctor")
      return form.doctors.some((d) => d.id === it.Id);
    if (selectOpen?.table === "Employee")
      return form.employees.some((e) => e.id === it.Id);
    return form.itemTypes.some((t) => t.id === it.Id);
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
    // list state
    rows,
    loading,
    refreshing,
    loadingMore,
    error,
    hasMore,
    onRefresh,
    onEndReached,
    // filter
    filterOpen,
    setFilterOpen,
    filters,
    filterDraft,
    setFilterDraft,
    activeFilterCount,
    statusOptions,
    applyFilters,
    filterDateDraft,
    setFilterDateDraft,
    // sheet (form)
    sheetOpen,
    editing,
    form,
    setForm,
    formPicker,
    setFormPicker,
    openCreate,
    openEdit,
    closeSheet,
    openFormPicker,
    saving,
    saveError,
    onSave,
    approveFromForm: () => onSave(30),
    deletingOp,
    deleteOperation,
    approvalOpId,
    toggleApproval,
    // select overlay
    selectOpen,
    setSelectOpen,
    selectQuery,
    setSelectQuery,
    selectResults,
    selectError,
    prefetching,
    openSelect,
    retrySelect,
    handleSelectItem,
    isItemSelected,
    // detail edit
    detailEdit,
    detailDraft,
    setDetailDraft,
    openDetailNew,
    openDetailEdit,
    closeDetailEdit,
    saveDetail,
    deleteDetail,
    // image
    pickImages,
  };
}
