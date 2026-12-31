/**
 * The records of work in sprints as the agile modules of packages/domain read them (docs/delivery-
 * and-agile.md sections 6 to 12; docs/architecture.md section 3.14): how the work runs, the sprints,
 * the releases with their milestones, the backlog's items with their owners, each item's history
 * (`item_state`), the board's columns, the product owner's answers, and which sprints have a review
 * and a retrospective recorded. Read under the reader's own row-level security: those who read the
 * plan (the managers, the team and the sponsor) read every row, and anyone else reads none, so this
 * returns null for them as it does for a project whose work does not run in sprints.
 *
 * Nothing here names a person beyond the items' owners as person ids, and nothing counts by person.
 */
import type { ColumnCategory, EstimateMode, ItemAcceptance, ItemAcceptanceEvidence, ItemKind, ItemStateRow, SprintRow } from '@almodeer/domain';
import { createCalendar, type Calendar, type SprintState } from '@almodeer/schedule';
import { sql, type Tx } from '@almodeer/db';
import { todayIn } from '../plan/snapshot';
import { sprintTotals, tenthsOf } from '../agile/totals';

export interface AgileSetup {
  approach: 'agile' | 'hybrid';
  sprintWeeks: number;
  estimates: EstimateMode;
  clientPart: 'our_side' | 'with_client';
  productOwnerId: string | null;
  teamLeadId: string | null;
  definitionOfDone: string[];
}

export interface SprintRecord extends SprintRow {
  /** Its own name, or null for "Sprint {n}" in the reader's language. */
  name: string | null;
  goal: string | null;
  startedAt: string | null;
  startedOn: string | null;
  closedAt: string | null;
  closedOn: string | null;
}

export interface ReleaseRecord {
  id: string;
  number: number;
  /** Its own name, or "" for "Release {n}" in the reader's language. */
  name: string;
  milestoneId: string | null;
  plannedOn: string | null;
  deliveredOn: string | null;
  milestone: { name: string; due: string | null; source: string | null; owedToPartyId: string | null } | null;
}

export interface ItemRecord {
  id: string;
  name: string;
  kind: ItemKind;
  /** Its epic, or the row above it in the outline. */
  parentId: string | null;
  sprintId: string | null;
  releaseId: string | null;
  estimateTenths: number | null;
  category: ColumnCategory;
  columnId: string | null;
  /** How many acceptance criteria it has. */
  criteria: number;
  ownerIds: string[];
  /** Its place in the backlog's order; null for an epic. */
  rank: string | null;
}

export interface ColumnRecord {
  id: string;
  position: number;
  name: string | null;
  preset: 'to_do' | 'in_progress' | 'in_review' | 'done' | null;
  category: ColumnCategory;
  limit: number | null;
}

/** An answer of the product owner, with who it names. */
export interface AcceptanceRecord extends ItemAcceptance {
  id: string;
  on: string;
  productOwnerId: string;
  reviewId: string | null;
  note: string | null;
}

export interface AgileRecords {
  projectId: string;
  /** Agile work in sprints, or in continuous flow (3f-b), whose releases are forecast from the items finished per week. */
  cadence: 'sprints' | 'flow';
  today: string;
  timeZone: string;
  calendar: Calendar;
  setup: AgileSetup;
  sprints: SprintRecord[];
  releases: ReleaseRecord[];
  items: ItemRecord[];
  epics: { id: string; name: string; parentId: string | null }[];
  rows: ItemStateRow[];
  columns: ColumnRecord[];
  acceptances: AcceptanceRecord[];
  /** The review and retrospective recorded for each sprint, by sprint id. */
  reviews: Map<string, string>;
  retrospectives: Map<string, string>;
}

const iso = (at: Date | string | null) => (at === null ? null : new Date(at).toISOString());

/** What happened to a project's items, change by change: what each chart and each sprint's count is worked out from. */
export async function itemHistory(tx: Tx, projectId: string): Promise<ItemStateRow[]> {
  const { rows } = await tx.execute<{ task_id: string; on_day: string; at: Date; sprint_id: string | null; release_id: string | null; status: ColumnCategory; estimate: string | null }>(
    sql`select task_id, on_day::text, at, sprint_id, release_id, status, estimate::text from item_state
        where project_id = ${projectId} and kind <> 'epic' order by at, id`,
  );
  return rows.map((r) => ({ itemId: r.task_id, on: r.on_day, at: new Date(r.at).toISOString(), sprintId: r.sprint_id, releaseId: r.release_id, category: r.status, estimateTenths: tenthsOf(r.estimate) }));
}

