/**
 * Converting a project from one way of working to another (docs/delivery-and-agile.md section 15;
 * decision E59): the preview the project manager reads, row by row and grouped by phase, and the
 * conversion itself through `app.convert_approach`, which applies the same rules and records how many
 * rows changed. The preview is worked out by packages/domain over the plan's rows with their dates on
 * the Schedule; the conversion works it out again at the moment it is made, and is refused when it no
 * longer matches what the project manager saw (`changedElsewhere`).
 */
import { createHash } from 'node:crypto';
import { sql, type Tx } from '@almodeer/db';
import { approachOf, ConversionRefused, CONVERSIONS, mixedCandidates, planConversion, type ApproachChoice, type ConversionPlan, type ConvertRow, type ConvertSprint, type ItemKind } from '@almodeer/domain';
import { endedReason, en, ar, type Locale } from '@almodeer/i18n';
import { TRPCError } from '@trpc/server';
import { calendarOf, computePlan, readPlan, todayIn } from '../plan/snapshot';

/** The project as converting reads it: how its work runs now, its calendar and its sprint length. */
async function projectOf(tx: Tx, projectId: string) {
  const p = (
    await tx.execute<{
      approach: 'predictive' | 'agile' | 'hybrid'; chosen_at: Date | null; cadence: 'sprints' | 'flow' | null; sprint_weeks: number | null; version: number;
      time_zone: string; working_weekdays: number[]; holidays: string[]; is_pm: boolean; manages: boolean;
    }>(sql`select p.approach, p.approach_chosen_at as chosen_at, a.cadence, a.sprint_weeks, p.version, p.time_zone, p.working_weekdays, p.holidays::text[] as holidays,
                  app.is_project_manager(p.id) as is_pm, app.manages_project(p.id) as manages
           from project p left join agile_setup a on a.project_id = p.id where p.id = ${projectId}`)
  ).rows[0];
  if (!p) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  // A project whose approach is not chosen reads as Step by step (E45), whatever its column holds; one with work in sprints or flow reads as it runs.
  const from: ApproachChoice = p.cadence ? approachOf({ approach: p.approach, chosenAt: new Date(p.chosen_at ?? 0).toISOString(), cadence: p.cadence }).choice : 'step_by_step';
  return { ...p, from };
}

/** Every row of the plan, with its dates on the Schedule where it has them. */
async function rowsOf(tx: Tx, projectId: string, userId: string, today: string): Promise<ConvertRow[]> {
  const plan = await readPlan(tx, projectId, userId);
  if (!plan) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  const dated = new Map(computePlan(plan, today).snapshot.tasks.map((t) => [t.id, t]));
  const rows = (
    await tx.execute<{
      id: string; parent_id: string | null; position: number; name: string; kind: ItemKind; duration: number; original_duration: number | null; in_sprints: boolean;
      sprint_id: string | null; backlog_rank: string | null; status: 'not_started' | 'in_progress' | 'done'; mode: 'auto' | 'manual';
    }>(sql`select id, parent_id, position, name, kind, duration, original_duration, in_sprints, sprint_id, backlog_rank, status, mode
           from plan_task where project_id = ${projectId} order by parent_id nulls first, position, id`)
  ).rows;
  return rows.map((r) => {
    const d = dated.get(r.id);
    return {
      id: r.id,
      parentId: r.parent_id,
      position: r.position,
      name: r.name,
      kind: r.kind,
      duration: r.duration,
      originalDuration: r.original_duration,
      inSprints: r.in_sprints,
      sprintId: r.sprint_id,
      rank: r.backlog_rank,
      status: r.status,
      mode: r.mode,
      start: d?.start ?? null,
      finish: d?.finish ?? null,
    };
  });
}

