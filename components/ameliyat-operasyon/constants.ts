import type { Filters, OperationForm } from './types';

export const PRIMARY = '#1F2F55';
export const BG = '#F5F7FB';
export const CARD = '#FFFFFF';
export const BORDER = '#E6EAF2';
export const TEXT = '#0F172A';
export const MUTED = '#64748B';

export const NULL = '[[NULL]]';

export const EMPTY_FORM: OperationForm = {
  belgeNo: '',
  hospital: null,
  patientFullName: '',
  patientTckn: '',
  planDateTime: null,
  startDateTime: null,
  endDateTime: null,
  doctors: [],
  employees: [],
  images: [],
  localImages: [],
  details: [],
  itemTypes: [],
  preOpNotes: '',
};

export const EMPTY_FILTERS: Filters = {
  patientName: '',
  docNo: '',
  hospitalName: '',
  startDateFrom: null,
  endDateTo: null,
  planDateFrom: null,
  planDateTo: null,
  preOpNotes: '',
  status: 'Tümü',
};

export const DEFAULT_STATUS_BY_CODE: Record<number, string> = {
  10: 'Planlandı',
  20: 'Onay Bekliyor',
  30: 'Fatura Bekliyor',
  40: 'Teslim Bekliyor',
  50: 'Teslim Edildi',
  101: 'İptal Edildi',
};

export const DEFAULT_STATUS_BY_LABEL: Record<string, number> = Object.entries(DEFAULT_STATUS_BY_CODE).reduce(
  (acc, [code, label]) => {
    acc[label] = Number(code);
    return acc;
  },
  {} as Record<string, number>
);

export const DEFAULT_STATUS_OPTIONS: string[] = ['Tümü', ...Object.values(DEFAULT_STATUS_BY_CODE)];

