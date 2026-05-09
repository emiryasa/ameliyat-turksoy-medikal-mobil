import type { MedikalActiveStatusValue } from './medikalActiveStatusFilter';
import type { MedikalFilterField } from './medikalFilterField';

export type MedItemGroupListFilters = {
  code: string;
  name: string;
  activeStatus: MedikalActiveStatusValue;
};

export const EMPTY_ITEM_GROUP_FILTERS: MedItemGroupListFilters = {
  code: '',
  name: '',
  activeStatus: 'all',
};

export const MED_ITEM_GROUP_FILTER_FIELDS: MedikalFilterField[] = [
  { key: 'code', label: 'Kod', placeholder: 'Grup kodu…' },
  { key: 'name', label: 'Ad', placeholder: 'Grup adı…' },
];

export function countItemGroupActiveFilters(f: MedItemGroupListFilters): number {
  let n = 0;
  if (f.code.trim()) n++;
  if (f.name.trim()) n++;
  if ((f.activeStatus ?? 'all') !== 'all') n++;
  return n;
}