/** The milestones the conversions since the work last left Step by step moved out of their phases, with the phase each first sat in. */
async function movedOut(tx: Tx, projectId: string): Promise<{ id: string; parentId: string }[]> {
  return (
    await tx.execute<{ id: string; parent_id: string }>(
      sql`select distinct on (e->>'id') e->>'id' as id, e->'before'->>'parentId' as parent_id
          from approach_change c, jsonb_array_elements(c.changes) e
          where c.project_id = ${projectId}
            and c.converted_at > coalesce((select max(x.converted_at) from approach_change x where x.project_id = ${projectId} and x.to_approach = 'predictive'), '-infinity')
            and (e->'before'->>'parentId') is not null and (e->'before'->>'duration')::integer = 0
          order by e->>'id', c.converted_at, c.id`,
    )
  ).rows.map((r) => ({ id: r.id, parentId: r.parent_id }));
}

export interface ConversionAsked {
  projectId: string;
  to: ApproachChoice;
  /** Converting to Mixed: the top-level rows to run in sprints. */
  phases?: string[];
  /** The sprint length, when the work comes to run in sprints from Step by step. */
  sprintWeeks?: number;
}

/** A conversion worked out, with what the preview shows beside it. */
export interface Worked {
  plan: ConversionPlan;
  from: ApproachChoice;
  projectVersion: number;
  today: string;
  /** The number each sprint laid out will take, by its key: after the project's last, in date order. */
  numbers: Record<string, number>;
  sprintsEnded: { number: number; becomes: 'closed' | 'cancelled' }[];
  /** The rows that are finished already: a conversion changes nothing of that. */
  done: string[];
  /** The top-level rows that may run in sprints, converting to Mixed. */
  candidates: { id: string; name: string; start: string | null; finish: string | null }[];
  /** A stable mark of what the preview showed, which the conversion is made against. */
  mark: string;
}

/** Works out a conversion as the project manager asks it, over the plan as it stands. */
export async function workOut(tx: Tx, asked: ConversionAsked, userId: string, pinned: string | undefined): Promise<Worked> {
  const p = await projectOf(tx, asked.projectId);
  if (!p.manages) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  if (!CONVERSIONS[p.from].includes(asked.to)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'conversionNotOffered' });
  const today = todayIn(p.time_zone, pinned);
  const calendar = calendarOf({ working_weekdays: p.working_weekdays, holidays: p.holidays });
  const rows = await rowsOf(tx, asked.projectId, userId, today);
  const sprints = (
    await tx.execute<{ id: string; number: number; starts_on: string; ends_on: string; state: ConvertSprint['state']; phase_id: string | null }>(
      sql`select id, number, starts_on::text, ends_on::text, state::text as state, phase_id from sprint where project_id = ${asked.projectId} order by starts_on, number`,
    )
  ).rows.map((s): ConvertSprint => ({ id: s.id, number: s.number, startsOn: s.starts_on, endsOn: s.ends_on, state: s.state, phaseId: s.phase_id }));
  const candidates = mixedCandidates(rows).map((r) => ({ id: r.id, name: r.name, start: r.start, finish: r.finish }));
  let plan: ConversionPlan;
  // Converting to Mixed, the preview first lists the rows that may run in sprints; it shows changes once one is chosen.
  if (asked.to === 'mixed' && !asked.phases?.length) {
    const top = rows.filter((r) => r.parentId === null && r.kind === 'task' && r.duration === 0).length;
    plan = { from: p.from, to: 'mixed', groups: [], sprintsAdded: [], sprintsEnded: [], milestonesStay: top, unscheduled: false, stayInBacklog: 0, rowsChanged: 0, decisions: { phases: [], sprints: [], placement: {} } };
  } else try {
    plan = planConversion({
      from: p.from,
      to: asked.to,
      rows,
      sprints,
      sprintWeeks: asked.sprintWeeks ?? p.sprint_weeks ?? 2,
      calendar,
      today,
      phases: asked.to === 'mixed' ? (asked.phases ?? []) : undefined,
      movedOut: asked.to === 'step_by_step' ? await movedOut(tx, asked.projectId) : undefined,
    });
  } catch (e) {
    if (e instanceof ConversionRefused) throw new TRPCError({ code: 'BAD_REQUEST', message: e.reason === 'notOffered' ? 'conversionNotOffered' : e.reason });
    throw e;
  }
  const last = Math.max(0, ...sprints.map((s) => s.number));
  const numbers = Object.fromEntries([...plan.sprintsAdded].sort((a, b) => a.startsOn.localeCompare(b.startsOn)).map((s, i) => [s.key, last + i + 1]));
  const byId = new Map(sprints.map((s) => [s.id, s]));
  const mark = createHash('sha256').update(JSON.stringify({ to: asked.to, rows: plan.rowsChanged, groups: plan.groups, decisions: plan.decisions, ended: plan.sprintsEnded })).digest('hex');
  return {
    plan,
    from: p.from,
    projectVersion: p.version,
    today,
    numbers,
    sprintsEnded: plan.sprintsEnded.map((s) => ({ number: byId.get(s.id)!.number, becomes: s.becomes })),
    done: rows.filter((r) => r.status === 'done').map((r) => r.id),
    candidates,
    mark,
  };
}

