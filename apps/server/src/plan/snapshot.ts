/**
 * Reads a project's plan and computes its schedule. The database holds what people decide (the
 * outline, durations, links, constraints, assignments, progress); dates, slack and the critical
 * path come from packages/schedule on every read, so they never disagree with the links.
 */
import { sql, type Tx } from '@almodeer/db';
import type { PartyKind } from '@almodeer/domain';
import {
  createCalendar,
  formatPredecessors,
  schedule,
  variance,
  type Calendar,
  type ConstraintType,
  type Issue,
  type LinkType,
  type Progress,
  type ScheduleResult,
} from '@almodeer/schedule';

/** The step between sibling positions, so a task can be added between two others without moving them. */
export const POSITION_GAP = 1024;

export type TaskStatus = 'not_started' | 'in_progress' | 'done';
export type LagUnit = 'd' | '%';
export type ScheduleMode = 'auto' | 'manual';

export type TaskRow = {
  id: string;
  parent_id: string | null;
  position: number;
  name: string;
  duration: number;
  mode: ScheduleMode;
  manual_start: string | null;
  constraint_type: ConstraintType;
  constraint_date: string | null;
  deadline: string | null;
  deadline_source: string | null;
  alt_deadline: string | null;
  alt_deadline_source: string | null;
  percent_complete: number;
  status: TaskStatus;
  notes: string | null;
  owed_to_party_id: string | null;
  version: number;
  comments: number;
};

export type LinkRow = {
  id: string;
  predecessor_id: string;
  successor_id: string;
  type: LinkType;
  lag: number;
  lag_unit: LagUnit;
  version: number;
};

type AssignmentRow = {
  task_id: string;
  person_id: string;
  allocation: number;
};

type PersonRow = {
  id: string;
  name: string;
  role_title: string | null;
  party_id: string;
  party_name: string;
  party_kind: PartyKind;
  user_id: string | null;
};

type PartyRow = { id: string; name: string; kind: PartyKind };

type ProjectRow = {
  starts_on: string | null;
  finishes_on: string | null;
  working_weekdays: number[];
  holidays: string[];
  time_zone: string;
  version: number;
  manages: boolean;
  role: string | null;
};

type BaselineRow = {
  saved_at: Date;
  saved_by: string | null;
  tasks: Record<string, { start: string; finish: string; duration: number }>;
};

/** Everything stored about one project's plan, as read under the person's row-level security. */
export interface PlanData {
  projectId: string;
  project: ProjectRow;
  tasks: TaskRow[];
  links: LinkRow[];
  assignments: AssignmentRow[];
  people: PersonRow[];
  parties: PartyRow[];
  baseline: BaselineRow | null;
  /** The project manager's person record. */
  managerPersonId: string | null;
  myUserId: string;
}

export async function readPlan(tx: Tx, projectId: string, myUserId: string): Promise<PlanData | null> {
  const project = (
    await tx.execute<ProjectRow>(sql`select starts_on::text, finishes_on::text, working_weekdays, holidays::text[] as holidays, time_zone, version,
                                            app.manages_project(id) as manages, app.project_role(id)::text as role
                                     from project where id = ${projectId} and app.sees_plan(id)`)
  ).rows[0];
  if (!project) return null;
  // One connection answers one query at a time, so these run in turn.
  const tasks = await tx.execute<TaskRow>(sql`select t.id, t.parent_id, t.position, t.name, t.duration, t.mode, t.manual_start::text, t.constraint_type,
                                 t.constraint_date::text, t.deadline::text, t.deadline_source, t.alt_deadline::text, t.alt_deadline_source, t.percent_complete, t.status, t.notes, t.owed_to_party_id, t.version,
                                 (select count(*)::int from task_comment c where c.task_id = t.id) as comments
                          from plan_task t where t.project_id = ${projectId} order by t.parent_id nulls first, t.position, t.created_at`);
  const links = await tx.execute<LinkRow>(sql`select id, predecessor_id, successor_id, type, lag, lag_unit, version from task_link
                          where project_id = ${projectId} order by created_at, id`);
  const assignments = await tx.execute<AssignmentRow>(sql`select task_id, person_id, allocation from task_assignment where project_id = ${projectId} order by created_at, id`);
  const people = await tx.execute<PersonRow>(sql`select pe.id, pe.name, pe.role_title, pe.party_id, pa.name as party_name, pa.kind as party_kind, pe.user_id
                            from person pe join party pa on pa.id = pe.party_id
                            where pe.project_id = ${projectId}
                            order by array_position(array['internal','sponsor','client','vendor','partner']::party_kind[], pa.kind), pe.name`);
  const parties = await tx.execute<PartyRow>(sql`select id, name, kind from party where project_id = ${projectId}
                           order by array_position(array['internal','sponsor','client','vendor','partner']::party_kind[], kind), name`);
  const baseline = await tx.execute<BaselineRow>(sql`select b.saved_at, u.name as saved_by, b.tasks from plan_baseline b left join app_user u on u.id = b.saved_by
                              where b.project_id = ${projectId} order by b.saved_at desc limit 1`);
  const manager = await tx.execute<{ person_id: string }>(sql`select pe.id as person_id from project_member m join person pe on pe.project_id = m.project_id and pe.user_id = m.user_id
                                        where m.project_id = ${projectId} and m.role = 'manager' limit 1`);
  return {
    projectId,
    project,
    tasks: tasks.rows,
    links: links.rows,
    assignments: assignments.rows,
    people: people.rows,
    parties: parties.rows,
    baseline: baseline.rows[0] ?? null,
    managerPersonId: manager.rows[0]?.person_id ?? null,
    myUserId,
  };
}

