/**
 * Reads a project's plan and computes its schedule. The database holds what people decide (the
 * outline, durations, links, constraints, assignments, progress); dates, slack and the critical
 * path come from packages/schedule on every read, so they never disagree with the links.
 */
import { sql, type Tx } from '@almodeer/db';
import { sprintTotals, tenthsOf } from '../agile/totals';
import { daysOff } from '../living/daysOff';
import { acceptedMilestones, deliveredMilestones, doneDays } from '../status/doneDays';
import { sharedLoad } from '../today/shared';
import { contractDatesOf, contractDateState, countedDeadline, deadlinesOf, deliveredOf, dueOf, flowReleaseForecasts, isLate, isWaiting, projectDayOf, releaseForecasts, unlinkedAmong, unlinkedOf, waitingOnOf, type ContractDateState, type DayOff, type Delivered, type DeliveredTo, type DueSource, type FinishForecast, type GivenDate, type PartyKind, type SprintTotals } from '@almodeer/domain';
import {
  createCalendar,
  formatPredecessors,
  moveUnfinishedWork,
  outline,
  schedule,
  sprintEngineInput,
  sprintSchedule,
  variance,
  type Calendar,
  type ConstraintType,
  type Issue,
  type LinkType,
  type MoveInput,
  type MoveResult,
  type MoveTaskInput,
  type Progress,
  type ScheduledTask,
  type ScheduleResult,
  type SprintState,
} from '@almodeer/schedule';

/** The step between sibling positions, so a task can be added between two others without moving them. */
export const POSITION_GAP = 1024;

export type TaskStatus = 'not_started' | 'in_progress' | 'done';
export type LagUnit = 'd' | '%';
export type ScheduleMode = 'auto' | 'manual';

export type TaskRow = {
  id: string;
  /** When the percent first rose above 0 and when it reached 100 (migration 0100); read where the plan is. */
  actual_start_on?: string | null;
  actual_finish_on?: string | null;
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
  /**
   * How far it has come, and its status, as every page reads them: a milestone its party has accepted is done
   * (`isMet` in packages/domain/src/acceptance.ts) before anyone marks it so, and `recorded` then holds what the
   * plan itself still says, which only the place that changes it reads.
   */
  percent_complete: number;
  status: TaskStatus;
  recorded?: { status: TaskStatus; percent: number } | null;
  notes: string | null;
  owed_to_party_id: string | null;
  version: number;
  comments: number;
  /** Work in sprints (docs/delivery-and-agile.md section 6.1): every row of a plan that runs no sprint is a task. */
  kind: TaskKind;
  in_sprints: boolean;
  planned_sprints: number | null;
  sprint_id: string | null;
  /** Points, as the database's numeric gives it. */
  estimate: string | null;
  /** Its place in the backlog: a backlog item has one, any other row none. */
  backlog_rank: string | null;
  /** The release a backlog item is planned for. */
  release_id: string | null;
};

/** The kind of a row of the plan: a task, or an epic, story or bug of work in sprints. */
export type TaskKind = 'task' | 'epic' | 'story' | 'bug';

/** A sprint as the Schedule reads it: its name, dates and state, and the phase it sits in on a Mixed project. */
export interface SprintLaneRow {
  id: string;
  number: number;
  /** The team's name, or null for "Sprint {n}" in the reader's language. */
  name: string | null;
  startsOn: string;
  endsOn: string;
  state: SprintState;
  phaseId: string | null;
}

/** A release and the milestone task it delivers, which the Schedule marks with it and places on its planned date (section 17.1). */
export type ReleaseRow = {
  id: string;
  number: number;
  name: string | null;
  milestone_id: string | null;
  /** The end of the last sprint planned for it, which the managers set (section 8.1). */
  planned_on: string | null;
  /** The day it was marked delivered. */
  delivered_on: string | null;
};

/** How the work runs, for a project whose work runs in sprints; null for every other project. */
type AgileRow = {
  approach: 'agile' | 'hybrid';
  cadence: 'sprints' | 'flow';
  sprint_weeks: number;
  estimates: 'points' | 'items';
  runs_sprints: boolean;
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
  has_account: boolean;
};

type PartyRow = { id: string; name: string; kind: PartyKind };

type ProjectRow = {
  starts_on: string | null;
  finishes_on: string | null;
  /** The milestone that is go-live (`app.benefit_start_milestone`). */
  go_live_id?: string | null;
  working_weekdays: number[];
  holidays: string[];
  time_zone: string;
  version: number;
  archived: boolean;
  manages: boolean;
  role: string | null;
  /** The first day the progress history covers (migration 0100). */
  progress_kept_from?: string | null;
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
  /** The day each done task was done, or null when none is recorded (apps/server/src/status/doneDays.ts). */
  doneDays: ReadonlyMap<string, string | null>;
  /** The milestones delivered and waiting for their party, each with the day it was delivered and whom it waits for. */
  delivered: ReadonlyMap<string, { deliveredOn: string; deliveredTo: DeliveredTo }>;
  /** The contract's own day behind each due date that stands for a day off (`daysOff`), as far as the person may read its clause. */
  off: ReadonlyMap<string, DayOff>;
  /**
   * How the work runs and its sprints, on a project whose work runs in sprints; null on every other
   * project. `done`: what each sprint finished, recorded at its close, and `finished`: in continuous
   * flow, the day each done item was finished, which the release forecasts are worked out from.
   */
  agile: (AgileRow & { sprints: SprintLaneRow[]; releases: ReleaseRow[]; done: ReadonlyMap<string, SprintTotals | null>; finished: ReadonlyMap<string, string> }) | null;
}

/**
 * The plan's rows as the person reads them. Within one digest of All my projects, read once and handed
 * to each route that reads it (apps/server/src/today/shared.ts); everywhere else, read each time.
 */
export function readPlan(tx: Tx, projectId: string, myUserId: string): Promise<PlanData | null> {
  return sharedLoad({ userId: myUserId }, `plan:${projectId}`, () => readPlanNow(tx, projectId, myUserId));
}

