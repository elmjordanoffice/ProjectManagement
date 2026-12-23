/**
 * How the Commitments page reads the list (docs/ui/pages/workbench.md section 5): what stands late on its
 * own and what only waits behind it, whom to ask when somebody is held up, and what everything else hangs
 * from. The state of each piece is `troubleOf`'s; nothing here judges it again.
 */
import type { Commitment, HeldUpBy } from './commitments';
import { calendarDaysBetween } from './workCalendar';
import { isAtRisk, isLateOrAtRisk } from './trouble';

/** Why a commitment stands where it does in the list, in the list's own order. */
export const CAUSE_GROUPS = ['own', 'behind', 'risk', 'delivered', 'open', 'kept'] as const;
export type CauseGroup = (typeof CAUSE_GROUPS)[number];

type Placed = Pick<Commitment, 'kept' | 'overdue' | 'heldUp' | 'reasons' | 'delivered'>;

/** Late with nothing before it to blame; held up by earlier work; at risk by itself; delivered and waiting for its party; not due yet; kept. */
export function causeGroupOf(c: Placed): CauseGroup {
  if (c.kept) return 'kept';
  if (c.delivered) return 'delivered';
  if (c.heldUp) return 'behind';
  if (c.overdue) return 'own';
  return isAtRisk(c) ? 'risk' : 'open';
}

const byDue = (a: Commitment, b: Commitment) => a.due.localeCompare(b.due) || a.row - b.row;
/** The latest done first; work with no day recorded after it, by its due date. */
const byDone = (a: Commitment, b: Commitment) => (b.doneOn ?? '').localeCompare(a.doneOn ?? '') || b.due.localeCompare(a.due) || a.row - b.row;

/** The list by cause, each group by its due dates. A group with nothing in it is left out. */
export function byCause(list: readonly Commitment[]): { key: CauseGroup; rows: Commitment[] }[] {
  return CAUSE_GROUPS.map((key) => ({ key, rows: list.filter((c) => causeGroupOf(c) === key).sort(key === 'kept' ? byDone : byDue) })).filter((group) => group.rows.length > 0);
}

/** Work that should have begun: it could have, its planned start has passed, nothing of it is done, and it is not late yet. Nobody is told so of work that waits. */
export const shouldHaveStarted = (c: Pick<Commitment, 'kept' | 'overdue' | 'milestone' | 'waitsToStart' | 'start' | 'percentComplete'>, underway: boolean, today: string): boolean =>
  !c.kept && !c.overdue && !c.milestone && !c.waitsToStart && !underway && c.percentComplete === 0 && c.start < today;

/** What stands in somebody's way: their own late work, or the first piece before them that is late. */
export interface InTheWay extends HeldUpBy {
  /** It is this person's own. */
  own: boolean;
}

/**
 * Whoever holds the first late task on a person's way is the one to ask, never the person who waits for
 * it. Their own late work comes first, since they alone can say when it lands. Null when nothing late
 * stands in their way.
 */
export function inTheWayOf(list: readonly Commitment[], personId: string): InTheWay | null {
  const theirs = list.filter((c) => isLateOrAtRisk(c) && c.owners.some((o) => o.personId === personId)).sort((a, b) => a.row - b.row);
  const own = theirs.find((c) => c.overdue && !c.heldUp);
  if (own) return { taskId: own.taskId, name: own.name, owners: own.owners.map((o) => o.personId), daysLate: own.lateBy, own: true };
  const causes = theirs.flatMap((c) => c.heldUpBy);
  const first = causes.find((cause) => cause.daysLate > 0) ?? causes[0];
  return first ? { ...first, own: first.owners.includes(personId) } : null;
}

export interface HoldingUp {
  /** The late pieces that others wait behind, the one that holds the most first. */
  roots: Commitment[];
  /** Everything that waits behind them, once, in the plan's order. */
  behind: Commitment[];
}

/** The late pieces everything hangs from, and what hangs from them. A late piece that only waits is not one of them. */
export function holdingUp(list: readonly Commitment[]): HoldingUp {
  const index = new Map(list.map((c) => [c.taskId, c]));
  const roots = list.filter((c) => causeGroupOf(c) === 'own' && c.waitedOnBy.length > 0).sort((a, b) => b.downstream - a.downstream || a.row - b.row);
  const seen = new Set<string>();
  const queue = roots.flatMap((c) => c.waitedOnBy);
  while (queue.length > 0) {
    const id = queue.shift()!;
    const c = index.get(id);
    // What was delivered waits for its party, and so does all that waits for it.
    if (!c || c.kept || c.delivered || seen.has(id)) continue;
    seen.add(id);
    queue.push(...c.waitedOnBy);
  }
  const ids = new Set(roots.map((c) => c.taskId));
  return { roots, behind: [...seen].filter((id) => !ids.has(id)).map((id) => index.get(id)!).sort((a, b) => a.row - b.row) };
}

/** With more promises than this, those far ahead stand back behind one line. */
export const PROMISES_SHOWN = 5;
/** Eight weeks: what is due later than this can wait to be seen. */
export const PROMISES_AHEAD_DAYS = 56;

/** One person's open promises by their dates: the ones to see now, and the rest behind one line. */
export function promisesOf(list: readonly Commitment[], personId: string, today: string): { now: Commitment[]; later: Commitment[] } {
  const open = list.filter((c) => !c.kept && c.owners.some((o) => o.personId === personId)).sort(byDue);
  if (open.length <= PROMISES_SHOWN) return { now: open, later: [] };
  const soon = (c: Commitment) => isLateOrAtRisk(c) || calendarDaysBetween(today, c.due) <= PROMISES_AHEAD_DAYS;
  const now = open.filter(soon);
  return now.length === 0 ? { now: open, later: [] } : { now, later: open.filter((c) => !soon(c)) };
}
