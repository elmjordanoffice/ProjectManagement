/**
 * What the routes of work in sprints read (docs/delivery-and-agile.md sections 6 to 9 and 13): how
 * the work runs, the board's columns, the sprints, the releases, the backlog's items and epics, the
 * items' history, the product owner's answers and what is shared, as the reader may read them. Row-level
 * security decides every row; this module reads, and maps the rows to what packages/domain computes.
 * Nothing here counts or forecasts: the domain does.
 */
import { sql, type Tx } from '@almodeer/db';
import type { BurndownInput, BurnupInput, VelocityInput } from '@almodeer/charts';
import {
  activeSprint,
  burndown,
  finishedOn,
  flowReleaseForecasts,
  lastWholeWeeks,
  nextSprint,
  releaseAxis,
  releaseForecasts,
  releaseProgress,
  totalsOf,
  releaseLeft,
  velocity,
  type Burndown,
  type BurndownSprint,
  type ColumnCategory,
  type EstimateMode,
  type ForecastItem,
  type ItemKind,
  type ItemStateRow,
  type ProjectRole,
  type ReleaseForecast,
  type ReleaseLeft,
  type ReleaseRow,
  type SprintRow,
  type SprintTotals,
  type Velocity,
} from '@almodeer/domain';
import type { Calendar, SprintState } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import { calendarOf, todayIn } from '../plan/snapshot';
import { burndownInput, burnupInput, velocityInput } from '../sprintRecords/chartInputs';

/** What the reader is on the project, and what work in sprints lets them do (decision E49). */
export interface AgileFacts {
  role: ProjectRole | null;
  /** The project manager or the co-manager. */
  manages: boolean;
  /** The project manager alone: cancels sprints, shares, delivers releases. */
  projectManager: boolean;
  /** The managers and the team lead: plan, start and close sprints, columns, estimates, any move. */
  runsSprints: boolean;
  /** The product owner, ours or the client's. */
  productOwner: boolean;
  /** Reads the plan: the managers, team members and the sponsor. */
  seesPlan: boolean;
  /** A client or vendor representative's party, when they read shared items. */
  readingParty: string | null;
  /** The reader's person on the project. */
  myPerson: string | null;
  /** A guest of the organisation. */
  guest: boolean;
}

export interface AgileSetup {
  sprintWeeks: number;
  estimates: EstimateMode;
  clientPart: 'our_side' | 'with_client';
  productOwnerId: string | null;
  teamLeadId: string | null;
  definitionOfDone: string[];
  version: number;
}

export interface ColumnView {
  id: string;
  position: number;
  /** The team's name, or null while the column keeps its preset name, which the app says in the reader's language. */
  name: string | null;
  preset: 'to_do' | 'in_progress' | 'in_review' | 'done' | null;
  category: ColumnCategory;
  limit: number | null;
  version: number;
}

export interface SprintView extends SprintRow {
  /** The team's name, or null for "Sprint {n}" in the reader's language. */
  name: string | null;
  goal: string | null;
  startedAt: string | null;
  startedOn: string | null;
  closedAt: string | null;
  closedOn: string | null;
  cancelReason: string | null;
  version: number;
}

export interface ReleaseView {
  id: string;
  number: number;
  /** The team's name, or null for "Release {n}" in the reader's language. */
  name: string | null;
  milestone: { id: string; name: string; due: string | null; source: string | null; owedToParty: string | null } | null;
  plannedOn: string | null;
  deliveredOn: string | null;
  version: number;
}

export interface ItemView {
  id: string;
  parentId: string | null;
  kind: ItemKind;
  name: string;
  /** Its place in the backlog's order; null for an epic. */
  rank: string | null;
  sprintId: string | null;
  releaseId: string | null;
  estimateTenths: number | null;
  columnId: string | null;
  status: ColumnCategory;
  criteria: string[];
  owners: { id: string; name: string }[];
  /** Its epic, when it sits under one. */
  epicId: string | null;
  /** The Jira key it came in under (section 16), for those who read the plan; null otherwise. */
  jiraKey: string | null;
  version: number;
}

