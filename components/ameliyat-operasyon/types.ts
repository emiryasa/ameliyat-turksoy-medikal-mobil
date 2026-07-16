export type CaseStatus = string;

export type AmeliyatRow = {
  opId: number;
  id: string;
  hastaAdi: string;
  hastaSoyad: string;
  hastane: string;
  hospitalId?: number | null;
  planlananTarih: Date | null;
  durum: CaseStatus;
  belgeNo: string;
  hastaTckn: string;
  baslangicTarihi: Date | null;
  opOncesiNot: string;
  bitisTarihi: Date | null;
  statusCode?: number | null;
  rowGuid?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
  updatedBy?: string | null;
  updatedAt?: string | null;
  customSearch?: string | null;
  patientFullName?: string | null;
  doctorRefs?: MedOpApiDoctor[];
  employeeRefs?: MedOpApiEmployee[];
  itemTypeRefs?: MedOpApiItemType[];
  detailRefs?: Array<Record<string, unknown>>;
  imageRefs?: string[];
};

export type MedOpApiDoctor = {
  Id?: number;
  OpId?: number;
  DoctorId?: number;
  DoctorFirstName?: string;
  DoctorLastName?: string;
  DoctorCode?: string;
  RowGuid?: string;
  SearchString?: string;
  UpdatedAt?: string;
  [key: string]: unknown;
};

export type MedOpApiEmployee = {
  Id?: number;
  OpId?: number;
  EmployeeId?: number;
  EmployeeFirstName?: string;
  EmployeeLastName?: string;
  RowGuid?: string;
  SearchString?: string;
  UpdatedAt?: string;
  [key: string]: unknown;
};

export type MedOpApiItemType = {
  Id?: number;
  OpId?: number;
  ItemTypeId?: number;
  ItemTypeName?: string;
  ItemTypeCode?: string;
  RowGuid?: string;
  SearchString?: string;
  UpdatedAt?: string;
  [key: string]: unknown;
};

export type MedOpApiRow = {
  Id: number;
  PatientFullName?: string;
  PatientFirstName?: string;
  PatientLastName?: string;
  PatientIdentityNo?: string;
  DocNo?: string;
  HospitalId?: number;
  HospitalName?: string;
  PlanDate?: string;
  StartDate?: string;
  EndDate?: string;
  PreOpNotes?: string;
  Status?: number;
  RowGuid?: string;
  CreatedBy?: string;
  CreatedAt?: string;
  UpdatedBy?: string;
  UpdatedAt?: string;
  CustomSearch?: string;
  Doctors?: MedOpApiDoctor[];
  Employees?: MedOpApiEmployee[];
  ItemTypes?: MedOpApiItemType[];
  Details?: Array<Record<string, unknown>>;
  Images?: string[];
};

export type MedOpResponse = {
  Result?: {
    Data?: MedOpApiRow[];
    Page?: {
      Size?: number;
      TotalCount?: number;
      PageCount?: number;
      Number?: number;
    } | null;
  };
};

export type MedOpUpsertPayload = {
  CompanyId: number | string;
  PatientFullName?: string;
  PatientFirstName: string;
  PatientLastName: string;
  PatientIdentityNo: string;
  DocNo: string;
  HospitalId: number;
  HospitalName: string;
  PlanDate: string;
  StartDate: string;
  EndDate: string;
  PreOpNotes?: string;
  PostOpNotes?: string;
  Status: number | string;
  Details: Array<Record<string, unknown>>;
  Doctors: Array<Record<string, unknown>>;
  Employees: Array<Record<string, unknown>>;
  ItemTypes: Array<Record<string, unknown>>;
  Images: string[];
  Invoices?: string;
  LicenseId?: string;
  RowGuid: string;
  CustomSearch: string;
  CreatedBy: string;
  CreatedAt: string;
  UpdatedBy: string;
  UpdatedAt: string;
  Id: number;
  Format: { JsonIgnore: string; DataInclude?: string };
  SubEntities: string;
};

export type MedOpUpsertResponse = {
  Result?: MedOpApiRow;
  Succeded?: boolean;
  Message?: string;
};

export type MedOpPayload = {
  Format: {
    JsonIgnore: string;
    DataInclude: string;
  };
  Filter: Array<{ Property: string; Operator: "dynamic"; Value: string }>;
  Sort: Array<{ Property: string; Descending: boolean }> | null;
  Page: {
    Size: number;
    TotalCount: number;
    PageCount: number;
    Number: number;
  };
  CompanyId?: number;
};

export type SearchTable = "Hospital" | "Doctor" | "Employee" | "ItemType";

export type SearchItem = {
  Id: number;
  IsActive?: boolean;
  Name?: string;
  Code?: string;
  ShortName?: string;
  SearchString?: string;
  FirstName?: string;
  LastName?: string;
  DoctorFirstName?: string;
  DoctorLastName?: string;
  EmployeeFirstName?: string;
  EmployeeLastName?: string;
  FullName?: string;
  [key: string]: unknown;
};

export type SearchResponse = { Result?: SearchItem[] };

export type SelectedRef = { id: number; name: string };

export type DetailItem = {
  localId: string;
  id: number;
  opId: number;
  itemTypeId: number | null;
  itemTypeName: string;
  itemDefinition: string;
  qty: number;
  images: string[];
  localImages: string[];
  rowGuid?: string;
};

export type OperationForm = {
  belgeNo: string;
  hospital: SelectedRef | null;
  patientFullName: string;
  patientTckn: string;
  planDateTime: Date | null;
  startDateTime: Date | null;
  endDateTime: Date | null;
  doctors: SelectedRef[];
  employees: SelectedRef[];
  itemTypes: SelectedRef[];
  preOpNotes: string;
  images: string[];
  localImages: string[];
  details: DetailItem[];
};

export type Filters = {
  patientName: string;
  docNo: string;
  hospitalName: string;
  startDateFrom: Date | null;
  endDateTo: Date | null;
  planDateFrom: Date | null;
  planDateTo: Date | null;
  preOpNotes: string;
  status: CaseStatus | "Tümü";
};

export type FormPickerKey =
  | "planDate"
  | "planTime"
  | "startDate"
  | "startTime"
  | "endDate"
  | "endTime";

export type DateFieldKey = "planlananTarih" | "baslangicTarihi" | "bitisTarihi";
