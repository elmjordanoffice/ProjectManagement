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
 * - setColumn, addColumn, removeColumn, setGoal, setDays, start, close, addUntil, addPreview: the managers and the team lead;
 * - cancel: the project manager, with a reason;
 * - phase, phaseOff: the managers.
 * A limit never refuses a move (decision E51): the answer says how many the column now holds.
 */
import { sql, type Tx } from '@almodeer/db';
import { calendarDaysBetween, closeSheet, columnsProblems, columnsToMoveTo, comingOver, inSprint, limitState, MOST_SPRINT_DAYS, planningGuide, closedSprints, sprintCount, statesBefore, type CloseChoice, type ColumnCategory } from '@almodeer/domain';
import { laySprints, sprintWorkingDays, weekStartOnOrAfter } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import {
  agileFacts,
  backlogItems,
  burndownChartOf,
  burndownOf,
  comingSprint,
  currentSprint,
  forbidUnless,
  loadAgile,
  recordsOf,
  requireSprints,
  velocityChartOf,
  velocityOf,
  type AgileData,
  type SprintView,
} from '../agile/load';
import { presenter, sprintRef, stuckToday, type ItemOut } from '../agile/present';
import { calendarOf, computePlan, readPlan, todayIn } from '../plan/snapshot';
import { orgProcedure, router } from '../trpc';
import { acceptanceOf } from './backlog';

const projectInput = z.object({ projectId: z.uuid() });
const sprintInput = projectInput.extend({ sprintId: z.uuid(), version: z.number().int() });
const isoDate = z.iso.date();

/**
 * The sprints "Add sprints until {date}" lays out on a project in Sprints (section 7.1), for those who
 * run its sprints: back to back from the week after the last one laid out, or from the first week that
 * begins on or after today, each starting on or before the day chosen.
 */
function sprintsUntil(data: AgileData, until: string): { startsOn: string; endsOn: string }[] {
  forbidUnless(data.facts.runsSprints);
  if (data.approach !== 'agile') throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
  return laySprints(nextWeek(data), 52, data.setup.sprintWeeks, data.calendar).filter((s) => s.startsOn <= until);
}

/** The week the next sprint to lay out starts with: the one after the last sprint laid out while that is still to end, else the first that begins on or after today. */
function nextWeek(data: AgileData): string {
  const last = data.sprints.filter((s) => s.state !== 'cancelled').map((s) => s.endsOn).sort().at(-1) ?? null;
  return weekStartOnOrAfter(last && last >= data.today ? data.calendar.nextWorkday(last) : data.today, data.calendar);
}

/** The next sprint "Add sprints until {date}" would lay out: its number and its first day. */
function nextToAdd(data: AgileData): { number: number; startsOn: string } {
  return { number: Math.max(0, ...data.sprints.map((s) => s.number)) + 1, startsOn: laySprints(nextWeek(data), 52, data.setup.sprintWeeks, data.calendar)[0]!.startsOn };
}

/** What the reader may do on Run → Sprint (sections 3.4, 7 and 9). */
function sprintCan(data: AgileData) {
  const f = data.facts;
  return { plan: f.runsSprints, start: f.runsSprints, close: f.runsSprints, cancel: f.projectManager, moveAny: f.runsSprints, columns: f.runsSprints, phases: f.manages };
}

/** Who changes the days of sprints that haven't started: those who run them, and on a Mixed project the managers, as the work planned after a phase moves with its sprints (section 5.3). */
const mayMoveSprints = (f: { approach: AgileData['approach']; manages: boolean; runsSprints: boolean }) => (f.approach === 'hybrid' ? f.manages : f.runsSprints);

/** Whether the reader may move an item: any, for the managers and the team lead; their own, for a team member. */
function movesItem(data: AgileData, item: ItemOut): boolean {
  if (data.facts.runsSprints) return true;
  return data.facts.role === 'team' && !!data.facts.myPerson && item.ownerIds.includes(data.facts.myPerson);
}

/**
 * Each column with the active sprint's items in it, their count and where the count stands against the
 * limit, and how many items of the whole backlog it holds, which must move before it is removed.
 */