export interface AnswerView {
  taskId: string;
  outcome: 'accepted' | 'returned';
  reason: string | null;
  productOwner: string;
  /** Who recorded it, when a manager recorded it for the client's product owner; null when the product owner answered in the app. */
  recordedBy: string | null;
  evidence: 'in_app' | 'said_in_review' | 'email' | 'letter';
  onDay: string;
}

export interface ShareView {
  id: string;
  partyId: string;
  subject: 'item' | 'epic' | 'release';
  subjectId: string;
}

export interface AgileData {
  projectId: string;
  approach: 'predictive' | 'agile' | 'hybrid';
  /** Agile work in sprints, or in continuous flow (3f-b). */
  cadence: 'sprints' | 'flow';
  today: string;
  calendar: Calendar;
  facts: AgileFacts;
  setup: AgileSetup;
  columns: ColumnView[];
  sprints: SprintView[];
  releases: ReleaseView[];
  /** Backlog items and epics. */
  items: ItemView[];
  /** The phases of a Mixed project that run in sprints. */
  phases: { id: string; name: string; plannedSprints: number; version: number }[];
  rows: ItemStateRow[];
  /** Items a sprint's close moved on, to the next sprint or back to the backlog: the sprint each came from, by item. */
  carriedFrom: Map<string, string>;
  answers: Map<string, AnswerView>;
  shares: ShareView[];
  /** Client and vendor parties of the project. */
  parties: { id: string; name: string; kind: 'client' | 'vendor' }[];
  people: Map<string, string>;
}

const tenths = (n: string | number | null): number | null => (n === null ? null : Math.round(Number(n) * 10));
const iso = (d: Date | string | null): string | null => (d === null ? null : d instanceof Date ? d.toISOString() : new Date(d).toISOString());

/** The reader's facts on the project; not found when they cannot see it. */
export async function agileFacts(
  tx: Tx,
  projectId: string,
): Promise<AgileFacts & { timeZone: string; weekdays: number[]; holidays: string[]; approach: AgileData['approach']; works: boolean; cadence: 'sprints' | 'flow' | null }> {
  const row = (
    await tx.execute<{
      role: ProjectRole | null; manages: boolean; pm: boolean; runs: boolean; po: boolean; sees: boolean; party: string | null; person: string | null;
      guest: boolean; time_zone: string; working_weekdays: number[]; holidays: string[]; approach: AgileData['approach']; works: boolean;
      cadence: 'sprints' | 'flow' | null;
    }>(sql`select app.project_role(p.id) as role, app.manages_project(p.id) as manages, app.is_project_manager(p.id) as pm,
                  app.runs_sprints(p.id) as runs, app.is_product_owner(p.id) as po, app.sees_plan(p.id) as sees,
                  case when app.project_role(p.id) in ('client_rep', 'vendor_rep') then app.guest_party(p.id) end as party,
                  (select pm.person_id from project_member pm where pm.project_id = p.id and pm.user_id = app.user_id()) as person, app.org_role() = 'guest' as guest, p.time_zone, p.working_weekdays, p.holidays::text[] as holidays,
                  p.approach, app.works_agile(p.id) as works, app.work_cadence(p.id) as cadence
           from project p where p.id = ${projectId}`)
  ).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return {
    role: row.role,
    manages: row.manages,
    projectManager: row.pm,
    runsSprints: row.runs,
    productOwner: row.po,
    seesPlan: row.sees,
    readingParty: row.party,
    myPerson: row.person,
    guest: row.guest,
    timeZone: row.time_zone,
    weekdays: row.working_weekdays,
    holidays: row.holidays,
    approach: row.approach,
    works: row.works,
    cadence: row.cadence,
  };
}

/** Refuses a project whose work runs neither in sprints nor in continuous flow (or, given whether it runs in sprints, one that does not): it has no backlog and no sprint page. */
export function requireSprints(works: boolean): void {
  if (!works) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
}

/** Refuses the reader without the plan's view (a client or vendor representative reads shared items only, elsewhere). */
export function requirePlanReader(facts: AgileFacts): void {
  if (!facts.seesPlan) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
}

