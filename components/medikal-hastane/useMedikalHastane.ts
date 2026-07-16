import {
  buildAndDynamicFilter,
  buildContains,
  buildIsActiveClause,
} from '@/components/medikal-common/dynamicFilter';
import {
  countHospitalActiveFilters,
  EMPTY_HOSPITAL_FILTERS,
  type MedHospitalListFilters,
} from '@/components/medikal-common/medikalHospitalFilters';
import { useCallback, useEffect, useRef, useState } from 'react';

import { apiPostJson, UnauthorizedError } from '@/utils/api';
import type {
  MedHospitalApiRow,
  MedHospitalListResponse,
  MedHospitalRow,
} from './types';

/** Sunucu örneğiyle aynı: tek istekte en fazla 100 satır. */
const PAGE_SIZE = 100;

function buildHospitalApiFilters(f: MedHospitalListFilters) {
  const clauses: string[] = [];
  if (f.code.trim()) clauses.push(buildContains('x?.Code', f.code));
  if (f.name.trim()) clauses.push(buildContains('x?.Name', f.name));
  if (f.shortName.trim()) clauses.push(buildContains('x?.ShortName', f.shortName));
  if (f.city.trim()) clauses.push(buildContains('x?.City', f.city));
  if (f.district.trim()) clauses.push(buildContains('x?.District', f.district));
  if (f.firmName.trim()) clauses.push(buildContains('x?.FirmName', f.firmName));
  if (f.zoneName.trim()) clauses.push(buildContains('x?.ZoneName', f.zoneName));
  const st = f.activeStatus ?? 'all';
  if (st === 'active') clauses.push(buildIsActiveClause(true));
  else if (st === 'inactive') clauses.push(buildIsActiveClause(false));
  return buildAndDynamicFilter(clauses);
}

export function mapMedHospitalApiRow(it: MedHospitalApiRow): MedHospitalRow | null {
  const id = it.Id;
  if (typeof id !== 'number') return null;
  return {
    id,
    code: it.Code ?? '',
    name: it.Name ?? '',
    shortName: it.ShortName ?? '',
    taxOffice: it.TaxOffice ?? '',
    taxNumber: it.TaxNumber ?? '',
    city: it.City ?? '',
    district: it.District ?? '',
    address: it.Address ?? '',
    description: (it.Description ?? '').trim(),
    email: (it.Email ?? '').trim(),
    firmId: typeof it.FirmId === 'number' ? it.FirmId : null,
    firmCode: it.FirmCode ?? '',
    firmName: it.FirmName ?? '',
    zoneId: typeof it.ZoneId === 'number' ? it.ZoneId : null,
    zoneCode: it.ZoneCode ?? '',
    zoneName: it.ZoneName ?? '',
    isActive: it.IsActive !== false,
    type: typeof it.Type === 'number' ? it.Type : null,
    searchString: it.SearchString ?? '',
    rowGuid: it.RowGuid ?? null,
    createdBy: it.CreatedBy ?? null,
    createdAt: it.CreatedAt ?? null,
    updatedBy: it.UpdatedBy ?? null,
    updatedAt: it.UpdatedAt ?? null,
  };
}

function pageInfoFrom(resp: MedHospitalListResponse | null | undefined) {
  return resp?.Result?.PageInfo ?? resp?.Result?.Page ?? null;
}

export function useMedikalHastane() {
  const [rows, setRows] = useState<MedHospitalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const [filters, setFilters] = useState<MedHospitalListFilters>(EMPTY_HOSPITAL_FILTERS);
  const [filterDraft, setFilterDraft] = useState<MedHospitalListFilters>(EMPTY_HOSPITAL_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);

  const fetchPage = useCallback(
    async (opts?: { page?: number; silent?: boolean; append?: boolean }) => {
      const page = opts?.page ?? 1;
      const append = opts?.append ?? false;
      if (append) setLoadingMore(true);
      else if (!opts?.silent) setLoading(true);
      setError(null);
      try {
        const payload = {
          Format: null as null,
          Filter: buildHospitalApiFilters(filters),
          Sort: null as null,
          Page: {
            Size: PAGE_SIZE,
            TotalCount: -1,
            PageCount: 1,
            Number: page,
          },
        };
        const resp = await apiPostJson<MedHospitalListResponse>('/api/Data/MedHospital', payload);
        const data = resp?.Result?.Data ?? [];
        const pageInfo = pageInfoFrom(resp);
        const nextRows = data.map(mapMedHospitalApiRow).filter((r): r is MedHospitalRow => r != null);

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
    },
    [filters]
  );

  function applyFilters(next: MedHospitalListFilters) {
    setFilterOpen(false);
    setFilters(next);
  }

  const activeFilterCount = countHospitalActiveFilters(filters);

  const initCompleteRef = useRef(false);

  const filtersKey = JSON.stringify(filters);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await fetchPage({ page: 1 });
      if (cancelled) return;
      initCompleteRef.current = true;
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!initCompleteRef.current) return;
    setRows([]);
    setPageCount(null);
    setHasMore(true);
    void fetchPage({ page: 1, silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey]);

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
    void fetchPage({ page: pageNumber + 1, silent: true, append: true });
  }

  function patchRow(next: MedHospitalRow) {
    setRows((prev) => prev.map((r) => (r.id === next.id ? next : r)));
  }

  function addRow(row: MedHospitalRow) {
    setRows((prev) => {
      const withoutDup = prev.filter((r) => r.id !== row.id);
      return [row, ...withoutDup];
    });
  }

  function removeRow(id: number) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  return {
    rows,
    loading,
    refreshing,
    loadingMore,
    error,
    filterOpen,
    setFilterOpen,
    filters,
    filterDraft,
    setFilterDraft,
    applyFilters,
    activeFilterCount,
    onRefresh,
    onEndReached,
    patchRow,
    addRow,
    removeRow,
  };
}
