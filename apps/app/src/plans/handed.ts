/** What a charter hands over and when: its deliverables and its milestones are one list of days, since a delivery is often a milestone too. */
import { isIsoDate, type DayOff, type PlanMark, type PlanRef, type TableRow } from '@almodeer/domain';

export interface HandedRow {
  /** The entries of the plan it stands for. */
  ids: readonly string[];
  what: string;
  refs: readonly PlanRef[];
}

export interface DatedRow extends HandedRow {
  on: string;
  /** The contract's other day, while nobody has settled which. */
  or: string | null;
  /** How late it is, where the records say so. */
  late: number | null;
  /** The working day before it, where the day is off. */
  off: DayOff | null;
}

/** A day the contract counts, "45 days after the Start Date", and doesn't name. */
export interface CountedRow extends HandedRow {
  when: string;
}

export interface Handed {
  dated: DatedRow[];
  counted: CountedRow[];
  undated: HandedRow[];
}

/** "M4 Release for user acceptance testing" is the deliverable of that name. */
const nameOf = (what: string) => what.trim().replace(/^M\d+[\s:.–-]+/i, '').toLowerCase();

export function handedOver(deliverables: readonly TableRow[], milestones: readonly TableRow[], marks: readonly PlanMark[]): Handed {
  const by = new Map<string, HandedRow & { days: string[]; when: string; late: number | null; off: DayOff | null }>();
  const add = (row: TableRow, what: string, when: string) => {
    if (!what.trim() && !when.trim()) return;
    const has = by.get(nameOf(what));
    const said = marks.filter((m) => m.entryId === row.id);
    const two = said.find((m) => m.kind === 'two_dates');
    const late = said.find((m) => m.kind === 'late');
    const closed = said.find((m) => m.kind === 'day_off');
    const days = isIsoDate(when) ? [closed?.due ?? when, ...(two ? [two.due, two.other.date] : [])] : [];
    const refs = row.refs.filter((r) => !has?.refs.some((known) => known.id === r.id));
    by.set(nameOf(what), {
      ids: [...(has?.ids ?? []), row.id],
      what: has?.what ?? what.trim(),
      refs: [...(has?.refs ?? []), ...refs],
      days: [...new Set([...(has?.days ?? []), ...days])].sort(),
      when: has?.when || (days.length ? '' : when.trim()),
      late: has?.late ?? (late ? late.days : null),
      off: has?.off ?? (closed ? closed.off : null),
    });
  };
  for (const row of deliverables) add(row, row.cells.deliverable ?? '', row.cells.due ?? '');
  for (const row of milestones) add(row, row.cells.milestone ?? '', row.cells.date ?? '');
  const all = [...by.values()];
  const plain = ({ ids, what, refs }: HandedRow): HandedRow => ({ ids, what, refs });
  return {
    // Three days for one name are three records, and only the first and the last are its two.
    dated: all.filter((r) => r.days.length).map((r) => ({ ...plain(r), on: r.days[0]!, or: r.days.length > 1 ? r.days.at(-1)! : null, late: r.late, off: r.days.length > 1 ? null : r.off })).sort((a, b) => a.on.localeCompare(b.on)),
    counted: all.filter((r) => !r.days.length && r.when).map((r) => ({ ...plain(r), when: r.when })),
    undated: all.filter((r) => !r.days.length && !r.when).map(plain),
  };
}

export interface Share {
  id: string;
  percent: number;
  words: string;
}

const PERCENT = /^\s*(\d{1,3}(?:[.,]\d+)?)\s*[%٪]\s*$/;
const digits = (text: string) => text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) & 0xf)).replace(/٫/g, '.');

/** The payments that are shares of one fee, which a bar can show, and the rest as they are written. */
export function sharesOf(rows: readonly TableRow[]): { shares: Share[]; rest: TableRow[] } {
  const of = rows.map((row) => ({ row, percent: Number(PERCENT.exec(digits(row.cells.share ?? '').replace(/[\u200e\u200f]/g, ''))?.[1]?.replace(',', '.') ?? Number.NaN) }));
  const shares = of.filter(({ percent }) => percent > 0);
  const whole = shares.reduce((sum, { percent }) => sum + percent, 0);
  // Shares that don't make up the fee would draw a bar that says they do.
  if (shares.length < 2 || Math.abs(whole - 100) > 0.5) return { shares: [], rest: [...rows] };
  return { shares: shares.map(({ row, percent }) => ({ id: row.id, percent, words: row.cells.trigger ?? '' })), rest: of.filter(({ percent }) => !(percent > 0)).map(({ row }) => row) };
}