export function forbidUnless(ok: boolean): void {
  if (!ok) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
}

/** Everything a reader of the plan reads of work in sprints on a project. */
export async function loadAgile(tx: Tx, projectId: string, pinned: string | undefined): Promise<AgileData> {
  const f = await agileFacts(tx, projectId);
  requireSprints(f.works);
  requirePlanReader(f);
  const calendar = calendarOf({ working_weekdays: f.weekdays, holidays: f.holidays });
  const today = todayIn(f.timeZone, pinned);

  const setup = (
    await tx.execute<{ sprint_weeks: number; estimates: EstimateMode; client_part: AgileSetup['clientPart']; product_owner_id: string | null; team_lead_id: string | null; definition_of_done: string[]; version: number }>(
      sql`select sprint_weeks, estimates, client_part, product_owner_id, team_lead_id, definition_of_done, version from agile_setup where project_id = ${projectId}`,
    )
  ).rows[0]!;

  const columns = (
    await tx.execute<{ id: string; position: number; name: string | null; preset: ColumnView['preset']; category: ColumnCategory; item_limit: number | null; version: number }>(
      sql`select id, position, name, preset, category, item_limit, version from board_column where project_id = ${projectId} order by position`,
    )
  ).rows.map((c): ColumnView => ({ id: c.id, position: c.position, name: c.name, preset: c.preset, category: c.category, limit: c.item_limit, version: c.version }));

  const sprints = (
    await tx.execute<{
      id: string; number: number; name: string | null; goal: string | null; starts_on: string; ends_on: string; phase_id: string | null; state: SprintState;
      started_at: Date | null; started_on: string | null; planned_items: number | null; planned_points: string | null; planned_unestimated: number | null;
      closed_at: Date | null; closed_on: string | null; done_items: number | null; done_points: string | null; done_unestimated: number | null;
      cancel_reason: string | null; version: number;
    }>(sql`select id, number, name, goal, starts_on::text, ends_on::text, phase_id, state, started_at, started_on::text, planned_items, planned_points,
                  planned_unestimated, closed_at, closed_on::text, done_items, done_points, done_unestimated, cancel_reason, version
           from sprint where project_id = ${projectId} order by starts_on, number`)
  ).rows.map((s): SprintView => {
    const totals = (items: number | null, points: string | null, unestimated: number | null): SprintTotals | null =>
      items === null ? null : { pointsTenths: (unestimated ?? 0) > 0 ? null : tenths(points), items };
    return {
      id: s.id,
      number: s.number,
      name: s.name,
      goal: s.goal,
      startsOn: s.starts_on,
      endsOn: s.ends_on,
      state: s.state,
      phaseId: s.phase_id,
      planned: totals(s.planned_items, s.planned_points, s.planned_unestimated),
      done: totals(s.done_items, s.done_points, s.done_unestimated),
      startedAt: iso(s.started_at),
      startedOn: s.started_on,
      closedAt: iso(s.closed_at),
      closedOn: s.closed_on,
      cancelReason: s.cancel_reason,
      version: s.version,
    };
  });

  const releases = (
    await tx.execute<{
      id: string; number: number; name: string | null; milestone_id: string | null; m_name: string | null; m_due: string | null; m_source: string | null;
      m_party: string | null; planned_on: string | null; delivered_on: string | null; version: number;
    }>(sql`select r.id, r.number, r.name, r.milestone_id, m.name as m_name, m.deadline::text as m_due, m.deadline_source as m_source,
                  pa.name as m_party, r.planned_on::text, r.delivered_on::text, r.version
           from release r left join plan_task m on m.id = r.milestone_id left join party pa on pa.id = m.owed_to_party_id
           where r.project_id = ${projectId} order by r.number`)
  ).rows.map(
    (r): ReleaseView => ({
      id: r.id,
      number: r.number,
      name: r.name,
      milestone: r.milestone_id ? { id: r.milestone_id, name: r.m_name ?? '', due: r.m_due, source: r.m_source, owedToParty: r.m_party } : null,
      plannedOn: r.planned_on,
      deliveredOn: r.delivered_on,
      version: r.version,
    }),
  );

  const taskRows = (
    await tx.execute<{
      id: string; parent_id: string | null; kind: ItemKind; name: string; backlog_rank: string | null; sprint_id: string | null; release_id: string | null;
      estimate: string | null; board_column_id: string | null; status: ColumnCategory; criteria: string[]; version: number; in_sprints: boolean;
      planned_sprints: number | null; parent_kind: ItemKind | null; external_key: string | null;
    }>(sql`select t.id, t.parent_id, t.kind, t.name, t.backlog_rank, t.sprint_id, t.release_id, t.estimate, t.board_column_id, t.status, t.criteria,
                  t.version, t.in_sprints, t.planned_sprints, p.kind as parent_kind, t.external_key
           from plan_task t left join plan_task p on p.id = t.parent_id
           where t.project_id = ${projectId} and (t.backlog_rank is not null or t.kind = 'epic' or t.in_sprints)
           order by t.backlog_rank nulls last, t.position, t.id`)
  ).rows;
  const owners = (
    await tx.execute<{ task_id: string; person_id: string; name: string }>(
      sql`select a.task_id, a.person_id, pe.name from task_assignment a join person pe on pe.id = a.person_id
          where a.project_id = ${projectId} order by pe.name`,
    )
  ).rows;
  const ownersOf = new Map<string, { id: string; name: string }[]>();
  for (const o of owners) ownersOf.set(o.task_id, [...(ownersOf.get(o.task_id) ?? []), { id: o.person_id, name: o.name }]);
  const items = taskRows
    .filter((t) => !t.in_sprints)
    .map(
      (t): ItemView => ({
        id: t.id,
        parentId: t.parent_id,
        kind: t.kind,
        name: t.name,
        rank: t.backlog_rank,
        sprintId: t.sprint_id,
        releaseId: t.release_id,
        estimateTenths: tenths(t.estimate),
        columnId: t.board_column_id,
        status: t.status,
        criteria: t.criteria,
        owners: ownersOf.get(t.id) ?? [],
        epicId: t.parent_kind === 'epic' ? t.parent_id : null,
        jiraKey: f.seesPlan ? t.external_key : null,
        version: t.version,
      }),
    );
  const phases = taskRows.filter((t) => t.in_sprints).map((t) => ({ id: t.id, name: t.name, plannedSprints: t.planned_sprints ?? 0, version: t.version }));

  const states = (
    await tx.execute<{
      task_id: string; on_day: string; at: Date; cause: string; sprint_id: string | null; release_id: string | null; status: ColumnCategory; estimate: string | null; in_backlog: boolean;
      board_column_id: string | null;
    }>(
      sql`select task_id, on_day::text, at, cause, sprint_id, release_id, status, estimate, in_backlog, board_column_id from item_state where project_id = ${projectId} order by at, id`,
    )
  ).rows;
  const rows: ItemStateRow[] = [];
  const carriedFrom = new Map<string, string>();
  const lastSprint = new Map<string, string | null>();
  for (const s of states) {
    if (s.in_backlog) {
      // A Jira item's first row says where it stood in Jira, never that it finished here (section 16).
      rows.push({
        itemId: s.task_id, on: s.on_day, at: iso(s.at)!, sprintId: s.sprint_id, releaseId: s.release_id, category: s.status, estimateTenths: tenths(s.estimate), columnId: s.board_column_id,
        ...(s.cause === 'jira' ? { fromJira: true } : {}),
      });
    }
    // A sprint's close moves each unfinished item on, to the next sprint or back to the backlog, and marks it as carried over.
    const before = lastSprint.get(s.task_id) ?? null;
    if (s.cause === 'close' && before !== null && before !== s.sprint_id) carriedFrom.set(s.task_id, before);
    lastSprint.set(s.task_id, s.sprint_id);
  }

  const answers = new Map<string, AnswerView>();
  for (const a of (
    await tx.execute<{ task_id: string; outcome: AnswerView['outcome']; reason: string | null; po: string; recorder: string | null; evidence: AnswerView['evidence']; on_day: string }>(
      sql`select distinct on (a.task_id) a.task_id, a.outcome, a.reason, pe.name as po,
                 case when a.evidence <> 'in_app' then u.name end as recorder, a.evidence, a.on_day::text
          from item_acceptance a join person pe on pe.id = a.product_owner_id join app_user u on u.id = a.recorded_by
          where a.project_id = ${projectId} order by a.task_id, a.at desc, a.id desc`,
    )
  ).rows) {
    answers.set(a.task_id, { taskId: a.task_id, outcome: a.outcome, reason: a.reason, productOwner: a.po, recordedBy: a.recorder, evidence: a.evidence, onDay: a.on_day });
  }

  const shares = (
    await tx.execute<{ id: string; party_id: string; subject: ShareView['subject']; task_id: string | null; release_id: string | null }>(
      sql`select id, party_id, subject, task_id, release_id from backlog_share where project_id = ${projectId} and stopped_at is null order by shared_at`,
    )
  ).rows.map((s): ShareView => ({ id: s.id, partyId: s.party_id, subject: s.subject, subjectId: (s.task_id ?? s.release_id)! }));

  const parties = (
    await tx.execute<{ id: string; name: string; kind: 'client' | 'vendor' }>(
      sql`select id, name, kind from party where project_id = ${projectId} and kind in ('client', 'vendor') order by kind, name`,
    )
  ).rows;
  const people = new Map(
    (await tx.execute<{ id: string; name: string }>(sql`select id, name from person where project_id = ${projectId}`)).rows.map((p) => [p.id, p.name] as const),
  );

  return {
    projectId,
    approach: f.approach,
    cadence: f.cadence ?? 'sprints',
    today,
    calendar,
    facts: f,
    setup: {
      sprintWeeks: setup.sprint_weeks,
      estimates: setup.estimates,
      clientPart: setup.client_part,
      productOwnerId: setup.product_owner_id,
      teamLeadId: setup.team_lead_id,
      definitionOfDone: setup.definition_of_done,
      version: setup.version,
    },
    columns,
    sprints,
    releases,
    items,
    phases,
    rows,
    carriedFrom,
    answers,
    shares,
    parties,
    people,
  };
}

