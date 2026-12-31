/**
 * The two lists of the Commitments page (docs/commitments.md section 5): whom somebody waits for, and who waits for them.
 * Things held up by the same late piece are one row, so a long plan is as short to read as a small one. How each piece
 * stands is `troubleOf`'s; nothing here judges it again.
 */
import { downstreamOf, type Commitment, type CommitmentLinkInput } from './commitments';
import { isAtRisk, isLateOrAtRisk } from './trouble';
import { calendarDaysBetween } from './workCalendar';

/**
 * Late; expected to miss its day, at risk, or delivered and waiting for an answer; due within two weeks; with time left; and
 * moved past its day only by late work that it doesn't wait for, so there is nothing to ask of anybody about it.
 */
export const WAIT_STANDS = ['late', 'miss', 'soon', 'later', 'moved'] as const;
export type WaitStands = (typeof WAIT_STANDS)[number];
/** What is due within this many days is seen before anything is wrong with it. */
export const WAITS_SOON_DAYS = 14;

/** One thing somebody waits for: the piece whose turn it is, and what hangs on it. */
export interface WaitRow {
  taskId: string;
  stands: WaitStands;
  /** The other pieces of the same list that are told with this one, in the plan's order. */
  told: string[];
  /** Everything unfinished that waits for it, directly or further on, in the plan's order. */
  behind: string[];
}

export interface TwoLists {
  /** Whom a person waits for: whoever holds each thing up, and not whoever is held up with it. */
  waitsFor: WaitRow[];
  /** What they have themselves that somebody else waits for. */
  waitedOn: WaitRow[];
}

type Links = readonly Pick<CommitmentLinkInput, 'predecessorId' | 'successorId'>[];

/**
 * `ends` is where the plan has each piece land if the rest goes to plan, empty for a reader who isn't told. What lands late
 * there and isn't at risk by itself is laid to the late work it follows, by any kind of link.
 */
export function twoListsOf(list: readonly Commitment[], links: Links, ends: ReadonlyMap<string, string>, personId: string, today: string): TwoLists {
  const index = new Map(list.map((c) => [c.taskId, c]));
  const before = new Map<string, string[]>();
  for (const l of links) before.set(l.successorId, [...(before.get(l.successorId) ?? []), l.predecessorId]);
  const misses = (c: Commitment) => c.inProgressSince === null && (ends.get(c.taskId) ?? '') > (c.otherDue ?? c.due);
  const standsOf = (c: Commitment): WaitStands => (c.overdue ? 'late' : c.delivered || isAtRisk(c) || misses(c) ? 'miss' : calendarDaysBetween(today, c.due) <= WAITS_SOON_DAYS ? 'soon' : 'later');
  const troubled = (c: Commitment) => !c.kept && !c.delivered && (isLateOrAtRisk(c) || misses(c));

  const known = new Map<string, readonly string[]>();
  /** Whose turn it is before this can move: the late work before it, or itself. */
  const turnOf = (c: Commitment): readonly string[] => {
    const had = known.get(c.taskId);
    if (had) return had;
    // A plan never turns back on itself; one that did would end here.
    known.set(c.taskId, [c.taskId]);
    const held = c.delivered ? [] : c.heldUp ? c.heldUpBy.map((h) => h.taskId) : isLateOrAtRisk(c) || !misses(c) ? [] : (before.get(c.taskId) ?? []).flatMap((id) => (index.has(id) && troubled(index.get(id)!) ? turnOf(index.get(id)!) : []));
    const turn = held.length > 0 ? [...new Set(held)] : [c.taskId];
    known.set(c.taskId, turn);
    return turn;
  };

  const rowOf = (id: string) => index.get(id)?.row ?? 0;
  const byRow = (a: string, b: string) => rowOf(a) - rowOf(b);
  const byWeight = (a: string, b: string) => (index.get(b)?.downstream ?? 0) - (index.get(a)?.downstream ?? 0) || byRow(a, b);
  const byDay = (a: string, b: string) => (index.get(a)?.due ?? '').localeCompare(index.get(b)?.due ?? '') || byRow(a, b);
  /** Late first, by what waits on it, as Today names them; then by the day. */
  const byNeed = (a: WaitRow, b: WaitRow) => WAIT_STANDS.indexOf(a.stands) - WAIT_STANDS.indexOf(b.stands) || (a.stands === 'late' ? byWeight : byDay)(a.taskId, b.taskId);
  const has = (id: string) => !!index.get(id)?.owners.some((o) => o.personId === personId);
  const open = list.filter((c) => !c.kept);

  const after = new Map<string, readonly string[]>();
  const behind = (id: string) => {
    const all = after.get(id) ?? downstreamOf(index, id).sort(byRow);
    after.set(id, all);
    return all;
  };
  const tells = (rows: Map<string, string[]>, id: string, told: readonly string[] = []) => void rows.set(id, [...(rows.get(id) ?? []), ...told]);
  const moved = new Set<string>();

  const turns = new Map<string, string[]>();
  for (const c of open) {
    const turn = turnOf(c).filter((id) => id === c.taskId || behind(id).includes(c.taskId));
    if (turn.length === 0) moved.add(c.taskId);
    // Whoever delivered it waits for the answer, as everyone after them does.
    if (has(c.taskId) ? !c.delivered : !c.waiting.includes(personId)) continue;
    for (const id of turn.length > 0 ? turn : [c.taskId]) if (c.delivered || !has(id)) tells(turns, id, id === c.taskId ? [] : [c.taskId]);
  }

  const own = new Map<string, string[]>();
  for (const c of open) {
    if (!has(c.taskId) || c.delivered || (c.waiting.length === 0 && c.owedToPartyId === null)) continue;
    // What waits for another piece of theirs is told with that one.
    const lead = turnOf(c).find((id) => id !== c.taskId && has(id) && behind(id).includes(c.taskId));
    tells(own, lead ?? c.taskId, lead ? [c.taskId] : []);
  }

  const rowsOf = (from: ReadonlyMap<string, string[]>) =>
    [...from]
      .flatMap(([taskId, told]): WaitRow[] => {
        const c = index.get(taskId);
        return c ? [{ taskId, stands: moved.has(taskId) ? 'moved' : standsOf(c), told: told.sort(byRow), behind: [...behind(taskId)] }] : [];
      })
      .sort(byNeed);
  return { waitsFor: rowsOf(turns), waitedOn: rowsOf(own) };
}
