/**
 * The stand-up (docs/delivery-and-agile.md section 10.1; decisions E54 and E55): each person with an
 * item in the running sprint answers on their own Today, in under a minute; the team lead and the
 * managers record an answer for someone "as told"; the summary counts the answers in and those still
 * to come and never names who has not answered (D6). Each item's confidence is a check-in, saved with
 * one tap through `commitments.checkIn`, as everywhere.
 *
 * Who may call each route:
 * - `mine`: anyone with an item in the running sprint, for their own card; nothing for anyone else.
 * - `answer`: the person, for their own answer; the managers and the team lead for someone else's.
 * - `summary`: the managers, the team lead and the team members of our side (`app.standup_summary`);
 *   the sponsor, client and vendor representatives, observers and the organisation's leaders are refused.
 * - `team`: the managers and the team lead, for "Record an answer for {name}".
 * - `stuckToIssue`: the managers and the team lead (`app.stuck_to_issue`).
 */
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { sql, type Tx } from '@almodeer/db';
import { STANDUP_LIMITS, answersInOrder, standupFromCounts, standupSummary, workingDaysToGo, type Confidence } from '@almodeer/domain';
import { orgProcedure, router } from '../trpc';
import type { Calendar } from '@almodeer/schedule';
import { activeSprint, caller, notAllowed, projectDay, teamLeadName, type SprintRow } from '../ceremonies/shared';

const projectInput = z.object({ projectId: z.uuid() });

/**
 * Today's stand-up: the active sprint's, on a working day of it, or, in continuous flow, the project's
 * on any working day, asking everyone who owns an item in progress (section 14.1). Null when there is
 * no stand-up today.
 */
type Scope = { kind: 'sprint'; sprint: SprintRow } | { kind: 'flow'; projectId: string };

async function scopeOf(tx: Tx, projectId: string, today: string, calendar: Calendar): Promise<Scope | null> {
  if (!calendar.isWorkday(today)) return null;
  const cadence = (await tx.execute<{ cadence: string | null }>(sql`select app.work_cadence(${projectId}) as cadence`)).rows[0]?.cadence;
  if (cadence === 'flow') return { kind: 'flow', projectId };
  const sprint = await activeSprint(tx, projectId);
  return sprint && today >= sprint.startsOn && today <= sprint.endsOn ? { kind: 'sprint', sprint } : null;
}

/** The items a stand-up asks about: the sprint's, or in continuous flow those in progress. */
const asked = (scope: Scope) => (scope.kind === 'sprint' ? sql`t.sprint_id = ${scope.sprint.id}` : sql`t.project_id = ${scope.projectId} and t.status = 'in_progress'`);

/** An answer as `app.standup_summary` returns it: the names of those who answered, never of those who did not. */
type SummaryAnswer = { id: string; version: number; personId: string; name: string; at: string; todayLine: string | null; stuck: { taskId: string; line: string }[]; asTold: boolean; recordedBy: string };

