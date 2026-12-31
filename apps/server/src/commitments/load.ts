/**
 * Commitments as the server reads them (docs/commitments.md): the Project plan, scheduled, with
 * the owners' check-ins, turned into commitments by packages/domain. Read under the caller's
 * row-level security, so a person sees only what the plan shows them.
 */
import { sql, type Tx } from '@almodeer/db';
import { buildCommitments, flowItemIsCommitment, itemAcceptedBy, waitingOnOf, type CheckinInput, type Commitment, type CommitmentTaskInput, type Confidence } from '@almodeer/domain';
import type { Calendar } from '@almodeer/schedule';
import { readShares, sharedWith } from '../agile/load';
import { stuckCommitments } from '../agile/present';
import { computePlan, readPlan, todayIn, type PlanData, type PlanSnapshot } from '../plan/snapshot';
import { sharedLoad } from '../today/shared';

export interface CommitmentsData {
  snapshot: PlanSnapshot;
  calendar: Calendar;
  checkins: CheckinInput[];
  commitments: Commitment[];
}

type CheckinRow = {
  id: string;
  task_id: string;
  person_id: string;
  confidence: Confidence;
  percent_complete: number | null;
  note: string | null;
  note_source: 'owner' | 'draft' | null;
  checked_on: string;
  created_at: Date;
  recorded_by: string | null;
  expected_on: string | null;
};

/** Every check-in on the project the caller may see, with who recorded it when that was not the owner. */
export async function readCheckins(tx: Tx, projectId: string): Promise<CheckinInput[]> {
  const rows = await tx.execute<CheckinRow>(
    sql`select c.id, c.task_id, c.person_id, c.confidence, c.percent_complete, c.note, c.note_source, c.checked_on::text, c.created_at, c.expected_on::text,
               case when c.created_by is distinct from pe.user_id then u.name end as recorded_by
        from commitment_checkin c
        join person pe on pe.id = c.person_id
        left join app_user u on u.id = c.created_by
        where c.project_id = ${projectId}
        order by c.checked_on, c.created_at, c.id`,
  );
  return rows.rows.map((r) => ({
    id: r.id,
    taskId: r.task_id,
    personId: r.person_id,
    confidence: r.confidence,
    percent: r.percent_complete,
    note: r.note,
    noteSource: r.note_source,
    checkedOn: r.checked_on,
    createdAt: new Date(r.created_at).toISOString(),
    recordedBy: r.recorded_by,
    expectedOn: r.expected_on,
  }));
}

/** What the commitments need from each task of the scheduled plan. */
export function commitmentTasks(snapshot: PlanSnapshot): CommitmentTaskInput[] {
  return snapshot.tasks.map((t) => ({
    id: t.id,
    name: t.name,
    row: t.row,
    summary: t.summary,
    milestone: t.milestone,
    start: t.start,
    finish: t.finish,
    deadline: t.deadline,
    altDeadline: t.altDeadline?.date ?? null,
    baselineFinish: t.baseline?.finish ?? null,
    inSprint: t.sprintId !== null,
    percentComplete: t.percentComplete,
    status: t.status,
    progress: t.progress,
    critical: t.critical,
    totalSlack: t.totalSlack,
    waitingOn: t.waitingOn,
    assignees: t.assignees.map((a) => a.personId),
    owedToPartyId: t.owedToPartyId,
    notes: t.notes,
    doneOn: t.doneOn,
    deliveredOn: t.delivered?.on ?? null,
    deliveredTo: t.delivered?.to,
  }));
}

/**
 * In continuous flow, the items that are commitments (docs/delivery-and-agile.md section 14.1): an item
 * with an owner in a column of category in progress, or with a deadline. Items carry no dates there,
 * so they are not on the Schedule: one with a deadline is due on it, and one with none reads "In
 * progress since {date}", the day it first entered progress, and is never overdue.
 */