async function readPlanNow(tx: Tx, projectId: string, myUserId: string): Promise<PlanData | null> {
  const project = (
    await tx.execute<ProjectRow>(sql`select starts_on::text, finishes_on::text, app.benefit_start_milestone(id) as go_live_id, working_weekdays, holidays::text[] as holidays, time_zone, version, progress_kept_from::text,
                                            archived_on is not null as archived, app.manages_project(id) as manages, app.project_role(id)::text as role
                                     from project where id = ${projectId} and app.sees_plan(id)`)
  ).rows[0];
  if (!project) return null;
  // Asked for together, in one trip to the database.
  const [tasks, links, assignments, people, parties, baseline, manager, inSprints, accepted, done, delivered] = await Promise.all([
    tx.execute<TaskRow>(sql`select t.id, t.parent_id, t.position, t.name, t.duration, t.mode, t.manual_start::text, t.constraint_type,
                                 t.constraint_date::text, t.deadline::text, t.deadline_source, t.alt_deadline::text, t.alt_deadline_source, t.percent_complete, t.status, t.notes, t.owed_to_party_id, t.version,
                                 t.actual_start_on::text, t.actual_finish_on::text,
                                 (select count(*)::int from task_comment c where c.task_id = t.id) as comments,
                                 t.kind::text as kind, t.in_sprints, t.planned_sprints, t.sprint_id, t.estimate::text as estimate, t.backlog_rank, t.release_id
                          from plan_task t where t.project_id = ${projectId} order by t.parent_id nulls first, t.position, t.created_at`),
    tx.execute<LinkRow>(sql`select id, predecessor_id, successor_id, type, lag, lag_unit, version from task_link
                          where project_id = ${projectId} order by created_at, id`),
    tx.execute<AssignmentRow>(sql`select task_id, person_id, allocation from task_assignment where project_id = ${projectId} order by created_at, id`),
    tx.execute<PersonRow>(sql`select pe.id, pe.name, pe.role_title, pe.party_id, pa.name as party_name, pa.kind as party_kind, pe.user_id, app.has_account(pe.id) as has_account
                            from person pe join party pa on pa.id = pe.party_id
                            where pe.project_id = ${projectId}
                            order by array_position(array['internal','sponsor','client','vendor','partner']::party_kind[], pa.kind), pe.name`),
    tx.execute<PartyRow>(sql`select id, name, kind from party where project_id = ${projectId}
                           order by array_position(array['internal','sponsor','client','vendor','partner']::party_kind[], kind), name`),
    tx.execute<BaselineRow>(sql`select b.saved_at, u.name as saved_by, b.tasks from plan_baseline b left join app_user u on u.id = b.saved_by
                              where b.project_id = ${projectId} order by b.saved_at desc limit 1`),
    tx.execute<{ person_id: string }>(sql`select pe.id as person_id from project_member m join person pe on pe.project_id = m.project_id and pe.user_id = m.user_id
                                        where m.project_id = ${projectId} and m.role = 'manager' limit 1`),
    readSprints(tx, projectId),
    acceptedMilestones(tx, projectId),
    doneDays(tx, projectId),
    deliveredMilestones(tx, projectId),
  ]);
  const off = await daysOff(tx, projectId, tasks.rows.flatMap((t) => (t.alt_deadline ? [] : [{ id: t.id, deadline: t.deadline, deadlineSource: t.deadline_source }])), calendarOf(project));
  return {
    projectId,
    project,
    tasks: tasks.rows.map((t) =>
      t.status !== 'done' && accepted.has(t.id) ? { ...t, status: 'done' as const, percent_complete: 100, recorded: { status: t.status, percent: t.percent_complete } } : t,
    ),
    links: links.rows,
    assignments: assignments.rows,
    people: people.rows,
    parties: parties.rows,
    baseline: baseline.rows[0] ?? null,
    managerPersonId: manager.rows[0]?.person_id ?? null,
    myUserId,
    doneDays: done,
    delivered,
    off,
    agile: inSprints,
  };
}

/** How the work runs and its sprints: read only where the project's work runs in sprints or in flow, and null on every other plan. */
async function readSprints(tx: Tx, projectId: string): Promise<PlanData['agile']> {
  const agileRow = (
    await tx.execute<AgileRow>(sql`select p.approach::text as approach, a.cadence, a.sprint_weeks, a.estimates::text as estimates, app.runs_sprints(p.id) as runs_sprints
                                   from project p join agile_setup a on a.project_id = p.id
                                   where p.id = ${projectId} and app.works_agile(p.id) and p.approach in ('agile', 'hybrid')`)
  ).rows[0];
  if (!agileRow) return null;
  const sprints = (
    await tx.execute<{ id: string; number: number; name: string | null; starts_on: string; ends_on: string; state: SprintState; phase_id: string | null; done_items: number | null; done_points: string | null; done_unestimated: number | null }>(
      sql`select id, number, name, starts_on::text, ends_on::text, state::text as state, phase_id, done_items, done_points::text, done_unestimated
          from sprint where project_id = ${projectId} order by starts_on, number`,
    )
  ).rows;
  const releases = (await tx.execute<ReleaseRow>(sql`select id, number, name, milestone_id, planned_on::text, delivered_on::text from release where project_id = ${projectId} order by number`)).rows;
  // In continuous flow, the day each done item last came into done by a move made here, as the status evidence counts it (app.agile_evidence): Jira's history is not the team's pace.
  const finished =
    agileRow.cadence === 'flow'
      ? (
          await tx.execute<{ id: string; on: string }>(
            sql`select f.task_id as id, f.on_day::text as on
                from (select distinct on (y.task_id) y.task_id, y.on_day, y.cause
                      from (select st.task_id, st.on_day, st.at, st.id, st.status, st.cause, lag(st.status) over (partition by st.task_id order by st.at, st.id) as before
                            from item_state st where st.project_id = ${projectId}) y
                      join plan_task t on t.id = y.task_id and t.status = 'done' and t.backlog_rank is not null
                      where y.status = 'done' and y.before is distinct from 'done'
                      order by y.task_id, y.at desc, y.id desc) f
                where f.cause <> 'jira'`,
          )
        ).rows
      : [];
  return {
    ...agileRow,
    sprints: sprints.map((r): SprintLaneRow => ({ id: r.id, number: r.number, name: r.name, startsOn: r.starts_on, endsOn: r.ends_on, state: r.state, phaseId: r.phase_id })),
    releases,
    done: new Map(sprints.map((r) => [r.id, sprintTotals(r.done_items, r.done_points, r.done_unestimated)])),
    finished: new Map(finished.map((f) => [f.id, f.on])),
  };
}

