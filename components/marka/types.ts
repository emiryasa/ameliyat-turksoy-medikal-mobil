export type BrandApiRow = {
  Id?: number;
  Code?: string;
  Name?: string;
  SearchString?: string;
  RowGuid?: string;
  CreatedBy?: string;
  CreatedAt?: string;
  UpdatedBy?: string;
  UpdatedAt?: string;
};

export type BrandListResponse = {
  Result?: {
    Data?: BrandApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};

export type BrandRow = {
  id: number;
  code: string;
  name: string;
  searchString: string;
  rowGuid: string | null;
  createdBy: string | null;
  createdAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
};

export function emptyBrandRow(): BrandRow {
  return {
    id: -1,
    code: '',
    name: '',
    searchString: '',
    rowGuid: null,
    createdBy: null,
    createdAt: null,
    updatedBy: null,
    updatedAt: null,
  };
}

export type BrandUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: BrandApiRow | BrandApiRow[] | null;
};
