/** Sunucu `Medical.MedHospitalType` ile uyumlu. */
export const HOSPITAL_TYPE_OPTIONS = [
  { value: 1 as const, label: 'Devlet' },
  { value: 2 as const, label: 'Üniversite' },
  { value: 3 as const, label: 'Özel' },
];

export function hospitalTypeLabel(type: number | null | undefined): string {
  const o = HOSPITAL_TYPE_OPTIONS.find((x) => x.value === type);
  return o?.label ?? '—';
}