/** What writes a day in a time zone, kept: making one costs more than the rest of many a request. */
const dayWriters = new Map<string, Intl.DateTimeFormat>();

/** Today's date where the project is, unless tests pin it; or what the date was there at another moment. */
export function todayIn(timeZone: string, pinned?: string, at = new Date()): string {
  if (pinned) return pinned;
  let writer = dayWriters.get(timeZone);
  if (!writer) dayWriters.set(timeZone, (writer = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })));
  return writer.format(at);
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
  /** The contract sets a date for it (`isContractDate` in packages/domain/src/status.ts), whatever its length; false for a summary. */
  contractDate: boolean;
  /**
   * A milestone the contract dates, neither done nor delivered, that no work leads to yet (`unlinkedAmong` in packages/domain, E185).
   * It stands on the date it was given whatever the plan does, so it is expected on no day, and on no page is it on time.
   */
  unlinked: boolean;
  percentComplete: number;
  /** On a task marked done, in the plan as it is read (`plan.get`): the share of it that was done before, which it has again once it is taken up again. */
  shareBefore?: number;
  status: TaskStatus;
  /** On a milestone its party has accepted that nobody has marked done yet: what the plan itself says of it, which marking it done changes. Null for any other row. */
  recorded: { status: TaskStatus; percent: number } | null;
  notes: string | null;
  /** The plan's own dates, as linked: "planned". With work late, `finish` is not when it will happen; `expected` is. */
  start: string;
  finish: string;
  /**
   * When it is expected if the rest goes to plan: its finish once unfinished work is moved to after today.
   * Null for a milestone the contract dates while no work leads to it (`unlinked`).
   * An item dated by its sprint takes its sprint's last day. Null once done, and when the plan holds it to a
   * day that has passed.
   */
  expected: string | null;
  /**
   * The days what is left of it falls on: its planned dates while they are ahead, and, once they have passed,
   * the days "Move unfinished work to after today" would give it, from the day the rest of it resumes for
   * work under way. The workload counts these days, so late work still weighs on someone, on top of what the
   * Schedule already gives them. Null once done, and for a summary.
   */
  left: { start: string; finish: string } | null;
  /**
   * For work that waits: the day it can start if the rest goes to plan, its start once unfinished work is
   * moved to after today. The Schedule may still plan days for it before then. Null for work that can start,
   * and for work dated by its sprint.
   */
  canStartOn: string | null;
  /** An epic's items that are in no sprint yet, so have no dates and no rows here, though its progress counts them; null for any other row. */
  notInSprint: number | null;
  /**
   * What a phase that runs in sprints and an epic hold: whether their percent counts points or items, and how many of their
   * items have no row here, as they are in no sprint. Whoever counts their pieces adds those, so that nothing reads as done
   * while some of it waits in the backlog. Null for any other row.
   */
  holds: { by: 'points' | 'items'; out: { all: number; done: number } } | null;
  /** The milestone of a release: when the release is likely to be finished at the pace so far; null for any other row, and with no forecast. */
  atPace: string | null;
  /** The day it was done (`doneDays`); null while it is not, and when no day is recorded. A summary's is its last task's. */
  doneOn: string | null;
  /**
   * There when it is a milestone delivered and waiting for its party (`isDelivered` in packages/domain/src/trouble.ts):
   * the day, and how many calendar days after its date. It is then neither done, late, behind nor waiting, and no
   * day is given for it to land.
   */
  delivered?: Delivered | null;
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
  /**
   * When it is due (`dueOf` in packages/domain/src/trouble.ts): the contract's deadline, else its finish
   * in the saved baseline, else its planned finish, and where that comes from. A summary is due when the
   * contract says, or not at all.
   */
  due: string | null;
  dueSource: DueSource | null;
  /** The contract's days for it, the earlier first: none, one, or two while it gives two (`deadlinesOf`). The first is its `due`, and the one that counts. */
  deadlines: GivenDate[];
  /** The contract's own day, where that is a day off and its one deadline the working day before it: both are said, the contract's first. */
  off: DayOff | null;
  /** Not done, not delivered and past its due date; the same test as its commitment's. A phase is late while a piece in it is. */
  late: boolean;
  /** It has not started, and something before it still keeps it from starting (`waitingOn`). A phase waits when it has fallen back only because its pieces wait. */
  waiting: boolean;
  /** Below its plan on its own work: not late, and nothing before it holds it up. A phase is behind while a piece in it is. */
  behind: boolean;
  /** Everything this task waits for is done (or started, for start-to-start links), and it is itself neither done nor delivered. */
  ready: boolean;
  /** The tasks it still waits for. */
  waitingOn: string[];
  commentCount: number;
  /** The party outside the team the task is owed to, such as the client for a contract milestone. */
  owedToPartyId: string | null;
  version: number;
  /** Work in sprints (docs/delivery-and-agile.md sections 5.3, 6.1 and 17.1); a task with none of it on every other plan. */
  kind: TaskKind;
  /** A top-level row that runs in sprints: one block of its planned sprints. */
  inSprints: boolean;
  plannedSprints: number | null;
  /** The sprint it is dated by: its own, or the item's it is a sub-task of. */
  sprintId: string | null;
  /** The team's estimate in points, on a backlog item. */
  estimate: number | null;
  /** Dated by its sprint, or by the items it holds, rather than by the engine: links never move it. */
  sprintDated: boolean;
  /** When it really started and finished, kept from Phase 4a (docs/foresight.md section 4). */
  actualStartOn: string | null;
  actualFinishOn: string | null;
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
  /** Whether they can answer for themselves: they have an account, and it is on the project. */
  hasAccount: boolean;
  /** False once they were removed: what is theirs stays theirs by name, and nothing more is given to them. */
  onProject: boolean;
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
  /** The first day the progress history covers, for a task's actual dates (docs/foresight.md section 4). */
  progressKeptFrom: string | null;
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
  baseline: { savedOn: string; savedBy: string | null } | null;
  /**
   * The milestone that carries the contract's finish date (its deadline is the project's "finishes
   * on" date), such as Go-live. Null when no milestone carries it. `planned` is the plan's own date, for
   * the Schedule's cells and the move of unfinished work alone; `expected` is its date if the rest goes to
   * plan, and `doneOn` the day it was done, never the planned day (E144); `delivered`, the day it was delivered
   * while it waits for its party (E168). Its date at the pace so far is
   * the finish forecast's, which `status.read` returns. `unlinked`: no work leads to it (`isUnlinked` in packages/domain),
   * so `planned` is only the date it was given and it is expected on no day; it says when the open work ends instead.
   */
  keyDate: { taskId: string; name: string; deadline: string; source: string | null; planned: string; late: boolean; expected: string | null; doneOn: string | null; delivered?: Delivered; unlinked?: NonNullable<FinishForecast['unlinked']> } | null;
  /** Where the plan's own work ends, whatever day a go-live that no work leads to was given, and the top-level phase that ends last there; `expected`: where it ends if the rest goes to plan, null once nothing is left. */
  planEnd: { finish: string; phase: string | null; expected: string | null };
  /**
   * `late`: past the due date, as `isLate` tells it. `behind`: less done than planned on work that is
   * neither waiting nor late (UX-13): what a waiting task waits for is counted, not the task.
   * `datesMissed`: contract dates that have passed with their work not done; `datesExpectedMissed`: those
   * still ahead that the work passes even if the rest goes to plan. They are two counts, never one.
   * `datesMetLate`: those whose work was done or delivered after the date. `noDatePassed`: there are contract dates,
   * and none of them passed before its work was done or delivered, as far as every such day is known. `datesUnlinked`: those
   * still open that no work leads to, go-live's among them, of which the plan says nothing.
   */
  counts: { tasks: number; late: number; behind: number; critical: number; datesMissed: number; datesExpectedMissed: number; datesUnlinked: number; datesMetLate: number; noDatePassed: boolean; done: number };
  /**
   * Work in sprints (docs/delivery-and-agile.md section 17.1), on a project whose work runs in sprints;
   * null on every other project. The sprint lane's sprints, and how many backlog items are in no sprint
   * yet, which are not on the Schedule.
   */
  agile: {
    approach: 'agile' | 'hybrid';
    /** In continuous flow (3f-b) the Schedule holds milestones and releases, and no lane of sprints: items carry no dates. */
    cadence: 'sprints' | 'flow';
    sprintWeeks: number;
    estimates: 'points' | 'items';
    /** The managers and the team lead: they lay out planned sprints. */
    runsSprints: boolean;
    sprints: SprintLaneRow[];
    notInSprint: number;
    /** Each release with a milestone, marked on it: its items done of their scope, in points or, when one has no estimate, in items. */
    releases: { number: number; name: string | null; milestoneId: string; unit: 'points' | 'items'; done: number; scope: number }[];
  } | null;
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

