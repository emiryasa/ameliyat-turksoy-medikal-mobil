export type FaturaItem = {
  id: number;
  belgeTarihi: Date | null;
  belgeNumarasi: string;
  ihaleNo: string;
  tutar: number | null;
  hastaAdi: string;
  hastane: string;
  hastaneId: number | null;
  aciklama: string;
  eslesenMiktar: number | null;
};

export type FaturaApiRow = {
  Id: number;
  DocDate?: string;
  DocNo?: string;
  TenderNo?: string;
  Amount?: number;
  PatientName?: string;
  HospitalId?: number;
  HospitalName?: string;
  Description?: string;
  MatchedAmount?: number;
};

export type FaturaApiResponse = {
  Result?: {
    Data?: FaturaApiRow[];
    Page?: { Size?: number; TotalCount?: number; PageCount?: number; Number?: number } | null;
  };
};

export type FaturaForm = {
  belgeTarihi: Date | null;
  belgeNumarasi: string;
  ihaleNo: string;
  tutar: string;
  hastaAdi: string;
  hastane: { id: number; name: string } | null;
  aciklama: string;
  eslesenMiktar: string;
};

export type EslemeRecord = {
  id: number;
  ameliyatId: number;
  faturaId: number;
  faturaBelgeNumarasi: string;
  faturaBelgeTarihi: Date | null;
  faturaTutar: number | null;
  eslesenTutar: number | null;
};

export type EslemeFilters = {
  patientName: string;
  docNo: string;
  hospitalName: string;
  startDateFrom: Date | null;
  endDateTo: Date | null;
  planDateFrom: Date | null;
  planDateTo: Date | null;
  preOpNotes: string;
  status: string;
};

export type EslemeAmeliyatRow = {
  opId: number;
  id: string;
  hastaAdi: string;
  hastaSoyad: string;
  hastane: string;
  hospitalId?: number | null;
  planlananTarih: Date | null;
  durum: string;
  belgeNo: string;
  hastaTckn: string;
  baslangicTarihi: Date | null;
  opOncesiNot: string;
  bitisTarihi: Date | null;
  statusCode?: number | null;
  rowGuid?: string | null;
  eslemeSayisi?: number;
};

export type MedInvoiceRow = {
  Id: number;
  DocNo: string;
  DocDate?: string;
  PatientName?: string;
  HospitalId?: number;
  HospitalName?: string;
  HospitalCode?: string;
  TenderNo?: string;
  TotalAmount?: number;
  ExpenseAmount?: number;
  Note?: string;
  Status?: number;
  SearchString?: string;
  RowGuid?: string;
};

export type MedInvoiceResponse = {
  Result?: {
    Data?: MedInvoiceRow[];
    PageInfo?: { Size?: number; Number?: number } | null;
  };
  Succeded?: boolean;
};

export type HastaneItem = {
  Id: number;
  Name?: string;
  Code?: string;
  ShortName?: string;
  SearchString?: string;
};

export type HastaneSearchResponse = { Result?: HastaneItem[] };

export type MedInvoiceOpRow = {
  Id: number;
  InvoiceId: number;
  InvoiceDocNo: string;
  InvoiceDocDate: string;
  InvoiceTotalAmount: number;
  OpId: number;
  OpDocNo: string;
  OpStartDate: string;
  OpPatientFirstName: string;
  OpPatientLastName: string;
  ExpenseAmount: number;
  RowGuid: string;
  CreatedBy: string;
  CreatedAt: string;
};

export type MedInvoiceOpResponse = {
  Result?: {
    Data?: MedInvoiceOpRow[];
    PageInfo?: { Size?: number; TotalCount?: number; PageCount?: number; Number?: number } | null;
  };
  Succeded?: boolean;
};

export type OpFullDetail = {
  opId: number;
  belgeNo: string;
  hastane: string;
  hospitalId: number | null;
  hastaAdi: string;
  hastaSoyad: string;
  hastaTckn: string;
  planlananTarih: Date | null;
  baslangicTarihi: Date | null;
  bitisTarihi: Date | null;
  opOncesiNot: string;
  durum: string;
  doctors: { id: number; name: string }[];
  employees: { id: number; name: string }[];
  itemTypes: { id: number; name: string }[];
  images: string[];
  details: {
    id: number;
    itemTypeName: string;
    itemDefinition: string;
    qty: number;
    images: string[];
  }[];
};
