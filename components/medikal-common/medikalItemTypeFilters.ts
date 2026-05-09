import type { MedikalFilterField } from './medikalFilterField';

export type MedItemTypeListFilters = {
  code: string;
  name: string;
  groupCode: string;
  groupName: string;
  brandCode: string;
  brandName: string;
};

export const EMPTY_ITEM_TYPE_FILTERS: MedItemTypeListFilters = {
  code: '',
  name: '',
  groupCode: '',
  groupName: '',
  brandCode: '',
  brandName: '',
};

export const MED_ITEM_TYPE_FILTER_FIELDS: MedikalFilterField[] = [
  { key: 'code', label: 'Tip kodu', placeholder: 'Ürün tipi kodu…' },
  { key: 'name', label: 'Tip adı', placeholder: 'Ürün tipi adı…' },
  { key: 'groupCode', label: 'Grup kodu', placeholder: 'Grup kodu…' },
  { key: 'groupName', label: 'Grup adı', placeholder: 'Grup adı…' },
  { key: 'brandCode', label: 'Marka kodu', placeholder: 'Marka kodu…' },
  { key: 'brandName', label: 'Marka adı', placeholder: 'Marka adı…' },
];

export function countItemTypeActiveFilters(f: MedItemTypeListFilters): number {
  let n = 0;
  if (f.code.trim()) n++;
  if (f.name.trim()) n++;
  if (f.groupCode.trim()) n++;
  if (f.groupName.trim()) n++;
  if (f.brandCode.trim()) n++;
  if (f.brandName.trim()) n++;
  return n;
}
