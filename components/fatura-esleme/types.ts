export type FaturaRow = {
  id: number;
  docNo: string;
  docDate: Date | null;
  patientName: string;
  hospitalId: number | null;
  hospitalName: string;
  tenderNo: string;
  totalAmount: number | null;
  expenseAmount: number | null;
  note: string;
  isDelivered: boolean;
  isConsumed: boolean;
  status: number | null;
  statusLabel: string;
  rowGuid: string | null;
  eslemeSayisi: number;
};

export type FaturaFilters = {
  docNo: string;
  patientName: string;
  hospitalName: string;
  docDateFrom: Date | null;
  docDateTo: Date | null;
  tenderNo: string;
  status: string;
};

export type MedInvoiceApiRow = {
  Id: number;
  DocNo?: string;
  DocDate?: string;
  PatientName?: string;
  HospitalId?: number;
  HospitalName?: string;
  HospitalCode?: string;
  TenderNo?: string;
  TotalAmount?: number;
  ExpenseAmount?: number;
  Note?: string;
  IsDelivered?: boolean;
  IsConsumed?: boolean;
  Status?: number;
  SearchString?: string;
  RowGuid?: string;
  CreatedBy?: string;
  CreatedAt?: string;
  UpdatedBy?: string;
  UpdatedAt?: string;
};

export type MedInvoiceApiResponse = {
  Result?: {
    Data?: MedInvoiceApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};

export type EslemeOpRow = {
  Id: number;
  InvoiceId: number;
  InvoiceDocNo: string;
  InvoiceDocDate?: string;
  InvoiceTotalAmount?: number;
  OpId: number;
  OpDocNo?: string;
  OpStartDate?: string;
  OpHospitalName?: string;
  OpPatientFirstName?: string;
  OpPatientLastName?: string;
  OpPatientIdentityNo?: string;
  OpStatus?: number;
  ExpenseAmount?: number;
  RowGuid?: string;
  CreatedBy?: string;
  CreatedAt?: string;
};

export type AmeliyatPickerRow = {
  id: number;
  docNo: string;
  patientFirstName: string;
  patientLastName: string;
  hospitalName: string;
  startDate: Date | null;
  statusCode: number | null;
};

export type HastaneItem = {
  id: number;
  name: string;
  code?: string;
};

export type FaturaFormData = {
  docNo: string;
  docDate: Date | null;
  patientName: string;
  hastane: { id: number; name: string } | null;
  tenderNo: string;
  totalAmount: string;
  expenseAmount: string;
  note: string;
  status: string;
  isDelivered: boolean;
  isConsumed: boolean;
};

export const EMPTY_FATURA_FORM_DATA: FaturaFormData = {
  docNo: '',
  docDate: null,
  patientName: '',
  hastane: null,
  tenderNo: '',
  totalAmount: '',
  expenseAmount: '',
  note: '',
  status: '',
  isDelivered: false,
  isConsumed: false,
};

export type EslemeOpResponse = {
  Result?: {
    Data?: EslemeOpRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};
