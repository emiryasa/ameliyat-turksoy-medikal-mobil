import { format, parse } from 'date-fns';
import { tr } from 'date-fns/locale';

import type { Filters, SearchItem, SelectedRef } from './types';

export function formatTrShortDate(d: Date | null | undefined) {
  if (!d) return '';
  return format(d, 'd MMM yyyy', { locale: tr });
}

export function formatIsoDateInput(d: Date) {
  return format(d, 'yyyy-MM-dd');
}

export function parseIsoDateInput(raw: string): Date | null {
  const s = raw.trim();
  if (!s) return null;
  const parsed = parse(s, 'yyyy-MM-dd', new Date());
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatServerDateTime(d: Date) {
  return format(d, "yyyy-MM-dd'T'HH:mm:ssXXX");
}

export function pad2(n: number) {
  return String(n).padStart(2, '0');
}

export function formatTimeHHmm(d: Date | null | undefined) {
  if (!d) return '';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function mergeDatePart(prev: Date | null, date: Date) {
  const base = prev ?? new Date();
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), base.getHours(), base.getMinutes(), 0, 0);
}

export function mergeTimePart(prev: Date | null, time: Date) {
  const base = prev ?? new Date();
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), time.getHours(), time.getMinutes(), 0, 0);
}

export function badgePalette(statusCode: number | null | undefined): { bg: string; border: string; text: string } {
  switch (statusCode) {
    case 10: return { bg: '#ECFDF5', border: '#A7F3D0', text: '#047857' };
    case 20: return { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8' };
    case 30: return { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' };
    case 40: return { bg: '#F5F3FF', border: '#DDD6FE', text: '#6D28D9' };
    case 50: return { bg: '#F0FDF4', border: '#BBF7D0', text: '#15803D' };
    case 101: return { bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C' };
    default: return { bg: '#EEF2FF', border: '#C7D2FE', text: '#1F2F55' };
  }
}

export function resolveItemName(it: SearchItem): string {
  if (it.Name?.trim()) return it.Name.trim();
  if (it.FullName?.trim()) return it.FullName.trim();
  const first = (it.DoctorFirstName ?? it.EmployeeFirstName ?? it.FirstName ?? '') as string;
  const last  = (it.DoctorLastName  ?? it.EmployeeLastName  ?? it.LastName  ?? '') as string;
  const composed = `${first} ${last}`.trim();
  if (composed) return composed;
  if (it.SearchString?.trim()) return it.SearchString.trim();
  return `#${it.Id}`;
}

export function statusCodeOf(s: Filters['status'], byLabel: Record<string, number>): number | null {
  if (s === 'Tümü') return null;
  const code = byLabel[s];
  return Number.isFinite(code) ? code : null;
}

export function toIsoStartOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).toISOString();
}

export function toIsoEndOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).toISOString();
}

export function escapeCSharpStringLiteral(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function buildContainsExpr(fieldNullConditional: string, rawNeedle: string) {
  const needle = escapeCSharpStringLiteral(rawNeedle.trim().toLowerCase().replace(/ı/g, 'i').replace(/İ/g, 'i'));
  // Strip null-conditional operators to get a direct field path (e.g. x?.Hospital?.Name -> x.Hospital.Name)
  const fieldPath = fieldNullConditional.replace(/\?\./g, '.');
  const parts = fieldPath.split('.');
  const nullChecks: string[] = [];
  let current = parts[0];
  for (let i = 1; i < parts.length; i++) {
    current = `${current}.${parts[i]}`;
    nullChecks.push(`${current} != null`);
  }
  const checks = nullChecks.join(' && ');
  return `(${checks} && ${fieldPath}.ToLower().Replace("ı", "i").Replace("İ", "i").Contains("${needle}"))`;
}

export function buildApiFilters(
  f: Filters,
  statusCodeByLabel: Record<string, number>
): Array<{ Property: string; Operator: 'dynamic'; Value: string }> {
  const conditions: string[] = [];
  const patient = f.patientName.trim();
  const docNo = f.docNo.trim();
  const hospital = f.hospitalName.trim();
  const sc = statusCodeOf(f.status, statusCodeByLabel);

  if (patient) {
    const parts = patient.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      conditions.push(buildContainsExpr('x?.PatientFirstName', parts[0]));
      conditions.push(buildContainsExpr('x?.PatientLastName', parts.slice(1).join(' ')));
    } else {
      const exprFirst = buildContainsExpr('x?.PatientFirstName', parts[0]);
      const exprLast = buildContainsExpr('x?.PatientLastName', parts[0]);
      conditions.push(`(${exprFirst} || ${exprLast})`);
    }
  }
  if (hospital) {
    conditions.push(buildContainsExpr('x?.Hospital?.Name', hospital));
  }
  if (docNo) {
    conditions.push(buildContainsExpr('x?.DocNo', docNo));
  }
  if (sc != null) {
    conditions.push(`x.Status == ${sc}`);
  }
  if (f.startDateFrom) {
    conditions.push(`(x.StartDate != null && x.StartDate >= DateTime.Parse("${escapeCSharpStringLiteral(toIsoStartOfDay(f.startDateFrom))}"))`);
  }
  if (f.endDateTo) {
    conditions.push(`(x.EndDate != null && x.EndDate <= DateTime.Parse("${escapeCSharpStringLiteral(toIsoEndOfDay(f.endDateTo))}"))`);
  }
  if (f.planDateFrom) {
    conditions.push(`(x.PlanDate != null && x.PlanDate >= DateTime.Parse("${escapeCSharpStringLiteral(toIsoStartOfDay(f.planDateFrom))}"))`);
  }
  if (f.planDateTo) {
    conditions.push(`(x.PlanDate != null && x.PlanDate <= DateTime.Parse("${escapeCSharpStringLiteral(toIsoEndOfDay(f.planDateTo))}"))`);
  }
  if (f.preOpNotes.trim()) {
    conditions.push(buildContainsExpr('x?.PreOpNotes', f.preOpNotes.trim()));
  }

  if (!conditions.length) return [];
  return [{ Property: 'x', Operator: 'dynamic', Value: conditions.map((c) => `(${c})`).join(' && ') }];
}

export function addUnique(list: SelectedRef[], next: SelectedRef): SelectedRef[] {
  if (list.some((x) => x.id === next.id)) return list;
  return [...list, next];
}

export function removeById(list: SelectedRef[], id: number): SelectedRef[] {
  return list.filter((x) => x.id !== id);
}