function boardOf(data: AgileData, present: (i: AgileData['items'][number]) => ItemOut, sprint: SprintView | null) {
  const all = backlogItems(data);
  const inSprint = sprint ? all.filter((i) => i.sprintId === sprint.id) : [];
  return data.columns.map((c) => {
    const items = inSprint.filter((i) => i.columnId === c.id).map(present);
    return {
      ...c,
      count: items.length,
      state: limitState(items.length, c.limit),
      holds: all.filter((i) => i.columnId === c.id).length,
      items: items.map((i) => ({ ...i, movable: movesItem(data, i) })),
    };
  });
}

/** The board's columns in their order, as the domain checks a board's shape: a preset column by its preset's key. */
async function columnsOf(tx: Tx, projectId: string) {
  return (
    await tx.execute<{ id: string; position: number; name: string | null; preset: string | null; category: ColumnCategory; item_limit: number | null }>(
      sql`select id, position, name, preset, category, item_limit from board_column where project_id = ${projectId} order by position`,
    )
  ).rows.map((c) => ({ id: c.id, position: c.position, name: c.name ?? c.preset ?? '', category: c.category, limit: c.item_limit }));
}

const sprintOut = (s: SprintView) => ({ ...sprintRef(s), goal: s.goal, version: s.version, startedOn: s.startedOn, closedOn: s.closedOn, cancelReason: s.cancelReason });

