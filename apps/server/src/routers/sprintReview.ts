/**
 * The sprint review as a record (docs/delivery-and-agile.md sections 8.2, 10.2 and 13.4): held on,
 * who took part, what was done composed by code, the product owner's answers, the feedback and what
 * comes next, kept by the team lead or a manager whether the review was held in a room or on a call.
 *
 * Who may call each route:
 * - `get`: those who read the plan: the managers, the team and the sponsor. A client's or vendor's
 *   representative is refused: what reaches them goes through a report the project manager approves.
 * - `save`, `addFeedback`, `removeFeedback`, `putBackFeedback`, `feedbackToBacklog`: the managers and the team lead.
 * - `feedbackToRequest`: the managers, who keep the change log.
 * - `answer`: the product owner (ours, or the client's for items shared with their party); the project
 *   manager while no product owner is named (`app.accept_item`).
 * - `recordAnswer`: the managers, for the client's product owner's answer given aloud, by email or by
 *   letter (`app.record_item_acceptance`); it never counts as the client's own tap.
 * - `waiting`: the product owner (the project manager while none is named): the done items waiting for
 *   their answer, a client's product owner only those shared with their party.
 */
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { sql, type Tx } from '@almodeer/db';
import { REVIEW_LIMITS, inSprint, latestAnswers, reviewFigures, sprintCount, statesBefore, isoDay } from '@almodeer/domain';
import { orgProcedure, router } from '../trpc';
import { recordRequest } from '../decisions/requests';
import { caller, heldOnFits, notAllowed, projectDay, sprintByNumber, type SprintRow } from '../ceremonies/shared';
import { readAgile } from '../sprintRecords/load';

const projectInput = z.object({ projectId: z.uuid() });
const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

/** A sprint's review row, as those who read the plan read it. */
async function reviewOf(tx: Tx, sprintId: string) {
  return (
    (
      await tx.execute<{ id: string; held_on: string; people: string[]; next_line: string | null; recorded_by: string; recorded_at: Date; version: number }>(
        sql`select v.id, v.held_on::text, v.people::text[] as people, v.next_line, u.name as recorded_by, v.recorded_at, v.version
            from sprint_review v join app_user u on u.id = v.recorded_by where v.sprint_id = ${sprintId}`,
      )
    ).rows[0] ?? null
  );
}

/** Whether the review of a sprint may be recorded: from its last day, for an active or closed sprint. */
const offered = (sprint: SprintRow, today: string) => (sprint.state === 'active' || sprint.state === 'closed') && today >= sprint.endsOn;

