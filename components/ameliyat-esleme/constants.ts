import type { EslemeFilters, FaturaForm } from './types';

export const PRIMARY = '#1F2F55';
export const BG = '#F5F7FB';
export const CARD = '#FFFFFF';
export const BORDER = '#E6EAF2';
export const TEXT = '#0F172A';
export const MUTED = '#64748B';
export const SUCCESS = '#15803D';
export const SUCCESS_BG = '#F0FDF4';
export const SUCCESS_BORDER = '#BBF7D0';

export const EMPTY_ESLEME_FILTERS: EslemeFilters = {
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

export const EMPTY_FATURA_FORM: FaturaForm = {
  belgeTarihi: null,
  belgeNumarasi: '',
  ihaleNo: '',
  tutar: '',
  hastaAdi: '',
  hastane: null,
  aciklama: '',
  eslesenMiktar: '',
};

export const STATUS_OPTIONS: string[] = [
  'Tümü',
  'Planlandı',
  'Onay Bekliyor',
  'Fatura Bekliyor',
  'Teslim Bekliyor',
  'Teslim Edildi',
  'İptal Edildi',
];

export const STATUS_BY_LABEL: Record<string, number> = {
  'Planlandı': 10,
  'Onay Bekliyor': 20,
  'Fatura Bekliyor': 30,
  'Teslim Bekliyor': 40,
  'Teslim Edildi': 50,
  'İptal Edildi': 101,
};
