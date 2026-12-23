/**
 * The commitments between a client's or vendor's side and ours, as their own page may show them: the rows
 * of `app.my_party_commitments` and, for each, whether it can start (`partyWaitOf` over
 * `app.my_party_links`). Their page, their spreadsheet, their search and One Today all read them here, so
 * their own work that waits for earlier work is told as waiting on every one of them, never as late.
 */
import { sql, type Tx } from '@almodeer/db';
import { partyWaitOf, type Confidence, type PartyWait } from '@almodeer/domain';

export interface PartyRow extends PartyWait {
  taskId: string;
  name: string;
  due: string | null;
  /** The date is the one our saved baseline holds, not a deadline of the contract, so the page says "as first agreed", never "due" or "planned" (app.my_party_deadlines). */
  agreed: boolean;
  /** The contract's second date while neither is settled. */
  otherDue: string | null;
  percent: number;
  status: 'not_started' | 'in_progress' | 'done';
  relation: 'owes' | 'owed' | 'waits_on';
  owners: { personId: string; name: string; partyName: string; confidence: Confidence | null; checkedOn: string | null }[];
  waiting: { personId: string; name: string }[];
  version: number;
  kept: boolean;
  /** The day it was done, once it is; null while it is open and when no day is recorded. */
  doneOn: string | null;
  /**
   * Past its date and not done. Their own side's work that waits for earlier work is told as waiting, never as
   * late: that rule protects them. What our side owes them is past its date even while it waits.
   */
  overdue: boolean;
}

/** The rows, and the links between them: which row comes before which, and nothing more of the plan. */
export async function partyCommitments(tx: Tx, projectId: string, today: string): Promise<{ rows: PartyRow[]; links: { predecessorId: string; successorId: string }[] }> {
  const rows = (
    await tx.execute<{
      task_id: string;
      name: string;
      due: string | null;
      percent: number;
      status: PartyRow['status'];
      relation: PartyRow['relation'];
      owners: PartyRow['owners'];
      waiting: PartyRow['waiting'];
      version: number;
    }>(sql`select task_id, name, due::text, percent, status, relation, owners, waiting, version from app.my_party_commitments(${projectId})`)
  ).rows;
  const links = (
    await tx.execute<{ predecessor_id: string; successor_id: string; holds: boolean; late_behind: boolean }>(
      sql`select predecessor_id, successor_id, holds, late_behind from app.my_party_links(${projectId})`,
    )
  ).rows.map((l) => ({ predecessorId: l.predecessor_id, successorId: l.successor_id, holds: l.holds, lateBehind: l.late_behind }));
  const contract = new Map(
    (await tx.execute<{ task_id: string; other: string | null }>(sql`select task_id, other::text from app.my_party_deadlines(${projectId})`)).rows.map((r) => [r.task_id, r.other]),
  );
  const doneOn = new Map(
    (await tx.execute<{ task_id: string; done_on: string | null }>(sql`select task_id, done_on::text from app.my_party_done_days(${projectId})`)).rows.map((r) => [r.task_id, r.done_on]),
  );
  const byId = new Map(rows.map((r) => [r.task_id, { name: r.name, due: r.due, kept: r.status === 'done' }]));
  return {
    rows: rows.map(({ task_id, ...r }) => {
      const wait = partyWaitOf(task_id, byId, links, today);
      const kept = r.status === 'done';
      const overdue = !kept && r.due !== null && r.due < today && !(r.relation === 'owes' && wait.waitsToStart);
      return { ...r, taskId: task_id, agreed: r.due !== null && !contract.has(task_id), otherDue: contract.get(task_id) ?? null, ...wait, kept, doneOn: doneOn.get(task_id) ?? null, overdue };
    }),
    links: links.map((l) => ({ predecessorId: l.predecessorId, successorId: l.successorId })),
  };
}