/** The words the database writes into the plan, in the converting person's language: the phase "Not yet scheduled" and why a sprint ended. */
function wordsFor(locale: Locale, to: ApproachChoice) {
  return { unscheduled: (locale === 'ar' ? ar : en).flow.convert.unscheduledName, ended: endedReason(locale, to) };
}

/** Converts the project as the preview showed it; refused when the plan moved since (`changedElsewhere`). Returns the conversion's record. */
export async function convert(tx: Tx, asked: ConversionAsked & { version: number; mark: string; language: Locale }, userId: string, pinned: string | undefined): Promise<{ changeId: string; rowsChanged: number }> {
  if (asked.to === 'mixed' && !asked.phases?.length) throw new TRPCError({ code: 'BAD_REQUEST', message: 'noPhase' });
  const worked = await workOut(tx, asked, userId, pinned);
  if (worked.mark !== asked.mark || worked.projectVersion !== asked.version) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
  const plan = { ...worked.plan.decisions, words: wordsFor(asked.language, asked.to) };
  const id = (
    await tx.execute<{ id: string }>(
      sql`select app.convert_approach(${asked.projectId}, ${asked.version}, ${asked.to}, ${JSON.stringify(plan)}::jsonb, ${worked.today}::date) as id`,
    )
  ).rows[0]!.id;
  const recorded = (await tx.execute<{ rows: number }>(sql`select rows_changed as rows from approach_change where id = ${id}`)).rows[0]!.rows;
  // The database and the preview apply the same rules: a difference would mean the preview showed something else, so nothing is kept.
  if (recorded !== worked.plan.rowsChanged) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'conversionDiffers' });
  return { changeId: id, rowsChanged: recorded };
}

/** The project's conversions, newest first, for the managers on Project settings. */
export async function conversionsOf(tx: Tx, projectId: string) {
  const rows = (
    await tx.execute<{
      id: string; from_approach: 'predictive' | 'agile' | 'hybrid'; from_cadence: 'sprints' | 'flow' | null; to_approach: 'predictive' | 'agile' | 'hybrid';
      to_cadence: 'sprints' | 'flow' | null; rows_changed: number; sprints_added: number; sprints_ended: number; on_day: string; by: string;
    }>(sql`select c.id, c.from_approach, c.from_cadence, c.to_approach, c.to_cadence, c.rows_changed, c.sprints_added, c.sprints_ended, c.on_day::text, u.name as by
           from approach_change c join app_user u on u.id = c.converted_by where c.project_id = ${projectId} order by c.converted_at desc, c.id desc`)
  ).rows;
  const choice = (approach: 'predictive' | 'agile' | 'hybrid', cadence: 'sprints' | 'flow' | null): ApproachChoice =>
    approachOf({ approach, chosenAt: '2026-01-01', cadence }).choice;
  return rows.map((r) => ({
    id: r.id,
    from: choice(r.from_approach, r.from_cadence),
    to: choice(r.to_approach, r.to_cadence),
    rowsChanged: r.rows_changed,
    sprintsAdded: r.sprints_added,
    sprintsEnded: r.sprints_ended,
    on: r.on_day,
    by: r.by,
  }));
}