/** Today's date where the project is, unless tests pin it. */
export function todayIn(timeZone: string, pinned?: string): string {
  if (pinned) return pinned;
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function calendarOf(project: Pick<ProjectRow, 'working_weekdays' | 'holidays'>): Calendar {
  return createCalendar({ workingWeekdays: project.working_weekdays, holidays: project.holidays });
}

export interface PlanTaskView {
  id: string;
  parentId: string | null;
  /** The row number shown in the plan and used in the predecessors column. */
  row: number;
  wbs: string;
  level: number;
  name: string;
  summary: boolean;
  milestone: boolean;
  mode: ScheduleMode;
  manualStart: string | null;
  /** Working days; for a summary, the working days its tasks span. */
  duration: number;
  constraint: { type: ConstraintType; date: string | null };
  deadline: string | null;
  /** Where the contract sets the deadline, such as "Clause 4.4". */
  deadlineSource: string | null;
  /** A second date the contract gives for the same deadline, open with the client until settled. */
  altDeadline: { date: string; source: string | null } | null;
  percentComplete: number;
  status: TaskStatus;
  notes: string | null;
  start: string;
  finish: string;
  lateStart: string;
  lateFinish: string;
  totalSlack: number;
  freeSlack: number;
  critical: boolean;
  deadlineMissed: boolean;
  progress: Progress;
  /** As MS Project writes them: "3", "5SS+2d", "7FF-1d". */
  predecessors: string;
  assignees: { personId: string; allocation: number }[];
  baseline: { start: string; finish: string; duration: number } | null;
  /** Working days later (positive) or earlier than the baseline. */
  variance: { startDays: number; finishDays: number } | null;
  /** Everything this task waits for is done (or started, for start-to-start links). */
  ready: boolean;
  /** The tasks it still waits for. */
  waitingOn: string[];
  commentCount: number;
  /** The party outside the team the task is owed to, such as the client for a contract milestone. */
  owedToPartyId: string | null;
  version: number;
}

export interface PlanLinkView {
  id: string;
  predecessorId: string;
  successorId: string;
  type: LinkType;
  lag: number;
  lagUnit: LagUnit;
  version: number;
}

export interface PlanPerson {
  id: string;
  name: string;
  roleTitle: string | null;
  partyId: string;
  partyName: string;
  partyKind: PartyKind;
  hasAccount: boolean;
}

export interface PlanParty {
  id: string;
  name: string;
  kind: PartyKind;
}

export interface PlanSnapshot {
  projectId: string;
  today: string;
  projectStart: string;
  projectFinish: string;
  /** The finish date in the contract, when the project records one. */
  contractFinish: string | null;
  calendar: { workingWeekdays: number[]; holidays: string[]; timeZone: string; version: number };
  canEdit: boolean;
  /** The person record of whoever is reading, so the app can show "my tasks". */
  myPersonId: string | null;
  myRole: string | null;
  /** Whose workload the reader may see, so the app offers the Workload view only to those it serves. */
  workload: WorkloadScope;
  tasks: PlanTaskView[];
  links: PlanLinkView[];
  people: PlanPerson[];
  parties: PlanParty[];
  /** The project manager's person record, who waits on what nobody else does. */
  managerPersonId: string | null;
  criticalPath: string[];
  issues: Issue[];
  baseline: { savedAt: Date; savedBy: string | null } | null;
  /**
   * The milestone that carries the contract's finish date (its deadline is the project's "finishes
   * on" date), such as Go-live: the date the header leads with. Null when no milestone carries it.
   */
  keyDate: { taskId: string; name: string; deadline: string; source: string | null; planned: string; late: boolean } | null;
  /** Where the plan's own work ends, and the top-level phase that ends last there. */
  planEnd: { finish: string; phase: string | null };
  /** Waiting tasks are not counted as behind: what they wait for is (UX-13). */
  counts: { tasks: number; late: number; behind: number; critical: number; deadlinesMissed: number; done: number };
}

export type WorkloadScope = 'everyone' | 'mine' | null;

/**
 * Whose workload someone sees: the manager and co-manager see everyone's; a team member sees their
 * own once they are on the project's team list (a person record linked to them), since until then
 * nothing is assigned to them; everyone else sees none. The workload API and the plan both use it.
 */
export function workloadScope(project: { manages: boolean; role: string | null }, me: { id: string } | undefined): WorkloadScope {
  if (project.manages) return 'everyone';
  return project.role === 'team' && me ? 'mine' : null;
}

/** Computes the schedule and everything the plan and task screens show. */
export function computePlan(data: PlanData, today: string): { snapshot: PlanSnapshot; result: ScheduleResult; calendar: Calendar } {
  const calendar = calendarOf(data.project);
  const parents = new Set(data.tasks.map((t) => t.parent_id).filter((p): p is string => p !== null));
  const projectStart = data.project.starts_on ?? today;
  const result = schedule({
    projectStart,
    calendar,
    statusDate: today,
    tasks: data.tasks.map((t) => ({
      id: t.id,
      parentId: t.parent_id,
      order: t.position,
      duration: t.duration,
      mode: t.mode,
      start: t.manual_start,
      constraint: { type: t.constraint_type, date: t.constraint_date },
      deadline: t.deadline,
      percentComplete: t.percent_complete,
    })),
    links: data.links.map((l) => ({
      id: l.id,
      predecessorId: l.predecessor_id,
      successorId: l.successor_id,
      type: l.type,
      lag: { value: l.lag, unit: l.lag_unit },
    })),
  });

  const rowOf = new Map(result.tasks.map((t, i) => [t.id, i + 1]));
  const byId = new Map(data.tasks.map((t) => [t.id, t]));
  const incoming = new Map<string, LinkRow[]>();
  for (const link of data.links) {
    const list = incoming.get(link.successor_id) ?? [];
    list.push(link);
    incoming.set(link.successor_id, list);
  }
  const assigned = new Map<string, { personId: string; allocation: number }[]>();
  for (const a of data.assignments) {
    const list = assigned.get(a.task_id) ?? [];
    list.push({ personId: a.person_id, allocation: a.allocation });
    assigned.set(a.task_id, list);
  }

  const planOrder = new Map(result.tasks.map((t, i) => [t.id, i]));
  const tasks = result.tasks.map((s): PlanTaskView => {
    const row = byId.get(s.id)!;
    const summary = parents.has(s.id);
    const links = (incoming.get(s.id) ?? []).filter((l) => !parents.has(l.predecessor_id) && !summary);
    // Finish-to-start waits for the work before to be done; start-to-start waits for it to start.
    // Finish-to-finish and start-to-finish limit the end, not the start, so they never hold a task back.
    const waitingOn = links
      .filter((l) => {
        const before = byId.get(l.predecessor_id);
        if (!before) return false;
        if (l.type === 'FS') return before.status !== 'done';
        if (l.type === 'SS') return before.status === 'not_started';
        return false;
      })
      .map((l) => l.predecessor_id)
      // In the plan's own order, so the task named first is the same every time (links made at once have no order of their own).
      .sort((a, b) => (planOrder.get(a) ?? 0) - (planOrder.get(b) ?? 0));
    const saved = data.baseline?.tasks[s.id] ?? null;
    return {
      id: s.id,
      parentId: row.parent_id,
      row: rowOf.get(s.id)!,
      wbs: s.wbs,
      level: s.level,
      name: row.name,
      summary,
      milestone: s.milestone,
      mode: row.mode,
      manualStart: row.manual_start,
      duration: s.duration,
      constraint: { type: row.constraint_type, date: row.constraint_date },
      deadline: row.deadline,
      deadlineSource: row.deadline ? row.deadline_source : null,
      altDeadline: row.alt_deadline ? { date: row.alt_deadline, source: row.alt_deadline_source } : null,
      percentComplete: s.percentComplete,
      status: summary ? (s.percentComplete >= 100 ? 'done' : s.percentComplete > 0 ? 'in_progress' : 'not_started') : row.status,
      notes: row.notes,
      start: s.start,
      finish: s.finish,
      lateStart: s.lateStart,
      lateFinish: s.lateFinish,
      totalSlack: s.totalSlack,
      freeSlack: s.freeSlack,
      critical: s.critical,
      deadlineMissed: s.deadlineMissed,
      progress: s.progress,
      predecessors: formatPredecessors(
        (incoming.get(s.id) ?? []).map((l) => ({ predecessorId: l.predecessor_id, type: l.type, lag: { value: l.lag, unit: l.lag_unit } })),
        (id) => rowOf.get(id),
      ),
      assignees: summary ? [] : (assigned.get(s.id) ?? []),
      baseline: saved,
      variance: saved ? variance(s, saved, calendar) : null,
      ready: !summary && row.status !== 'done' && waitingOn.length === 0,
      waitingOn,
      commentCount: row.comments,
      owedToPartyId: summary ? null : row.owed_to_party_id,
      version: row.version,
    };
  });

  const leaves = tasks.filter((t) => !t.summary);
  const me = data.people.find((p) => p.user_id === data.myUserId);
  const contractFinish = data.project.finishes_on;
  // The last-planned milestone due on the contract's finish date, when there are several.
  const key = contractFinish
    ? leaves.filter((t) => t.milestone && t.deadline === contractFinish).sort((a, b) => b.finish.localeCompare(a.finish))[0]
    : undefined;
  const lastPhase = tasks.filter((t) => t.parentId === null && t.finish === result.projectFinish).at(-1);
  const snapshot: PlanSnapshot = {
    projectId: data.projectId,
    today,
    projectStart: result.projectStart,
    projectFinish: result.projectFinish,
    contractFinish,
    calendar: {
      workingWeekdays: [...data.project.working_weekdays].sort((a, b) => a - b),
      holidays: data.project.holidays,
      timeZone: data.project.time_zone,
      version: data.project.version,
    },
    canEdit: data.project.manages,
    myPersonId: me?.id ?? null,
    myRole: data.project.role,
    workload: workloadScope(data.project, me),
    tasks,
    links: data.links.map((l) => ({
      id: l.id,
      predecessorId: l.predecessor_id,
      successorId: l.successor_id,
      type: l.type,
      lag: l.lag,
      lagUnit: l.lag_unit,
      version: l.version,
    })),
    people: data.people.map((p) => ({
      id: p.id,
      name: p.name,
      roleTitle: p.role_title,
      partyId: p.party_id,
      partyName: p.party_name,
      partyKind: p.party_kind,
      hasAccount: p.user_id !== null,
    })),
    parties: data.parties,
    managerPersonId: data.managerPersonId,
    criticalPath: result.criticalPath,
    issues: result.issues,
    baseline: data.baseline ? { savedAt: new Date(data.baseline.saved_at), savedBy: data.baseline.saved_by } : null,
    keyDate: key
      ? { taskId: key.id, name: key.name, deadline: key.deadline!, source: key.deadlineSource, planned: key.finish, late: key.finish > key.deadline! }
      : null,
    planEnd: { finish: result.projectFinish, phase: lastPhase?.name ?? null },
    counts: {
      tasks: leaves.length,
      late: leaves.filter((t) => t.progress === 'late').length,
      behind: leaves.filter((t) => t.progress === 'behind' && t.waitingOn.length === 0).length,
      critical: leaves.filter((t) => t.critical).length,
      deadlinesMissed: tasks.filter((t) => t.deadlineMissed).length,
      done: leaves.filter((t) => t.status === 'done').length,
    },
  };
  return { snapshot, result, calendar };
}
