import type { MedikalFilterField } from './medikalFilterField';

export type EmployeeListFilters = {
  code: string;
  userName: string;
  firstName: string;
  lastName: string;
  userEmail: string;
};

export const EMPTY_EMPLOYEE_FILTERS: EmployeeListFilters = {
  code: '',
  userName: '',
  firstName: '',
  lastName: '',
  userEmail: '',
};

export const MED_EMPLOYEE_FILTER_FIELDS: MedikalFilterField[] = [
  { key: 'code', label: 'Kod', placeholder: 'Personel kodu…' },
  { key: 'userName', label: 'Kullanıcı adı', placeholder: 'Kullanıcı adı…' },
  { key: 'firstName', label: 'Ad', placeholder: 'Ad…' },
  { key: 'lastName', label: 'Soyad', placeholder: 'Soyad…' },
  { key: 'userEmail', label: 'E-posta', placeholder: 'E-posta…' },
];

export function countEmployeeActiveFilters(f: EmployeeListFilters): number {
  let n = 0;
  if (f.code.trim()) n++;
  if (f.userName.trim()) n++;
  if (f.firstName.trim()) n++;
  if (f.lastName.trim()) n++;
  if (f.userEmail.trim()) n++;
  return n;
}
