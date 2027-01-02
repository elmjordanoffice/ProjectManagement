/**
 * The client's and vendor's side of the commitments (docs/commitments.md section 5): which of their side's commitments is
 * most urgent, which they own that are at risk, and how the commitments on their page wait on one another. The server
 * sends what they owe and what they are owed, and nothing else of ours (`betweenSides`, packages/domain).
 */
import type { Confidence, DayOff, YouAreOwed, YouOwe } from '@almodeer/domain';
import { comesFirstText, dueDays, dueInside, interpolate, waitsOnItText, type Locale, type Messages } from '@almodeer/i18n';
import { day } from '../plan/format';
import { dueDay } from '../today/due';

/** The contract's own day, where that is a day off and the row's the working day before it: only for whoever can read the clause that gives it. */
interface OwnDay {
  off?: DayOff;
}

/** What their side owes, as far as these rules read it. */
export interface OwesRow extends YouOwe, OwnDay {
  relation: 'owes';
  owners: { personId: string; name: string; confidence: Confidence | null }[];
  /** The people of their own side who wait on it. */
  waiting: { name: string }[];
  /** Someone outside their side waits on it: said as the project team, never who (E165). */
  teamWaits: boolean;
}
/** What is owed to them, as it was promised: never whose it is, nor that it is late. */
export interface OwedRow extends YouAreOwed, OwnDay {
  relation: 'owed';
  waiting: { name: string }[];
}
export type PartyRow = OwesRow | OwedRow;

/** What their side owes, of the rows on their page. */
export const oweRows = <T extends PartyRow>(rows: readonly T[]) => rows.filter((c): c is Extract<T, { relation: 'owes' }> => c.relation === 'owes');

/**
 * Held up by earlier work: it can't start, and its date has passed or a piece of their own side before it is late. It is
 * told as waiting, and nothing is asked of its owner: no check-in, no landing date and no mark.
 */
export function heldUp(c: PartyRow, today: string): boolean {
  return c.relation === 'owes' && !c.kept && !c.delivered && c.waitsToStart && ((c.due !== null && c.due < today) || c.heldUpBy.some((h) => h.daysLate > 0));
}

/**
 * The most urgent thing the person's side owes: what can start before what must wait, then what is
 * longest past its date, then what is due soonest, then what has no date. On the same date, the person's own commitment comes first, so
 * they can check in on it there and then. Nothing open means nothing urgent.
 */
export function mostUrgent<T extends PartyRow>(rows: readonly T[], myPersonId: string | null): Extract<T, { relation: 'owes' }> | null {
  const mine = (c: OwesRow) => (myPersonId && c.owners.some((o) => o.personId === myPersonId) ? 0 : 1);
  const waits = (c: OwesRow) => (c.waitsToStart ? 1 : 0);
  const sorted = oweRows(rows)
    .filter((c) => !c.kept && !c.delivered)
    .sort((a, b) => waits(a) - waits(b) || (a.due ?? '9999').localeCompare(b.due ?? '9999') || mine(a) - mine(b) || a.name.localeCompare(b.name));
  return sorted[0] ?? null;
}

/** A day in the lines of a row, with its month on the same line. */
const dayIn = (locale: Locale) => (on: string) => day(locale, on, 'short').replaceAll(' ', '\u00A0');

/**
 * A date on their page: "Due 7 Mar", both while the contract gives two, its own day where that is a day off, and "23 May, as
 * first agreed" for the one our saved plan holds. Not everybody here can read the contract, so nothing says that it is the contract's.
 */
export function partyDate(m: Messages, locale: Locale, c: { due: string; agreed: boolean; otherDue: string | null; off?: DayOff }): string {
  return interpolate(c.agreed ? m.commitments.dueAgreed : m.commitments.due, { date: dueDays(locale, dueDay(c), dayIn(locale)) });
}

/** What a commitment of the person's side that can't start yet waits for: "two deliveries from the project team", with their own side's pieces by name. */
export const waitsForPieces = (locale: Locale, c: Pick<OwesRow, 'heldUpBy' | 'needs'>): string => comesFirstText(locale, c.heldUpBy.map((h) => h.name), c.needs);