export const standupRouter = router({
  /**
   * The caller's own stand-up card for today: their items in the running sprint with the confidence
   * they last gave each, and their answer if it is in. Null when no sprint runs today, or the caller
   * holds no item in it.
   */
  mine: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today, calendar } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const me = await caller(tx, input.projectId);
      const scope = await scopeOf(tx, input.projectId, today, calendar);
      if (!me.person || !scope) return null;
      const items = (
        await tx.execute<{ id: string; name: string; done: boolean; confidence: Confidence | null }>(
          sql`select t.id, t.name, t.status = 'done' as done,
                     (select k.confidence from commitment_checkin k where k.task_id = t.id and k.person_id = ${me.person}
                      order by k.checked_on desc, k.created_at desc, k.id desc limit 1) as confidence
              from plan_task t join task_assignment a on a.task_id = t.id and a.person_id = ${me.person}
              where ${asked(scope)} and t.backlog_rank is not null order by t.backlog_rank`,
        )
      ).rows;
      if (items.length === 0) return null;
      const sprint = scope.kind === 'sprint' ? scope.sprint : null;
      const answer = (
        await tx.execute<{ id: string; today_line: string | null; stuck: { taskId: string; line: string }[]; version: number }>(
          sql`select id, today_line, stuck, version from standup_answer
              where project_id = ${input.projectId} and sprint_id is not distinct from ${sprint?.id ?? null}::uuid and person_id = ${me.person} and on_day = ${today}::date`,
        )
      ).rows[0];
      return {
        today,
        /** The sprint the stand-up belongs to; null in continuous flow, whose stand-up belongs to no sprint. */
        sprint: sprint ? { id: sprint.id, number: sprint.number, name: sprint.name, endsOn: sprint.endsOn, daysToGo: workingDaysToGo(today, sprint.endsOn, calendar) } : null,
        personId: me.person,
        items,
        answer: answer ? { id: answer.id, todayLine: answer.today_line, stuck: answer.stuck, version: answer.version } : null,
        teamLead: await teamLeadName(tx, input.projectId),
      };
    }),
  ),

  /**
   * Saves a stand-up answer for today: the line for the day and the items said to be stuck, each with
   * what holds it up. The caller's own, or, from the managers and the team lead, one recorded for a
   * person "as told", which never replaces the person's own answer (`answeredByThem`). It changes
   * until the day ends. It is saved whole, so over the answer it was written from: when somebody
   * changed that one meanwhile it is refused as changed elsewhere, and nobody's words are lost unseen.
   */
  answer: orgProcedure
    .input(
      projectInput.extend({
        /** The sprint the stand-up belongs to; null in continuous flow. */
        sprintId: z.uuid().nullable(),
        personId: z.uuid().nullable(),
        todayLine: z.string().trim().max(STANDUP_LIMITS.today).nullable(),
        stuck: z.array(z.object({ taskId: z.uuid(), line: z.string().trim().min(1).max(STANDUP_LIMITS.stuck) })).max(50),
        /** The version of the answer this was written over, as `mine` and `summary` give it; null when there was none yet. */
        version: z.number().int().positive().nullable(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        const me = await caller(tx, input.projectId);
        const person = input.personId ?? me.person;
        if (!person) throw notAllowed();
        const row = (
          await tx.execute<{ answer_id: string; version: number }>(
            input.sprintId
              ? sql`select answer_id, version from app.answer_standup(${input.sprintId}, ${person}, ${input.todayLine || null}, ${JSON.stringify(input.stuck)}::jsonb, ${today}::date, ${input.version})`
              : sql`select answer_id, version from app.answer_flow_standup(${input.projectId}, ${person}, ${input.todayLine || null}, ${JSON.stringify(input.stuck)}::jsonb, ${today}::date, ${input.version})`,
          )
        ).rows[0]!;
        // Nothing is no answer. What was said before can be taken back, and then none is counted.
        if (input.version === null && !(await tx.execute<{ said: boolean }>(sql`select app.standup_said(${row.answer_id}) as said`)).rows[0]!.said) throw new TRPCError({ code: 'BAD_REQUEST', message: 'nothingSaid' });
        return { answerId: row.answer_id, version: row.version, stuck: input.stuck.length, teamLead: await teamLeadName(tx, input.projectId) };
      }),
    ),

  /**
   * Today's stand-up for those who read it: how many answers are in and how many are still to come,
   * how many items are stuck, and the answers given, stuck ones first, each with its items' latest
   * confidence. Never who has not answered: the count still to come is a number, and no name or id
   * of someone who has not answered is in the response.
   */
  summary: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today, calendar } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const me = await caller(tx, input.projectId);
      if (!me.readsTeamRecords) throw notAllowed();
      const scope = await scopeOf(tx, input.projectId, today, calendar);
      const sprint = scope?.kind === 'sprint' ? scope.sprint : scope ? null : await activeSprint(tx, input.projectId);
      const flow = scope?.kind === 'flow';
      if (!scope) return { today, sprint: sprint ? { id: sprint.id, number: sprint.number, name: sprint.name } : null, flow, summary: standupSummary(0, [], false), answers: [], canRecord: false };
      const row = (
        await tx.execute<{ answers: SummaryAnswer[]; answered: number; expected: number; still_to_come: number; stuck_items: number }>(
          scope.kind === 'sprint'
            ? sql`select answers, answered, expected, still_to_come, stuck_items from app.standup_summary(${scope.sprint.id}, ${today}::date)`
            : sql`select answers, answered, expected, still_to_come, stuck_items from app.flow_standup_summary(${input.projectId}, ${today}::date)`,
        )
      ).rows[0];
      if (!row) throw notAllowed();
      const given = new Map(row.answers.map((a) => [a.id, a]));
      const answers = answersInOrder(row.answers.map((a) => ({ id: a.id, personId: a.personId, at: a.at, today: a.todayLine, recordedBy: a.asTold ? a.recordedBy : null, stuck: a.stuck.map((x) => ({ itemId: x.taskId, line: x.line })) })));
      // Each answer's items: the person's items in the sprint, with the confidence they last gave each.
      const items = (
        await tx.execute<{ person_id: string; id: string; name: string; done: boolean; confidence: Confidence | null }>(
          sql`select a.person_id, t.id, t.name, t.status = 'done' as done,
                     (select k.confidence from commitment_checkin k where k.task_id = t.id and k.person_id = a.person_id
                      order by k.checked_on desc, k.created_at desc, k.id desc limit 1) as confidence
              from plan_task t join task_assignment a on a.task_id = t.id
              where ${asked(scope)} and t.backlog_rank is not null and a.person_id = any(${sql.param(answers.map((a) => a.personId))}::uuid[])
              order by t.backlog_rank`,
        )
      ).rows;
      // What was made an issue already, for those who can make one of a stuck item: one for the item and the day, whichever of its
      // owners' answers it was made from. The issue itself is read as the register lets the caller: a draft is the managers' alone,
      // so the team lead knows that there is one and doesn't open it.
      const issues = (
        await tx.execute<{ answer_id: string; task_id: string; id: string | null; title: string | null }>(
          sql`select i.answer_id, i.task_id, e.id, e.title from standup_issue i left join register_entry e on e.id = i.entry_id
              where i.answer_id = any(${sql.param(answers.map((a) => a.id))}::uuid[]) order by i.created_at, i.answer_id`,
        )
      ).rows;
      // Two made of one item on one day before that was refused: each stands beside its own answer.
      const entryOf = (answer: string, task: string) => {
        const made = issues.find((i) => i.answer_id === answer && i.task_id === task) ?? issues.find((i) => i.task_id === task);
        return made ? { id: made.id, title: made.title } : null;
      };
      return {
        today,
        sprint: sprint ? { id: sprint.id, number: sprint.number, name: sprint.name } : null,
        flow,
        // The counts are the database's, as Today's card reads them: an answer from someone no longer asked is listed and not counted.
        summary: standupFromCounts({ asked: row.expected, answered: row.answered, stuck: row.stuck_items }, true),
        answers: answers.map((a) => ({
          id: a.id,
          /** To save a changed answer over, so that it replaces only what was read. */
          version: given.get(a.id)!.version,
          personId: a.personId,
          name: given.get(a.id)!.name,
          at: a.at,
          todayLine: a.today,
          asTold: a.recordedBy,
          stuck: a.stuck.map((s) => ({ taskId: s.itemId, line: s.line, item: items.find((i) => i.id === s.itemId)?.name ?? '', entry: entryOf(a.id, s.itemId) })),
          items: items.filter((i) => i.person_id === a.personId).map((i) => ({ id: i.id, name: i.name, done: i.done, confidence: i.confidence })),
        })),
        canRecord: me.runsSprints,
      };
    }),
  ),

  /**
   * The team the managers and the team lead may record an answer for: everyone who holds an item in the
   * running sprint, in name order, each with their items and the confidence last given, and no mark of
   * who has answered. A route of its own, so the summary's response names only those who answered.
   */
  team: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today, calendar } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const me = await caller(tx, input.projectId);
      if (!me.runsSprints) throw notAllowed();
      const scope = await scopeOf(tx, input.projectId, today, calendar);
      const sprint = scope?.kind === 'sprint' ? scope.sprint : null;
      if (!scope) return { sprint: null, flow: false, people: [] };
      const rows = (
        await tx.execute<{ person_id: string; name: string; has_account: boolean; id: string; item: string; done: boolean; confidence: Confidence | null }>(
          sql`select pe.id as person_id, pe.name, app.has_account(pe.id) as has_account, t.id, t.name as item, t.status = 'done' as done,
                     (select k.confidence from commitment_checkin k where k.task_id = t.id and k.person_id = pe.id
                      order by k.checked_on desc, k.created_at desc, k.id desc limit 1) as confidence
              from plan_task t join task_assignment a on a.task_id = t.id join person pe on pe.id = a.person_id
              where ${asked(scope)} and t.backlog_rank is not null order by pe.name, t.backlog_rank`,
        )
      ).rows;
      const people: { id: string; name: string; hasAccount: boolean; items: { id: string; name: string; done: boolean; confidence: Confidence | null }[] }[] = [];
      for (const r of rows) {
        let person = people.find((p) => p.id === r.person_id);
        if (!person) people.push((person = { id: r.person_id, name: r.name, hasAccount: r.has_account, items: [] }));
        person.items.push({ id: r.id, name: r.item, done: r.done, confidence: r.confidence });
      }
      return { sprint: sprint ? { id: sprint.id, number: sprint.number } : null, flow: scope.kind === 'flow', people };
    }),
  ),

  /**
   * A stuck item becomes an issue owned by the team lead, linked to the item: confirmed when a manager
   * makes it, a draft a manager confirms when the team lead does. The title is the caller's own; the
   * stuck line is not copied, so the person's own words stay in the stand-up. Once: whoever presses
   * after that is told (`alreadyBecame`), and `summary` gives the issue it became.
   */
  stuckToIssue: orgProcedure.input(projectInput.extend({ answerId: z.uuid(), taskId: z.uuid(), title: z.string().trim().min(1).max(300) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { today } = await projectDay(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const me = await caller(tx, input.projectId);
      if (!me.runsSprints) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const entry = (await tx.execute<{ id: string }>(sql`select app.stuck_to_issue(${input.answerId}, ${input.taskId}, ${input.title}, ${today}::date) as id`)).rows[0]!.id;
      return { entryId: entry, confirmed: me.manages };
    }),
  ),
});
