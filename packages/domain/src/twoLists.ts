/**
 * The two lists of the Commitments page (docs/commitments.md section 5): whom somebody waits for, and who waits for them.
 * Things held up by the same late piece are one row, so a long plan is as short to read as a small one. How each piece
 * stands is `troubleOf`'s; nothing here judges it again.
 */
import { downstreamOf, lateOrder, type Commitment, type CommitmentLinkInput } from './commitments';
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
  /** Everything unfinished that waits for it, directly or further on, the soonest first. */
  behind: string[];
  /** Whoever waits for this and for what is told with it, but for the person whose lists they are. */
  waiting: string[];
}

export interface TwoLists {
  /** Whom a person waits for: whoever holds each thing up, and not whoever is held up with it. */
  waitsFor: WaitRow[];
  /** What they have themselves that somebody else waits for. */
  waitedOn: WaitRow[];
}

/** What nobody has yet, owed to a party or waited for by the team: no one's commitment, so only its dates say how it stands. What waits for it is read from the plan (`waysOf`). */
export type OwedByNobody = Pick<Commitment, 'taskId' | 'name' | 'row' | 'due' | 'otherDue' | 'overdue' | 'waitedOnBy'>;

type Links = readonly Pick<CommitmentLinkInput, 'predecessorId' | 'successorId'>[];
/** Where the plan has each piece land if the rest goes to plan, empty for a reader who isn't told. */
type Ends = ReadonlyMap<string, string>;

/** Lands after its date if the rest goes to plan. */
const misses = (c: Pick<Commitment, 'taskId' | 'inProgressSince' | 'due' | 'otherDue'>, ends: Ends) => c.inProgressSince === null && (ends.get(c.taskId) ?? '') > (c.otherDue ?? c.due);
const standsOf = (c: Parameters<typeof misses>[0] & Parameters<typeof isAtRisk>[0] & Pick<Commitment, 'delivered'>, ends: Ends, today: string): WaitStands =>
  c.overdue ? 'late' : c.delivered || isAtRisk(c) || misses(c, ends) ? 'miss' : calendarDaysBetween(today, c.due) <= WAITS_SOON_DAYS ? 'soon' : 'later';

/**
 * Whether its owner can be asked for the day it will be done: work that is past its date or expected to miss it, where the
 * next step is theirs. The managers ask, wherever such work is shown.
 */
export const dayIsAsked = (c: Commitment, ends: Ends, today: string): boolean => !c.kept && !c.delivered && !c.heldUp && ['late', 'miss'].includes(standsOf(c, ends, today));

/**
 * What lands late by `ends` and isn't at risk by itself is laid to the late work it follows, by any kind of link. A piece
 * whose day was given to this person (`given`) has a row of its own all the same: that is where they read it. `owed`: what
 * nobody has and this person answers for, so the party it is owed to, and whoever's work comes after it, waits for them.
 */