/** A backlog row of work in sprints: an epic, story or bug, or a task with a place in the backlog. */
const isBacklogRow = (t: TaskRow) => t.kind !== 'task' || t.backlog_rank !== null;

/** The backlog items under an epic, whether or not they are in a sprint yet. */
function itemsOf(tasks: readonly TaskRow[], epicId: string): TaskRow[] {
  return tasks.filter((t) => t.parent_id === epicId).flatMap((t) => [...(t.backlog_rank !== null && t.kind !== 'epic' ? [t] : []), ...itemsOf(tasks, t.id)]);
}

/** What the engine needs to schedule a plan whose work runs in sprints: its phases, items and sprints, and each phase's progress. */
export function sprintPartsOf(data: PlanData, agile: NonNullable<PlanData['agile']>) {
  const phases = data.tasks.filter((t) => t.in_sprints && t.parent_id === null);
  const phaseIds = new Set(phases.map((p) => p.id));
  const parentOf = new Map(data.tasks.map((t) => [t.id, t.parent_id]));
  const phaseOf = (id: string): string | null => {
    for (let at = parentOf.get(id) ?? null; at; at = parentOf.get(at) ?? null) if (phaseIds.has(at)) return at;
    return null;
  };
  const items = data.tasks.filter(isBacklogRow);
  const work = items.filter((t) => t.kind !== 'epic' && t.backlog_rank !== null);
  const countedBy = (list: readonly TaskRow[]): 'points' | 'items' => (agile.estimates === 'items' || list.some((i) => i.estimate === null) ? 'items' : 'points');
  /** Points done of scope, or items done of all when one has no estimate or the project counts items (decision E48). */
  const doneShare = (list: TaskRow[]): number => {
    if (list.length === 0) return 0;
    const byItems = countedBy(list) === 'items';
    const size = (i: TaskRow) => (byItems ? 1 : Number(i.estimate));
    const total = list.reduce((n, i) => n + size(i), 0);
    return total === 0 ? 0 : (100 * list.filter((i) => i.status === 'done').reduce((n, i) => n + size(i), 0)) / total;
  };
  const percentOf = new Map<string, number>();
  for (const p of phases) percentOf.set(p.id, doneShare(work.filter((i) => phaseOf(i.id) === p.id)));
  return {
    parts: { phases: phases.map((p) => ({ id: p.id, plannedSprints: p.planned_sprints ?? 1 })), items: items.map((t) => ({ id: t.id, sprintId: t.sprint_id })), sprints: agile.sprints, sprintWeeks: agile.sprint_weeks },
    /** A phase's progress: its items' points done of their scope (section 5.3). */
    percentOf,
    doneShare,
    countedBy,
  };
}

/**
 * Where each milestone a release delivers is held (docs/delivery-and-agile.md sections 8.1 and 17.1):
 * no earlier than the release's planned date, the end of the last sprint planned for it, so the
 * Schedule, the plan set and the reports plan the handover where the release is planned. Its links can
 * still put it later. Empty on a project whose work does not run in sprints.
 */
export function releaseHolds(data: Pick<PlanData, 'agile'>): Map<string, string> {
  const holds = new Map<string, string>();
  for (const r of data.agile?.releases ?? []) if (r.milestone_id && r.planned_on) holds.set(r.milestone_id, r.planned_on);
  return holds;
}

/**
 * A task's constraint as the Schedule uses it: a milestone a release delivers starts no earlier than
 * the release's planned date (releaseHolds), unless the person fixed its date themselves (a manual
 * milestone, or a constraint other than "as soon as possible" or a sooner "start no earlier than").
 */
