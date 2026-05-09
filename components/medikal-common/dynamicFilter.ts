/** Sunucu dynamic filter ifadeleri — MedHospital / MedZone / MedDoctor listeleri. */

export function escapeCSharp(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function buildContains(field: string, needle: string): string {
  const n = escapeCSharp(needle.trim().toLowerCase().replace(/ı/g, 'i').replace(/İ/g, 'i'));
  const fieldPath = field.replace(/\?\./g, '.');
  const parts = fieldPath.split('.');
  const checks: string[] = [];
  let cur = parts[0];
  for (let i = 1; i < parts.length; i++) {
    cur = `${cur}.${parts[i]}`;
    checks.push(`${cur} != null`);
  }
  const allChecks = checks.join(' && ');
  return `(${allChecks} && ${fieldPath}.ToLower().Replace("ı", "i").Replace("İ", "i").Contains("${n}"))`;
}

export type MedikalDynamicFilterRow = {
  Property: string;
  Operator: 'dynamic';
  Value: string;
};

/** Tek Property: x satırında, tüm koşulları AND ile birleştirir. */
export function buildAndDynamicFilter(clauses: string[]): MedikalDynamicFilterRow[] {
  if (clauses.length === 0) return [];
  return [{ Property: 'x', Operator: 'dynamic', Value: `(${clauses.join(' && ')})` }];
}

/** IsActive alanı için eşitlik (MedHospital / MedDoctor / MedItemGroup vb.). */
export function buildIsActiveClause(wantActive: boolean): string {
  return `(x.IsActive == ${wantActive ? 'true' : 'false'})`;
}
