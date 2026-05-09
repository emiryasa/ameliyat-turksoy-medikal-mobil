export type MedItemGroupApiRow = {
  Id?: number;
  Code?: string;
  Name?: string;
  IsActive?: boolean;
  SearchString?: string;
  RowGuid?: string;
  CreatedBy?: string;
  CreatedAt?: string;
  UpdatedBy?: string;
  UpdatedAt?: string;
};

export type MedItemGroupListResponse = {
  Result?: {
    Data?: MedItemGroupApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};

export type MedItemGroupRow = {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
  searchString: string;
  rowGuid: string | null;
  createdBy: string | null;
  createdAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
};

export function emptyMedItemGroupRow(): MedItemGroupRow {
  return {
    id: -1,
    code: '',
    name: '',
    isActive: true,
    searchString: '',
    rowGuid: null,
    createdBy: null,
    createdAt: null,
    updatedBy: null,
    updatedAt: null,
  };
}

export type MedItemGroupUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: MedItemGroupApiRow | MedItemGroupApiRow[] | null;
};