export const sprintReviewRouter = router({
  /**
   * A sprint's review: the record when kept, what was done as code composes it ("{done} of {scope}
   * done"), each done item with the product owner's latest answer, the feedback with what each line
   * became, the people who may have taken part, and what the caller may do here.
   */
  get: orgProcedure.input(projectInput.extend({ number: z.number().int().min(1).max(999) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today, calendar } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const me = await caller(tx, input.projectId);
      if (!me.seesPlan) throw notAllowed();
      const sprint = await sprintByNumber(tx, input.projectId, input.number);
      const records = (await readAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY))!;
      const record = records.sprints.find((s) => s.id === sprint.id)!;
      // As it closed, or while it runs as closing it now would record it; nought of a sprint that never started.
      const count = sprintCount(records.rows, record, records.setup.estimates) ?? { unit: records.setup.estimates, done: 0, total: 0, added: 0 };
      // The sprint's items as it closed, or as they stand while it runs.
      const held = record.closedAt
        ? inSprint(statesBefore(records.rows, record.closedAt), sprint.id)
        : records.items.filter((i) => i.sprintId === sprint.id).map((i) => ({ itemId: i.id, category: i.category, estimateTenths: i.estimateTenths }));
      // What was done: the items done, and those done that the product owner returned during the sprint, with their reason.
      const returnedHere = new Set(records.acceptances.filter((a) => a.outcome === 'returned' && record.startedAt !== null && Date.parse(a.at) >= Date.parse(record.startedAt)).map((a) => a.itemId));
      const doneIds = held.filter((x) => x.category === 'done' || (returnedHere.has(x.itemId) && latestAnswers(records.acceptances).get(x.itemId)?.outcome === 'returned')).map((x) => x.itemId);
      const answers = latestAnswers(records.acceptances.filter((a) => doneIds.includes(a.itemId)));
      const figures = { ...reviewFigures(sprint.number, count.done, count.total, doneIds, records.acceptances), added: count.added };
      const review = await reviewOf(tx, sprint.id);
      const people = (
        await tx.execute<{ id: string; name: string; party: string; kind: string }>(
          sql`select pe.id, pe.name, pa.name as party, pa.kind::text as kind from person pe join party pa on pa.id = pe.party_id where pe.project_id = ${input.projectId} order by pa.kind = 'internal' desc, pe.name`,
        )
      ).rows;
      const feedback = review
        ? (
            await tx.execute<{ id: string; line: string; from_person_id: string | null; became: 'noted' | 'item' | 'request'; became_task_id: string | null; became_change_id: string | null }>(
              sql`select id, line, from_person_id, became, became_task_id, became_change_id from review_feedback where review_id = ${review.id} order by created_at, id`,
            )
          ).rows
        : [];
      const po = records.setup.productOwnerId ? people.find((p) => p.id === records.setup.productOwnerId) ?? null : null;
      const itemOf = new Map(records.items.map((i) => [i.id, i]));
      return {
        today,
        /** The first day of the project's working week, for the calendar that picks "Held on": 0 for Sunday, 1 for Monday. */
        weekStart: calendar.workingWeekdays.includes(0) ? 0 : 1,
        sprint: { ...sprint, offered: offered(sprint, today) },
        unit: count.unit,
        figures,
        review: review ? { id: review.id, heldOn: review.held_on, people: review.people, nextLine: review.next_line, recordedBy: review.recorded_by, version: review.version } : null,
        done: doneIds.map((id) => {
          const item = itemOf.get(id);
          const answer = answers.get(id);
          return {
            id,
            name: item?.name ?? '',
            estimateTenths: item?.estimateTenths ?? null,
            // Only an item still done can be answered: one returned since moved back to work.
            open: item?.category === 'done',
            answer: answer ? { outcome: answer.outcome, reason: answer.reason, evidence: answer.evidence, recordedBy: answer.recordedBy, at: answer.at } : null,
          };
        }),
        // What else was in it, and where it is now: the figures over the page count it.
        left: held
          .filter((x) => !doneIds.includes(x.itemId))
          .map((x) => {
            const to = itemOf.get(x.itemId)?.sprintId ?? null;
            const into = to === null || to === sprint.id ? null : records.sprints.find((s) => s.id === to);
            return { id: x.itemId, name: itemOf.get(x.itemId)?.name ?? '', estimateTenths: x.estimateTenths, here: to === sprint.id, to: into ? { number: into.number, name: into.name } : null };
          }),
        feedback: feedback.map((f) => ({ id: f.id, line: f.line, from: f.from_person_id, became: f.became, taskId: f.became_task_id, changeId: f.became_change_id })),
        people: people.map((p) => ({ id: p.id, name: p.name, party: p.party, ourSide: p.kind === 'internal' || p.kind === 'sponsor' })),
        /** Whose request a line of feedback may become. */
        parties: (await tx.execute<{ id: string; name: string }>(sql`select id, name from party where project_id = ${input.projectId} and kind = 'client' order by name`)).rows,
        productOwner: po ? { id: po.id, name: po.name, client: !(po.kind === 'internal' || po.kind === 'sponsor') && records.setup.clientPart === 'with_client' } : null,
        can: {
          record: me.runsSprints && offered(sprint, today),
          answer: records.setup.productOwnerId ? me.productOwner : me.projectManager,
          recordAnswer: me.manages && po !== null && !(po.kind === 'internal' || po.kind === 'sponsor') && records.setup.clientPart === 'with_client',
          toBacklog: me.runsSprints,
          toRequest: me.manages,
        },
      };
    }),
  ),

  /** Records or changes a sprint's review: held on (by default its last day), who took part and what comes next. */
  save: orgProcedure
    .input(projectInput.extend({ sprintId: z.uuid(), heldOn: isoDay, people: z.array(z.uuid()).max(100), nextLine: z.string().trim().max(REVIEW_LIMITS.next).nullable(), version: z.number().int().nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        const sprint = (await tx.execute<SprintRow>(sql`select id, number, name, goal, starts_on::text as "startsOn", ends_on::text as "endsOn", state from sprint where id = ${input.sprintId} and project_id = ${input.projectId}`)).rows[0];
        if (!sprint) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        if (!offered(sprint, today)) throw bad('notYet');
        // The team lead and the managers keep the record: anyone else is refused as such, before row-level security hides the row.
        if (!(await caller(tx, input.projectId)).runsSprints) throw notAllowed();
        if (!heldOnFits(sprint, input.heldOn, today)) throw bad('heldOnOutside');
        const existing = await reviewOf(tx, sprint.id);
        if (existing) {
          const updated = await tx.execute<{ version: number }>(
            sql`update sprint_review set held_on = ${input.heldOn}::date, people = ${sql.param(input.people)}::uuid[], next_line = ${input.nextLine || null}, updated_at = now()
                where id = ${existing.id} and version = ${input.version ?? -1} returning version`,
          );
          if (updated.rows.length === 0) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
          return { id: existing.id, version: updated.rows[0]!.version };
        }
        const row = (
          await tx.execute<{ id: string; version: number }>(
            sql`insert into sprint_review (id, org_id, project_id, sprint_id, held_on, people, next_line, recorded_by)
                values (app.uuidv7(), app.org_id(), ${input.projectId}, ${sprint.id}, ${input.heldOn}::date, ${sql.param(input.people)}::uuid[], ${input.nextLine || null}, app.user_id())
                returning id, version`,
          )
        ).rows[0]!;
        return row;
      }),
    ),

  /** Adds a line of feedback, from a person of the project or from no one named. */
  addFeedback: orgProcedure.input(projectInput.extend({ reviewId: z.uuid(), line: z.string().trim().min(1).max(REVIEW_LIMITS.feedback), fromPersonId: z.uuid().nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (
        await tx.execute<{ id: string }>(
          sql`insert into review_feedback (id, org_id, project_id, review_id, line, from_person_id, created_by)
              values (app.uuidv7(), app.org_id(), ${input.projectId}, ${input.reviewId}, ${input.line}, ${input.fromPersonId}, app.user_id()) returning id`,
        )
      ).rows[0]!;
      return { id: row.id };
    }),
  ),

  /** Removes a line of feedback that became nothing yet. Whoever removed it can put it back for a day. */
  removeFeedback: orgProcedure.input(projectInput.extend({ feedbackId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.remove_line('feedback', ${input.feedbackId})`);
      return { ok: true };
    }),
  ),

  /** Puts back a line of feedback the caller removed, where it stood. */
  putBackFeedback: orgProcedure.input(projectInput.extend({ feedbackId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.put_line_back(${input.feedbackId})`);
      return { ok: true };
    }),
  ),

  /** A line of feedback becomes a story at the foot of the backlog, linked to the review. */
  feedbackToBacklog: orgProcedure.input(projectInput.extend({ feedbackId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return { taskId: (await tx.execute<{ id: string }>(sql`select app.feedback_to_backlog(${input.feedbackId}, ${today}::date) as id`)).rows[0]!.id };
    }),
  ),

  /**
   * What the client said becomes a request, recorded as every request is (`recordRequest`): received on the day the
   * review was held, from the person who said it when they are on that party. A vendor asks through no change log, so
   * only a party of the client's is taken; what a vendor said can still go to the backlog.
   */
  feedbackToRequest: orgProcedure.input(projectInput.extend({ feedbackId: z.uuid(), partyId: z.uuid(), language: z.enum(['en', 'ar']) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const said = (
        await tx.execute<{ line: string; held_on: string; became: string; from_person_id: string | null }>(
          sql`select f.line, v.held_on::text, f.became, (select pe.id from person pe where pe.id = f.from_person_id and pe.party_id = pa.id) as from_person_id
              from review_feedback f join sprint_review v on v.id = f.review_id join party pa on pa.project_id = f.project_id
              where f.id = ${input.feedbackId} and f.project_id = ${input.projectId} and pa.id = ${input.partyId} and pa.kind = 'client' and app.manages_project(f.project_id)`,
        )
      ).rows[0];
      if (!said) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      if (said.became !== 'noted') throw bad('alreadyBecame');
      const { id } = await recordRequest(
        tx,
        { orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY, deputy: ctx.ai().available },
        { projectId: input.projectId, request: said.line, receivedOn: said.held_on, fromPersonId: said.from_person_id, origin: 'client', language: input.language },
      );
      // Pressed by two at once, the second is refused here, and the request it recorded goes with it.
      await tx.execute(sql`select app.feedback_to_request(${input.feedbackId}, ${id})`);
      return { changeId: id };
    }),
  ),

  /**
   * The done items waiting for the caller's answer, as the product owner: done, and not accepted since.
   * A client's product owner reads them through `app.shared_backlog`, only those shared with their
   * party; ours from the plan. Each with what it had to do, which is what the answer is about. Empty
   * for anyone who answers for no item.
   */
  waiting: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const me = await caller(tx, input.projectId);
      // A client's product owner reads no setup row; the project manager answers only while no product owner is named, which they read.
      const setup = (await tx.execute<{ po: string | null }>(sql`select product_owner_id as po from agile_setup where project_id = ${input.projectId}`)).rows[0];
      if (!me.productOwner && !(me.projectManager && setup && setup.po === null)) return [];
      if (!me.seesPlan) {
        return (await tx.execute<{ id: string; name: string; criteria: string[]; category: string; answer: string | null }>(sql`select id, name, criteria, category::text, answer from app.shared_backlog(${input.projectId})`)).rows
          .filter((i) => i.category === 'done' && i.answer !== 'accepted')
          .map((i) => ({ id: i.id, name: i.name, criteria: i.criteria }));
      }
      const records = (await readAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY))!;
      const latest = latestAnswers(records.acceptances);
      const waits = records.items.filter((i) => i.category === 'done' && latest.get(i.id)?.outcome !== 'accepted');
      // The records count the conditions; here they are read, so they come with their words.
      const lines = new Map(
        (await tx.execute<{ id: string; criteria: string[] }>(sql`select id, criteria from plan_task where project_id = ${input.projectId} and id = any(${sql.param(waits.map((i) => i.id))}::uuid[])`)).rows.map((r) => [r.id, r.criteria]),
      );
      return waits.map((i) => ({ id: i.id, name: i.name, criteria: lines.get(i.id) ?? [] }));
    }),
  ),

  /** The product owner accepts or returns a done item, with a reason to return; returning moves it back to the first column in progress. */
  answer: orgProcedure
    .input(projectInput.extend({ taskId: z.uuid(), outcome: z.enum(['accepted', 'returned']), reason: z.string().trim().max(REVIEW_LIMITS.returnReason).nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        if (input.outcome === 'returned' && !input.reason) throw bad('reasonRequired');
        return { id: (await tx.execute<{ id: string }>(sql`select app.accept_item(${input.taskId}, ${input.outcome}, ${input.reason || null}, ${today}::date) as id`)).rows[0]!.id };
      }),
    ),

  /** A manager records the client's product owner's answer given aloud, by email or by letter, with a note and the review it was given in. */
  recordAnswer: orgProcedure
    .input(
      projectInput.extend({
        taskId: z.uuid(),
        outcome: z.enum(['accepted', 'returned']),
        reason: z.string().trim().max(REVIEW_LIMITS.returnReason).nullable(),
        evidence: z.enum(['said_in_review', 'email', 'letter']),
        note: z.string().trim().max(500).nullable(),
        reviewId: z.uuid().nullable(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        if (input.outcome === 'returned' && !input.reason) throw bad('reasonRequired');
        return {
          id: (
            await tx.execute<{ id: string }>(
              sql`select app.record_item_acceptance(${input.taskId}, ${input.outcome}, ${input.reason || null}, ${input.evidence}, ${input.note || null}, ${input.reviewId}::uuid, ${today}::date) as id`,
            )
          ).rows[0]!.id,
        };
      }),
    ),
});
