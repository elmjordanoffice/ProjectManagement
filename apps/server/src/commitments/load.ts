/**
 * Commitments as the server reads them (docs/commitments.md): the Project plan, scheduled, with
 * the owners' check-ins, turned into commitments by packages/domain. Read under the caller's
 * row-level security, so a person sees only what the plan shows them.
 */
import { sql, type Tx } from '@almodeer/db';
import { buildCommitments, type CheckinInput, type Commitment, type CommitmentTaskInput, type Confidence } from '@almodeer/domain';
import type { Calendar } from '@almodeer/schedule';
import { computePlan, readPlan, todayIn, type PlanSnapshot } from '../plan/snapshot';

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
    baselineFinish: t.baseline?.finish ?? null,
    percentComplete: t.percentComplete,
    status: t.status,
    progress: t.progress,
    critical: t.critical,
    totalSlack: t.totalSlack,
    assignees: t.assignees.map((a) => a.personId),
    owedToPartyId: t.owedToPartyId,
    notes: t.notes,
  }));
}

/** The project's commitments as the caller sees them, or null when they do not see the plan. */
export async function loadCommitments(tx: Tx, projectId: string, userId: string, pinnedToday: string | undefined): Promise<CommitmentsData | null> {
  const data = await readPlan(tx, projectId, userId);
  if (!data) return null;
  const { snapshot, calendar } = computePlan(data, todayIn(data.project.time_zone, pinnedToday));
  const checkins = await readCheckins(tx, projectId);
  const commitments = buildCommitments({
    today: snapshot.today,
    tasks: commitmentTasks(snapshot),
    links: snapshot.links,
    checkins,
    managerPersonId: snapshot.managerPersonId,
  });
  return { snapshot, calendar, checkins, commitments };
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
