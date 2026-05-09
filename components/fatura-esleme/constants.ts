import type { FaturaFilters } from './types';

export const PRIMARY = '#1F2F55';
export const BG = '#F5F7FB';
export const CARD = '#FFFFFF';
export const BORDER = '#E6EAF2';
export const TEXT = '#0F172A';
export const MUTED = '#64748B';
export const SUCCESS = '#15803D';
export const SUCCESS_BG = '#F0FDF4';
export const SUCCESS_BORDER = '#BBF7D0';

// MedInvoice status codes
export const INVOICE_STATUS_BY_CODE: Record<number, string> = {
  10: 'Onay Bekliyor',
  20: 'Eşlendi',
  30: 'Teslime Alındı',
  40: 'Teslim Fişi Onaylandı',
};

export const INVOICE_STATUS_BY_LABEL: Record<string, number> = {
  'Onay Bekliyor': 10,
  'Eşlendi': 20,
  'Teslime Alındı': 30,
  'Teslim Fişi Onaylandı': 40,
};

export const INVOICE_STATUS_OPTIONS = [
  'Tümü',
  'Onay Bekliyor',
  'Eşlendi',
  'Teslime Alındı',
  'Teslim Fişi Onaylandı',
];

export function invoiceBadgePalette(status: number | null | undefined) {
  switch (status) {
    case 10: return { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' }; // amber – pending
    case 20: return { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8' }; // blue – matched
    case 30: return { bg: '#F0FDF4', border: '#BBF7D0', text: '#15803D' }; // green – received
    case 40: return { bg: '#ECFDF5', border: '#A7F3D0', text: '#047857' }; // emerald – approved
    default:  return { bg: '#EEF2FF', border: '#C7D2FE', text: '#1F2F55' };
  }
}

export const EMPTY_FATURA_FILTERS: FaturaFilters = {
  docNo: '',
  patientName: '',
  hospitalName: '',
  docDateFrom: null,
  docDateTo: null,
  tenderNo: '',
  status: 'Tümü',
};
