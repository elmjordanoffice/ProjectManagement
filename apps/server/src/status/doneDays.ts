/**
 * The day each done task was done (docs/architecture.md section 3.19), as the database's
 * `app.milestone_done_day` gives it, the one place it is worked out: for a milestone whose delivery is
 * recorded and stands, the day it was delivered (E164), and so how late it was; else its actual finish, kept
 * from its progress. Null while none is recorded, and then it reads "Done" with no date: the day it was
 * planned for is never given in its place. A milestone its party has accepted is done too, before anyone
 * marks it so (`isMet` in packages/domain); the acceptance is a later day of its own.
 *
 * It is reached through `app.milestone_done_on`, for whoever reads the plan: a team member reads the day a
 * milestone was done though not its acceptance. The status, the closure pack, One Today and the plan's
 * snapshot all read this.
 *
 * Between its delivery and its acceptance a milestone is neither done nor late (E168): `deliveredMilestones`
 * gives the day it was delivered, from the database's `app.delivered_milestones`.
 */
import { sql, type Tx } from '@almodeer/db';
import type { DeliveredTo } from '@almodeer/domain';

/** Every done task of the project with the day it was done, or null. Nothing for anyone who does not read the plan. */
export async function doneDays(tx: Tx, projectId: string): Promise<ReadonlyMap<string, string | null>> {
  const { rows } = await tx.execute<{ id: string; on: string | null }>(
    sql`select t.id, app.milestone_done_on(t.id)::text as on
        from plan_task t where t.project_id = ${projectId} and (t.status = 'done' or t.percent_complete >= 100 or t.id in (select a.task_id from app.accepted_milestones(${projectId}) a))`,
  );
  return new Map(rows.map((r) => [r.id, r.on]));
}

/** Each task marked done, with the share of it that was done before, which it has again once it is taken up again (app.percent_before_done). */
export async function sharesBeforeDone(tx: Tx, projectId: string): Promise<ReadonlyMap<string, number>> {
  const { rows } = await tx.execute<{ id: string; share: number }>(sql`select t.id, app.percent_before_done(t.id) as share from plan_task t where t.project_id = ${projectId} and t.percent_complete = 100`);
  return new Map(rows.map((r) => [r.id, r.share]));
}

/** The milestones their party has accepted, which count as done (`isMet`). Nothing for anyone who does not read the plan. */
export async function acceptedMilestones(tx: Tx, projectId: string): Promise<ReadonlySet<string>> {
  const { rows } = await tx.execute<{ id: string }>(sql`select a.task_id as id from app.accepted_milestones(${projectId}) a`);
  return new Set(rows.map((r) => r.id));
}

/**
 * The milestones delivered and waiting for their party, each with the day it was delivered and whom it waits for
 * (`isDelivered` in packages/domain/src/trouble.ts). Nothing for anyone who does not read the plan: a
 * representative's own page reads theirs in commitments/party.ts.
 */
export async function deliveredMilestones(tx: Tx, projectId: string): Promise<ReadonlyMap<string, { deliveredOn: string; deliveredTo: DeliveredTo }>> {
  const { rows } = await tx.execute<{ id: string; on: string; to: DeliveredTo }>(sql`select d.task_id as id, d.delivered_on::text as on, d.delivered_to as to from app.delivered_milestones(${projectId}) d`);
  return new Map(rows.map((r) => [r.id, { deliveredOn: r.on, deliveredTo: r.to }]));
}

/**
 * The contract date's own milestone while it is delivered and waits for its party, for whoever may know whether it is
 * done (`app.key_date_done`), the organisation's leaders included; null while it isn't.
 */
export async function keyDateDelivered(tx: Tx, projectId: string): Promise<{ deliveredOn: string; deliveredTo: DeliveredTo } | null> {
  const { rows } = await tx.execute<{ on: string | null; to: DeliveredTo }>(sql`select k.delivered_on::text as on, k.delivered_to as to from app.key_date_done(${projectId}) k`);
  return rows[0]?.on ? { deliveredOn: rows[0].on, deliveredTo: rows[0].to } : null;
}

/** That milestone's delivery beside its done day, in the JSON of a query with `app.key_date_done` as `k`: only while it waits. */
export const keyDeliveredJson = sql`case when k.delivered_on is null then '{}'::jsonb else jsonb_build_object('deliveredOn', k.delivered_on, 'deliveredTo', k.delivered_to) end`;
