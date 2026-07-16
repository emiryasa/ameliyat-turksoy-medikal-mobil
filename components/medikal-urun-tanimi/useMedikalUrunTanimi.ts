import {
  buildAndDynamicFilter,
  buildContains,
  buildIsActiveClause,
} from '@/components/medikal-common/dynamicFilter';
import {
  countItemDefActiveFilters,
  EMPTY_ITEM_DEF_FILTERS,
  type MedItemDefListFilters,
} from '@/components/medikal-common/medikalItemDefFilters';
import { useCallback, useEffect, useRef, useState } from 'react';

import { apiPostJson, UnauthorizedError } from '@/utils/api';
import type { MedItemDefApiRow, MedItemDefListResponse, MedItemDefRow } from './types';

const PAGE_SIZE = 100;

function buildItemDefApiFilters(f: MedItemDefListFilters) {
  const clauses: string[] = [];
  if (f.name.trim()) clauses.push(buildContains('x?.Name', f.name));
  if (f.groupCode.trim()) clauses.push(buildContains('x?.GroupCode', f.groupCode));
  if (f.groupName.trim()) clauses.push(buildContains('x?.GroupName', f.groupName));
  const st = f.activeStatus ?? 'all';
  if (st === 'active') clauses.push(buildIsActiveClause(true));
  else if (st === 'inactive') clauses.push(buildIsActiveClause(false));
  return buildAndDynamicFilter(clauses);
}

export function mapMedItemDefApiRow(it: MedItemDefApiRow): MedItemDefRow | null {
  if (typeof it.Id !== 'number') return null;
  return {
    id: it.Id,
    groupId: typeof it.GroupId === 'number' ? it.GroupId : null,
    groupCode: it.GroupCode ?? '',
    groupName: it.GroupName ?? '',
    name: it.Name ?? '',
    isActive: it.IsActive !== false,
    searchString: it.SearchString ?? '',
    rowGuid: it.RowGuid ?? null,
    createdBy: it.CreatedBy ?? null,
    createdAt: it.CreatedAt ?? null,
    updatedBy: it.UpdatedBy ?? null,
    updatedAt: it.UpdatedAt ?? null,
  };
}

function pageInfoFrom(resp: MedItemDefListResponse | null | undefined) {
  return resp?.Result?.PageInfo ?? null;
}

export function useMedikalUrunTanimi() {
  const [rows, setRows] = useState<MedItemDefRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const [filters, setFilters] = useState<MedItemDefListFilters>(EMPTY_ITEM_DEF_FILTERS);
  const [filterDraft, setFilterDraft] = useState<MedItemDefListFilters>(EMPTY_ITEM_DEF_FILTERS);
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
          Filter: buildItemDefApiFilters(filters),
          Sort: null as null,
          Page: {
            Size: PAGE_SIZE,
            TotalCount: -1,
            PageCount: -1,
            Number: page,
          },
        };
        const resp = await apiPostJson<MedItemDefListResponse>('/api/Data/MedItemDef', payload);
        const data = resp?.Result?.Data ?? [];
        const pageInfo = pageInfoFrom(resp);
        const nextRows = data.map(mapMedItemDefApiRow).filter((r): r is MedItemDefRow => r != null);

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

  function applyFilters(next: MedItemDefListFilters) {
    setFilterOpen(false);
    setFilters(next);
  }

  const activeFilterCount = countItemDefActiveFilters(filters);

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

  function patchRow(next: MedItemDefRow) {
    setRows((prev) => prev.map((r) => (r.id === next.id ? next : r)));
  }

  function addRow(row: MedItemDefRow) {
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
