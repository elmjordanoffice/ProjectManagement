/**
 * What is due, late, at risk, waiting, held up and stuck: the one set of rules for a task and for the
 * commitment it is (docs/architecture.md section 3.19). The plan's snapshot
 * (apps/server/src/plan/snapshot.ts) and `buildCommitments` both read them here, so a piece of work is
 * never late on one page and on time on another. Their words are packages/i18n/src/troubleWords.ts.
 *
 * The schedule engine keeps its own reading of progress against the plan (`Progress` in
 * packages/schedule), which it measures by planned dates alone. No page calls a task late by it.
 */
import type { RiskReason } from './commitments';
import { countedDeadline, deadlinesOf } from './deadlines';
import { calendarDaysBetween } from './workCalendar';

export type WorkStatus = 'not_started' | 'in_progress' | 'done';

/** Where a due date comes from: the contract's deadline, the saved baseline, or the plan's own finish. */
export type DueSource = 'deadline' | 'baseline' | 'plan';

/**
 * When a piece of work is due: the contract's deadline, the earlier of the two while it gives two, else its
 * finish in the saved baseline, else its planned finish. An item of continuous flow in progress with no
 * deadline has no due date, so it is never late (docs/plan-and-tasks.md; docs/delivery-and-agile.md section 14.1).
 */
export function dueOf(t: { deadline: string | null; altDeadline?: string | null; baselineFinish: string | null; finish: string; inProgressSince?: string | null }): { due: string; dueSource: DueSource } | { due: null; dueSource: null } {
  const deadline = countedDeadline(t);
  if (deadline) return { due: deadline, dueSource: 'deadline' };
  if (t.inProgressSince) return { due: null, dueSource: null };
  if (t.baselineFinish) return { due: t.baselineFinish, dueSource: 'baseline' };
  return { due: t.finish, dueSource: 'plan' };
}

/** The dates a piece of work is due by, the earlier first: `dueOf`'s, and the contract's second one while it gives two. None with no due date. */
export function dueDatesOf(t: Parameters<typeof dueOf>[0]): string[] {
  const { due, dueSource } = dueOf(t);
  if (due === null) return [];
  return dueSource === 'deadline' ? deadlinesOf({ deadline: t.deadline, altDeadline: t.altDeadline ? { date: t.altDeadline, source: null } : null }).map((d) => d.date) : [due];
}

/**
 * Delivered and waiting (E168): its delivery is recorded and stands, and it is not done yet, because the party it
 * is owed to has not accepted it, or, owed to nobody, because nobody has marked it done. It is not late, whatever
 * today is, and nothing is asked of its owner; it is not done either, so what comes after it still waits.
 *
 * `deliveredOn`, wherever these rules take it, is the day of a delivery that stands, as the database's
 * `app.delivered_milestones` gives it (migration 0127); one its party sent back has none, and is late again from
 * its due date. A caller that reads no deliveries leaves it out.
 */
export const isDelivered = (t: { status: WorkStatus; deliveredOn?: string | null }): boolean => t.status !== 'done' && !!t.deliveredOn;

/**
 * Whom a delivery waits for: the client, another party outside the team, or nobody, when it is owed to none of them
 * and only waits to be marked done.
 */
export type DeliveredTo = 'client' | 'party' | null;

/**
 * A delivery that waits, as a page says it: its day, and how many calendar days after its due date that was, which
 * is how late the milestone was and no longer grows; 0 by its date. Null with no due date, and between the two
 * dates of a contract that gives two, where nobody can say. `to` is left out where the reader is not told.
 */
export interface Delivered {
  on: string;
  daysAfter: number | null;
  to?: DeliveredTo;
}

/** The delivery of a milestone that waits, or null for one that is done or not delivered. `dates` are its due dates, the earlier first. */
export function deliveredOf(t: { status: WorkStatus; deliveredOn?: string | null; deliveredTo?: DeliveredTo; dates: readonly string[] }): Delivered | null {
  if (!isDelivered(t)) return null;
  const on = t.deliveredOn!;
  const to = t.deliveredTo === undefined ? {} : { to: t.deliveredTo };
  const [first] = t.dates;
  if (first === undefined) return { on, daysAfter: null, ...to };
  if (on <= first) return { on, daysAfter: 0, ...to };
  return { on, daysAfter: on > t.dates.at(-1)! ? calendarDaysBetween(first, on) : null, ...to };
}

/** Late: not done and not delivered, and its due date is before today. Due today is not late yet. */
export const isLate = (t: { status: WorkStatus; due: string | null; deliveredOn?: string | null }, today: string): boolean => t.status !== 'done' && !isDelivered(t) && t.due !== null && t.due < today;

/** How late, in calendar days from the due date to today; 0 when it is not late. */
export const daysLate = (t: { status: WorkStatus; due: string | null; deliveredOn?: string | null }, today: string): number => (isLate(t, today) ? calendarDaysBetween(t.due!, today) : 0);

