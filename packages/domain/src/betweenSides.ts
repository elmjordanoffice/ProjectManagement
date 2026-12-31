/**
 * What a client's or vendor's side and ours owe each other, as they may read it on every page and in every file
 * (docs/commitments.md section 5; docs/ui/pages/roles.md section 3): what they owe, what they are owed at the level it
 * was promised, and how much of our work theirs needs first. How much, and never which, whose or how late: our side's
 * work is not named to them, and nothing owed to them is said to be late, only the day that was promised.
 */
import { calendarDaysBetween } from './workCalendar';

/**
 * A milestone of their page delivered and waiting (E168, `isDelivered` in trouble.ts): never late there, for them or
 * for us. The day and the last day to answer are theirs to read once they were asked to answer it in the app. Until
 * then their page is sent nothing of a delivery; only on their own side's work is this there with all three null, so
 * that nothing more is asked of them for it.
 */
export interface PartyDelivery {
  on: string | null;
  /** Of their own side's work, calendar days after its date on the day it was delivered: 0 by its date, null when nobody can say. Of ours, always null. */
  daysAfter: number | null;
  /** The last day of the review the contract gives them. */
  answerBy: string | null;
}

/** A row of `app.my_party_commitments`, before anything is left out of it. */
export interface SidesRow {
  taskId: string;
  name: string;
  due: string | null;
  /** The date is the one our saved baseline holds, not a deadline of the contract: "as first agreed", never "due". */
  agreed: boolean;
  /** The contract's second date while neither is settled. */
  otherDue: string | null;
  /** Theirs to do, owed to them, or work of ours that theirs needs, which is counted and never sent. */
  relation: 'owes' | 'owed' | 'waits_on';
  kept: boolean;
  /** The day it was done; null while it is open and when no day is recorded. */
  doneOn: string | null;
  /** Delivered and waiting for them; left out for anything else. */
  delivered?: PartyDelivery;
}

/** A link between two rows of their page, as `app.my_party_links` answers it. */
export interface SidesLink {
  predecessorId: string;
  successorId: string;
  /** The earlier row keeps the later one from starting. */
  holds: boolean;
}

type Promised = Omit<SidesRow, 'relation'>;

export interface YouOwe extends Promised {
  /** Past its date, and nothing earlier keeps it from starting. */
  overdue: boolean;
  /** Earlier work must be done first, so it is told as waiting and never as late. */
  waitsToStart: boolean;
  /** How many pieces of our side's work, not done yet, come before it. */
  needs: number;
  /** Their own side's earlier pieces it waits for: the late ones that can move, or with none late, the ones straight before it. */
  heldUpBy: { taskId: string; name: string; daysLate: number }[];
  /**
   * What it comes before was delivered to them, or is accepted already. Nothing of ours stands before it any more then,
   * whatever our own plan still holds open: a review waits for no delivery that has come. Its day passed while it
   * waited for us, so it isn't late by it either: from a delivery on, the day that counts is the last one to answer.
   */
  freed: 'delivered' | 'accepted' | null;
}

export interface YouAreOwed extends Promised {
  /** Something they owe, not done yet, comes before it. */
  needsYou: boolean;
}

/** How near its date a piece of theirs counts as due soon. */
const SOON_DAYS = 14;

/** What they owe, in the order it needs them: late and theirs to move, then due soon, then waiting for our side, then the rest. What is done or delivered needs nothing more, and comes last. */
function needsThem(p: YouOwe, today: string): number {
  if (p.kept || p.delivered) return 4;
  if (p.overdue) return 0;
  if (p.freed) return p.freed === 'delivered' ? 1 : 3;
  if (!p.waitsToStart && p.due !== null && calendarDaysBetween(today, p.due) <= SOON_DAYS) return 1;
  return p.waitsToStart && p.needs > 0 ? 2 : 3;
}

/** The rows come in the order of their dates, and keep it among those that stand alike. */
export function betweenSides(rows: readonly SidesRow[], links: readonly SidesLink[], today: string): { youOwe: YouOwe[]; youAreOwed: YouAreOwed[] } {
  const byId = new Map(rows.map((r) => [r.taskId, r]));
  // What was delivered needs nothing before it any more: it waits for their answer, or for nothing.
  const open = (r: SidesRow) => !r.kept && !r.delivered;
  /** All that their piece comes before on the page has come to them, straight or by way of other pieces of theirs. */
  const freed = (r: SidesRow, seen: ReadonlySet<SidesRow> = new Set()): YouOwe['freed'] => {
    if (r.relation !== 'owes' || !open(r) || seen.has(r)) return null;
    const next = links.flatMap((l) => (l.predecessorId === r.taskId ? [byId.get(l.successorId)] : [])).filter((n): n is SidesRow => n !== undefined && !(n.relation === 'owes' && n.kept));
    const came = next.map((n) => (n.relation === 'owed' && !open(n) ? (n.kept ? 'accepted' : 'delivered') : freed(n, new Set([...seen, r]))));
    return !came.length || came.includes(null) ? null : came.includes('delivered') ? 'delivered' : 'accepted';
  };
  const waiting = (r: SidesRow) => open(r) && !freed(r);
  const before = (r: SidesRow, held = false) =>
    waiting(r) ? [...new Set(links.flatMap((l) => (l.successorId === r.taskId && (l.holds || !held) ? [byId.get(l.predecessorId)] : [])))].filter((b): b is SidesRow => b !== undefined && !b.kept) : [];
  // A link to work that isn't among the rows holds nothing here: they are told neither which work that is nor that there is any.
  const waits = (r: SidesRow) => waiting(r) && links.some((l) => l.holds && l.successorId === r.taskId && byId.has(l.predecessorId));
  const overdue = (r: SidesRow) => r.relation === 'owes' && waiting(r) && r.due !== null && r.due < today && !waits(r);
  const behind = (r: SidesRow) => {
    const seen = new Set<SidesRow>();
    for (const queue = before(r, true); queue.length > 0; ) {
      const next = queue.shift()!;
      if (next === r || seen.has(next)) continue;
      seen.add(next);
      queue.push(...before(next, true));
    }
    return [...seen];
  };
  const holdingUp = (r: SidesRow): YouOwe['heldUpBy'] => {
    const late = behind(r).filter(overdue);
    return (late.length > 0 ? late : before(r, true).filter((b) => b.relation === 'owes'))
      .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.name.localeCompare(b.name))
      .map((b) => ({ taskId: b.taskId, name: b.name, daysLate: overdue(b) ? calendarDaysBetween(b.due!, today) : 0 }));
  };
  const promised = ({ taskId, name, due, agreed, otherDue, kept, doneOn, delivered }: SidesRow): Promised => ({ taskId, name, due, agreed, otherDue, kept, doneOn, ...(delivered ? { delivered } : {}) });
  return {
    youOwe: rows
      .filter((r) => r.relation === 'owes')
      .map((r) => ({ ...promised(r), overdue: overdue(r), waitsToStart: waits(r), needs: before(r).filter((b) => b.relation !== 'owes').length, heldUpBy: holdingUp(r), freed: freed(r) }))
      .sort((a, b) => needsThem(a, today) - needsThem(b, today)),
    youAreOwed: rows
      .filter((r) => r.relation === 'owed')
      .map((r) => ({ ...promised(r), ...(r.delivered ? { delivered: { ...r.delivered, daysAfter: null } } : {}), needsYou: before(r).some((b) => b.relation === 'owes') })),
  };
}