/** The backlog items: stories, bugs and tasks with a place, not epics. */
export const backlogItems = (data: AgileData): ItemView[] => data.items.filter((i) => i.kind !== 'epic' && i.rank !== null);

/** The sprint the board and Run → Sprint show: the active one. */
export function currentSprint(data: AgileData): SprintView | null {
  return activeSprint(data.sprints);
}

/** The next sprint: the first planned after the active one. */
export function comingSprint(data: AgileData): SprintView | null {
  return nextSprint(data.sprints);
}

export function burndownOf(data: AgileData, sprint: SprintView): Burndown {
  const s: BurndownSprint = { id: sprint.id, number: sprint.number, startsOn: sprint.startsOn, endsOn: sprint.endsOn, state: sprint.state, startedAt: sprint.startedAt, closedAt: sprint.closedAt, closedOn: sprint.closedOn };
  return burndown(s, data.rows, data.today, data.setup.estimates, data.calendar);
}

export function velocityOf(data: AgileData): Velocity {
  return velocity(data.sprints, data.setup.estimates);
}

/**
 * The charts' inputs to packages/charts, through the one mapping the reports' files use too, so the
 * app draws each chart from the same layout and the same marks as an export (decision E12).
 */
export function burndownChartOf(data: AgileData, figures: Burndown): BurndownInput {
  return burndownInput(figures, data.today, data.calendar);
}