export async function flowCommitmentTasks(tx: Tx, data: PlanData, today: string): Promise<CommitmentTaskInput[]> {
  if (data.agile?.cadence !== 'flow') return [];
  const owners = new Map<string, string[]>();
  for (const a of data.assignments) owners.set(a.task_id, [...(owners.get(a.task_id) ?? []), a.person_id]);
  const items = data.tasks.filter((t) => t.backlog_rank !== null && t.kind !== 'epic' && flowItemIsCommitment({ ownerIds: owners.get(t.id) ?? [], kind: t.kind, category: t.status, deadline: t.deadline }));
  if (items.length === 0) return [];
  const since = new Map(
    (
      await tx.execute<{ task_id: string; since: string }>(
        sql`select task_id, min(on_day)::text as since from item_state where project_id = ${data.projectId} and status = 'in_progress' and task_id = any(${sql.param(items.map((i) => i.id))}::uuid[]) group by task_id`,
      )
    ).rows.map((r) => [r.task_id, r.since] as const),
  );
  const status = new Map(data.tasks.map((t) => [t.id, t.status]));
  return items.map((t) => {
    const from = since.get(t.id) ?? today;
    return {
      id: t.id,
      name: t.name,
      row: 0,
      summary: false,
      milestone: false,
      start: from,
      finish: t.deadline ?? today,
      deadline: t.deadline,
      altDeadline: t.alt_deadline,
      baselineFinish: null,
      percentComplete: t.percent_complete,
      status: t.status,
      progress: t.status === 'done' ? 'done' : 'on_track',
      critical: false,
      totalSlack: 0,
      waitingOn: waitingOnOf(
        data.links.filter((l) => l.successor_id === t.id).map((l) => ({ predecessorId: l.predecessor_id, type: l.type })),
        (id) => status.get(id),
      ),
      assignees: owners.get(t.id) ?? [],
      owedToPartyId: t.owed_to_party_id,
      notes: t.notes,
      inProgressSince: t.deadline ? null : from,
      doneOn: data.doneDays.get(t.id) ?? null,
    };
  });
}

/** Who accepts each item of the backlog, and so waits on it while nothing else does (docs/delivery-and-agile.md section 17.2); a plan that runs no sprint has none. */
async function acceptedBy(tx: Tx, data: PlanData): Promise<(taskId: string) => string | null> {
  if (!data.agile) return () => null;
  const [owner] = (
    await tx.execute<{ person_id: string; party_id: string; ours: boolean }>(
      sql`select pe.id as person_id, pe.party_id, pa.kind = 'internal' as ours
          from agile_setup s join person pe on pe.id = s.product_owner_id join party pa on pa.id = pe.party_id where s.project_id = ${data.projectId}`,
    )
  ).rows;
  if (!owner) return () => null;
  const shares = owner.ours ? [] : await readShares(tx, data.projectId);
  const rows = new Map(data.tasks.map((t) => [t.id, t]));
  return (taskId) => {
    const item = rows.get(taskId);
    if (!item || item.backlog_rank === null) return null;
    const epicId = item.parent_id && rows.get(item.parent_id)?.kind === 'epic' ? item.parent_id : null;
    return itemAcceptedBy({ personId: owner.person_id, partyId: owner.party_id, ours: owner.ours }, sharedWith({ shares }, { id: item.id, epicId, releaseId: item.release_id }));
  };
}

/**
 * The project's commitments as the caller sees them, or null when they do not see the plan. Within one
 * digest, or one list of matters, read once and handed to each route that reads them (apps/server/src/today/shared.ts).
 */
export function loadCommitments(tx: Tx, projectId: string, userId: string, pinnedToday: string | undefined): Promise<CommitmentsData | null> {
  return sharedLoad({ userId }, `commitments:${projectId}:${pinnedToday ?? ''}`, () => loadCommitmentsNow(tx, projectId, userId, pinnedToday));
}

