import type { MedikalActiveStatusValue } from './medikalActiveStatusFilter';
import type { MedikalFilterField } from './medikalFilterField';

export type MedDoctorListFilters = {
  code: string;
  firstName: string;
  lastName: string;
  hospitalName: string;
  hospitalCode: string;
  activeStatus: MedikalActiveStatusValue;
};

export const EMPTY_DOCTOR_FILTERS: MedDoctorListFilters = {
  code: '',
  firstName: '',
  lastName: '',
  hospitalName: '',
  hospitalCode: '',
  activeStatus: 'all',
};

export const MED_DOCTOR_FILTER_FIELDS: MedikalFilterField[] = [
  { key: 'code', label: 'Kod', placeholder: 'Doktor kodu…' },
  { key: 'firstName', label: 'Ad', placeholder: 'Ad…' },
  { key: 'lastName', label: 'Soyad', placeholder: 'Soyad…' },
  { key: 'hospitalName', label: 'Hastane adı', placeholder: 'Hastane adı…' },
  { key: 'hospitalCode', label: 'Hastane kodu', placeholder: 'Hastane kodu…' },
];

export function countDoctorActiveFilters(f: MedDoctorListFilters): number {
  let n = 0;
  if (f.code.trim()) n++;
  if (f.firstName.trim()) n++;
  if (f.lastName.trim()) n++;
  if (f.hospitalName.trim()) n++;
  if (f.hospitalCode.trim()) n++;
  if ((f.activeStatus ?? 'all') !== 'all') n++;
  return n;
}