/**
 * How a contract date stands: `ahead` of today with its work open; `missed`, past with its work not done;
 * `kept`, done by its date; `met_late`, done after it; or `unknown`, done on no recorded day, or between the
 * two dates of a contract that gives two. Work delivered and waiting met its date, or did not, on the day it was
 * delivered: it is never missed. `dates` are its dates, the earlier first (`contractDatesOf`).
 */
export type ContractDateState = 'ahead' | 'missed' | 'kept' | 'met_late' | 'unknown';
export function contractDateState(t: { done: boolean; doneOn: string | null; deliveredOn?: string | null; dates: readonly string[] }, today: string): ContractDateState {
  const first = t.dates[0]!;
  const last = t.dates.at(-1)!;
  if (!t.done && !t.deliveredOn) return first < today ? 'missed' : 'ahead';
  const met = t.done ? t.doneOn : t.deliveredOn!;
  if (met === null) return 'unknown';
  if (met <= first) return 'kept';
  return met > last ? 'met_late' : 'unknown';
}

/** A link by which an earlier piece keeps a later one from starting, or does not. */
export interface WaitLink {
  predecessorId: string;
  type: 'FS' | 'SS' | 'FF' | 'SF';
}

/**
 * The earlier pieces that still keep a piece from starting, among the links into it: one before it by a
 * finish-to-start link that is not done, or by a start-to-start link that has not started. A
 * finish-to-finish or start-to-finish link limits the end, not the start, so it never holds a piece
 * back. `statusOf` gives nothing for a piece that is not there. The database answers the same for a guest
 * (`app.my_party_links`, migration 0118).
 */
export function waitingOnOf(links: readonly WaitLink[], statusOf: (id: string) => WorkStatus | undefined): string[] {
  return links
    .filter((l) => {
      const before = statusOf(l.predecessorId);
      if (l.type === 'FS') return before !== undefined && before !== 'done';
      if (l.type === 'SS') return before === 'not_started';
      return false;
    })
    .map((l) => l.predecessorId);
}

/** Waiting: not started, and something before it still keeps it from starting, whether or not that piece has an owner. What has been delivered waits for nothing before it. */
export const isWaiting = (t: { status: WorkStatus; deliveredOn?: string | null; waitingOn: readonly string[] }): boolean => t.status === 'not_started' && !isDelivered(t) && t.waitingOn.length > 0;

/** What the rules read of a piece of work: the plan's row, or an item of continuous flow. */
export interface TroubleTask {
  id: string;
  status: WorkStatus;
  finish: string;
  deadline: string | null;
  /** The contract's second date for it, while the contract gives two and neither is settled. */
  altDeadline?: string | null;
  /** Its finish in the saved baseline, if there is one. */
  baselineFinish: string | null;
  inProgressSince?: string | null;
  /** The engine's reading of its progress against the plan's dates. */
  progress: 'not_started' | 'on_track' | 'behind' | 'late' | 'done';
  /** The pieces that still keep it from starting (`waitingOnOf`), in the plan's order. */
  waitingOn: readonly string[];
  /** The day of its delivery that stands, for a milestone (`isDelivered`), and whom it waits for. */
  deliveredOn?: string | null;
  deliveredTo?: DeliveredTo;
}

/** What the dates and links say of one piece of work. Nobody's own mark is in it, so it reads the same for every reader. */
export interface Trouble {
  due: string | null;
  dueSource: DueSource | null;
  late: boolean;
  daysLate: number;
  /** The plan finishes it after its due date, which has not passed yet: by how many calendar days, else 0. */
  landsLateBy: number;
  /** It cannot start yet. */
  waiting: boolean;
  /**
   * It waits, and the wait is why it is late or will be: its own due date has passed, a piece it waits
   * for is late, or the plan lands it after its due date because work further back is late or lands late.
   * Nothing is asked of its owner until it can start.
   */
  heldUp: boolean;
  /** Less is done than the plan expects by now, on work that can start and is not late. */
  behind: boolean;
  /** Delivered and waiting (`isDelivered`): then none of the above holds. Null for anything else. */
  delivered: Delivered | null;
}

/** What the reading back through a plan needs of each piece. */
type Linked = Pick<TroubleTask, 'id' | 'status' | 'waitingOn' | 'deliveredOn'>;

/** Every piece before `from` through what still holds it back, directly or further back. A piece that has started, or has been delivered, is held back by nothing. */
export function heldBackBy(from: string, tasks: ReadonlyMap<string, Linked>): string[] {
  const seen = new Set<string>();
  const start = tasks.get(from);
  const queue = start && isWaiting(start) ? [...start.waitingOn] : [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (seen.has(id) || id === from) continue;
    seen.add(id);
    const t = tasks.get(id);
    if (t && isWaiting(t)) queue.push(...t.waitingOn);
  }
  return [...seen];
}

