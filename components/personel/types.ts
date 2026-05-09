export type EmployeeApiRow = {
  Id?: number;
  UserId?: number;
  UserName?: string;
  Code?: string;
  FirstName?: string;
  LastName?: string;
  UserEmail?: string;
  SearchString?: string;
  RowGuid?: string;
  CreatedBy?: string;
  CreatedAt?: string;
  UpdatedBy?: string;
  UpdatedAt?: string;
};

export type EmployeeListResponse = {
  Result?: {
    Data?: EmployeeApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};

export type EmployeeRow = {
  id: number;
  userId: number | null;
  userName: string;
  code: string;
  firstName: string;
  lastName: string;
  userEmail: string;
  searchString: string;
  rowGuid: string | null;
  createdBy: string | null;
  createdAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
};

export function emptyEmployeeRow(): EmployeeRow {
  return {
    id: -1,
    userId: null,
    userName: '',
    code: '',
    firstName: '',
    lastName: '',
    userEmail: '',
    searchString: '',
    rowGuid: null,
    createdBy: null,
    createdAt: null,
    updatedBy: null,
    updatedAt: null,
  };
}

export type EmployeeUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: EmployeeApiRow | EmployeeApiRow[] | null;
};

/** POST /api/Data/User — personel formunda kullanıcı seçimi için */
export type UserApiRow = {
  Id?: number;
  UserName?: string;
  FullName?: string;
  FirstName?: string;
  LastName?: string;
  Email?: string;
  Enabled?: boolean;
  IsDeleted?: boolean;
};

export type UserListResponse = {
  Result?: {
    Data?: UserApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};
