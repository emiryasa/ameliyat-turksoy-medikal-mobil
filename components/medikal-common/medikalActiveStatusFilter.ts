import type { MedikalFilterChipGroup } from './medikalFilterField';

export type MedikalActiveStatusValue = 'all' | 'active' | 'inactive';

export const MED_ACTIVE_STATUS_CHIP_GROUP: MedikalFilterChipGroup = {
  key: 'activeStatus',
  label: 'Kayıt durumu',
  options: [
    { value: 'all', label: 'Tümü' },
    { value: 'active', label: 'Aktif' },
    { value: 'inactive', label: 'Pasif' },
  ],
};
