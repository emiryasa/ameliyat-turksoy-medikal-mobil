export type MedParameterApiRow = {
  Id: number;
  EmailRecepient?: string;
  RowGuid?: string;
  UpdatedBy?: string;
  UpdatedAt?: string;
};

export type MedParameterResponse = {
  Result?: {
    Data?: MedParameterApiRow[];
    PageInfo?: {
      Size?: number;
      Number?: number;
      PageCount?: number;
      TotalCount?: number;
    } | null;
  };
  Succeded?: boolean;
};
