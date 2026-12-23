/**
 * The client's and vendor's side of the commitments (docs/commitments.md section 5): which of their
 * side's commitments is most urgent, which they own that are at risk, and how the commitments on
 * their page wait on one another. Only commitments already on their page are ever named.
 */
import type { Confidence, PartyDelivery } from '@almodeer/domain';
import { contractDateText, dueDayText, interpolate, piecesText, pluralise, waitsOnItText, type Locale, type Messages } from '@almodeer/i18n';
import { day } from '../plan/format';

/** The parts of a party commitment these rules read. */
export interface PartyRow {
  taskId: string;
  name: string;
  due: string | null;
  /** The date is the one first agreed in our plan, not the contract's. */
  agreed: boolean;
  /** The contract's second date while neither is settled. */
  otherDue: string | null;
  kept: boolean;
  /** The day it was done; null while it is open and when no day is recorded. */
  doneOn: string | null;
  /** Delivered and waiting for an answer (E168): never late, and nothing more is asked of whoever delivered it. */
  delivered?: PartyDelivery;
  /** Past its date and not done; their own side's work only once it can start. */
  overdue: boolean;
  /** Earlier work must be done first (`partyWaitOf`, packages/domain). */
  waitsToStart: boolean;
  /** What it waits for among the page's own rows, with how many calendar days late each is. */
  heldUpBy: { taskId: string; name: string; daysLate: number }[];
  /** Late work that is not on their page stands before it: said as the project team, never which or how much. */
  forProjectTeam: boolean;
  /** The people of their own side who wait on it. */
  waiting: { name: string }[];
  /** Someone outside their side waits on it: said as the project team, never who (E165). */
  teamWaits: boolean;
  relation: 'owes' | 'owed' | 'waits_on';
  owners: { personId: string; name: string; confidence: Confidence | null }[];
}

const LOW: readonly (Confidence | null)[] = ['at_risk', 'will_miss'];

/**
 * Held up by earlier work: it cannot start, and its date has passed or something before it is late. It
 * is told as waiting, and nothing is asked of its owner: no check-in, no landing date and no mark.
 */
export function heldUp(c: PartyRow, today: string): boolean {
  return !c.kept && !c.delivered && c.waitsToStart && ((c.due !== null && c.due < today) || c.forProjectTeam || c.heldUpBy.some((h) => h.daysLate > 0));
}

/** One of the person's own open commitments that is past its date or that they said is at risk, and that can move. */
export function ownAtRisk(c: PartyRow, myPersonId: string | null, today: string): boolean {
  if (c.relation !== 'owes' || c.kept || c.delivered || !myPersonId || heldUp(c, today)) return false;
  const mine = c.owners.find((o) => o.personId === myPersonId);
  return !!mine && (c.overdue || LOW.includes(mine.confidence));
}

/**
 * The most urgent thing the person's side owes: what can start before what must wait, then what is
 * longest past its date, then what is due soonest, then what has no date. On the same date, the person's own commitment comes first, so
 * they can check in on it there and then. Nothing open means nothing urgent.
 */
export function mostUrgent<T extends PartyRow>(rows: readonly T[], myPersonId: string | null): T | null {
  const open = rows.filter((c) => c.relation === 'owes' && !c.kept && !c.delivered);
  const mine = (c: T) => (myPersonId && c.owners.some((o) => o.personId === myPersonId) ? 0 : 1);
  const waits = (c: T) => (c.waitsToStart ? 1 : 0);
  const sorted = [...open].sort((a, b) => waits(a) - waits(b) || (a.due ?? '9999').localeCompare(b.due ?? '9999') || mine(a) - mine(b) || a.name.localeCompare(b.name));
  return sorted[0] ?? null;
}

/** A date on their page, by what it rests on: "Due 7 Mar" for the contract's, both while it gives two, and "23 May, as first agreed" for the one our saved plan holds. */
export function partyDate(m: Messages, locale: Locale, c: { due: string; agreed: boolean; otherDue: string | null }): string {
  if (c.otherDue) return contractDateText(locale, { due: c.due, other: { date: c.otherDue } }, { length: 'short', start: true });
  return interpolate(c.agreed ? m.commitments.dueAgreed : m.commitments.due, { date: day(locale, c.due, 'short') });
}

/** Whole days from one ISO date to a later one. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/**
 * What a held-up commitment of the person's side waits for: "Client review of the design waits for two
 * pieces from the project team: UX design and clickable prototype and Write the solution design document.
 * Nothing is needed from you yet." Only pieces already on their page are named (`rows` are the page's);
 * anything else before it is the project team. While a piece of their own side is among them, the last
 * sentence is left out, since that piece may be theirs to do.
 */