export const sprintsRouter = router({
  /** The Sprint view: the active sprint, its burndown's figures, its goal and at most three things; the next sprint; past sprints. */
  current: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      // Run → Sprint is a project in sprints' own: in continuous flow the board is Run → Flow's.
      requireSprints(data.cadence === 'sprints');
      const present = presenter(data, await stuckToday(tx, data));
      const sprint = currentSprint(data);
      const next = comingSprint(data);
      const items = sprint ? backlogItems(data).filter((i) => i.sprintId === sprint.id).map(present) : [];
      const burndown = sprint ? burndownOf(data, sprint) : null;
      const records = await recordsOf(tx, input.projectId);
      const velocity = velocityOf(data);
      return {
        today: data.today,
        estimates: data.setup.estimates,
        can: sprintCan(data),
        sprint: sprint ? { ...sprintOut(sprint), recorded: records.get(sprint.id) ?? { review: false, retrospective: false } } : null,
        /** What closing the sprint now would record, and what was planned for it. */
        count: sprint ? sprintCount(data.rows, sprint, data.setup.estimates) : null,
        burndown,
        /** The burndown as packages/charts draws it, the same as in an exported report. */
        burndownChart: burndown ? burndownChartOf(data, burndown) : null,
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
        past: [...closedSprints(data.sprints), ...data.sprints.filter((s) => s.state === 'cancelled')]
          .reverse()
          .map((s) => ({ ...sprintOut(s), count: sprintCount(data.rows, s, data.setup.estimates), recorded: records.get(s.id) ?? { review: false, retrospective: false } })),
        velocity,
        velocityChart: velocityChartOf(velocity),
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
      // A closed sprint lists what it held at its close, from the items' history, as the review reads it: what was done then, and
      // what it moved on unfinished. An item taken out before the close is not among them, and one done at the close and returned
      // since, which has left the sprint for the backlog, is still among what was done, with its answer.
      const atClose = sprint.state === 'closed' && sprint.closedAt ? inSprint(statesBefore(data.rows, sprint.closedAt), sprint.id) : [];
      const held = new Set(atClose.map((s) => s.itemId));
      const doneAtClose = new Set(atClose.filter((s) => s.category === 'done').map((s) => s.itemId));
      const items = backlogItems(data).filter((i) => (sprint.state === 'closed' ? held.has(i.id) : i.sprintId === sprint.id)).map(present);
      const burndown = sprint.state === 'planned' || sprint.state === 'cancelled' ? null : burndownOf(data, sprint);
      const records = await recordsOf(tx, input.projectId);
      return {
        today: data.today,
        estimates: data.setup.estimates,
        sprint: { ...sprintOut(sprint), recorded: records.get(sprint.id) ?? { review: false, retrospective: false } },
        /** What it came to, as every page says it. */
        count: sprintCount(data.rows, sprint, data.setup.estimates),
        burndown,
        burndownChart: burndown ? burndownChartOf(data, burndown) : null,
        done: items.filter((i) => doneAtClose.has(i.id) || (i.sprint?.id === sprint.id && i.status === 'done')),
        movedOn: items.filter((i) => !doneAtClose.has(i.id) && i.sprint?.id !== sprint.id),
        items: items.filter((i) => !doneAtClose.has(i.id) && i.sprint?.id === sprint.id && i.status !== 'done'),
      };
    }),
  ),

  /** The board: the active sprint's items by column, each column's count against its limit, and who may move what. */
  board: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      // Run → Sprint is a project in sprints' own: in continuous flow the board is Run → Flow's.
      requireSprints(data.cadence === 'sprints');
      const sprint = currentSprint(data);
      return {
        today: data.today,
        estimates: data.setup.estimates,
        can: sprintCan(data),
        sprint: sprint ? sprintOut(sprint) : null,
        columns: boardOf(data, presenter(data, await stuckToday(tx, data)), sprint),
        definitionOfDone: data.setup.definitionOfDone,
        acceptance: await acceptanceOf(tx, data),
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
   * Adds a column after another (section 9.1): its name, its category and its limit. The board keeps its
   * shape, 2 to 8 columns, the first not started, the last done and one in progress; a set of columns
   * that would break it is refused with `boardShape`, as the database refuses it.
   */
  addColumn: orgProcedure
    .input(
      projectInput.extend({
        after: z.uuid(),
        name: z.string().trim().min(1).max(40),
        category: z.enum(['not_started', 'in_progress', 'done']),
        limit: z.number().int().min(1).max(99).nullable(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const f = await agileFacts(tx, input.projectId);
        requireSprints(f.works);
        forbidUnless(f.runsSprints);
        const columns = await columnsOf(tx, input.projectId);
        const at = columns.findIndex((c) => c.id === input.after);
        if (at < 0) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        const added = { id: '', name: input.name, category: input.category, limit: input.limit };
        if (columnsProblems([...columns.slice(0, at + 1), added, ...columns.slice(at + 1)]).length > 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'boardShape' });
        const place = columns[at]!.position + 1;
        // Positions are unique once the change ends, so the columns after it each move one place on.
        await tx.execute(sql`update board_column set position = position + 1, updated_at = now() where project_id = ${input.projectId} and position >= ${place}`);
        const id = (
          await tx.execute<{ id: string }>(
            sql`insert into board_column (id, org_id, project_id, position, name, preset, category, item_limit)
                values (app.uuidv7(), app.org_id(), ${input.projectId}, ${place}, ${input.name}, null, ${input.category}::task_status, ${input.limit}::smallint) returning id`,
          )
        ).rows[0]!.id;
        return { id };
      }),
    ),

  /**
   * Removes a column (section 9.1). A column holding items is removed only with a column of the same
   * category for them to move to, each move written as any move is; otherwise it is refused with
   * `columnHoldsItems`. A board that would lose its shape is refused with `boardShape`.
   */
  removeColumn: orgProcedure.input(projectInput.extend({ columnId: z.uuid(), moveTo: z.uuid().nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const f = await agileFacts(tx, input.projectId);
      requireSprints(f.works);
      forbidUnless(f.runsSprints);
      const columns = await columnsOf(tx, input.projectId);
      if (!columns.some((c) => c.id === input.columnId)) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (columnsProblems(columns.filter((c) => c.id !== input.columnId)).length > 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'boardShape' });
      const held = (await tx.execute<{ id: string; version: number }>(sql`select id, version from plan_task where board_column_id = ${input.columnId}`)).rows;
      if (held.length > 0) {
        if (!input.moveTo || !columnsToMoveTo(columns, input.columnId).some((c) => c.id === input.moveTo)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'columnHoldsItems' });
        for (const item of held) await tx.execute(sql`select * from app.move_item(${item.id}, ${input.moveTo}, ${item.version})`);
      }
      await tx.execute(sql`delete from board_column where id = ${input.columnId} and project_id = ${input.projectId}`);
      return { moved: held.length };
    }),
  ),

  /**
   * Planning the next sprint (section 7.2): its goal; the backlog in order beside what is chosen; the
   * last three sprints as a guide, never a limit; and who holds what.
   */
  planning: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      // Run → Sprint is a project in sprints' own: in continuous flow the board is Run → Flow's.
      requireSprints(data.cadence === 'sprints');
      const present = presenter(data, new Set());
      const sprint = comingSprint(data);
      const active = currentSprint(data);
      const items = backlogItems(data);
      const chosen = sprint ? items.filter((i) => i.sprintId === sprint.id) : [];
      const offered = items.filter((i) => i.status !== 'done' && i.sprintId === null);
      const last = closedSprints(data.sprints)
        .filter((s) => s.done !== null)
        .slice(-3);
      const owners = new Map<string, number>();
      for (const i of chosen) for (const o of i.owners) owners.set(o.name, (owners.get(o.name) ?? 0) + 1);
      const velocity = velocityOf(data);
      return {
        today: data.today,
        estimates: data.setup.estimates,
        can: sprintCan(data),
        /** "Add sprints until {date}" (section 7.1), for those who run the sprints of a project in Sprints. */
        addSprints: data.approach === 'agile' && data.facts.runsSprints ? { weeks: data.setup.sprintWeeks, next: nextToAdd(data) } : null,
        sprint: sprint ? sprintOut(sprint) : null,
        active: active ? sprintOut(active) : null,
        /** What its days can be changed against, for those who may: the sprint before it, whose days it can't share, and those after it, which may move along. */
        days:
          sprint && mayMoveSprints({ ...data.facts, approach: data.approach })
            ? {
                before: data.sprints.filter((s) => s.state !== 'cancelled' && s.startsOn < sprint.startsOn).sort((a, b) => b.endsOn.localeCompare(a.endsOn)).map(sprintRef)[0] ?? null,
                /** The phase they sit in runs as long as they do, so the work planned after it can move. */
                inPhase: data.approach === 'hybrid',
                later: data.sprints.filter((s) => s.state === 'planned' && s.startsOn > sprint.startsOn).map((s) => ({ id: s.id, startsOn: s.startsOn, endsOn: s.endsOn, version: s.version })),
              }
            : null,
        /** What the sprint that runs may still bring over when it closes, so a plan is never read as all the sprint will hold. */
        comingOver: comingOver(active ? { number: active.number, items: items.filter((i) => i.sprintId === active.id).map((i) => ({ id: i.id, estimateTenths: i.estimateTenths, category: i.status })) } : null, data.setup.estimates),
        /** Starting is offered once no other sprint is active. */
        startOffered: !!sprint && !active && data.today <= sprint.endsOn,
        chosen: chosen.map(present),
        backlog: offered.map(present),
        /** What is still open in the sprint that runs: it may come over when that sprint closes, and is not chosen until someone chooses it. */
        stillOpen: active ? items.filter((i) => i.sprintId === active.id && i.status !== 'done').map(present) : [],
        guide: planningGuide(chosen.map((i) => ({ id: i.id, estimateTenths: i.estimateTenths, category: i.status })), last.map((s) => s.done!), data.setup.estimates),
        velocity,
        /** The last sprints that closed, in points and in items: the average is worked out from three of them as something is chosen. */
        lastClosed: last.map((s) => ({ number: s.number, name: s.name, ...s.done! })),
        velocityChart: velocityChartOf(velocity),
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

  /**
   * New days for sprints that haven't started, all at once: the one whose days are changed, and those after it that move along.
   * Undo gives each the days it had. One that has started keeps its own (`app.check_sprint`).
   */
  setDays: orgProcedure
    .input(
      projectInput.extend({
        sprints: z
          .array(z.object({ sprintId: z.uuid(), version: z.number().int(), startsOn: isoDate, endsOn: isoDate }).refine((s) => s.startsOn <= s.endsOn && calendarDaysBetween(s.startsOn, s.endsOn) <= MOST_SPRINT_DAYS))
          .min(1)
          .max(52),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const f = await agileFacts(tx, input.projectId);
        requireSprints(f.works);
        forbidUnless(mayMoveSprints(f));
        const were = new Map((await tx.execute<{ id: string; starts_on: string }>(sql`select id, starts_on::text from sprint where project_id = ${input.projectId}`)).rows.map((s) => [s.id, s.starts_on]));
        // No two may share a day at any moment: those that go later make room first, the last of them before the others.
        const goesLater = (s: (typeof input.sprints)[number]) => s.startsOn > (were.get(s.sprintId) ?? s.startsOn);
        const byStart = [...input.sprints].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
        const versions = new Map<string, number>();
        for (const s of [...byStart.filter(goesLater).reverse(), ...byStart.filter((x) => !goesLater(x))]) {
          const row = (
            await tx.execute<{ version: number }>(
              sql`update sprint set starts_on = ${s.startsOn}::date, ends_on = ${s.endsOn}::date, updated_at = now()
                  where id = ${s.sprintId} and project_id = ${input.projectId} and version = ${s.version} returning version`,
            )
          ).rows[0];
          if (!row) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
          versions.set(s.sprintId, row.version);
        }
        return { versions: input.sprints.map((s) => ({ sprintId: s.sprintId, version: versions.get(s.sprintId)! })) };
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
      // Run → Sprint is a project in sprints' own: in continuous flow the board is Run → Flow's.
      requireSprints(data.cadence === 'sprints');
      const sprint = currentSprint(data);
      if (!sprint) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const next = comingSprint(data);
      const items = backlogItems(data).filter((i) => i.sprintId === sprint.id);
      const sheet = closeSheet(
        sprint,
        // Answered by the latest answer, as the Sprint view's waiting items are: a done item returned and finished again waits for an answer again.
        items.map((i) => ({ id: i.id, estimateTenths: i.estimateTenths, category: i.status, answered: data.answers.get(i.id)?.outcome === 'accepted' })),
        next,
        data.today,
      );
      const present = presenter(data, new Set());
      const byId = new Map(items.map((i) => [i.id, present(i)]));
      // The sprint's "What held us back" notes not made into anything yet, each offered as a lesson with
      // one tap, with no author (docs/knowledge-and-archive.md section 13.3).
      const heldBack = (
        await tx.execute<{ id: string; body: string }>(
          sql`select n.id, n.body from retro_note n join retrospective r on r.id = n.retrospective_id
              where r.sprint_id = ${sprint.id} and n.list = 'held_back' and n.became_task_id is null and n.became_entry_id is null
              order by n.created_at, n.id`,
        )
      ).rows.map((n) => ({ id: n.id, text: n.body }));
      return {
        today: data.today,
        estimates: data.setup.estimates,
        heldBack,
        can: sprintCan(data),
        sprint: sprintOut(sprint),
        next: next ? sprintOut(next) : null,
        sheet,
        /** What closing it records. */
        count: sprintCount(data.rows, sprint, data.setup.estimates)!,
        unfinished: sheet.unfinished.map((u) => ({ item: byId.get(u.itemId)!, choice: u.choice })),
        waiting: sheet.waitingForAnswer.map((id) => byId.get(id)!),
        burndown: burndownOf(data, sprint),
      };
    }),
  ),

  /**
   * Closes the sprint on or after its last day, moving each unfinished item as chosen, in one change.
   * `next` is the next sprint the sheet named: the items go to that one or the close is refused.
   */
  close: orgProcedure
    .input(sprintInput.extend({ choices: z.record(z.uuid(), z.enum(['next', 'backlog'] as const satisfies readonly CloseChoice[])), next: z.uuid().nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const f = await agileFacts(tx, input.projectId);
        requireSprints(f.works);
        const version = (
          await tx.execute<{ v: number }>(
            sql`select app.close_sprint(${input.sprintId}, ${input.version}, ${JSON.stringify(input.choices)}::jsonb, ${input.next}::uuid, ${todayIn(f.timeZone, ctx.config.ALMODEER_TODAY)}::date) as v`,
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
      const laid = sprintsUntil(data, input.until);
      for (const s of laid) await tx.execute(sql`insert into sprint (id, org_id, project_id, starts_on, ends_on, created_by) values (app.uuidv7(), app.org_id(), ${input.projectId}, ${s.startsOn}::date, ${s.endsOn}::date, app.user_id())`);
      return { added: laid.length };
    }),
  ),

  /**
   * What "Add sprints until {date}" would add, before it is pressed (section 7.1): each sprint's number
   * and days, so the sheet can say how many it adds and where the first and last fall, and which comes
   * next while no day is chosen. Nothing is written.
   */
  addPreview: orgProcedure.input(projectInput.extend({ until: isoDate.nullable() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const data = await loadAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const laid = sprintsUntil(data, input.until ?? '');
      const next = nextToAdd(data);
      return { next, sprints: laid.map((s, i) => ({ number: next.number + i, startsOn: s.startsOn, endsOn: s.endsOn })) };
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
