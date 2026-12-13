/**
 * Run → Sprint (docs/delivery-and-agile.md sections 7 and 9): the active sprint with its sentence and
 * what needs attention; the board, its columns and their soft limits; planning the next sprint with the
 * last three sprints as a guide; starting, closing with the close sheet, and cancelling a sprint;
 * laying out planned sprints, and a Mixed project's phase that runs in sprints.
 *
 * Who may call each route (the database refuses anyone else as well, docs/architecture.md section 4.1):
 * - current, board, planning, closeSheet, one: those who read the plan (the managers, team members,
 *   the sponsor), read-only for the sponsor;
 * - moveItem: the managers and the team lead, any item; a team member, their own items;
 * - setColumn, setGoal, start, close, addUntil: the managers and the team lead;
 * - cancel: the project manager, with a reason;
 * - phase, phaseOff: the managers.
 * A limit never refuses a move (decision E51): the answer says how many the column now holds.
 */
import { sql } from '@almodeer/db';
import { closeSheet, limitState, planningGuide, closedSprints, type CloseChoice } from '@almodeer/domain';
import { laySprints, sprintWorkingDays, weekStartOnOrAfter } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import {
  agileFacts,
  backlogItems,
  burndownOf,
  comingSprint,
  currentSprint,
  forbidUnless,
  loadAgile,
  requireSprints,
  velocityOf,
  type AgileData,
  type SprintView,
} from '../agile/load';
import { presenter, sprintRef, stuckToday, type ItemOut } from '../agile/present';
import { calendarOf, computePlan, readPlan, todayIn } from '../plan/snapshot';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });
const sprintInput = projectInput.extend({ sprintId: z.uuid(), version: z.number().int() });
const isoDate = z.iso.date();

/** What the reader may do on Run → Sprint (sections 3.4, 7 and 9). */
function sprintCan(data: AgileData) {
  const f = data.facts;
  return { plan: f.runsSprints, start: f.runsSprints, close: f.runsSprints, cancel: f.projectManager, moveAny: f.runsSprints, columns: f.runsSprints, phases: f.manages };
}

/** Whether the reader may move an item: any, for the managers and the team lead; their own, for a team member. */
function movesItem(data: AgileData, item: ItemOut): boolean {
  if (data.facts.runsSprints) return true;
  return data.facts.role === 'team' && !!data.facts.myPerson && item.ownerIds.includes(data.facts.myPerson);
}

/** Each column with the active sprint's items in it, their count and where the count stands against the limit. */
function boardOf(data: AgileData, present: (i: AgileData['items'][number]) => ItemOut, sprint: SprintView | null) {
  const inSprint = sprint ? backlogItems(data).filter((i) => i.sprintId === sprint.id) : [];
  return data.columns.map((c) => {
    const items = inSprint.filter((i) => i.columnId === c.id).map(present);
    return { ...c, count: items.length, state: limitState(items.length, c.limit), items: items.map((i) => ({ ...i, movable: movesItem(data, i) })) };
  });
}

const sprintOut = (s: SprintView) => ({ ...sprintRef(s), goal: s.goal, version: s.version, startedOn: s.startedOn, closedOn: s.closedOn, cancelReason: s.cancelReason });

