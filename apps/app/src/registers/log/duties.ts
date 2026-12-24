import type { DatesView } from '../../living/data';

type Row = DatesView['groups'][keyof DatesView['groups']][number];
export interface Duty {
  key: string;
  label: string;
  on: string | null;
  mark: 'done' | 'not_needed' | 'late' | null;
}

/** What the client and other parties owe by the contract, each once with its next date, in date order. A day gone past with no mark is late. */
export function contractDuties(rows: readonly Row[], today: string): Duty[] {
  const out: Duty[] = [];
  for (const row of rows) {
    if ((row.owedBy !== 'client' && row.owedBy !== 'other') || out.some((d) => d.label === row.label)) continue;
    const on = row.occurrence?.on ?? null;
    out.push({ key: row.rule?.id ?? row.fact?.id ?? row.label, label: row.label, on, mark: row.occurrence?.mark?.status ?? (on && on < today ? 'late' : null) });
  }
  return out.sort((a, b) => (a.on ?? '9999').localeCompare(b.on ?? '9999'));
}
