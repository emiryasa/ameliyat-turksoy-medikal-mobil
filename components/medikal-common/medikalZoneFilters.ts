import type { MedikalFilterField } from './medikalFilterField';

export type MedZoneListFilters = {
  code: string;
  name: string;
};

export const EMPTY_ZONE_FILTERS: MedZoneListFilters = {
  code: '',
  name: '',
};

export const MED_ZONE_FILTER_FIELDS: MedikalFilterField[] = [
  { key: 'code', label: 'Kod', placeholder: 'Bölge kodu…' },
  { key: 'name', label: 'Ad', placeholder: 'Bölge adı…' },
];

export function countZoneActiveFilters(f: MedZoneListFilters): number {
  return Object.values(f).filter((v) => v.trim()).length;
}
