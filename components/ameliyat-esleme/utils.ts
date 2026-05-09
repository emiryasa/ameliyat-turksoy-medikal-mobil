import { format, parse } from 'date-fns';

import type { EslemeFilters } from './types';
import { STATUS_BY_LABEL } from './constants';

export function formatIsoDateInputLocal(d: Date) {
  return format(d, 'yyyy-MM-dd');
}

export function parseIsoDateInputLocal(raw: string): Date | null {
  const s = raw.trim();
  if (!s) return null;
  const parsed = parse(s, 'yyyy-MM-dd', new Date());
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function escapeCSharp(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function buildContains(field: string, needle: string): string {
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

export function toIsoStart(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).toISOString();
}

export function toIsoEnd(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).toISOString();
}

export function buildEslemeApiFilters(
  f: EslemeFilters
): Array<{ Property: string; Operator: 'dynamic'; Value: string }> {
  const conditions: string[] = [];

  const patient = f.patientName.trim();
  if (patient) {
    const parts = patient.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      conditions.push(buildContains('x?.PatientFirstName', parts[0]));
      conditions.push(buildContains('x?.PatientLastName', parts.slice(1).join(' ')));
    } else {
      const exprFirst = buildContains('x?.PatientFirstName', parts[0]);
      const exprLast = buildContains('x?.PatientLastName', parts[0]);
      conditions.push(`(${exprFirst} || ${exprLast})`);
    }
  }

  const hospital = f.hospitalName.trim();
  if (hospital) conditions.push(buildContains('x?.Hospital?.Name', hospital));

  const docNo = f.docNo.trim();
  if (docNo) conditions.push(buildContains('x?.DocNo', docNo));

  if (f.status !== 'Tümü') {
    const sc = STATUS_BY_LABEL[f.status];
    if (typeof sc === 'number') conditions.push(`x.Status == ${sc}`);
  }

  if (f.startDateFrom) {
    conditions.push(`(x.StartDate != null && x.StartDate >= DateTime.Parse("${escapeCSharp(toIsoStart(f.startDateFrom))}"))`);
  }
  if (f.endDateTo) {
    conditions.push(`(x.EndDate != null && x.EndDate <= DateTime.Parse("${escapeCSharp(toIsoEnd(f.endDateTo))}"))`);
  }
  if (f.planDateFrom) {
    conditions.push(`(x.PlanDate != null && x.PlanDate >= DateTime.Parse("${escapeCSharp(toIsoStart(f.planDateFrom))}"))`);
  }
  if (f.planDateTo) {
    conditions.push(`(x.PlanDate != null && x.PlanDate <= DateTime.Parse("${escapeCSharp(toIsoEnd(f.planDateTo))}"))`);
  }
  if (f.preOpNotes.trim()) {
    conditions.push(buildContains('x?.PreOpNotes', f.preOpNotes.trim()));
  }

  if (!conditions.length) return [];
  return [{ Property: 'x', Operator: 'dynamic', Value: conditions.map((c) => `(${c})`).join(' && ') }];
}
