import {
  buildAndDynamicFilter,
  buildContains,
} from '@/components/medikal-common/dynamicFilter';
import {
  countItemTypeActiveFilters,
  EMPTY_ITEM_TYPE_FILTERS,
  type MedItemTypeListFilters,
} from '@/components/medikal-common/medikalItemTypeFilters';
import { useCallback, useEffect, useRef, useState } from 'react';

import { apiPostJson, UnauthorizedError } from '@/utils/api';
import type {
  MedItemTypeApiRow,
  MedItemTypeListResponse,
  MedItemTypeRow,
} from './types';

const PAGE_SIZE = 100;

function buildItemTypeApiFilters(f: MedItemTypeListFilters) {
  const clauses: string[] = [];
  if (f.code.trim()) clauses.push(buildContains('x?.Code', f.code));
  if (f.name.trim()) clauses.push(buildContains('x?.Name', f.name));
  if (f.groupCode.trim()) clauses.push(buildContains('x?.GroupCode', f.groupCode));
  if (f.groupName.trim()) clauses.push(buildContains('x?.GroupName', f.groupName));
  if (f.brandCode.trim()) clauses.push(buildContains('x?.BrandCode', f.brandCode));
  if (f.brandName.trim()) clauses.push(buildContains('x?.BrandName', f.brandName));
  return buildAndDynamicFilter(clauses);
}

export function mapMedItemTypeApiRow(it: MedItemTypeApiRow): MedItemTypeRow | null {
  if (typeof it.Id !== 'number') return null;
  return {
    id: it.Id,
    groupId: typeof it.GroupId === 'number' ? it.GroupId : null,
    groupCode: it.GroupCode ?? '',
    groupName: it.GroupName ?? '',
    brandId: typeof it.BrandId === 'number' ? it.BrandId : null,
    brandCode: it.BrandCode ?? '',
    brandName: it.BrandName ?? '',
    code: it.Code ?? '',
    name: it.Name ?? '',
    searchString: it.SearchString ?? '',
    rowGuid: it.RowGuid ?? null,
    createdBy: it.CreatedBy ?? null,
    createdAt: it.CreatedAt ?? null,
    updatedBy: it.UpdatedBy ?? null,
    updatedAt: it.UpdatedAt ?? null,
  };
}

function pageInfoFrom(resp: MedItemTypeListResponse | null | undefined) {
  return resp?.Result?.PageInfo ?? null;
}

export function useMedikalUrunTipi() {
  const [rows, setRows] = useState<MedItemTypeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const [filters, setFilters] = useState<MedItemTypeListFilters>(EMPTY_ITEM_TYPE_FILTERS);
  const [filterDraft, setFilterDraft] = useState<MedItemTypeListFilters>(EMPTY_ITEM_TYPE_FILTERS);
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
          Filter: buildItemTypeApiFilters(filters),
          Sort: null as null,
          Page: {
            Size: PAGE_SIZE,
            TotalCount: -1,
            PageCount: -1,
            Number: page,
          },
        };
        const resp = await apiPostJson<MedItemTypeListResponse>('/api/Data/MedItemType', payload);
        const data = resp?.Result?.Data ?? [];
        const pageInfo = pageInfoFrom(resp);
        const nextRows = data.map(mapMedItemTypeApiRow).filter((r): r is MedItemTypeRow => r != null);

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

  function applyFilters(next: MedItemTypeListFilters) {
    setFilterOpen(false);
    setFilters(next);
  }

  const activeFilterCount = countItemTypeActiveFilters(filters);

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

  function patchRow(next: MedItemTypeRow) {
    setRows((prev) => prev.map((r) => (r.id === next.id ? next : r)));
  }

  function addRow(row: MedItemTypeRow) {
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