export const sprintsRouter = router({
  /** The Sprint view: the active sprint, its burndown's figures, its goal and at most three things; the next sprint; past sprints. */
  current: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const present = presenter(data, await stuckToday(tx, data));
      const sprint = currentSprint(data);
      const next = comingSprint(data);
      const items = sprint ? backlogItems(data).filter((i) => i.sprintId === sprint.id).map(present) : [];
      return {
        today: data.today,
        estimates: data.setup.estimates,
        can: sprintCan(data),
        sprint: sprint ? sprintOut(sprint) : null,
        burndown: sprint ? burndownOf(data, sprint) : null,
        /** Run → Sprint's three things: items stuck, done items waiting for the product owner, items added after the start. */
        stuck: items.filter((i) => i.stuck),
        waiting: items.filter((i) => i.status === 'done' && i.answer?.outcome !== 'accepted'),
        added: items.filter((i) => i.addedAfterStart),
        items,
        columns: data.columns,
        next: next ? sprintOut(next) : null,
        /** A sprint closes on or after its last day. */
        closeOffered: !!sprint && data.today >= sprint.endsOn,
        /** Planning the next sprint is offered from the day before the current one ends until the next starts. */
        planningOffered: !!next && (!sprint || data.today >= data.calendar.previousWorkday(sprint.endsOn)),
        past: [...closedSprints(data.sprints), ...data.sprints.filter((s) => s.state === 'cancelled')].reverse().map((s) => ({ ...sprintOut(s), done: s.done, planned: s.planned })),
        velocity: velocityOf(data),
      };
    }),
  ),

  /** A sprint by its number: a past sprint as it stood at its close, a planned one with its plan. */
  one: orgProcedure.input(projectInput.extend({ number: z.number().int().min(1) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const sprint = data.sprints.find((s) => s.number === input.number);
      if (!sprint) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const present = presenter(data, new Set());
      // A closed sprint lists what it held at its close, from the items' history: its done items stay in it, and those it moved on are named.
      const held = new Set(data.rows.filter((r) => r.sprintId === sprint.id).map((r) => r.itemId));
      const items = backlogItems(data).filter((i) => (sprint.state === 'closed' ? held.has(i.id) : i.sprintId === sprint.id)).map(present);
      return {
        today: data.today,
        estimates: data.setup.estimates,
        sprint: sprintOut(sprint),
        burndown: sprint.state === 'planned' ? null : burndownOf(data, sprint),
        done: items.filter((i) => i.sprint?.id === sprint.id && i.status === 'done'),
        movedOn: items.filter((i) => i.sprint?.id !== sprint.id),
        items: items.filter((i) => i.sprint?.id === sprint.id && i.status !== 'done'),
      };
    }),
  ),

  /** The board: the active sprint's items by column, each column's count against its limit, and who may move what. */
  board: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const sprint = currentSprint(data);
      return {
        today: data.today,
        estimates: data.setup.estimates,
        can: sprintCan(data),
        sprint: sprint ? sprintOut(sprint) : null,
        columns: boardOf(data, presenter(data, await stuckToday(tx, data)), sprint),
        definitionOfDone: data.setup.definitionOfDone,
      };
    }),
  ),

  /** Moves an item to a column. Never refused for the limit: the answer gives the column's count and limit, and where the count stands. */
  moveItem: orgProcedure.input(projectInput.extend({ taskId: z.uuid(), version: z.number().int(), columnId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (
        await tx.execute<{ version: number; item_limit: number | null }>(sql`select version, item_limit from app.move_item(${input.taskId}, ${input.columnId}, ${input.version})`)
      ).rows[0]!;
      // The count the board shows: the items of the sprint the moved item is in, in that column.
      const count = (
        await tx.execute<{ n: number }>(
          sql`select count(*)::int as n from plan_task t where t.board_column_id = ${input.columnId} and t.backlog_rank is not null
                and t.sprint_id is not distinct from (select sprint_id from plan_task where id = ${input.taskId})`,
        )
      ).rows[0]!.n;
      return { version: row.version, count, limit: row.item_limit, state: limitState(count, row.item_limit) };
    }),
  ),

  /** Renames a column (null gives it back its preset name) and sets its limit (1 to 99, or none). */
  setColumn: orgProcedure
    .input(projectInput.extend({ columnId: z.uuid(), version: z.number().int(), name: z.string().trim().min(1).max(40).nullable(), limit: z.number().int().min(1).max(99).nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const f = await agileFacts(tx, input.projectId);
        requireSprints(f.works);
        forbidUnless(f.runsSprints);
        const rows = (
          await tx.execute<{ version: number; preset: string | null }>(
            sql`update board_column set name = case when ${input.name}::text is null and preset is null then name else ${input.name}::text end,
                                        item_limit = ${input.limit}::smallint, updated_at = now()
                where id = ${input.columnId} and project_id = ${input.projectId} and version = ${input.version} returning version, preset`,
          )
        ).rows;
        if (!rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        return { version: rows[0].version };
      }),
    ),

  /**
   * Planning the next sprint (section 7.2): its goal; the backlog in order beside what is chosen; the
   * last three sprints as a guide, never a limit; and who holds what.
   */
  planning: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const present = presenter(data, new Set());
      const sprint = comingSprint(data);
      const active = currentSprint(data);
      const items = backlogItems(data);
      const chosen = sprint ? items.filter((i) => i.sprintId === sprint.id) : [];
      const offered = items.filter((i) => i.status !== 'done' && i.sprintId === null);
      const lastThree = closedSprints(data.sprints)
        .filter((s) => s.done !== null)
        .slice(-3)
        .map((s) => s.done!);
      const owners = new Map<string, number>();
      for (const i of chosen) for (const o of i.owners) owners.set(o.name, (owners.get(o.name) ?? 0) + 1);
      const laidOut = data.sprints.filter((x) => x.state !== 'cancelled').map((x) => x.endsOn).sort();
      return {
        today: data.today,
        estimates: data.setup.estimates,
        can: sprintCan(data),
        /** "Add sprints until {date}" (section 7.1), for those who run the sprints of a project in Sprints. */
        addSprints: data.approach === 'agile' && data.facts.runsSprints ? { weeks: data.setup.sprintWeeks, lastEndsOn: laidOut.at(-1) ?? null, weekStart: data.calendar.workingWeekdays.includes(0) ? 0 : 1 } : null,
        sprint: sprint ? sprintOut(sprint) : null,
        active: active ? sprintOut(active) : null,
        /** Starting is offered once no other sprint is active. */
        startOffered: !!sprint && !active && data.today <= sprint.endsOn,
        chosen: chosen.map(present),
        backlog: offered.map(present),
        guide: planningGuide(chosen.map((i) => ({ id: i.id, estimateTenths: i.estimateTenths, category: i.status })), lastThree, data.setup.estimates),
        velocity: velocityOf(data),
        people: [...owners].map(([name, items]) => ({ name, items })),
        unowned: chosen.filter((i) => i.owners.length === 0).length,
      };
    }),
  ),

  /** The sprint's goal (up to 300 characters) and its name (none for "Sprint {n}"). */
  setGoal: orgProcedure
    .input(sprintInput.extend({ goal: z.string().trim().max(300).nullable(), name: z.string().trim().max(80).nullable().optional() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const f = await agileFacts(tx, input.projectId);
        requireSprints(f.works);
        forbidUnless(f.runsSprints);
        const name = input.name === undefined ? sql`name` : sql`${input.name || null}::text`;
        const rows = (
          await tx.execute<{ version: number }>(
            sql`update sprint set goal = ${input.goal || null}::text, name = ${name}, updated_at = now()
                where id = ${input.sprintId} and project_id = ${input.projectId} and version = ${input.version} returning version`,
          )
        ).rows;
        if (!rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        return { version: rows[0].version };
      }),
    ),

  /** Starts a planned sprint: records what was chosen, and the burndown starts. */
  start: orgProcedure.input(sprintInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const f = await agileFacts(tx, input.projectId);
      requireSprints(f.works);
      const version = (
        await tx.execute<{ v: number }>(sql`select app.start_sprint(${input.sprintId}, ${input.version}, ${todayIn(f.timeZone, ctx.config.ALMODEER_TODAY)}::date) as v`)
      ).rows[0]!.v;
      return { version };
    }),
  ),

  /** The close sheet, prepared (D7): each unfinished item set for the next sprint, the done items waiting for an answer, and what closing records. */
  closeSheet: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const sprint = currentSprint(data);
      if (!sprint) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const next = comingSprint(data);
      const items = backlogItems(data).filter((i) => i.sprintId === sprint.id);
      const sheet = closeSheet(
        sprint,
        items.map((i) => ({ id: i.id, estimateTenths: i.estimateTenths, category: i.status, answered: data.answers.has(i.id) })),
        next,
        data.today,
      );
      const present = presenter(data, new Set());
      const byId = new Map(items.map((i) => [i.id, present(i)]));
      return {
        today: data.today,
        estimates: data.setup.estimates,
        can: sprintCan(data),
        sprint: sprintOut(sprint),
        next: next ? sprintOut(next) : null,
        sheet,
        unfinished: sheet.unfinished.map((u) => ({ item: byId.get(u.itemId)!, choice: u.choice })),
        waiting: sheet.waitingForAnswer.map((id) => byId.get(id)!),
        burndown: burndownOf(data, sprint),
      };
    }),
  ),

  /** Closes the sprint on or after its last day, moving each unfinished item as chosen, in one change. */
  close: orgProcedure
    .input(sprintInput.extend({ choices: z.record(z.uuid(), z.enum(['next', 'backlog'] as const satisfies readonly CloseChoice[])) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const f = await agileFacts(tx, input.projectId);
        requireSprints(f.works);
        const version = (
          await tx.execute<{ v: number }>(
            sql`select app.close_sprint(${input.sprintId}, ${input.version}, ${JSON.stringify(input.choices)}::jsonb, ${todayIn(f.timeZone, ctx.config.ALMODEER_TODAY)}::date) as v`,
          )
        ).rows[0]!.v;
        return { version };
      }),
    ),

  /** Cancels a planned or active sprint with its reason; its items go back to the backlog. The project manager only. */
  cancel: orgProcedure.input(sprintInput.extend({ reason: z.string().trim().min(1).max(500) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const f = await agileFacts(tx, input.projectId);
      requireSprints(f.works);
      forbidUnless(f.projectManager);
      const version = (
        await tx.execute<{ v: number }>(
          sql`select app.cancel_sprint(${input.sprintId}, ${input.version}, ${input.reason}, ${todayIn(f.timeZone, ctx.config.ALMODEER_TODAY)}::date) as v`,
        )
      ).rows[0]!.v;
      return { version };
    }),
  ),

  /** "Add sprints until {date}" on a project in Sprints: planned sprints back to back at the sprint length, from the week after the last. */
  addUntil: orgProcedure.input(projectInput.extend({ until: isoDate })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      forbidUnless(data.facts.runsSprints);
      if (data.approach !== 'agile') throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
      const last = data.sprints.filter((s) => s.state !== 'cancelled').map((s) => s.endsOn).sort().at(-1) ?? null;
      const from = last && last >= data.today ? data.calendar.nextWorkday(last) : data.today;
      const laid = laySprints(weekStartOnOrAfter(from, data.calendar), 52, data.setup.sprintWeeks, data.calendar).filter((s) => s.startsOn <= input.until);
      for (const s of laid) await tx.execute(sql`insert into sprint (id, org_id, project_id, starts_on, ends_on, created_by) values (app.uuidv7(), app.org_id(), ${input.projectId}, ${s.startsOn}::date, ${s.endsOn}::date, app.user_id())`);
      return { added: laid.length };
    }),
  ),

  /**
   * A top-level row of a Mixed project that runs in sprints, with how many it plans for (section 5.3):
   * marked while it holds nothing, it becomes one block of its planned sprints' working days, laid
   * across it back to back from its start as planned sprints. More planned sprints lengthen it; fewer
   * take away its last planned sprints that hold nothing.
   */
  phase: orgProcedure.input(projectInput.extend({ taskId: z.uuid(), version: z.number().int(), plannedSprints: z.number().int().min(1).max(52) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      forbidUnless(data.facts.manages);
      if (data.approach !== 'hybrid') throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
      const perSprint = sprintWorkingDays(data.setup.sprintWeeks, data.calendar);
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update plan_task set in_sprints = true, planned_sprints = ${input.plannedSprints}, duration = ${input.plannedSprints * perSprint}, updated_at = now(), version = version + 1
              where id = ${input.taskId} and project_id = ${input.projectId} and version = ${input.version} returning version`,
        )
      ).rows;
      if (!rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      // A cancelled sprint was one of those planned, and took its days.
      const own = data.sprints.filter((s) => s.phaseId === input.taskId);
      if (own.length > input.plannedSprints) {
        const dropped = own.slice(input.plannedSprints);
        if (dropped.some((s) => s.state !== 'planned' || backlogItems(data).some((i) => i.sprintId === s.id))) throw new TRPCError({ code: 'BAD_REQUEST', message: 'sprintNotOpen' });
        for (const s of dropped) await tx.execute(sql`delete from sprint where id = ${s.id}`);
      } else if (own.length < input.plannedSprints) {
        let anchor: string;
        if (own.length > 0) anchor = weekStartOnOrAfter(data.calendar.nextWorkday(own.at(-1)!.endsOn), data.calendar);
        else {
          const plan = await readPlan(tx, input.projectId, ctx.userId);
          if (!plan) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
          const start = computePlan(plan, data.today).snapshot.tasks.find((t) => t.id === input.taskId)!.start;
          anchor = weekStartOnOrAfter(start, calendarOf(plan.project));
        }
        for (const s of laySprints(anchor, input.plannedSprints - own.length, data.setup.sprintWeeks, data.calendar)) {
          await tx.execute(
            sql`insert into sprint (id, org_id, project_id, starts_on, ends_on, phase_id, created_by)
                values (app.uuidv7(), app.org_id(), ${input.projectId}, ${s.startsOn}::date, ${s.endsOn}::date, ${input.taskId}, app.user_id())`,
          );
        }
      }
      return { version: rows[0].version };
    }),
  ),

  /**
   * The reverse of `phase` (section 5.3): a top-level row that runs in sprints goes back to step by
   * step, while it holds nothing and none of its sprints has started or holds an item. Its planned
   * sprints are taken away; its length stays as it was, for the managers to change like any task's.
   */
  phaseOff: orgProcedure.input(projectInput.extend({ taskId: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      forbidUnless(data.facts.manages);
      if (data.approach !== 'hybrid' || !data.phases.some((p) => p.id === input.taskId)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
      const own = data.sprints.filter((s) => s.phaseId === input.taskId);
      if (own.some((s) => s.state === 'active' || s.state === 'closed' || backlogItems(data).some((i) => i.sprintId === s.id))) throw new TRPCError({ code: 'BAD_REQUEST', message: 'phaseHoldsWork' });
      for (const s of own) await tx.execute(sql`delete from sprint where id = ${s.id}`);
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update plan_task set in_sprints = false, planned_sprints = null, updated_at = now(), version = version + 1
              where id = ${input.taskId} and project_id = ${input.projectId} and version = ${input.version} returning version`,
        )
      ).rows;
      if (!rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      return { version: rows[0].version };
    }),
  ),
});
