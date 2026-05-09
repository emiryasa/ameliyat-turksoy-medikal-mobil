export type MedItemTypeApiRow = {
  Id?: number;
  GroupId?: number;
  GroupCode?: string;
  GroupName?: string;
  BrandId?: number;
  BrandCode?: string;
  BrandName?: string;
  Code?: string;
  Name?: string;
  SearchString?: string;
  RowGuid?: string;
  CreatedBy?: string;
  CreatedAt?: string;
  UpdatedBy?: string;
  UpdatedAt?: string;
};

export type MedItemTypeListResponse = {
  Result?: {
    Data?: MedItemTypeApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};

export type MedItemTypeRow = {
  id: number;
  groupId: number | null;
  groupCode: string;
  groupName: string;
  brandId: number | null;
  brandCode: string;
  brandName: string;
  code: string;
  name: string;
  searchString: string;
  rowGuid: string | null;
  createdBy: string | null;
  createdAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
};

export function emptyMedItemTypeRow(): MedItemTypeRow {
  return {
    id: -1,
    groupId: null,
    groupCode: '',
    groupName: '',
    brandId: null,
    brandCode: '',
    brandName: '',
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

export type MedItemTypeUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: MedItemTypeApiRow | MedItemTypeApiRow[] | null;
};
