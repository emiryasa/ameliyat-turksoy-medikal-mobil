import type { MedikalActiveStatusValue } from './medikalActiveStatusFilter';
import type { MedikalFilterField } from './medikalFilterField';

export type MedHospitalListFilters = {
  code: string;
  name: string;
  shortName: string;
  city: string;
  district: string;
  firmName: string;
  zoneName: string;
  activeStatus: MedikalActiveStatusValue;
};

export const EMPTY_HOSPITAL_FILTERS: MedHospitalListFilters = {
  code: '',
  name: '',
  shortName: '',
  city: '',
  district: '',
  firmName: '',
  zoneName: '',
  activeStatus: 'all',
};

export const MED_HOSPITAL_FILTER_FIELDS: MedikalFilterField[] = [
  { key: 'code', label: 'Kod', placeholder: 'Hastane kodu…' },
  { key: 'name', label: 'Ad', placeholder: 'Tam ad…' },
  { key: 'shortName', label: 'Kısa ad', placeholder: 'Kısa ad…' },
  { key: 'city', label: 'Şehir', placeholder: 'Şehir…' },
  { key: 'district', label: 'İlçe', placeholder: 'İlçe…' },
  { key: 'firmName', label: 'Firma', placeholder: 'Firma adı…' },
  { key: 'zoneName', label: 'Bölge', placeholder: 'Hastane bölgesi…' },
];

export function countHospitalActiveFilters(f: MedHospitalListFilters): number {
  let n = 0;
  if (f.code.trim()) n++;
  if (f.name.trim()) n++;
  if (f.shortName.trim()) n++;
  if (f.city.trim()) n++;
  if (f.district.trim()) n++;
  if (f.firmName.trim()) n++;
  if (f.zoneName.trim()) n++;
  if ((f.activeStatus ?? 'all') !== 'all') n++;
  return n;
}
