/**
 * The client's and vendor's side of the commitments (docs/commitments.md section 5): which of their
 * side's commitments is most urgent, which they own that are at risk, and how the commitments on
 * their page wait on one another. Only commitments already on their page are ever named.
 */
import type { Confidence } from '@almodeer/domain';
import { interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { day, names } from '../plan/format';

/** The parts of a party commitment these rules read. */
export interface PartyRow {
  taskId: string;
  name: string;
  due: string | null;
  kept: boolean;
  overdue: boolean;
  relation: 'owes' | 'owed' | 'waits_on';
  owners: { personId: string; name: string; confidence: Confidence | null }[];
}

const LOW: readonly (Confidence | null)[] = ['at_risk', 'will_miss'];

/** One of the person's own open commitments that is past its date or that they said is at risk. */
export function ownAtRisk(c: PartyRow, myPersonId: string | null): boolean {
  if (c.relation !== 'owes' || c.kept || !myPersonId) return false;
  const mine = c.owners.find((o) => o.personId === myPersonId);
  return !!mine && (c.overdue || LOW.includes(mine.confidence));
}

/**
 * The most urgent thing the person's side owes: what is longest past its date, then what is due
 * soonest, then what has no date. On the same date, the person's own commitment comes first, so
 * they can check in on it there and then. Nothing open means nothing urgent.
 */
export function mostUrgent<T extends PartyRow>(rows: readonly T[], myPersonId: string | null): T | null {
  const open = rows.filter((c) => c.relation === 'owes' && !c.kept);
  const mine = (c: T) => (myPersonId && c.owners.some((o) => o.personId === myPersonId) ? 0 : 1);
  const sorted = [...open].sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || mine(a) - mine(b) || a.name.localeCompare(b.name));
  return sorted[0] ?? null;
}

/** Whole days from one ISO date to a later one. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/**
 * The guest's Next step, in words: "Client review of the design is 10 days past its date. Layla
 * Haddad waits on it." Days are calendar days, as a client counts them; who waits is named only
 * when someone does.
 */
export function urgentSentence(m: Messages, locale: Locale, c: PartyRow & { waiting: { name: string }[] }, today: string): string {
  const when =
    c.overdue && c.due
      ? pluralise(locale, m.overview.guestOverdue, daysBetween(c.due, today), { name: c.name })
      : c.due
        ? interpolate(m.overview.guestDue, { name: c.name, date: day(locale, c.due) })
        : interpolate(m.overview.guestNoDate, { name: c.name });
  if (c.waiting.length === 0) return when;
  return `${when} ${pluralise(locale, m.overview.guestWaits, c.waiting.length, { names: names(locale, c.waiting.map((w) => w.name)) })}`;
}

export interface LinkedRow {
  taskId: string;
  name: string;
  due: string | null;
  overdue: boolean;
  /** The commitment is the person's own side's. */
  yours: boolean;
}

export interface RowLinks {
  /** Unfinished commitments on the page that this one waits for. */
  waitsOn: LinkedRow[];
  /** Unfinished commitments on the page that wait for this one. */
  holdsUp: LinkedRow[];
}

/**
 * For each commitment on the page, what it waits on and what it holds up, among the page's own
 * unfinished commitments. Both sides of a delay show, so the client's late review and our late
 * design work read as one story rather than as unrelated rows.
 */
export function linksBetween(rows: readonly PartyRow[], links: readonly { predecessorId: string; successorId: string }[]): Map<string, RowLinks> {
  const byId = new Map(rows.map((r) => [r.taskId, r]));
  const out = new Map<string, RowLinks>(rows.map((r) => [r.taskId, { waitsOn: [], holdsUp: [] }]));
  const view = (r: PartyRow): LinkedRow => ({ taskId: r.taskId, name: r.name, due: r.due, overdue: r.overdue, yours: r.relation === 'owes' });
  for (const l of links) {
    const before = byId.get(l.predecessorId);
    const after = byId.get(l.successorId);
    if (!before || !after || before.taskId === after.taskId) continue;
    if (!before.kept) out.get(after.taskId)!.waitsOn.push(view(before));
    if (!after.kept) out.get(before.taskId)!.holdsUp.push(view(after));
  }
  const order = (a: LinkedRow, b: LinkedRow) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.name.localeCompare(b.name);
  for (const v of out.values()) {
    v.waitsOn.sort(order);
    v.holdsUp.sort(order);
  }
  return out;
}