export function velocityChartOf(figures: Velocity): VelocityInput {
  return velocityInput(figures);
}

/** A release's progress sprint by sprint, as its chart draws it, against its milestone's due date. */
export function releaseChartOf(data: AgileData, forecast: ReleaseForecast): BurnupInput {
  const release = data.releases.find((r) => r.id === forecast.releaseId)!;
  // In continuous flow there are no sprints to sample by: the chart takes each of the last six weeks' end instead (section 14.4).
  const periods = data.cadence === 'flow' ? lastWholeWeeks(data.today, data.calendar) : data.sprints;
  const progress = releaseProgress(release.id, data.rows, periods, data.today, forecast.unit, data.calendar);
  return burnupInput(forecast, progress, release.milestone?.due ?? null, releaseAxis(periods, forecast, data.setup.sprintWeeks, data.today, data.calendar));
}

/** Whether each sprint's review and retrospective are recorded, as the reader may read them: a sponsor reads no retrospective, so finds none. */
export async function recordsOf(tx: Tx, projectId: string): Promise<Map<string, { review: boolean; retrospective: boolean }>> {
  const rows = (
    await tx.execute<{ sprint_id: string; review: boolean; retrospective: boolean }>(
      sql`select x.id as sprint_id, exists (select 1 from sprint_review v where v.sprint_id = x.id) as review,
                 exists (select 1 from retrospective o where o.sprint_id = x.id) as retrospective
          from sprint x where x.project_id = ${projectId}`,
    )
  ).rows;
  return new Map(rows.map((r) => [r.sprint_id, { review: r.review, retrospective: r.retrospective }]));
}