export function heldConstraint(t: Pick<TaskRow, 'id' | 'mode' | 'constraint_type' | 'constraint_date'>, holds: ReadonlyMap<string, string>): { type: ConstraintType; date: string | null } {
  const own = { type: t.constraint_type, date: t.constraint_date };
  const hold = holds.get(t.id);
  if (!hold || t.mode === 'manual') return own;
  if (own.type === 'ASAP' || (own.type === 'SNET' && own.date !== null && own.date < hold)) return { type: 'SNET', date: hold };
  return own;
}

/**
 * The mark each release puts on the milestone it delivers (section 17.1), "Release 1 · 60 of 96
 * points": its items' points done of their scope, or items when one has no estimate or the project
 * counts items (decision E48).
 */
function releaseMarks(data: PlanData, agile: NonNullable<PlanData['agile']>): NonNullable<PlanSnapshot['agile']>['releases'] {
  const rows = new Set(data.tasks.map((t) => t.id));
  return agile.releases.flatMap((r) => {
    if (!r.milestone_id || !rows.has(r.milestone_id)) return [];
    const own = data.tasks.filter((t) => t.release_id === r.id && t.backlog_rank !== null && t.kind !== 'epic');
    const unit = agile.estimates === 'points' && own.every((i) => i.estimate !== null) ? 'points' : 'items';
    // Tenths of a point, so sums of one-decimal estimates stay exact.
    const size = (i: TaskRow) => (unit === 'points' ? Math.round(Number(i.estimate) * 10) : 10);
    const sum = (list: TaskRow[]) => list.reduce((n, i) => n + size(i), 0) / 10;
    return [{ number: r.number, name: r.name, milestoneId: r.milestone_id, unit, done: sum(own.filter((i) => i.status === 'done')), scope: sum(own) }];
  });
}

/**
 * The Schedule of a plan whose work runs in sprints (docs/delivery-and-agile.md sections 5.3 and
 * 17.1; decision E47): each phase that runs in sprints is one block of its planned sprints, scheduled
 * by the engine with its links like any task, its progress its items' points done of their scope; each
 * item in a sprint takes its sprint's first and last day, never moved by links; an epic spans its
 * items' sprints; an item in no sprint has no dates and is not on the Schedule. The rows it returns are
 * in the outline's order, with the outline's numbers over the rows shown.
 */
function sprintPlan(data: PlanData, agile: NonNullable<PlanData['agile']>, calendar: Calendar, projectStart: string, today: string): { result: ScheduleResult; dated: Set<string>; sprintOf: Map<string, string | null>; countedBy: (list: readonly TaskRow[]) => 'points' | 'items' } {
  const { parts, percentOf, doneShare, countedBy } = sprintPartsOf(data, agile);
  const holds = releaseHolds(data);
  const result = sprintSchedule({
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
      constraint: heldConstraint(t, holds),
      deadline: countedDeadline({ deadline: t.deadline, altDeadline: t.alt_deadline }),
      percentComplete: percentOf.get(t.id) ?? t.percent_complete,
    })),
    links: data.links.map((l) => ({ id: l.id, predecessorId: l.predecessor_id, successorId: l.successor_id, type: l.type, lag: { value: l.lag, unit: l.lag_unit } })),
    ...parts,
  });

  // The rows shown: those the engine scheduled, and those in sprints that have dates.
  const engine = new Map(result.schedule.tasks.map((t) => [t.id, t]));
  const datedRows = new Map(result.dated.filter((d) => d.start !== null && d.finish !== null).map((d) => [d.id, d]));
  // A row is shown only under rows that are shown, so the outline never names a parent it leaves out.
  const dated = (id: string) => engine.has(id) || datedRows.has(id);
  const parentOf = new Map(data.tasks.map((t) => [t.id, t.parent_id]));
  const under = (id: string): boolean => {
    for (let at = parentOf.get(id) ?? null; at; at = parentOf.get(at) ?? null) if (!dated(at)) return false;
    return true;
  };
  const shown = data.tasks.filter((t) => dated(t.id) && under(t.id));
  const tree = outline(shown.map((t) => ({ id: t.id, parentId: t.parent_id, order: t.position })));
  const byId = new Map(data.tasks.map((t) => [t.id, t]));
  const tasks = tree.map((entry): ScheduledTask => {
    const own = engine.get(entry.id);
    const summary = entry.childIds.length > 0;
    if (own) return { ...own, wbs: entry.wbs, level: entry.level, summary };
    const d = datedRows.get(entry.id)!;
    const row = byId.get(entry.id)!;
    const start = d.start!;
    const finish = d.finish!;
    const deadline = countedDeadline({ deadline: row.deadline, altDeadline: row.alt_deadline });
    // An epic's progress is its items' points done of their scope, in a sprint or not (decision E48); an item keeps its own.
    const items = row.kind === 'epic' ? itemsOf(data.tasks, entry.id) : [];
    const percentComplete = items.length > 0 ? doneShare(items) : row.percent_complete;
    const done = items.length > 0 ? percentComplete >= 100 : row.status === 'done' || percentComplete >= 100;
    return {
      id: entry.id,
      summary,
      milestone: false,
      wbs: entry.wbs,
      level: entry.level,
      start,
      finish,
      duration: calendar.workdaysBetween(start, finish) + 1,
      earlyStart: start,
      earlyFinish: finish,
      lateStart: start,
      lateFinish: finish,
      totalSlack: 0,
      freeSlack: 0,
      critical: false,
      percentComplete,
      deadlineMissed: deadline !== null && finish > deadline,
      // A sprint's work does not move evenly, so an item in a sprint is never behind (section 17.2): the burndown answers for the sprint.
      progress: done ? 'done' : start > today ? 'not_started' : 'on_track',
    };
  });
  const finishes = tasks.map((t) => t.finish).sort();
  return {
    result: { ...result.schedule, projectFinish: [result.schedule.projectFinish, finishes.at(-1) ?? result.schedule.projectFinish].sort().at(-1)!, tasks },
    dated: new Set(shown.filter((t) => datedRows.has(t.id)).map((t) => t.id)),
    sprintOf: new Map(result.dated.map((d) => [d.id, d.sprintId])),
    countedBy,
  };
}

/**
 * The plan's tasks and links in the engine's terms for moving unfinished work, as computePlan schedules
 * them. On a plan whose work runs in sprints, items in sprints stay where their sprint is and a phase whose
 * first sprint has started is kept: a sprint is a time box, and an item it does not finish moves at the
 * sprint's close (docs/delivery-and-agile.md section 17.1).
 */
