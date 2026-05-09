export type MedHospitalApiRow = {
  Id?: number;
  Code?: string;
  Name?: string;
  ShortName?: string;
  TaxOffice?: string;
  TaxNumber?: string;
  City?: string;
  District?: string;
  Address?: string;
  Description?: string;
  Email?: string;
  FirmId?: number;
  FirmCode?: string;
  FirmName?: string;
  ZoneId?: number;
  ZoneCode?: string;
  ZoneName?: string;
  IsActive?: boolean;
  Type?: number;
  SearchString?: string;
  RowGuid?: string;
  CreatedBy?: string;
  CreatedAt?: string;
  UpdatedBy?: string;
  UpdatedAt?: string;
};

export type MedHospitalListResponse = {
  Result?: {
    Data?: MedHospitalApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
    Page?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};

export type MedHospitalRow = {
  id: number;
  code: string;
  name: string;
  shortName: string;
  taxOffice: string;
  taxNumber: string;
  city: string;
  district: string;
  address: string;
  description: string;
  email: string;
  firmId: number | null;
  firmCode: string;
  firmName: string;
  zoneId: number | null;
  zoneCode: string;
  zoneName: string;
  isActive: boolean;
  type: number | null;
  searchString: string;
  rowGuid: string | null;
  createdBy: string | null;
  createdAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
};

/** Yeni kayıt formu için başlangıç değerleri (sunucu Id atar). */
export function emptyMedHospitalRow(): MedHospitalRow {
  return {
    id: -1,
    code: '',
    name: '',
    shortName: '',
    taxOffice: '',
    taxNumber: '',
    city: '',
    district: '',
    address: '',
    description: '',
    email: '',
    firmId: null,
    firmCode: '',
    firmName: '',
    zoneId: null,
    zoneCode: '',
    zoneName: '',
    isActive: true,
    type: 1,
    searchString: '',
    rowGuid: null,
    createdBy: null,
    createdAt: null,
    updatedBy: null,
    updatedAt: null,
  };
}

export type MedHospitalUpsertResponse = {
  Succeded?: boolean;
  Message?: string;
  Result?: MedHospitalApiRow | MedHospitalApiRow[] | null;
};

export type ViewSort = { Property: string; Descending: boolean };

export type MedHospitalViewResponse = {
  Result?: {
    Entities?: Array<{
      DefaultSorting?: ViewSort[];
      DefaultPaging?: { Size?: number; Number?: number };
    }>;
  };
  Succeded?: boolean;
};
