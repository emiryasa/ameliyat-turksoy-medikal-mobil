export type TatilHolidayRow = {
  id: number;
  countryCode: string;
  holidayCode: string;
  dayOfWeek: number | null;
  dayOfMonth: number | null;
  month: number | null;
  year: number | null;
  name: string;
  description: string;
  isHalfDay: boolean;
  isSpecialDay: boolean;
  isActive: boolean;
  countryName: string;
  rowGuid: string | null;
};

export type TatilFilters = {
  activeOnly: 'all' | 'yes' | 'no';
  countryCode: string;
  holidayCode: string;
  name: string;
  countryName: string;
  dow: string;
  dom: string;
  month: string;
  year: string;
};

export const EMPTY_TATIL_FILTERS: TatilFilters = {
  activeOnly: 'all',
  countryCode: '',
  holidayCode: '',
  name: '',
  countryName: '',
  dow: '',
  dom: '',
  month: '',
  year: '',
};

export type TatilFormDraft = {
  countryCode: string;
  holidayCode: string;
  dow: string;
  dom: string;
  month: string;
  year: string;
  name: string;
  description: string;
  halfDay: boolean;
  specialDay: boolean;
  active: boolean;
  countryName: string;
};

export const EMPTY_TATIL_FORM: TatilFormDraft = {
  countryCode: '',
  holidayCode: '',
  dow: '',
  dom: '',
  month: '',
  year: '',
  name: '',
  description: '',
  halfDay: false,
  specialDay: false,
  active: true,
  countryName: '',
};
