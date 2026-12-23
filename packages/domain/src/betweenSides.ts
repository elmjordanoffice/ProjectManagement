/**
 * What a client's or vendor's side and ours owe each other, as their own Today may tell it
 * (docs/ui/pages/roles.md section 3): what they owe, what they are owed at the level it was promised,
 * and how much of our work theirs needs first. How much, and never which, whose or how late: our side's
 * work is not named to them.
 */

/** A row of `app.my_party_commitments` with whether it can start. */
export interface SidesRow {
  taskId: string;
  name: string;
  due: string | null;
  /** The date is the plan's saved baseline, not the contract's. */
  planned: boolean;
  relation: 'owes' | 'owed' | 'waits_on';
  kept: boolean;
  overdue: boolean;
  waitsToStart: boolean;
}

interface Promised {
  taskId: string;
  name: string;
  due: string | null;
  planned: boolean;
  kept: boolean;
}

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
  const promised = ({ taskId, name, due, planned, kept }: SidesRow): Promised => ({ taskId, name, due, planned, kept });
  return {
    youOwe: rows.filter((r) => r.relation === 'owes').map((r) => ({ ...promised(r), overdue: r.overdue, waitsToStart: r.waitsToStart, needs: r.kept ? 0 : before(r.taskId).filter((b) => b.relation !== 'owes').length })),
    youAreOwed: rows.filter((r) => r.relation === 'owed').map((r) => ({ ...promised(r), needsYou: !r.kept && before(r.taskId).some((b) => b.relation === 'owes') })),
  };
}
