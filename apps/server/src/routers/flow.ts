/**
 * Run → Flow (docs/delivery-and-agile.md section 14): the board of a project in continuous flow, with
 * its columns and soft limits, showing every item not done and the items done in the last two weeks;
 * flow over time; item age; the releases' forecast from the items finished per week; and the
 * retrospectives of continuous flow, which belong to no sprint.
 *
 * Who may call each route (the database refuses anyone else as well, docs/architecture.md section 4.1):
 * - board, charts: those who read the plan (the managers, team members, the sponsor), read-only for
 *   the sponsor. Every figure counts items, never people.
 * - retrospectives: the managers, the team lead and the team members of our side; never the sponsor.
 * - startRetrospective: the managers and the team lead.
 * Moving an item, and the columns and their limits, are Run → Sprint's own routes (`sprints.moveItem`,
 * `sprints.setColumn`, …), which work the same on a board of continuous flow.
 */
import { sql } from '@almodeer/db';
import { FLOW, finishedOn, flowOverTime, flowRetrospectiveDue, itemAges, limitState, onFlowBoard, projectDayOf, sprintCount, type EstimateMode } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { backlogItems, forecastsOf, loadAgile, releaseChartOf, requireSprints, type AgileData } from '../agile/load';
import { presenter, stuckToday } from '../agile/present';
import { caller, notAllowed, projectDay } from '../ceremonies/shared';
import { keptDay, projectClock } from '../plan/clock';
import { itemHistory } from '../sprintRecords/load';
import { orgProcedure, router } from '../trpc';
import { acceptanceOf } from './backlog';

const projectInput = z.object({ projectId: z.uuid() });

/** Loads a project in continuous flow; Run → Flow belongs to no other. */
async function loadFlow(tx: Parameters<typeof loadAgile>[0], projectId: string, pinned: string | undefined): Promise<AgileData> {
  const data = await loadAgile(tx, projectId, pinned);
  requireSprints(data.cadence === 'flow');
  return data;
}

/** The day each backlog item last entered done, for the board's two weeks of done items. */
const doneDays = (data: AgileData) => finishedOn(data.rows);

/** When the work started running in continuous flow: the day of the conversion or the choice that made it so, else the project's start. */
async function flowSince(tx: Parameters<typeof loadAgile>[0], projectId: string, pinned: string | undefined): Promise<string> {
  const row = (
    await tx.execute<{ since: string | null; approach_chosen_at: Date }>(
      sql`select coalesce((select c.on_day from approach_change c where c.project_id = p.id and c.to_cadence = 'flow' order by c.converted_at desc limit 1), p.starts_on)::text as since,
                 p.approach_chosen_at
          from project p where p.id = ${projectId}`,
    )
  ).rows[0]!;
  return row.since ?? projectDayOf(await projectClock(tx, projectId, pinned), row.approach_chosen_at);
}

