/**
 * The retrospective as a record (docs/delivery-and-agile.md section 10.3; decision E55): what helped,
 * what held us back and what we will try, each note carrying no name for anyone but its author, who
 * sees "Yours" on their own; a "What we will try" note becomes a task in the next sprint, and a "What
 * held us back" or "What we will try" note a draft lesson, each with one tap. The next retrospective
 * opens with last time's tries and the state of what each became.
 *
 * A note's author has no select grant: this router never selects it, and learns which notes are the
 * caller's own only through `app.my_retro_notes`.
 *
 * Who may call each route:
 * - `get`, `addNote`: the managers, the team lead and the team members of our side; never the sponsor,
 *   a client or vendor representative, an observer or a leader without a role.
 * - `editNote`, `removeNote`, `putBackNote`: the note's author alone.
 * - `save`, `toTask`, `toLesson`: the managers and the team lead.
 */
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { sql, type Tx } from '@almodeer/db';
import { RETRO_LIMITS, RETRO_LISTS, lastTries, noteBecomes, retroView, type ColumnCategory, type RetroList, type RetroNote } from '@almodeer/domain';
import { orgProcedure, router } from '../trpc';
import { caller, heldOnFits, notAllowed, projectDay, sprintByNumber, type SprintRow } from '../ceremonies/shared';

const projectInput = z.object({ projectId: z.uuid() });

/** A retrospective's notes, every column but the author's. */
async function notesOf(tx: Tx, retrospectiveId: string): Promise<(RetroNote & { version: number })[]> {
  return (
    await tx.execute<{ id: string; list: RetroList; body: string; became_task_id: string | null; became_entry_id: string | null; version: number }>(
      sql`select id, list, body, became_task_id, became_entry_id, version from retro_note where retrospective_id = ${retrospectiveId} order by created_at, id`,
    )
  ).rows.map((n) => ({ id: n.id, list: n.list, text: n.body, became: n.became_task_id ? { kind: 'task', id: n.became_task_id } : n.became_entry_id ? { kind: 'lesson', id: n.became_entry_id } : null, version: n.version }));
}

async function retrospectiveOf(tx: Tx, sprintId: string) {
  return (
    (
      await tx.execute<{ id: string; held_on: string; recorded_by: string; version: number }>(
        sql`select o.id, o.held_on::text, u.name as recorded_by, o.version from retrospective o join app_user u on u.id = o.recorded_by where o.sprint_id = ${sprintId}`,
      )
    ).rows[0] ?? null
  );
}

const offered = (sprint: SprintRow, today: string) => (sprint.state === 'active' || sprint.state === 'closed') && today >= sprint.endsOn;