export function twoListsOf(list: readonly Commitment[], links: Links, ends: Ends, personId: string, today: string, given: ReadonlySet<string> = new Set(), owed: readonly OwedByNobody[] = []): TwoLists {
  const index = new Map(list.map((c) => [c.taskId, c]));
  const named = new Map<string, Omit<OwedByNobody, 'waitedOnBy'>>([...list, ...owed].map((c) => [c.taskId, c]));
  const before = new Map<string, string[]>();
  const follows = (id: string, earlier: string) => void before.set(id, [...(before.get(id) ?? []), earlier]);
  for (const l of links) follows(l.successorId, l.predecessorId);
  // Work that nobody has is in no list, and whoever comes after it still waits for what came before it.
  for (const c of list) for (const id of c.waitedOnBy) follows(id, c.taskId);
  const troubled = (c: Commitment) => !c.kept && !c.delivered && (isLateOrAtRisk(c) || misses(c, ends));

  const known = new Map<string, readonly string[]>();
  /** Whose turn it is before this can move: the late work before it, or itself. */
  const turnOf = (c: Commitment): readonly string[] => {
    const had = known.get(c.taskId);
    if (had) return had;
    // A plan never turns back on itself; one that did would end here.
    known.set(c.taskId, [c.taskId]);
    const held = c.delivered ? [] : c.heldUp ? c.heldUpBy.map((h) => h.taskId) : isLateOrAtRisk(c) || !misses(c, ends) ? [] : (before.get(c.taskId) ?? []).flatMap((id) => (index.has(id) && troubled(index.get(id)!) ? turnOf(index.get(id)!) : []));
    const turn = held.length > 0 ? [...new Set(held)] : [c.taskId];
    known.set(c.taskId, turn);
    return turn;
  };

  const rowOf = (id: string) => named.get(id)?.row ?? 0;
  const byRow = (a: string, b: string) => rowOf(a) - rowOf(b);
  const dueOf = (id: string) => named.get(id)?.due ?? '';
  const byDay = (a: string, b: string) => dueOf(a).localeCompare(dueOf(b)) || byRow(a, b);
  const holds = (id: string) => index.get(id)?.downstream ?? behind(id).length;
  const nameOf = (id: string) => named.get(id)?.name ?? '';
  /** What the most waits on, and of two that hold as much the one that is later. */
  const byWeight = (a: string, b: string) => holds(b) - holds(a) || dueOf(a).localeCompare(dueOf(b)) || nameOf(a).localeCompare(nameOf(b));
  const byPath = lateOrder(list);
  /** Late first, in the order that the reader's Today names them (`late`), and the rest by its day. */
  const byNeed = (late: typeof byDay) => (a: WaitRow, b: WaitRow) => WAIT_STANDS.indexOf(a.stands) - WAIT_STANDS.indexOf(b.stands) || (a.stands === 'late' ? late : byDay)(a.taskId, b.taskId);
  const has = (id: string) => !!index.get(id)?.owners.some((o) => o.personId === personId);
  const open = list.filter((c) => !c.kept);

  const after = new Map<string, readonly string[]>();
  const behind = (id: string) => {
    const all = after.get(id) ?? downstreamOf(index, id).sort(byDay);
    after.set(id, all);
    return all;
  };
  const tells = (rows: Map<string, string[]>, id: string, told: readonly string[] = []) => void rows.set(id, [...(rows.get(id) ?? []), ...told]);
  const moved = new Set<string>();

  const turns = new Map<string, string[]>();
  for (const c of open) {
    const turn = turnOf(c).filter((id) => id === c.taskId || behind(id).includes(c.taskId));
    const said = given.has(c.taskId) && !turn.includes(c.taskId);
    if (turn.length === 0 && !said) moved.add(c.taskId);
    // Whoever delivered it waits for the answer, as everyone after them does.
    if (has(c.taskId) ? !c.delivered : !c.waiting.includes(personId)) continue;
    for (const id of turn.length > 0 ? turn : [c.taskId]) if (c.delivered || !has(id)) tells(turns, id, id === c.taskId ? [] : [c.taskId]);
    if (said && turn.length > 0) tells(turns, c.taskId);
  }

  const own = new Map<string, string[]>();
  for (const c of open) {
    if (!has(c.taskId) || c.delivered || (c.waiting.length === 0 && c.owedToPartyId === null)) continue;
    // What waits for another piece of theirs is told with that one.
    const lead = turnOf(c).find((id) => id !== c.taskId && has(id) && behind(id).includes(c.taskId));
    tells(own, lead ?? c.taskId, lead ? [c.taskId] : []);
  }

  const nobodys = owed.map((c): WaitRow => {
    const next = c.waitedOnBy.flatMap((id) => index.get(id) ?? []);
    after.set(c.taskId, [...new Set(next.flatMap((o) => [o.taskId, ...behind(o.taskId)]))].sort(byDay));
    const waiting = next.flatMap((o) => o.owners.map((p) => p.personId)).filter((id) => id !== personId);
    return { taskId: c.taskId, stands: standsOf({ ...c, kept: false, reasons: [], inProgressSince: null }, ends, today), told: [], behind: [...behind(c.taskId)], waiting: [...new Set(waiting)] };
  });

  const rowsOf = (from: ReadonlyMap<string, string[]>, late: typeof byDay, more: readonly WaitRow[] = []) =>
    [...from]
      .flatMap(([taskId, told]): WaitRow[] => {
        const c = index.get(taskId);
        if (!c) return [];
        const waiting = [taskId, ...told.sort(byRow)].flatMap((id) => index.get(id)!.waiting).filter((id) => id !== personId);
        return [{ taskId, stands: moved.has(taskId) ? 'moved' : standsOf(c, ends, today), told, behind: [...behind(taskId)], waiting: [...new Set(waiting)] }];
      })
      .concat(more)
      .sort(byNeed(late));
  return { waitsFor: rowsOf(turns, byPath), waitedOn: rowsOf(own, byWeight, nobodys) };
}
