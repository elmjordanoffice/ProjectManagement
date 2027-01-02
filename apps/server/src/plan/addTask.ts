/**
 * Adding a task to the plan, and a link between two tasks: the one place each is made, whoever asks for it.
 * The plan's own pages call it (routers/plan.ts), and so does a message of the project conversation turned
 * into a commitment or a task (conversationRecords/record.ts; docs/conversation.md section 6.1).
 */
import { sql, type Tx } from '@almodeer/db';
import { constraintForMove, wouldCreateCycle } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import { requireManager } from '../access';
import { relinking, type Changing } from './movedWith';
import { calendarOf, POSITION_GAP, type ScheduleMode } from './snapshot';

export type TaskFacts = {
  id: string;
  project_id: string;
  parent_id: string | null;
  position: number;
  duration: number;
  mode: ScheduleMode;
  version: number;
  has_children: boolean;
};

export async function taskFacts(tx: Tx, taskId: string): Promise<TaskFacts> {
  const row = (
    await tx.execute<TaskFacts>(sql`select id, project_id, parent_id, position, duration, mode, version,
                                           exists (select 1 from plan_task c where c.parent_id = t.id) as has_children
                                    from plan_task t where id = ${taskId}`)
  ).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

/**
 * A position right after the task `afterId` among a parent's children (or at the end), before the
 * next one. Positions leave gaps; when a gap runs out, the siblings are spaced out again. Their
 * versions do not change, since nothing the person decided about them changed.
 */
export async function slotAfter(tx: Tx, projectId: string, parentId: string | null, afterId: string | null): Promise<number> {
  const siblings = sql`project_id = ${projectId} and parent_id is not distinct from ${parentId}::uuid`;
  if (afterId === null) {
    const last = (await tx.execute<{ max: number | null }>(sql`select max(position) as max from plan_task where ${siblings}`)).rows[0]?.max;
    return last === null || last === undefined ? 0 : last + POSITION_GAP;
  }
  for (let attempt = 0; ; attempt++) {
    const after = (await tx.execute<{ position: number }>(sql`select position from plan_task where id = ${afterId}`)).rows[0]!.position;
    const next = (await tx.execute<{ min: number | null }>(sql`select min(position) as min from plan_task where ${siblings} and position > ${after}`)).rows[0]?.min;
    if (next === null || next === undefined) return after + POSITION_GAP;
    if (next - after >= 2 || attempt > 0) return after + Math.floor((next - after) / 2);
    await tx.execute(sql`update plan_task set position = s.n * ${POSITION_GAP}
                         from (select id, (row_number() over (order by position, created_at))::int as n from plan_task where ${siblings}) s
                         where plan_task.id = s.id`);
  }
}

/** A link as it stood, so that it can be put back. */
export interface StoodLink {
  predecessorId: string;
  successorId: string;
  type: 'FS' | 'SS' | 'FF' | 'SF';
  lag: number;
  lagUnit: 'd' | '%';
}

/** Links between a task (or anything under it) and one of its own summary tasks make no sense; they go. Gives them as they stood. */
export async function dropLinksToAncestors(tx: Tx, projectId: string): Promise<StoodLink[]> {
  const removed = await tx.execute<{ predecessor_id: string; successor_id: string; type: StoodLink['type']; lag: number; lag_unit: StoodLink['lagUnit'] }>(sql`
    with recursive up(task_id, ancestor_id) as (
      select id, parent_id from plan_task where project_id = ${projectId} and parent_id is not null
      union all
      select up.task_id, t.parent_id from up join plan_task t on t.id = up.ancestor_id where t.parent_id is not null
    )
    delete from task_link l using up
    where l.project_id = ${projectId}
      and ((l.predecessor_id = up.task_id and l.successor_id = up.ancestor_id) or (l.successor_id = up.task_id and l.predecessor_id = up.ancestor_id))
    returning l.predecessor_id, l.successor_id, l.type, l.lag, l.lag_unit`);
  return removed.rows.map((l) => ({ predecessorId: l.predecessor_id, successorId: l.successor_id, type: l.type, lag: l.lag, lagUnit: l.lag_unit }));
}

/** Puts back the links that an outline change took away, once the rows are where they were. One that somebody has made again since stays as it is now. */
export async function putBackLinks(tx: Tx, orgId: string, projectId: string, links: readonly StoodLink[]): Promise<void> {
  for (const l of links) {
    const [before, after] = [await taskFacts(tx, l.predecessorId), await taskFacts(tx, l.successorId)];
    const graph = await linkGraph(tx, projectId);
    if (before.project_id !== projectId || after.project_id !== projectId || wouldCreateCycle(graph.links, before.id, after.id, graph.tasks)) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
    await tx.execute(sql`insert into task_link (id, org_id, project_id, predecessor_id, successor_id, type, lag, lag_unit)
                         values (app.uuidv7(), ${orgId}, ${projectId}, ${before.id}, ${after.id}, ${l.type}, ${l.lag}, ${l.lagUnit}) on conflict do nothing`);
  }
}

export async function linkGraph(tx: Tx, projectId: string) {
  const links = (
    await tx.execute<{ predecessor_id: string; successor_id: string }>(sql`select predecessor_id, successor_id from task_link where project_id = ${projectId}`)
  ).rows.map((l) => ({ predecessorId: l.predecessor_id, successorId: l.successor_id }));
  const tasks = (await tx.execute<{ id: string; parent_id: string | null }>(sql`select id, parent_id from plan_task where project_id = ${projectId}`)).rows.map(
    (t) => ({ id: t.id, parentId: t.parent_id }),
  );
  return { links, tasks };
}

export interface NewTask {
  projectId: string;
  name: string;
  /** Adds the task right after this one, at the same level. */
  afterTaskId?: string | null | undefined;
  /** Otherwise, at the end of this summary task, or of the plan. */
  parentId?: string | null | undefined;
  milestone?: boolean | undefined;
  duration?: number | undefined;
  start?: string | undefined;
  deadline?: string | undefined;
  /** Where the contract sets that day: "Clause 4.3". */
  deadlineSource?: string | undefined;
  /** The party outside the team it is owed to. */
  owedToPartyId?: string | undefined;
  assignees?: readonly { personId: string; allocation: number }[] | undefined;
}

/** A task is owed to a party of its project other than our own team. */
export async function requireOwedParty(tx: Tx, projectId: string, partyId: string): Promise<void> {
  const party = (await tx.execute<{ kind: string }>(sql`select kind from party where id = ${partyId} and project_id = ${projectId}`)).rows[0];
  if (!party || party.kind === 'internal') throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
}

/** Adds a task, for the managers, placed in time and with the people who do it when they are given. */
export async function addTask(tx: Tx, who: { orgId: string; userId: string }, input: NewTask): Promise<{ id: string; version: number; removedLinks: number }> {
  await requireManager(tx, input.projectId);
  let parentId = input.parentId ?? null;
  if (input.afterTaskId) {
    const anchor = await taskFacts(tx, input.afterTaskId);
    if (anchor.project_id !== input.projectId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
    parentId = anchor.parent_id;
  } else if (parentId) {
    const parent = await taskFacts(tx, parentId);
    if (parent.project_id !== input.projectId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
  }
  if (input.owedToPartyId) await requireOwedParty(tx, input.projectId, input.owedToPartyId);
  const position = await slotAfter(tx, input.projectId, parentId, input.afterTaskId ?? null);
  const duration = input.milestone ? 0 : (input.duration ?? 1);
  let constraint: { type: string; date: string | null } = { type: 'ASAP', date: null };
  if (input.start) {
    const project = (
      await tx.execute<{ working_weekdays: number[]; holidays: string[] }>(
        sql`select working_weekdays, holidays::text[] as holidays from project where id = ${input.projectId}`,
      )
    ).rows[0]!;
    constraint = constraintForMove(duration === 0, input.start, calendarOf(project));
  }
  const row = (
    await tx.execute<{ id: string; version: number }>(sql`insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, constraint_type, constraint_date, deadline, deadline_source, owed_to_party_id, created_by)
                                         values (app.uuidv7(), ${who.orgId}, ${input.projectId}, ${parentId}, ${position}, ${input.name}, ${duration},
                                                 ${constraint.type}, ${constraint.date}, ${input.deadline ?? null}, ${input.deadlineSource ?? null}, ${input.owedToPartyId ?? null}, ${who.userId})
                                         returning id, version`)
  ).rows[0]!;
  // The person must be on this project: the database refuses anyone else.
  for (const a of input.assignees ?? []) {
    await tx.execute(sql`insert into task_assignment (id, org_id, project_id, task_id, person_id, allocation)
                         values (app.uuidv7(), ${who.orgId}, ${input.projectId}, ${row.id}, ${a.personId}, ${a.allocation})`);
  }
  const removedLinks = (await dropLinksToAncestors(tx, input.projectId)).length;
  return { id: row.id, version: row.version, removedLinks };
}

/** Links two tasks of a project, for the managers; never a summary task, and never into a loop. */
export async function addTaskLink(
  tx: Tx,
  who: Changing,
  input: { predecessorId: string; successorId: string; type: 'FS' | 'SS' | 'FF' | 'SF'; lag: number; lagUnit: 'd' | '%' },
): Promise<{ id: string; version: number }> {
  const [before, after] = [await taskFacts(tx, input.predecessorId), await taskFacts(tx, input.successorId)];
  if (before.project_id !== after.project_id) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
  await requireManager(tx, before.project_id);
  if (before.has_children || after.has_children) throw new TRPCError({ code: 'BAD_REQUEST', message: 'summaryLink' });
  const graph = await linkGraph(tx, before.project_id);
  if (wouldCreateCycle(graph.links, before.id, after.id, graph.tasks)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'wouldLoop' });
  return relinking(tx, who, before.project_id, async () => {
    const row = (
      await tx.execute<{ id: string; version: number }>(sql`insert into task_link (id, org_id, project_id, predecessor_id, successor_id, type, lag, lag_unit)
                                           values (app.uuidv7(), ${who.orgId}, ${before.project_id}, ${before.id}, ${after.id}, ${input.type}, ${input.lag}, ${input.lagUnit})
                                           returning id, version`)
    ).rows[0]!;
    return { id: row.id, version: row.version };
  });
}
