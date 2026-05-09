import type { MedikalActiveStatusValue } from './medikalActiveStatusFilter';
import type { MedikalFilterField } from './medikalFilterField';

export type MedItemDefListFilters = {
  name: string;
  groupCode: string;
  groupName: string;
  activeStatus: MedikalActiveStatusValue;
};

export const EMPTY_ITEM_DEF_FILTERS: MedItemDefListFilters = {
  name: '',
  groupCode: '',
  groupName: '',
  activeStatus: 'all',
};

export const MED_ITEM_DEF_FILTER_FIELDS: MedikalFilterField[] = [
  { key: 'name', label: 'Ürün adı', placeholder: 'Tanım adı…' },
  { key: 'groupCode', label: 'Grup kodu', placeholder: 'Grup kodu…' },
  { key: 'groupName', label: 'Grup adı', placeholder: 'Grup adı…' },
];

export function countItemDefActiveFilters(f: MedItemDefListFilters): number {
  let n = 0;
  if (f.name.trim()) n++;
  if (f.groupCode.trim()) n++;
  if (f.groupName.trim()) n++;
  if ((f.activeStatus ?? 'all') !== 'all') n++;
  return n;
}