/**
 * The next steps towards a piece that waits: everything before it that is still open and that nothing holds
 * back, so asking its owner can move it. None for a piece that can start. A milestone delivered and waiting is
 * no step of its owner's: only its party can move it. Read back from what `waitingOn` names, which is the
 * nearest open work before it and may itself only be waiting.
 */
export const nextStepsTo = (from: string, tasks: ReadonlyMap<string, Linked>): string[] =>
  heldBackBy(from, tasks).filter((id) => {
    const t = tasks.get(id);
    return t !== undefined && !isWaiting(t) && !isDelivered(t);
  });

/** The rules above for every piece of a plan at once, since whether one is held up depends on those before it. */
export function troubleOf(tasks: readonly TroubleTask[], today: string): Map<string, Trouble> {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const out = new Map<string, Trouble>();
  for (const t of tasks) {
    const { due, dueSource } = dueOf(t);
    const late = isLate({ ...t, due }, today);
    const waiting = isWaiting(t);
    const delivered = deliveredOf({ ...t, dates: dueDatesOf(t) });
    out.set(t.id, {
      due,
      dueSource,
      late,
      daysLate: daysLate({ ...t, due }, today),
      landsLateBy: t.status !== 'done' && !delivered && !late && due !== null && t.finish > due ? calendarDaysBetween(due, t.finish) : 0,
      waiting,
      heldUp: false,
      behind: !late && !waiting && !delivered && (t.progress === 'behind' || t.progress === 'late'),
      delivered,
    });
  }
  for (const t of tasks) {
    const own = out.get(t.id)!;
    if (!own.waiting) continue;
    own.heldUp =
      own.late ||
      t.waitingOn.some((id) => out.get(id)?.late) ||
      (own.landsLateBy > 0 && heldBackBy(t.id, byId).some((id) => out.get(id)?.late || (out.get(id)?.landsLateBy ?? 0) > 0));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// A commitment, by its reasons
// ---------------------------------------------------------------------------------------------

/** What the rules read of a commitment. */
export interface TroubleReasons {
  kept: boolean;
  /** Late (`isLate`). */
  overdue: boolean;
  reasons: readonly RiskReason[];
}

/** At risk: not done, not late, and at least one reason holds. A late piece is late, never also at risk. */
export const isAtRisk = (c: TroubleReasons): boolean => !c.kept && !c.overdue && c.reasons.length > 0;

/** Late or at risk: what a list of trouble holds, each piece once. */
export const isLateOrAtRisk = (c: TroubleReasons): boolean => !c.kept && (c.overdue || c.reasons.length > 0);

/**
 * What asks something of its owner: it is late or at risk, and it can start. Work held up asks nothing of
 * them until it can (`troubleOf`), so no count of what needs a person holds it: not the Today ring, not a badge.
 */
export const asksItsOwner = (c: TroubleReasons & { heldUp: boolean }): boolean => isLateOrAtRisk(c) && !c.heldUp;

/** Stuck: a person said that something blocks them, on today's stand-up. It is counted inside at risk; no count or sentence uses the word for anything else. */
export const isStuck = (c: Pick<TroubleReasons, 'kept' | 'reasons'>): boolean => !c.kept && c.reasons.includes('stuck_today');

/**
 * The reasons the plan's dates give on their own (E32): late, landing late, held up and behind. Whether a
 * piece is held up depends on dates and links alone (`troubleOf`), so none of these stands for what an
 * owner said. They are all the sponsor is told, in any figure or word.
 */
export const DATED_REASONS: readonly RiskReason[] = ['overdue', 'lands_late', 'held_up', 'behind'];

export const datedReasons = (reasons: readonly RiskReason[]): RiskReason[] => reasons.filter((r) => DATED_REASONS.includes(r));

/** Where a commitment sits: done, late, at risk, on track, or not begun and planned to start later. */
export const PLACES = ['done', 'late', 'at_risk', 'on_track', 'later'] as const;
export type Place = (typeof PLACES)[number];

/**
 * The one place of a commitment, on every bar, list, file and count: each sits in exactly one. Late comes
 * before at risk, and both before when it starts, so nothing in trouble hides among the work to come.
 * A milestone delivered and waiting is on track, whenever it was planned to start: it is open, nothing is
 * wrong with it and nothing is asked of its owner. Its row says that it was delivered and waits.
 * `dated`: for the sponsor, by the dated reasons alone.
 */
export function placeOf(c: TroubleReasons & { percentComplete: number; start: string; delivered?: Delivered | null }, today: string, dated = false): Place {
  if (c.kept) return 'done';
  if (c.overdue) return 'late';
  if (isAtRisk(dated ? { ...c, reasons: datedReasons(c.reasons) } : c)) return 'at_risk';
  return c.delivered || c.percentComplete > 0 || c.start <= today ? 'on_track' : 'later';
}
