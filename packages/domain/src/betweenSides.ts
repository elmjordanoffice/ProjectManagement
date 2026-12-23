/**
 * What a client's or vendor's side and ours owe each other, as their own Today may tell it
 * (docs/ui/pages/roles.md section 3): what they owe, what they are owed at the level it was promised,
 * and how much of our work theirs needs first. How much, and never which, whose or how late: our side's
 * work is not named to them.
 */

/**
 * A milestone of their page delivered and waiting (E168, `isDelivered` in trouble.ts): never late there, for them or
 * for us. The day, how late it was and the last day to answer are theirs to read once they were asked to answer it in
 * the app. Until then their page is sent nothing of a delivery; only on their own side's work is this there with all
 * three null, so that nothing more is asked of them for it.
 */
export interface PartyDelivery {
  on: string | null;
  /** Calendar days after its date on the day it was delivered: 0 by its date, null when nobody can say. */
  daysAfter: number | null;
  /** The last day of the review the contract gives them. */
  answerBy: string | null;
}

/** A row of `app.my_party_commitments` with whether it can start. */
export interface SidesRow {
  taskId: string;
  name: string;
  due: string | null;
  /** The date is the one our saved baseline holds, not a deadline of the contract: "as first agreed", never "due". */
  agreed: boolean;
  /** The contract's second date while neither is settled. */
  otherDue: string | null;
  relation: 'owes' | 'owed' | 'waits_on';
  kept: boolean;
  /** The day it was done; null while it is open and when no day is recorded. */
  doneOn: string | null;
  overdue: boolean;
  waitsToStart: boolean;
  /** Delivered and waiting for them; left out for anything else. */
  delivered?: PartyDelivery;
}

type Promised = Pick<SidesRow, 'taskId' | 'name' | 'due' | 'agreed' | 'otherDue' | 'kept' | 'doneOn' | 'delivered'>;

export interface YouOwe extends Promised {
  /** Past its date, and nothing earlier keeps it from starting. */
  overdue: boolean;
  waitsToStart: boolean;
  /** How many pieces of our side's work, not done yet, come before it. */
  needs: number;
}

export interface YouAreOwed extends Promised {
  /** Something they owe, not done yet, comes before it. */
  needsYou: boolean;
}

export function betweenSides(rows: readonly SidesRow[], links: readonly { predecessorId: string; successorId: string }[]): { youOwe: YouOwe[]; youAreOwed: YouAreOwed[] } {
  const byId = new Map(rows.map((r) => [r.taskId, r]));
  const before = (id: string) => links.flatMap((l) => (l.successorId === id ? [byId.get(l.predecessorId)] : [])).filter((r) => r !== undefined && !r.kept) as SidesRow[];
  const promised = ({ taskId, name, due, agreed, otherDue, kept, doneOn, delivered }: SidesRow): Promised => ({ taskId, name, due, agreed, otherDue, kept, doneOn, ...(delivered ? { delivered } : {}) });
  // What was delivered needs nothing before it any more: it waits for their answer, or for nothing.
  const open = (r: SidesRow) => !r.kept && !r.delivered;
  return {
    youOwe: rows.filter((r) => r.relation === 'owes').map((r) => ({ ...promised(r), overdue: r.overdue, waitsToStart: r.waitsToStart, needs: !open(r) ? 0 : before(r.taskId).filter((b) => b.relation !== 'owes').length })),
    youAreOwed: rows.filter((r) => r.relation === 'owed').map((r) => ({ ...promised(r), needsYou: open(r) && before(r.taskId).some((b) => b.relation === 'owes') })),
  };
}