export function waitingSentence(m: Messages, locale: Locale, c: PartyRow, rows: readonly PartyRow[]): string {
  const o = m.overview;
  const names = c.heldUpBy.map((h) => h.name);
  const ours = c.heldUpBy.some((h) => rows.find((r) => r.taskId === h.taskId)?.relation === 'owes');
  const words = { name: c.name, pieces: piecesText(locale, names, c.forProjectTeam) };
  const waits =
    ours || c.forProjectTeam
      ? interpolate(o.guestWaitsFor, words)
      : names.length === 1
        ? interpolate(o.guestWaitsForOne, words)
        : names.length === 2
          ? interpolate(o.guestWaitsForTwo, words)
          : pluralise(locale, o.guestWaitsForMany, names.length, words);
  return ours ? waits : `${waits} ${o.guestNothingYet}`;
}

/** Who waits on a row, as a sentence: "The project team waits on it.", with their own people by name and never ours (E165). Null when nobody waits. */
export function waitsOnItSentence(locale: Locale, c: Pick<PartyRow, 'waiting' | 'teamWaits'>): string | null {
  const text = waitsOnItText(locale, c.waiting.map((w) => w.name), c.teamWaits);
  return text ? `${text}.` : null;
}

/**
 * The guest's Next step, in words: "Client review of the design is 10 days past its date. The project
 * team waits on it." Days are calendar days, as a client counts them; who waits is said only when
 * someone does. Work of theirs that is held up says what it waits for instead.
 */
export function urgentSentence(m: Messages, locale: Locale, c: PartyRow, today: string, rows: readonly PartyRow[] = []): string {
  if (heldUp(c, today)) return waitingSentence(m, locale, c, rows);
  const when =
    c.overdue && c.due
      ? pluralise(locale, m.overview.guestOverdue, daysBetween(c.due, today), { name: c.name })
      : c.due
        ? interpolate(c.agreed ? m.overview.guestAgreed : m.overview.guestDue, { name: c.name, date: dueDayText(locale, c.due, c.otherDue, 'medium') })
        : interpolate(m.overview.guestNoDate, { name: c.name });
  return [when, waitsOnItSentence(locale, c)].filter(Boolean).join(' ');
}

export interface LinkedRow {
  taskId: string;
  name: string;
  due: string | null;
  agreed: boolean;
  otherDue: string | null;
  overdue: boolean;
  /** The day it was delivered, while it waits for their answer. */
  deliveredOn?: string;
  /** The commitment is the person's own side's. */
  yours: boolean;
  /** Their own side's piece that cannot start until something of the project team's is done: said, so what waits on it is not read as their doing. */
  waitsForTeam: boolean;
}

/** A linked piece in the lines under a row: overdue, waiting for the project team, or with its date and what it rests on. */
export function linkItem(m: Messages, locale: Locale, r: LinkedRow): string {
  const c = m.commitments;
  if (r.overdue) return interpolate(c.linkOverdue, { name: r.name });
  if (r.deliveredOn) return interpolate(c.linkDelivered, { name: r.name, date: day(locale, r.deliveredOn, 'short') });
  if (r.waitsForTeam) return interpolate(c.linkWaitsForTeam, { name: r.name });
  return r.due ? interpolate(r.agreed ? c.linkAgreed : c.linkDue, { name: r.name, date: dueDayText(locale, r.due, r.otherDue, 'short') }) : r.name;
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
  const waitsForTeam = (r: PartyRow) => r.relation === 'owes' && !r.kept && r.waitsToStart && (r.forProjectTeam || r.heldUpBy.some((h) => byId.get(h.taskId)?.relation !== 'owes'));
  const view = (r: PartyRow): LinkedRow => ({
    taskId: r.taskId, name: r.name, due: r.due, agreed: r.agreed, otherDue: r.otherDue, overdue: r.overdue, ...(r.delivered?.on ? { deliveredOn: r.delivered.on } : {}), yours: r.relation === 'owes', waitsForTeam: waitsForTeam(r),
  });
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

/**
 * What a commitment waits on that its own waiting sentence has not named: the sentence names the late
 * pieces that hold it up, and a piece on the page that comes before it without being late is said here.
 */
export function waitsOnBesides(c: PartyRow, links: RowLinks, today: string): LinkedRow[] {
  if (c.relation !== 'owes' || !heldUp(c, today)) return links.waitsOn;
  const named = new Set(c.heldUpBy.map((h) => h.taskId));
  return links.waitsOn.filter((r) => !named.has(r.taskId));
}