export function moveInput(data: PlanData, today: string): MoveInput {
  const calendar = calendarOf(data.project);
  const sprinted = data.agile ? sprintPartsOf(data, data.agile) : null;
  const holds = releaseHolds(data);
  const tasks = data.tasks.map(
    (t): MoveTaskInput => ({
      id: t.id,
      parentId: t.parent_id,
      order: t.position,
      duration: t.duration,
      mode: t.mode,
      start: t.manual_start,
      // A release's milestone is held to the release's planned date, as computePlan holds it; what the move writes back is measured from the stored row.
      constraint: heldConstraint(t, holds),
      deadline: countedDeadline({ deadline: t.deadline, altDeadline: t.alt_deadline }),
      percentComplete: sprinted?.percentOf.get(t.id) ?? t.percent_complete,
      status: t.status,
      doneOn: t.status === 'done' ? (data.doneDays.get(t.id) ?? null) : null,
    }),
  );
  const links = data.links.map((l) => ({ id: l.id, predecessorId: l.predecessor_id, successorId: l.successor_id, type: l.type, lag: { value: l.lag, unit: l.lag_unit } }));
  const base = { projectStart: data.project.starts_on ?? today, calendar, today };
  if (!sprinted) return { ...base, tasks, links };
  const prepared = sprintEngineInput(tasks, links, sprinted.parts, calendar);
  return { ...base, tasks: prepared.tasks, links: prepared.links, keep: prepared.started };
}

/** When each release's milestone is likely at the pace so far, by milestone: the releases' own forecasts, as the status rule and the release's page read them. */
function releaseDates(data: PlanData, calendar: Calendar, today: string): Map<string, string> {
  const agile = data.agile;
  if (!agile) return new Map();
  const releases = agile.releases.map((r) => ({ id: r.id, number: r.number, name: r.name ?? '', milestoneId: r.milestone_id, plannedOn: r.planned_on, deliveredOn: r.delivered_on }));
  const items = data.tasks
    .filter((t) => t.backlog_rank !== null && t.kind !== 'epic')
    .map((t) => ({ id: t.id, releaseId: t.release_id, estimateTenths: tenthsOf(t.estimate), done: t.status === 'done' }));
  const forecasts =
    agile.cadence === 'flow'
      ? flowReleaseForecasts({ today, releases, items, finished: agile.finished, calendar })
      : releaseForecasts({ today, releases, items, sprints: agile.sprints.map((x) => ({ ...x, done: agile.done.get(x.id) ?? null })), estimates: agile.estimates, sprintWeeks: agile.sprint_weeks, calendar });
  return new Map(forecasts.flatMap((f) => (f.milestoneId && f.likely ? [[f.milestoneId, f.likely] as const] : [])));
}

/**
 * Which of the milestones the contract dates no work leads to, by the same rule as the finish forecast; and what the plan knows of go-live
 * instead of its day (`FinishForecast.unlinked`), which waits for `open` to have its days.
 */
function unlinkedOnes(data: PlanData, milestones: readonly string[], plan: Pick<MoveInput, 'tasks' | 'links'>, today: string): { ids: ReadonlySet<string>; goLive: (open: readonly PlanTaskView[]) => NonNullable<FinishForecast['unlinked']> } {
  const work = { tasks: data.tasks.map((t) => ({ id: t.id, parentId: t.parent_id, duration: t.duration, status: t.status, percentComplete: t.percent_complete, deliveredOn: data.delivered.get(t.id)?.deliveredOn })) };
  const items = data.tasks.filter((t) => t.backlog_rank !== null && t.kind !== 'epic');
  const inSprints = data.agile ? new Set([...data.tasks.filter((t) => t.in_sprints), ...items].map((t) => t.id).concat(data.agile.releases.flatMap((r) => r.milestone_id ?? []))) : undefined;
  return {
    ids: unlinkedAmong(milestones, work, { ...plan, inSprints }),
    goLive: (open) => {
      // Work of a backlog with no sprint yet is dated by its release.
      const waiting = (data.agile?.releases ?? []).filter((r) => items.some((i) => i.release_id === r.id && i.status !== 'done')).map((r) => r.planned_on);
      const ends = [...open.filter((t) => !t.milestone).map((t) => t.expected), ...waiting].filter((d): d is string => d !== null && d >= today);
      return unlinkedOf(work, ends.sort().at(-1) ?? null, inSprints);
    },
  };
}

/** A plan worked out for a day: what the screens show, the schedule under it, and the same plan with its unfinished work moved to after today. */
export interface ComputedPlan {
  snapshot: PlanSnapshot;
  result: ScheduleResult;
  calendar: Calendar;
  move: MoveResult;
}

/** What each reading of a plan came to, for as long as that reading is held: the plan is worked out once for everything one answer asks of it. */
const computed = new WeakMap<PlanData, Map<string, ComputedPlan>>();

/** Computes the schedule and everything the plan and task screens show. Whoever is handed it leaves it as it is. */
export function computePlan(data: PlanData, today: string): ComputedPlan {
  const days = computed.get(data) ?? new Map<string, ComputedPlan>();
  computed.set(data, days);
  const found = days.get(today) ?? computePlanNow(data, today);
  days.set(today, found);
  return found;
}