export const retrospectiveRouter = router({
  /**
   * A sprint's retrospective as the caller reads it: each note without an author, marked "Yours" on
   * their own; the counts; last time's tries with the state of what each became; the sprint a try
   * becomes a task in; and the people of our side who may own it.
   */
  get: orgProcedure.input(projectInput.extend({ number: z.number().int().min(1).max(999) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today, calendar } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const me = await caller(tx, input.projectId);
      if (!me.readsTeamRecords) throw notAllowed();
      const sprint = await sprintByNumber(tx, input.projectId, input.number);
      const retro = await retrospectiveOf(tx, sprint.id);
      const notes = retro ? await notesOf(tx, retro.id) : [];
      const mine = retro ? (await tx.execute<{ id: string }>(sql`select id from app.my_retro_notes(${retro.id}) as id`)).rows.map((r) => r.id) : [];
      const view = retroView(notes, mine);
      // Last time's tries: the "What we will try" notes of the retrospective before this one, with the state of each task they became.
      const previous = (
        await tx.execute<{ id: string }>(
          sql`select o.id from retrospective o join sprint x on x.id = o.sprint_id where x.project_id = ${input.projectId} and x.starts_on < ${sprint.startsOn}::date order by x.starts_on desc limit 1`,
        )
      ).rows[0];
      const previousNotes = previous ? await notesOf(tx, previous.id) : [];
      const tasks = previousNotes.flatMap((n) => (n.became?.kind === 'task' ? [n.became.id] : []));
      const states = new Map(
        tasks.length > 0 ? (await tx.execute<{ id: string; status: ColumnCategory }>(sql`select id, status from plan_task where id = any(${sql.param(tasks)}::uuid[])`)).rows.map((t) => [t.id, t.status]) : [],
      );
      const next = (
        await tx.execute<{ id: string; number: number; name: string | null }>(
          sql`select id, number, name from sprint where project_id = ${input.projectId} and state in ('planned', 'active') and starts_on > ${sprint.endsOn}::date order by starts_on limit 1`,
        )
      ).rows[0] ?? null;
      const taskSprints = new Map(
        notes.some((n) => n.became?.kind === 'task')
          ? (
              await tx.execute<{ id: string; number: number }>(
                sql`select t.id, x.number from plan_task t join sprint x on x.id = t.sprint_id where t.id = any(${sql.param(notes.flatMap((n) => (n.became?.kind === 'task' ? [n.became.id] : [])))}::uuid[])`,
              )
            ).rows.map((r) => [r.id, r.number])
          : [],
      );
      const people = (
        await tx.execute<{ id: string; name: string }>(
          sql`select pe.id, pe.name from person pe join party pa on pa.id = pe.party_id where pe.project_id = ${input.projectId} and pa.kind in ('internal', 'sponsor') and (pe.user_id is null or app.has_account(pe.id)) order by pe.name`,
        )
      ).rows;
      const withTask = (n: (typeof view.lists)[RetroList][number]) => ({
        id: n.id,
        text: n.text,
        yours: n.yours,
        version: notes.find((x) => x.id === n.id)!.version,
        became: n.became ? { kind: n.became.kind, id: n.became.id, sprint: n.became.kind === 'task' ? (taskSprints.get(n.became.id) ?? null) : null } : null,
        becomes: noteBecomes(n.list),
      });
      return {
        today,
        /** The first day of the project's working week, for the calendar that picks "Held on": 0 for Sunday, 1 for Monday. */
        weekStart: calendar.workingWeekdays.includes(0) ? 0 : 1,
        sprint: { ...sprint, offered: offered(sprint, today) },
        retrospective: retro ? { id: retro.id, heldOn: retro.held_on, recordedBy: retro.recorded_by, version: retro.version } : null,
        lists: Object.fromEntries(RETRO_LISTS.map((l) => [l, view.lists[l].map(withTask)])) as Record<RetroList, ReturnType<typeof withTask>[]>,
        counts: view.counts,
        lastTries: lastTries(previousNotes, states),
        next: next ? { id: next.id, number: next.number, name: next.name } : null,
        people,
        can: { record: me.runsSprints && offered(sprint, today), add: retro !== null, convert: me.runsSprints },
      };
    }),
  ),

  /**
   * A retrospective of continuous flow, by its number (section 14.1): as a sprint's, with last time's
   * tries from the one before it. Its "What we will try" notes become draft lessons; with no sprint to
   * hold a task, they become no task.
   */
  flowGet: orgProcedure.input(projectInput.extend({ number: z.number().int().min(1).max(999) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const me = await caller(tx, input.projectId);
      if (!me.readsTeamRecords) throw notAllowed();
      const retro = (
        await tx.execute<{ id: string; number: number; held_on: string; recorded_by: string; version: number }>(
          sql`select o.id, o.number, o.held_on::text, u.name as recorded_by, o.version from retrospective o join app_user u on u.id = o.recorded_by
              where o.project_id = ${input.projectId} and o.sprint_id is null and o.number = ${input.number}`,
        )
      ).rows[0];
      if (!retro) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const notes = await notesOf(tx, retro.id);
      const mine = (await tx.execute<{ id: string }>(sql`select id from app.my_retro_notes(${retro.id}) as id`)).rows.map((r) => r.id);
      const view = retroView(notes, mine);
      const previous = (
        await tx.execute<{ id: string }>(sql`select id from retrospective where project_id = ${input.projectId} and sprint_id is null and number < ${input.number} order by number desc limit 1`)
      ).rows[0];
      const previousNotes = previous ? await notesOf(tx, previous.id) : [];
      const tasks = previousNotes.flatMap((n) => (n.became?.kind === 'task' ? [n.became.id] : []));
      const states = new Map(
        tasks.length > 0 ? (await tx.execute<{ id: string; status: ColumnCategory }>(sql`select id, status from plan_task where id = any(${sql.param(tasks)}::uuid[])`)).rows.map((t) => [t.id, t.status]) : [],
      );
      const open = (await tx.execute<{ open: boolean }>(sql`select app.records_open(${input.projectId}, null) as open`)).rows[0]!.open;
      const withLesson = (n: (typeof view.lists)[RetroList][number]) => ({
        id: n.id,
        text: n.text,
        yours: n.yours,
        version: notes.find((x) => x.id === n.id)!.version,
        became: n.became ? { kind: n.became.kind, id: n.became.id, sprint: null } : null,
        becomes: noteBecomes(n.list).filter((b) => b !== 'task'),
      });
      return {
        today,
        number: retro.number,
        retrospective: { id: retro.id, heldOn: retro.held_on, recordedBy: retro.recorded_by, version: retro.version },
        lists: Object.fromEntries(RETRO_LISTS.map((l) => [l, view.lists[l].map(withLesson)])) as Record<RetroList, ReturnType<typeof withLesson>[]>,
        counts: view.counts,
        lastTries: lastTries(previousNotes, states),
        can: { record: me.runsSprints && open, add: open, convert: me.runsSprints && open },
      };
    }),
  ),

  /** Changes the day a retrospective of continuous flow was held: the managers and the team lead. */
  flowSave: orgProcedure.input(projectInput.extend({ retrospectiveId: z.uuid(), heldOn: z.iso.date(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const updated = await tx.execute<{ version: number }>(
        sql`update retrospective set held_on = ${input.heldOn}::date, updated_at = now() where id = ${input.retrospectiveId} and project_id = ${input.projectId} and sprint_id is null and version = ${input.version} returning version`,
      );
      if (updated.rows.length === 0) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      return { version: updated.rows[0]!.version };
    }),
  ),

  /** Records or changes a sprint's retrospective: held on, by default its last day. */
  save: orgProcedure.input(projectInput.extend({ sprintId: z.uuid(), heldOn: z.iso.date(), version: z.number().int().nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const sprint = (await tx.execute<SprintRow>(sql`select id, number, name, goal, starts_on::text as "startsOn", ends_on::text as "endsOn", state from sprint where id = ${input.sprintId} and project_id = ${input.projectId}`)).rows[0];
      if (!sprint) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (!offered(sprint, today)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'notYet' });
      // The team lead and the managers keep the record: anyone else is refused as such, before row-level security hides the row.
      if (!(await caller(tx, input.projectId)).runsSprints) throw notAllowed();
      if (!heldOnFits(sprint, input.heldOn, today)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'heldOnOutside' });
      const existing = await retrospectiveOf(tx, sprint.id);
      if (existing) {
        const updated = await tx.execute<{ version: number }>(sql`update retrospective set held_on = ${input.heldOn}::date, updated_at = now() where id = ${existing.id} and version = ${input.version ?? -1} returning version`);
        if (updated.rows.length === 0) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        return { id: existing.id, version: updated.rows[0]!.version };
      }
      return (
        await tx.execute<{ id: string; version: number }>(
          sql`insert into retrospective (id, org_id, project_id, sprint_id, held_on, recorded_by) values (app.uuidv7(), app.org_id(), ${input.projectId}, ${sprint.id}, ${input.heldOn}::date, app.user_id()) returning id, version`,
        )
      ).rows[0]!;
    }),
  ),

  /** Adds a note to one of the three lists, as the caller; it carries no name for anyone else. */
  addNote: orgProcedure.input(projectInput.extend({ retrospectiveId: z.uuid(), list: z.enum(RETRO_LISTS), text: z.string().trim().min(1).max(RETRO_LIMITS.note) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => ({
      id: (
        await tx.execute<{ id: string }>(
          sql`insert into retro_note (id, org_id, project_id, retrospective_id, list, body) values (app.uuidv7(), app.org_id(), ${input.projectId}, ${input.retrospectiveId}, ${input.list}, ${input.text}) returning id`,
        )
      ).rows[0]!.id,
    })),
  ),

  /** Changes the caller's own note; anyone else's is refused, as row-level security keeps it. */
  editNote: orgProcedure.input(projectInput.extend({ noteId: z.uuid(), text: z.string().trim().min(1).max(RETRO_LIMITS.note), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const updated = await tx.execute<{ version: number }>(sql`update retro_note set body = ${input.text}, updated_at = now() where id = ${input.noteId} and version = ${input.version} returning version`);
      if (updated.rows.length === 0) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { version: updated.rows[0]!.version };
    }),
  ),

  /** Removes the caller's own note, while it became nothing. They can put it back for a day. */
  removeNote: orgProcedure.input(projectInput.extend({ noteId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.remove_line('note', ${input.noteId})`);
      return { ok: true };
    }),
  ),

  /** Puts back a note the caller removed, in its place in the list. As before, it carries no name for anyone else. */
  putBackNote: orgProcedure.input(projectInput.extend({ noteId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.put_line_back(${input.noteId})`);
      return { ok: true };
    }),
  ),

  /** A "What we will try" note becomes a task in a planned or running sprint, with an owner chosen or none. */
  toTask: orgProcedure.input(projectInput.extend({ noteId: z.uuid(), sprintId: z.uuid(), ownerId: z.uuid().nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return { taskId: (await tx.execute<{ id: string }>(sql`select app.note_to_task(${input.noteId}, ${input.sprintId}, ${input.ownerId}::uuid, ${today}::date) as id`)).rows[0]!.id };
    }),
  ),

  /** A "What held us back" or "What we will try" note becomes a draft lesson, which a manager confirms as every draft is. */
  toLesson: orgProcedure.input(projectInput.extend({ noteId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return { entryId: (await tx.execute<{ id: string }>(sql`select app.note_to_lesson(${input.noteId}, ${today}::date) as id`)).rows[0]!.id };
    }),
  ),
});
