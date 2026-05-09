/** Sunucu `Title` alanı ile uyumlu. */
export const DOCTOR_TITLE_OPTIONS = [
  { value: 1 as const, label: 'Uzman' },
  { value: 2 as const, label: 'Doçent' },
  { value: 3 as const, label: 'Profesör' },
];

export function doctorTitleLabel(title: number | null | undefined): string {
  const o = DOCTOR_TITLE_OPTIONS.find((x) => x.value === title);
  return o?.label ?? '—';
}
