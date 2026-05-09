import type { TeslimFilters } from './types';

export {
  BG,
  BORDER,
  CARD,
  MUTED,
  PRIMARY,
  SUCCESS,
  SUCCESS_BG,
  SUCCESS_BORDER,
  TEXT,
} from '@/components/fatura-esleme/constants';

export const EMPTY_TESLIM_FILTERS: TeslimFilters = {
  consignee: '',
  consigner: '',
  docDateFrom: null,
  docDateTo: null,
  approved: 'Tümü',
};

export const APPROVED_FILTER_OPTIONS = ['Tümü', 'Teslim edildi', 'Teslim edilmedi'] as const;
