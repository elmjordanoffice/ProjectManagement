/**
 * The day somebody gives to whoever waits for their work (docs/commitments.md section 5, E182). The panel names who will read
 * it before it is saved; they read the day beside the work, and nobody else does (app.told_days, migration 0208).
 */
import { sql, type Tx } from '@almodeer/db';
import { twoListsOf } from '@almodeer/domain';
import type { CommitmentsData } from './load';

/** Where the plan has each piece land if the rest goes to plan. */
export const landingsOf = ({ snapshot }: Pick<CommitmentsData, 'snapshot'>): Map<string, string> => new Map(snapshot.tasks.flatMap((t) => (t.expected ? [[t.id, t.expected] as const] : [])));

/** The people on the project a day may be given to: ours, with an account, and not the sponsor. */
export async function mayBeTold(tx: Tx, projectId: string): Promise<string[]> {
  return (await tx.execute<{ id: string }>(sql`select id from person where project_id = ${projectId} and app.may_be_told(id)`)).rows.map((r) => r.id);
}

/** Whoever runs the project: the manager and the co-managers, who read every owner's word. */
export async function whoRuns(tx: Tx, projectId: string): Promise<string[]> {
  return (
    await tx.execute<{ id: string }>(sql`select pe.id from project_member m join person pe on pe.project_id = m.project_id and pe.user_id = m.user_id and coalesce(m.person_id, pe.id) = pe.id
      where m.project_id = ${projectId} and m.role in ('manager', 'co_manager') and m.access_ended_at is null order by m.role, pe.name`)
  ).rows.map((r) => r.id);
}

/** The days that were given to the reader, while they are still to come. */
export async function toldDays(tx: Tx, projectId: string, today: string): Promise<{ taskId: string; expectedOn: string }[]> {
  return (await tx.execute<{ task_id: string; expected_on: string }>(sql`select task_id, expected_on::text from app.told_days(${projectId}) where expected_on >= ${today}::date`)).rows.map((r) => ({ taskId: r.task_id, expectedOn: r.expected_on }));
}

/** Whether a day is one by which the work isn't late: its owner says then that it keeps its date. */
export const keepsItsDate = (data: CommitmentsData | null, taskId: string, day: string): boolean => {
  const c = data?.commitments.find((x) => x.taskId === taskId);
  return !!c && !c.overdue && c.inProgressSince === null && day <= (c.otherDue ?? c.due);
};

/**
 * Gives the day that was just recorded to those the panel named, as far as they still wait for it and may be told: what
 * changed since the panel was read tells nobody else.
 */
export async function tellLanding(tx: Tx, { snapshot, commitments }: CommitmentsData, said: { taskId: string; personId: string; checkinId: string; people: readonly string[] }): Promise<void> {
  const row = twoListsOf(commitments, snapshot.links, landingsOf({ snapshot }), said.personId, snapshot.today).waitedOn.find((r) => r.taskId === said.taskId);
  const may = new Set(await mayBeTold(tx, snapshot.projectId));
  const told = (row?.waiting ?? []).filter((id) => said.people.includes(id) && may.has(id));
  if (told.length > 0) await tx.execute(sql`select app.tell_landing(${said.checkinId}, ${sql.param(told)}::uuid[])`);
}