async function loadCommitmentsNow(tx: Tx, projectId: string, userId: string, pinnedToday: string | undefined): Promise<CommitmentsData | null> {
  const data = await readPlan(tx, projectId, userId);
  if (!data) return null;
  const { snapshot, calendar } = computePlan(data, todayIn(data.project.time_zone, pinnedToday));
  const checkins = await readCheckins(tx, projectId);
  const accepts = await acceptedBy(tx, data);
  const commitments = buildCommitments({
    today: snapshot.today,
    tasks: [...commitmentTasks(snapshot), ...(await flowCommitmentTasks(tx, data, snapshot.today))].map((t) => ({ ...t, acceptedBy: accepts(t.id) })),
    links: snapshot.links,
    checkins,
    managerPersonId: snapshot.managerPersonId,
    keyTaskId: snapshot.keyDate?.taskId ?? null,
    stuckToday: await stuckCommitments(tx, projectId, data.agile, snapshot.today),
  });
  const own = commitments.map((c) => (c.dueSource === 'deadline' && data.off.has(c.taskId) ? { ...c, off: data.off.get(c.taskId)! } : c));
  return { snapshot, calendar, checkins, commitments: own };
}

/** The project's date, where the project is, unless tests pin it. Readable by anyone who can see the project. */
export async function projectToday(tx: Tx, projectId: string, pinnedToday: string | undefined): Promise<string | null> {
  const row = (await tx.execute<{ time_zone: string }>(sql`select time_zone from project where id = ${projectId}`)).rows[0];
  return row ? todayIn(row.time_zone, pinnedToday) : null;
}

/** The caller's person record on the project, if they have one. */
export async function myPerson(tx: Tx, projectId: string): Promise<string | null> {
  const row = (await tx.execute<{ id: string }>(sql`select id from person where project_id = ${projectId} and user_id = app.user_id() limit 1`)).rows[0];
  return row?.id ?? null;
}

export interface Evidence {
  taskId: string;
  /** Names the last comment and check-in, so the same evidence is drafted once. */
  key: string;
  last: CheckinInput | null;
  comments: { id: string; body: string }[];
}

/** Comments read for a draft: the latest twenty, each cut to a length a person writes in one go. */
const MAX_COMMENTS = 20;
const MAX_COMMENT_CHARS = 2000;

/**
 * For each open commitment the caller owns, the comments they wrote on it since their last
 * check-in. A commitment with no such comments has no evidence and gets no draft.
 */
export async function myEvidence(tx: Tx, data: CommitmentsData, personId: string, onlyTask?: string): Promise<Evidence[]> {
  const mine = data.commitments.filter((c) => !c.kept && c.owners.some((o) => o.personId === personId) && (!onlyTask || c.taskId === onlyTask));
  if (mine.length === 0) return [];
  const comments = (
    await tx.execute<{ id: string; task_id: string; body: string; created_at: Date }>(
      sql`select c.id, c.task_id, c.body, c.created_at from task_comment c
          where c.project_id = ${data.snapshot.projectId} and c.author_id = app.user_id()
            and c.task_id = any(${sql.param(mine.map((c) => c.taskId))}::uuid[])
          order by c.created_at, c.id`,
    )
  ).rows;
  const out: Evidence[] = [];
  for (const c of mine) {
    const last = data.checkins.filter((k) => k.taskId === c.taskId && k.personId === personId).at(-1) ?? null;
    const since = comments.filter((k) => k.task_id === c.taskId && (!last || new Date(k.created_at).toISOString() > last.createdAt)).slice(-MAX_COMMENTS);
    if (since.length === 0) continue;
    out.push({
      taskId: c.taskId,
      key: `${since.at(-1)!.id}:${last?.id ?? 'none'}`,
      last,
      comments: since.map((k) => ({ id: k.id, body: k.body.slice(0, MAX_COMMENT_CHARS) })),
    });
  }
  return out;
}
