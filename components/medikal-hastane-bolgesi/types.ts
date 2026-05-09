export type MedZoneApiRow = {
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

export type MedZoneListResponse = {
  Result?: {
    Data?: MedZoneApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};

export type MedZoneRow = {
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

export function emptyMedZoneRow(): MedZoneRow {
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

export type MedZoneUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: MedZoneApiRow | MedZoneApiRow[] | null;
};