function computePlanNow(data: PlanData, today: string): ComputedPlan {
  const calendar = calendarOf(data.project);
  const projectStart = data.project.starts_on ?? today;
  const sprinted = data.agile ? sprintPlan(data, data.agile, calendar, projectStart, today) : null;
  const result =
    sprinted?.result ??
    schedule({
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
        deadline: countedDeadline({ deadline: t.deadline, altDeadline: t.alt_deadline }),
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
  // A summary has rows under it on the Schedule: on a plan in sprints, the rows shown.
  const parents = sprinted ? new Set(result.tasks.filter((t) => t.summary).map((t) => t.id)) : new Set(data.tasks.map((t) => t.parent_id).filter((p): p is string => p !== null));

  const rowOf = new Map(result.tasks.map((t, i) => [t.id, i + 1]));
  const holds = (row: TaskRow): PlanTaskView['holds'] => {
    if (!sprinted || !(row.kind === 'epic' || row.in_sprints)) return null;
    const items = itemsOf(data.tasks, row.id);
    const out = items.filter((t) => !rowOf.has(t.id));
    return { by: sprinted.countedBy(items), out: { all: out.length, done: out.filter((t) => t.status === 'done').length } };
  };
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

  // The plan once unfinished work is moved to after today, and each release at its pace: when things are expected.
  const input = moveInput(data, today);
  const move = moveUnfinishedWork({ ...input, before: sprinted ? undefined : result });
  const moved = move.after;
  const movedDates = new Map(moved.tasks.map((t) => [t.id, { start: t.start, finish: t.finish }]));
  // Where the unfinished work whose dates have passed goes; what follows it keeps its own planned dates here.
  const caughtUp = new Map(
    move.moved
      .filter((m) => m.how === 'starts' || (m.how === 'resumes' && m.finishBefore < move.from))
      .map((m) => [m.taskId, { start: m.startAfter > move.from ? m.startAfter : move.from, finish: m.finishAfter }]),
  );
  const paceOf = releaseDates(data, calendar, today);
  const ahead = (on: string | null | undefined) => (on && on >= today ? on : null);

  const planOrder = new Map(result.tasks.map((t, i) => [t.id, i]));
  const tasks = result.tasks.map((s): PlanTaskView => {
    const row = byId.get(s.id)!;
    const summary = parents.has(s.id);
    const links = (incoming.get(s.id) ?? []).filter((l) => !parents.has(l.predecessor_id) && !summary);
    const waitingOn = waitingOnOf(links.map((l) => ({ predecessorId: l.predecessor_id, type: l.type })), (id) => byId.get(id)?.status)
      // In the plan's own order, so the task named first is the same every time (links made at once have no order of their own).
      .sort((a, b) => (planOrder.get(a) ?? 0) - (planOrder.get(b) ?? 0));
    const saved = data.baseline?.tasks[s.id] ?? null;
    const status = summary ? (s.percentComplete >= 100 ? 'done' : s.percentComplete > 0 ? 'in_progress' : 'not_started') : row.status;
    const { due, dueSource } = summary && !row.deadline ? { due: null, dueSource: null } : dueOf({ deadline: row.deadline, altDeadline: row.alt_deadline, baselineFinish: saved?.finish ?? null, finish: s.finish, inSprint: !!sprinted?.sprintOf.get(s.id) });
    const altDeadline = row.alt_deadline ? { date: row.alt_deadline, source: row.alt_deadline_source } : null;
    const doneOn = summary || status !== 'done' ? null : (data.doneDays.get(s.id) ?? null);
    const delivery = summary ? undefined : data.delivered.get(s.id);
    const deliveredOn = delivery?.deliveredOn ?? null;
    const deadlines = deadlinesOf({ deadline: row.deadline, deadlineSource: row.deadline_source, altDeadline });
    const delivered = deliveredOf({ status, ...delivery, dates: dueSource === 'deadline' ? deadlines.map((d) => d.date) : due ? [due] : [] });
    // Its actual finish is the day it was done: a milestone delivered before the plan was marked finished that day (E164), and started no later.
    const actualFinishOn = row.actual_finish_on ? doneOn : null;
    const actualStartOn = summary ? null : (row.actual_start_on ?? null);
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
      altDeadline,
      contractDate: false,
      unlinked: false,
      percentComplete: s.percentComplete,
      status,
      recorded: row.recorded ?? null,
      notes: row.notes,
      start: s.start,
      finish: s.finish,
      expected: status === 'done' || delivered ? null : ahead(sprinted?.dated.has(s.id) ? s.finish : movedDates.get(s.id)?.finish),
      left: status === 'done' || delivered || summary ? null : (caughtUp.get(s.id) ?? { start: s.start, finish: s.finish }),
      canStartOn: summary || !isWaiting({ status, deliveredOn, waitingOn }) || sprinted?.dated.has(s.id) ? null : (movedDates.get(s.id)?.start ?? null),
      atPace: status === 'done' || delivered ? null : ahead(paceOf.get(s.id)),
      doneOn,
      delivered,
      lateStart: s.lateStart,
      lateFinish: s.lateFinish,
      totalSlack: s.totalSlack,
      freeSlack: s.freeSlack,
      critical: s.critical,
      deadlineMissed: s.deadlineMissed && !delivered,
      progress: s.progress,
      predecessors: formatPredecessors(
        (incoming.get(s.id) ?? []).map((l) => ({ predecessorId: l.predecessor_id, type: l.type, lag: { value: l.lag, unit: l.lag_unit } })),
        (id) => rowOf.get(id),
      ),
      assignees: summary ? [] : (assigned.get(s.id) ?? []),
      baseline: saved,
      variance: saved ? variance(s, saved, calendar) : null,
      due,
      dueSource,
      deadlines,
      off: data.off.get(s.id) ?? null,
      late: !summary && isLate({ status, due, deliveredOn }, today),
      waiting: !summary && isWaiting({ status, deliveredOn, waitingOn }),
      behind: false,
      ready: !summary && row.status !== 'done' && !delivered && waitingOn.length === 0,
      waitingOn,
      commentCount: row.comments,
      owedToPartyId: summary ? null : row.owed_to_party_id,
      actualStartOn: actualStartOn && actualFinishOn && actualFinishOn < actualStartOn ? actualFinishOn : actualStartOn,
      actualFinishOn,
      version: row.version,
      kind: row.kind,
      notInSprint: row.kind === 'epic' && data.agile?.runs_sprints ? itemsOf(data.tasks, s.id).filter((t) => t.sprint_id === null && t.status !== 'done').length : null,
      holds: holds(row),
      inSprints: row.in_sprints,
      plannedSprints: row.planned_sprints,
      sprintId: sprinted?.sprintOf.get(s.id) ?? null,
      estimate: row.estimate === null ? null : Number(row.estimate),
      sprintDated: sprinted?.dated.has(s.id) ?? false,
    };
  });

  // A summary was done on the day its last task was; with a day missing among them, on none that is known.
  const under = new Map<string, PlanTaskView[]>();
  for (const t of tasks) if (t.parentId) under.set(t.parentId, [...(under.get(t.parentId) ?? []), t]);
  for (const t of [...tasks].reverse()) {
    if (!t.summary || t.status !== 'done') continue;
    const days = (under.get(t.id) ?? []).map((c) => c.doneOn);
    if (days.length > 0 && days.every((d): d is string => d !== null)) t.doneOn = [...days].sort().at(-1)!;
  }

  // Work behind is below its plan with nothing before it to wait for (`troubleOf`). A phase says what its own
  // pieces say: late or behind when one of them is, and otherwise waiting when it has fallen back only because
  // its pieces wait, so its word never disagrees with the plan's counts.
  const fallenBack = (t: PlanTaskView) => t.progress === 'behind' || t.progress === 'late';
  for (const t of tasks) t.behind = !t.summary && t.status !== 'done' && !t.delivered && !t.late && !t.waiting && fallenBack(t);
  for (const t of [...tasks].reverse()) {
    if (!t.summary || t.status === 'done') continue;
    const pieces = under.get(t.id) ?? [];
    t.late = pieces.some((c) => c.late);
    t.behind = pieces.some((c) => c.behind);
    t.waiting = !t.late && !t.behind && fallenBack(t) && pieces.some((c) => c.waiting);
  }

  const leaves = tasks.filter((t) => !t.summary);
  const open = leaves.filter((t) => t.status !== 'done');
  const me = data.people.find((p) => p.user_id === data.myUserId);
  const contractFinish = data.project.finishes_on;
  // Go-live, as the project says it, and as the forecast picks it where nothing says it (keyTaskOf).
  const milestones = contractFinish ? leaves.filter((t) => t.milestone) : [];
  const key = milestones.find((t) => t.id === data.project.go_live_id) ?? milestones.filter((t) => t.deadline === contractFinish).sort((a, b) => b.finish.localeCompare(a.finish))[0];
  // A contract date with two dates open counts by the earlier, as the reminder and the status rule do.
  const datesFor = (t: PlanTaskView) => contractDatesOf({ ...t, altDeadline: t.altDeadline?.date ?? null, altDeadlineSource: t.altDeadline?.source ?? null }, t.id === key?.id).map((d) => d.date);
  for (const t of leaves) t.contractDate = datesFor(t).length > 0;
  const alone = unlinkedOnes(data, open.filter((t) => t.milestone && t.contractDate).map((t) => t.id), input, today);
  for (const t of open) if (alone.ids.has(t.id)) Object.assign(t, { unlinked: true, expected: null, atPace: null });
  const unlinked = key?.unlinked ? alone.goLive(open) : null;
  // Where the work ends if the rest goes to plan: the moved plan's end, or an item's sprint when that is later. A milestone no work leads to ends nothing.
  const ends = [...(alone.ids.size > 0 ? [] : [moved.projectFinish]), ...open.flatMap((t) => (t.expected ? [t.expected] : []))];
  const expectedEnd = open.length === 0 ? null : ahead(ends.sort().at(-1));
  const dated = leaves.filter((t) => t.contractDate).map((t) => ({ task: t, due: datesFor(t)[0]!, state: contractDateState({ done: t.status === 'done', doneOn: t.doneOn, deliveredOn: t.delivered?.on, dates: datesFor(t) }, today) }));
  const standing = (state: ContractDateState) => dated.filter((d) => d.state === state);
  const expectedMissed = standing('ahead').filter((d) => d.task.expected !== null && d.task.expected > d.due);
  const planned = (alone.ids.size > 0 && leaves.flatMap((t) => (t.unlinked ? [] : [t.finish])).sort().at(-1)) || result.projectFinish;
  const lastPhase = tasks.filter((t) => t.parentId === null && t.finish === planned && !t.unlinked).at(-1);
  const snapshot: PlanSnapshot = {
    projectId: data.projectId,
    today,
    projectStart: result.projectStart,
    projectFinish: result.projectFinish,
    contractFinish,
    progressKeptFrom: data.project.progress_kept_from ?? null,
    calendar: {
      workingWeekdays: [...data.project.working_weekdays].sort((a, b) => a - b),
      holidays: data.project.holidays,
      timeZone: data.project.time_zone,
      version: data.project.version,
    },
    // Nobody is offered a change that the database refuses: an archived project is only read.
    canEdit: data.project.manages && !data.project.archived,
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
      hasAccount: p.has_account,
      onProject: p.user_id === null || p.has_account,
    })),
    parties: data.parties,
    managerPersonId: data.managerPersonId,
    criticalPath: result.criticalPath,
    issues: result.issues,
    baseline: data.baseline ? { savedOn: projectDayOf({ today, timeZone: data.project.time_zone, now: new Date() }, data.baseline.saved_at), savedBy: data.baseline.saved_by } : null,
    keyDate: key
      ? { taskId: key.id, name: key.name, deadline: key.deadline ?? contractFinish!, source: key.deadlineSource, planned: key.finish, late: key.finish > (key.deadline ?? contractFinish!) && !key.delivered, expected: key.expected, doneOn: key.doneOn, ...(key.delivered ? { delivered: key.delivered } : {}), ...(unlinked ? { unlinked } : {}) }
      : null,
    planEnd: { finish: planned, phase: lastPhase?.name ?? null, expected: expectedEnd },
    counts: {
      tasks: leaves.length,
      late: leaves.filter((t) => t.late).length,
      behind: leaves.filter((t) => t.behind).length,
      critical: leaves.filter((t) => t.critical && t.status !== 'done').length,
      datesMissed: standing('missed').length,
      datesExpectedMissed: expectedMissed.length,
      datesUnlinked: alone.ids.size,
      datesMetLate: standing('met_late').length,
      noDatePassed: dated.length > 0 && dated.every((d) => d.state === 'ahead' || d.state === 'kept'),
      done: leaves.filter((t) => t.status === 'done').length,
    },
    agile: data.agile
      ? {
          approach: data.agile.approach,
          cadence: data.agile.cadence,
          sprintWeeks: data.agile.sprint_weeks,
          estimates: data.agile.estimates,
          runsSprints: data.agile.runs_sprints,
          sprints: data.agile.cadence === 'flow' ? [] : data.agile.sprints,
          notInSprint: data.agile.cadence === 'flow' ? 0 : data.tasks.filter((t) => t.backlog_rank !== null && t.kind !== 'epic' && t.sprint_id === null && t.status !== 'done').length,
          releases: releaseMarks(data, data.agile),
        }
      : null,
  };
  return { snapshot, result, calendar, move };
}
