export type MedDoctorApiRow = {
  Id?: number;
  Code?: string;
  FirstName?: string;
  LastName?: string;
  IsActive?: boolean;
  Title?: number;
  HospitalId?: number;
  HospitalCode?: string;
  HospitalName?: string;
  SearchString?: string;
  RowGuid?: string;
  CreatedBy?: string;
  CreatedAt?: string;
  UpdatedBy?: string;
  UpdatedAt?: string;
};

export type MedDoctorListResponse = {
  Result?: {
    Data?: MedDoctorApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};

export type MedDoctorRow = {
  id: number;
  code: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  title: number | null;
  hospitalId: number | null;
  hospitalCode: string;
  hospitalName: string;
  searchString: string;
  rowGuid: string | null;
  createdBy: string | null;
  createdAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
};

export function emptyMedDoctorRow(): MedDoctorRow {
  return {
    id: -1,
    code: '',
    firstName: '',
    lastName: '',
    isActive: true,
    title: 1,
    hospitalId: null,
    hospitalCode: '',
    hospitalName: '',
    searchString: '',
    rowGuid: null,
    createdBy: null,
    createdAt: null,
    updatedBy: null,
    updatedAt: null,
  };
}

export type MedDoctorUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: MedDoctorApiRow | MedDoctorApiRow[] | null;
};
