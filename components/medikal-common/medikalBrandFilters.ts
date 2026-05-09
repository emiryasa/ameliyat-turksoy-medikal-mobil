import type { MedikalFilterField } from './medikalFilterField';

export type BrandListFilters = {
  code: string;
  name: string;
};

export const EMPTY_BRAND_FILTERS: BrandListFilters = {
  code: '',
  name: '',
};

export const MED_BRAND_FILTER_FIELDS: MedikalFilterField[] = [
  { key: 'code', label: 'Kod', placeholder: 'Marka kodu…' },
  { key: 'name', label: 'Ad', placeholder: 'Marka adı…' },
];

export function countBrandActiveFilters(f: BrandListFilters): number {
  let n = 0;
  if (f.code.trim()) n++;
  if (f.name.trim()) n++;
  return n;
}
