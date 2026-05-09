export type TeslimApprovedFilter = 'Tümü' | 'Teslim edildi' | 'Teslim edilmedi';

export type TeslimFilters = {
  consignee: string;
  consigner: string;
  docDateFrom: Date | null;
  docDateTo: Date | null;
  approved: TeslimApprovedFilter;
};

export type TeslimFormRow = {
  id: number;
  rowGuid: string | null;
  docDate: Date | null;
  consignee: string;
  consigner: string;
  tenderNo: string;
  isApproved: boolean;
  createdBy: string;
  createdAt: Date | null;
  updatedBy: string;
  updatedAt: Date | null;
};

export type MedDeliveryMApiRow = {
  Id: number;
  RowGuid?: string;
  DocDate?: string;
  Consignee?: string;
  Consigner?: string;
  TenderNo?: string;
  IsApproved?: boolean;
  CreatedBy?: string;
  CreatedAt?: string;
  UpdatedBy?: string;
  UpdatedAt?: string;
};

export type MedDeliveryMResponse = {
  Result?: {
    Data?: MedDeliveryMApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};

/** Satır: teslim formu ↔ fatura bağlantısı */
export type MedDeliveryDApiRow = {
  Id: number;
  DeliveryMId: number;
  InvoiceId: number;
  InvoiceDocNo?: string;
  RowGuid?: string;
  CreatedBy?: string;
  CreatedAt?: string;
};

export type MedDeliveryDResponse = {
  Result?: {
    Data?: MedDeliveryDApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};

export type TeslimMasterForm = {
  docDate: Date | null;
  consigner: string;
  consignee: string;
  tenderNo: string;
  isApproved: boolean;
};