export const flowRouter = router({
  /** The Board view: each column with its items, its count against its limit, and the sentence's figures. */
  board: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadFlow(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const present = presenter(data, await stuckToday(tx, data));
      const done = doneDays(data);
      const shown = backlogItems(data).filter((i) => onFlowBoard({ category: i.status, doneOn: done.get(i.id) ?? null }, data.today));
      const f = data.facts;
      const columns = data.columns.map((c) => {
        // A limit counts every item in the column (section 9.2); a done column shows its last two weeks.
        const held = backlogItems(data).filter((i) => i.columnId === c.id);
        const items = shown.filter((i) => i.columnId === c.id).map(present);
        return {
          ...c,
          count: held.length,
          state: limitState(held.length, c.limit),
          holds: held.length,
          items: items.map((i) => ({ ...i, movable: f.runsSprints || (f.role === 'team' && !!f.myPerson && i.ownerIds.includes(f.myPerson)) })),
        };
      });
      return {
        today: data.today,
        estimates: data.setup.estimates,
        can: { moveAny: f.runsSprints, columns: f.runsSprints },
        columns,
        definitionOfDone: data.setup.definitionOfDone,
        acceptance: await acceptanceOf(tx, data),
        inProgress: shown.filter((i) => i.status === 'in_progress').length,
        doneRecently: shown.filter((i) => i.status === 'done').length,
      };
    }),
  ),

  /**
   * Flow over time and item age, each with the figures its title states and its too-little-data case,
   * and each release's forecast from the items finished per week, with its progress chart.
   */
  charts: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadFlow(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const items = new Map(backlogItems(data).map((i) => [i.id, i]));
      const columns = data.columns.map((c) => ({ id: c.id, category: c.category }));
      const overTime = flowOverTime(data.rows.filter((r) => items.has(r.itemId)), columns, data.today, data.calendar);
      const ages = itemAges(data.rows.filter((r) => items.has(r.itemId)), data.today, data.calendar);
      const forecasts = forecastsOf(data);
      return {
        today: data.today,
        columns: data.columns.map((c) => ({ id: c.id, name: c.name, preset: c.preset, category: c.category, limit: c.limit })),
        // The axis starts on the first day of continuous flow, so the weeks before it never read as weeks with no work.
        overTime: { ...overTime, weeks: FLOW.windowWeeks, since: await flowSince(tx, input.projectId, ctx.config.ALMODEER_TODAY) },
        age: {
          finished: ages.finished,
          line: ages.line,
          usual: ages.usual,
          // An item's name is read from the plan the reader reads; bars are items, never people.
          items: ages.items.map((a) => ({ ...a, name: items.get(a.itemId)?.name ?? '' })),
        },
        releases: forecasts.map((f) => {
          const release = data.releases.find((r) => r.id === f.releaseId)!;
          return { forecast: f, due: release.milestone?.due ?? null, source: release.milestone?.source ?? null, chart: releaseChartOf(data, f) };
        }),
      };
    }),
  ),

  /**
   * The retrospectives of continuous flow (section 14.1), for those who read the team's records: each
   * with its number and day, and whether one is due, four weeks after the last or after the work
   * started running in continuous flow.
   */
  retrospectives: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const me = await caller(tx, input.projectId);
      if (!me.readsTeamRecords) throw notAllowed();
      const held = (
        await tx.execute<{ id: string; number: number; held_on: string }>(
          sql`select id, number, held_on::text from retrospective where project_id = ${input.projectId} and sprint_id is null order by number desc`,
        )
      ).rows;
      const due = flowRetrospectiveDue(await flowSince(tx, input.projectId, ctx.config.ALMODEER_TODAY), held.map((r) => r.held_on), today);
      return { today, retrospectives: held.map((r) => ({ id: r.id, number: r.number, heldOn: r.held_on })), due: due.due, since: due.since, canStart: me.runsSprints };
    }),
  ),

  /**
   * "From when the project worked in sprints" (section 15): the sprints a project keeps, read-only, once
   * its work no longer runs in sprints, with what each planned and did, how it ended, its review's
   * feedback and, for those who read the team's records, its retrospective's notes, which carry no
   * name. Those who read the plan read it; nothing here changes.
   */
  keptSprints: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const me = await caller(tx, input.projectId);
      if (!me.seesPlan) throw notAllowed();
      const cadence = (await tx.execute<{ cadence: string | null }>(sql`select app.work_cadence(${input.projectId}) as cadence`)).rows[0]?.cadence ?? null;
      if (cadence === 'sprints') return { sprints: [] };
      const sprints = (
        await tx.execute<{
          id: string; number: number; name: string | null; goal: string | null; starts_on: string; ends_on: string; state: 'planned' | 'active' | 'closed' | 'cancelled';
          cancel_reason: string | null; started_at: Date | null; closed_at: Date | null; cancelled_on: string | null; cancelled_at: Date | null;
        }>(sql`select s.id, s.number, s.name, s.goal, s.starts_on::text, s.ends_on::text, s.state, s.cancel_reason, s.started_at, s.closed_at,
                      -- The day it was ended: a conversion's own day, else the day it was cancelled on.
                      (select c.on_day from approach_change c where c.project_id = s.project_id and c.converted_at = s.cancelled_at limit 1)::text as cancelled_on, s.cancelled_at
               from sprint s where s.project_id = ${input.projectId} order by s.starts_on, s.number`)
      ).rows;
      // The items that stood in each sprint between its start and its close, each as it last stood there: done in it or not. One
      // planned into a sprint and out again before it started was never in it, and what happened to one after the close, or in the
      // conversion that ended the sprint, is no part of it. With each, whether the product owner's last answer on it counts here:
      // on one done in the sprint, or a return given while it ran, as the sprint's review counts them.
      const held = (
        await tx.execute<{ sprint_id: string; task_id: string; name: string; done: boolean; answer: 'accepted' | 'returned' | null }>(
          sql`with stood as (select i.task_id, i.sprint_id, i.status, i.at, i.id, lead(i.at) over (partition by i.task_id order by i.at, i.id) as until
                             from item_state i where i.project_id = ${input.projectId}),
                   held as (select distinct on (s.id, i.task_id) s.id as sprint_id, i.task_id, i.status = 'done' as done, s.started_at, coalesce(s.closed_at, s.cancelled_at, 'infinity') as ended
                            from sprint s join stood i on i.sprint_id = s.id
                            where s.project_id = ${input.projectId} and s.started_at is not null
                              and i.at < coalesce(s.closed_at, s.cancelled_at, 'infinity') and (i.until is null or i.until > s.started_at)
                            order by s.id, i.task_id, i.at desc, i.id desc),
                   last as (select distinct on (a.task_id) a.task_id, a.outcome, a.at from item_acceptance a where a.project_id = ${input.projectId} order by a.task_id, a.at desc, a.id desc)
              select h.sprint_id, h.task_id, t.name, h.done, case when h.done or (l.outcome = 'returned' and l.at >= h.started_at and l.at < h.ended) then l.outcome end as answer
              from held h join plan_task t on t.id = h.task_id left join last l on l.task_id = h.task_id
              order by h.done desc, t.name, t.id`,
        )
      ).rows;
      const reviews = (
        await tx.execute<{ sprint_id: string; held_on: string; lines: string[] }>(
          sql`select v.sprint_id, v.held_on::text, coalesce((select array_agg(f.line order by f.created_at, f.id) from review_feedback f where f.review_id = v.id), '{}') as lines
              from sprint_review v where v.project_id = ${input.projectId}`,
        )
      ).rows;
      const retros = (
        await tx.execute<{ sprint_id: string; held_on: string; id: string }>(
          sql`select sprint_id, held_on::text, id from retrospective where project_id = ${input.projectId} and sprint_id is not null`,
        )
      ).rows;
      const notes = retros.length
        ? (
            await tx.execute<{ retrospective_id: string; list: 'helped' | 'held_back' | 'try'; body: string }>(
              sql`select retrospective_id, list, body from retro_note where retrospective_id = any(${sql.param(retros.map((r) => r.id))}::uuid[]) order by created_at, id`,
            )
          ).rows
        : [];
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const history = await itemHistory(tx, input.projectId);
      // A project whose work is Step by step again keeps no way of estimating: its sprints count points where every item had them.
      const estimates = (await tx.execute<{ estimates: EstimateMode }>(sql`select estimates from agile_setup where project_id = ${input.projectId}`)).rows[0]?.estimates ?? 'points';
      const at = (moment: Date | null) => (moment === null ? null : new Date(moment).toISOString());
      return {
        sprints: sprints.map((s) => {
          const review = reviews.find((r) => r.sprint_id === s.id) ?? null;
          const retro = retros.find((r) => r.sprint_id === s.id) ?? null;
          const items = held.filter((h) => h.sprint_id === s.id);
          return {
            id: s.id,
            number: s.number,
            name: s.name,
            goal: s.goal,
            startsOn: s.starts_on,
            endsOn: s.ends_on,
            state: s.state,
            /** What it came to, as its own page said while the work ran in sprints. */
            count: sprintCount(history, { id: s.id, state: s.state, startedAt: at(s.started_at), closedAt: at(s.closed_at) }, estimates),
            cancelReason: s.cancel_reason,
            started: s.started_at !== null,
            cancelledOn: keptDay(clock, s.cancelled_on, s.cancelled_at),
            items: items.map((h) => ({ id: h.task_id, name: h.name, done: h.done })),
            accepted: items.filter((h) => h.answer === 'accepted').length,
            returned: items.filter((h) => h.answer === 'returned').length,
            review: review ? { heldOn: review.held_on, feedback: review.lines } : null,
            retrospective: retro ? { heldOn: retro.held_on, notes: notes.filter((n) => n.retrospective_id === retro.id).map((n) => ({ list: n.list, text: n.body })) } : null,
          };
        }),
      };
    }),
  ),

  /**
   * Starts a retrospective of continuous flow, held today: the managers and the team lead. Returns its number. One a day: whoever
   * presses second waits for the first, and lands on the one that was started (docs/architecture.md section 4.2).
   */
  startRetrospective: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const me = await caller(tx, input.projectId);
      if (!me.runsSprints) throw notAllowed();
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${input.projectId} || ':retrospective', 0))`);
      const held = (
        await tx.execute<{ number: number }>(sql`select number from retrospective where project_id = ${input.projectId} and sprint_id is null and held_on = ${today}::date order by number desc limit 1`)
      ).rows[0];
      if (held) return { number: held.number };
      const row = (
        await tx.execute<{ number: number }>(
          sql`insert into retrospective (id, org_id, project_id, sprint_id, held_on) values (app.uuidv7(), app.org_id(), ${input.projectId}, null, ${today}::date) returning number`,
        )
      ).rows[0];
      if (!row) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      return { number: row.number };
    }),
  ),
});