/** Every record of work in sprints the reader reads; null when the project's work does not run in sprints or the reader does not read its plan. */
export async function readAgile(tx: Tx, projectId: string, pinned: string | undefined): Promise<AgileRecords | null> {
  const setupRow = (
    await tx.execute<{
      approach: string;
      cadence: 'sprints' | 'flow';
      sprint_weeks: number;
      estimates: EstimateMode;
      client_part: AgileSetup['clientPart'];
      product_owner_id: string | null;
      team_lead_id: string | null;
      definition_of_done: string[];
      time_zone: string;
      working_weekdays: number[];
      holidays: string[];
      sees_plan: boolean;
    }>(
      sql`select p.approach::text, s.cadence, s.sprint_weeks, s.estimates, s.client_part, s.product_owner_id, s.team_lead_id, s.definition_of_done,
                 p.time_zone, p.working_weekdays, p.holidays::text[] as holidays, app.sees_plan(p.id) as sees_plan
          from agile_setup s join project p on p.id = s.project_id where s.project_id = ${projectId}`,
    )
  ).rows[0];
  if (!setupRow || !setupRow.sees_plan) return null;
  const calendar = createCalendar({ workingWeekdays: setupRow.working_weekdays, holidays: setupRow.holidays });
  const today = todayIn(setupRow.time_zone, pinned);

  const sprints = (
    await tx.execute<{
      id: string;
      number: number;
      name: string | null;
      goal: string | null;
      starts_on: string;
      ends_on: string;
      phase_id: string | null;
      state: SprintState;
      started_at: Date | null;
      started_on: string | null;
      closed_at: Date | null;
      closed_on: string | null;
      planned_items: number | null;
      planned_points: string | null;
      planned_unestimated: number | null;
      done_items: number | null;
      done_points: string | null;
      done_unestimated: number | null;
    }>(
      sql`select id, number, name, goal, starts_on::text, ends_on::text, phase_id, state, started_at, started_on::text, closed_at, closed_on::text,
                 planned_items, planned_points::text, planned_unestimated, done_items, done_points::text, done_unestimated
          from sprint where project_id = ${projectId} order by starts_on, number`,
    )
  ).rows.map(
    (x): SprintRecord => ({
      id: x.id,
      number: x.number,
      name: x.name,
      goal: x.goal,
      startsOn: x.starts_on,
      endsOn: x.ends_on,
      state: x.state,
      phaseId: x.phase_id,
      planned: sprintTotals(x.planned_items, x.planned_points, x.planned_unestimated),
      done: sprintTotals(x.done_items, x.done_points, x.done_unestimated),
      startedAt: iso(x.started_at),
      startedOn: x.started_on,
      closedAt: iso(x.closed_at),
      closedOn: x.closed_on,
    }),
  );

  const releases = (
    await tx.execute<{
      id: string;
      number: number;
      name: string | null;
      milestone_id: string | null;
      planned_on: string | null;
      delivered_on: string | null;
      m_name: string | null;
      m_deadline: string | null;
      m_source: string | null;
      m_owed: string | null;
    }>(
      sql`select r.id, r.number, r.name, r.milestone_id, r.planned_on::text, r.delivered_on::text,
                 m.name as m_name, m.deadline::text as m_deadline, m.deadline_source as m_source, m.owed_to_party_id as m_owed
          from release r left join plan_task m on m.id = r.milestone_id where r.project_id = ${projectId} order by r.number`,
    )
  ).rows.map(
    (r): ReleaseRecord => ({
      id: r.id,
      number: r.number,
      name: r.name ?? '',
      milestoneId: r.milestone_id,
      plannedOn: r.planned_on,
      deliveredOn: r.delivered_on,
      milestone: r.milestone_id ? { name: r.m_name ?? '', due: r.m_deadline, source: r.m_source, owedToPartyId: r.m_owed } : null,
    }),
  );

  const rows = await tx.execute<{
    id: string;
    name: string;
    kind: ItemKind;
    parent_id: string | null;
    sprint_id: string | null;
    release_id: string | null;
    estimate: string | null;
    status: ColumnCategory;
    board_column_id: string | null;
    criteria: number;
    backlog_rank: string | null;
    owners: string[];
  }>(
    sql`select t.id, t.name, t.kind, t.parent_id, t.sprint_id, t.release_id, t.estimate::text, t.status, t.board_column_id,
               jsonb_array_length(t.criteria) as criteria, t.backlog_rank,
               coalesce(array(select a.person_id::text from task_assignment a where a.task_id = t.id order by a.person_id), '{}') as owners
        from plan_task t where t.project_id = ${projectId} and (t.kind <> 'task' or t.backlog_rank is not null)
        order by t.backlog_rank nulls first, t.position, t.id`,
  );
  const items = rows.rows
    .filter((r) => r.kind !== 'epic')
    .map(
      (r): ItemRecord => ({
        id: r.id,
        name: r.name,
        kind: r.kind,
        parentId: r.parent_id,
        sprintId: r.sprint_id,
        releaseId: r.release_id,
        estimateTenths: tenthsOf(r.estimate),
        category: r.status,
        columnId: r.board_column_id,
        criteria: r.criteria,
        ownerIds: r.owners,
        rank: r.backlog_rank,
      }),
    );
  const epics = rows.rows.filter((r) => r.kind === 'epic').map((r) => ({ id: r.id, name: r.name, parentId: r.parent_id }));

  const history = await itemHistory(tx, projectId);

  const columns = (
    await tx.execute<{ id: string; position: number; name: string | null; preset: ColumnRecord['preset']; category: ColumnCategory; item_limit: number | null }>(
      sql`select id, position, name, preset, category, item_limit from board_column where project_id = ${projectId} order by position`,
    )
  ).rows.map((c): ColumnRecord => ({ id: c.id, position: c.position, name: c.name, preset: c.preset, category: c.category, limit: c.item_limit }));

  const acceptances = (
    await tx.execute<{ id: string; task_id: string; outcome: 'accepted' | 'returned'; reason: string | null; evidence: ItemAcceptanceEvidence; recorder: string; product_owner_id: string; at: Date; on_day: string; review_id: string | null; note: string | null }>(
      sql`select a.id, a.task_id, a.outcome, a.reason, a.evidence, u.name as recorder, a.product_owner_id, a.at, a.on_day::text, a.review_id, a.note
          from item_acceptance a join app_user u on u.id = a.recorded_by where a.project_id = ${projectId} order by a.at, a.id`,
    )
  ).rows.map(
    (a): AcceptanceRecord => ({
      id: a.id,
      itemId: a.task_id,
      outcome: a.outcome,
      reason: a.reason,
      evidence: a.evidence,
      recordedBy: a.evidence === 'in_app' ? null : a.recorder,
      at: new Date(a.at).toISOString(),
      on: a.on_day,
      productOwnerId: a.product_owner_id,
      reviewId: a.review_id,
      note: a.note,
    }),
  );

  // Whether each sprint's review and retrospective are recorded, as the counts readiness reads: the retrospective itself only its own readers read.
  const recorded = (
    await tx.execute<{ sprint_id: string; review_id: string | null; retrospective_id: string | null }>(
      sql`select x.id as sprint_id, (select v.id from sprint_review v where v.sprint_id = x.id) as review_id,
                 (select o.id from retrospective o where o.sprint_id = x.id) as retrospective_id
          from sprint x where x.project_id = ${projectId}`,
    )
  ).rows;

  return {
    projectId,
    cadence: setupRow.cadence,
    today,
    timeZone: setupRow.time_zone,
    calendar,
    setup: {
      approach: setupRow.approach === 'agile' ? 'agile' : 'hybrid',
      sprintWeeks: setupRow.sprint_weeks,
      estimates: setupRow.estimates,
      clientPart: setupRow.client_part,
      productOwnerId: setupRow.product_owner_id,
      teamLeadId: setupRow.team_lead_id,
      definitionOfDone: setupRow.definition_of_done,
    },
    sprints,
    releases,
    items,
    epics,
    rows: history,
    columns,
    acceptances,
    reviews: new Map(recorded.filter((r) => r.review_id).map((r) => [r.sprint_id, r.review_id!])),
    retrospectives: new Map(recorded.filter((r) => r.retrospective_id).map((r) => [r.sprint_id, r.retrospective_id!])),
  };
}

/** Whether a project's work runs in sprints: it has `agile_setup` (docs/architecture.md section 3.14.1). */
export async function worksInSprints(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ yes: boolean }>(sql`select exists (select 1 from agile_setup where project_id = ${projectId}) as yes`)).rows[0]!.yes;
}