/** What is open on their side and can't start before the project team delivers: their side waits for that, also where none of it is promised to them by name. */
export const waitForTeam = <T extends PartyRow>(rows: readonly T[]) => oweRows(rows).filter((c) => !c.kept && !c.delivered && c.waitsToStart && c.needs > 0);

/**
 * Who waits on a row, as a sentence: "The project team waits on it.", with their own people by name and never ours (E165).
 * While it waits for the project team first, that the team waits on it too isn't said. Null when nobody waits.
 */
export function waitsOnItSentence(locale: Locale, c: PartyRow): string | null {
  const text = waitsOnItText(locale, c.waiting.map((w) => w.name), c.relation === 'owes' && c.teamWaits && !(c.waitsToStart && c.needs > 0));
  return text ? `${text}.` : null;
}

export interface LinkedRow {
  taskId: string;
  name: string;
  due: string | null;
  agreed: boolean;
  otherDue: string | null;
  off?: DayOff;
  /** Their own side's, past its date. */
  overdue: boolean;
  /** The day it was delivered, while it waits for their answer. */
  deliveredOn?: string;
  /** Their own side's piece that cannot start until something of the project team's is done: said, so what waits on it is not read as their doing. */
  waitsForTeam: boolean;
}

/** A linked piece in the lines under a row: theirs and overdue, waiting for the project team, or with its date and what it rests on. */
export function linkItem(m: Messages, locale: Locale, r: LinkedRow): string {
  const c = m.commitments;
  if (r.overdue) return interpolate(c.linkOverdue, { name: r.name });
  if (r.deliveredOn) return interpolate(c.linkDelivered, { name: r.name, date: day(locale, r.deliveredOn, 'short') });
  if (r.waitsForTeam) return interpolate(c.linkWaitsForTeam, { name: r.name });
  return r.due ? interpolate(r.agreed ? c.linkAgreed : c.linkDue, { name: r.name, date: dueInside(locale, dueDay({ ...r, due: r.due }), dayIn(locale)) }) : r.name;
}

export interface RowLinks {
  /** Their own side's unfinished pieces that what we owe them comes after. */
  after: LinkedRow[];
  /** Unfinished commitments on the page that come after this one of theirs. */
  next: LinkedRow[];
}

/**
 * For each commitment on the page, which of their own come before it and what comes after it, among the page's own
 * unfinished commitments. What comes before a piece of their own is said with it (`waitsForPieces`).
 */
export function linksBetween(rows: readonly PartyRow[], links: readonly { predecessorId: string; successorId: string }[]): Map<string, RowLinks> {
  const byId = new Map(rows.map((r) => [r.taskId, r]));
  const out = new Map<string, RowLinks>(rows.map((r) => [r.taskId, { after: [], next: [] }]));
  const view = (r: PartyRow): LinkedRow => ({
    taskId: r.taskId,
    name: r.name,
    due: r.due,
    agreed: r.agreed,
    otherDue: r.otherDue,
    ...(r.off ? { off: r.off } : {}),
    overdue: r.relation === 'owes' && r.overdue,
    ...(r.delivered?.on ? { deliveredOn: r.delivered.on } : {}),
    waitsForTeam: r.relation === 'owes' && r.waitsToStart && r.needs > 0,
  });
  for (const l of links) {
    const before = byId.get(l.predecessorId);
    const next = byId.get(l.successorId);
    if (!before || !next || before.taskId === next.taskId || before.relation !== 'owes' || before.kept) continue;
    if (next.relation === 'owed') out.get(next.taskId)!.after.push(view(before));
    if (!next.kept) out.get(before.taskId)!.next.push(view(next));
  }
  const order = (a: LinkedRow, b: LinkedRow) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.name.localeCompare(b.name);
  for (const v of out.values()) {
    v.after.sort(order);
    v.next.sort(order);
  }
  return out;
}