/** What a release still waits for: its items not finished, and those finished with no acceptance yet. */
export const releaseLeftOf = (data: AgileData, releaseId: string): ReleaseLeft =>
  releaseLeft(backlogItems(data).filter((i) => i.releaseId === releaseId).map((i) => ({ done: i.status === 'done', accepted: data.answers.get(i.id)?.outcome === 'accepted' })));

/** The domain's release rows: the name is left to the app, which says "Release {n}" in the reader's language when the team named none. */
export function releaseRows(data: AgileData): ReleaseRow[] {
  return data.releases.map((r) => ({ id: r.id, number: r.number, name: r.name ?? '', milestoneId: r.milestone?.id ?? null, plannedOn: r.plannedOn, deliveredOn: r.deliveredOn }));
}

/** Each release's forecast: from the points done per sprint, or in continuous flow from the items finished per week (section 14.4). */
export function forecastsOf(data: AgileData): ReleaseForecast[] {
  const items: ForecastItem[] = backlogItems(data).map((i) => ({ id: i.id, releaseId: i.releaseId, estimateTenths: i.estimateTenths, done: i.status === 'done' }));
  if (data.cadence === 'flow') return flowReleaseForecasts({ today: data.today, releases: releaseRows(data), items, finished: finishedOn(data.rows), calendar: data.calendar });
  return releaseForecasts({ today: data.today, releases: releaseRows(data), items, sprints: data.sprints, estimates: data.setup.estimates, sprintWeeks: data.setup.sprintWeeks, calendar: data.calendar });
}

/** The ids shared with any party: by the item, its epic or its release. */
export function sharedWith(data: AgileData, item: Pick<ItemView, 'id' | 'epicId' | 'releaseId'>): string[] {
  return [
    ...new Set(
      data.shares
        .filter((s) => (s.subject === 'item' && s.subjectId === item.id) || (s.subject === 'epic' && s.subjectId === item.epicId) || (s.subject === 'release' && s.subjectId === item.releaseId))
        .map((s) => s.partyId),
    ),
  ];
}

/** The day an item entered the active sprint after the sprint had started ("added 3 Mar"); null for what it held at its start. */
export function addedOn(data: AgileData, sprint: SprintView, itemId: string): string | null {
  if (!sprint.startedAt) return null;
  const start = Date.parse(sprint.startedAt);
  let inside = false;
  let added: string | null = null;
  for (const r of data.rows) {
    if (r.itemId !== itemId) continue;
    const entering = r.sprintId === sprint.id && !inside;
    if (entering) added = Date.parse(r.at) > start ? r.on : null;
    inside = r.sprintId === sprint.id;
  }
  return inside ? added : null;
}

/** What a sprint holds now, as `app.start_sprint` and `app.close_sprint` would record it. */
export function sprintTotals(data: AgileData, sprintId: string, doneOnly = false): SprintTotals {
  return totalsOf(backlogItems(data).filter((i) => i.sprintId === sprintId && (!doneOnly || i.status === 'done')));
}
