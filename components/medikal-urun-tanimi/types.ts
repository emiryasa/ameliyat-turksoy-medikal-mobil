export type MedItemDefApiRow = {
  Id?: number;
  GroupId?: number;
  GroupCode?: string;
  GroupName?: string;
  Name?: string;
  IsActive?: boolean;
  SearchString?: string;
  RowGuid?: string;
  CreatedBy?: string;
  CreatedAt?: string;
  UpdatedBy?: string;
  UpdatedAt?: string;
};

export type MedItemDefListResponse = {
  Result?: {
    Data?: MedItemDefApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};

export type MedItemDefRow = {
  id: number;
  groupId: number | null;
  groupCode: string;
  groupName: string;
  name: string;
  isActive: boolean;
  searchString: string;
  rowGuid: string | null;
  createdBy: string | null;
  createdAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
};

export function emptyMedItemDefRow(): MedItemDefRow {
  return {
    id: -1,
    groupId: null,
    groupCode: '',
    groupName: '',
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

export type MedItemDefUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: MedItemDefApiRow | MedItemDefApiRow[] | null;
};
