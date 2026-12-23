/**
 * The decision log (docs/living-plans.md section 10; docs/spaces-and-registers.md sections 6.6 and
 * 10): Plan → Decisions and lessons holds every decision the reader may read, Run → Decisions those
 * open and those to look back on, and Today counts both. The managers record decisions, prepare
 * options (their own, and Deputy's on request) and record how a decision turned out; only the project
 * manager decides, through app.decide_decision, with a reason, and the evidence as it stands is kept.
 * A team member or the sponsor reads the decisions that involve them, never one on a client request.
 * A general decision can be addressed to the sponsor (docs/reports-and-sponsor.md section 11.2):
 * either manager prepares it, only the project manager asks it, and the sponsor reads it from then.
 */
import {
  askOptions,
  DECISION_OUTCOMES,
  decisionsInOrder,
  issueOptions,
  isIsoDate,
  outcomeDraftsLesson,
  slipLookBack,
  SPONSOR_ASKS,
  type DecisionChange,
  type DecisionEvidence,
  type DecisionOption,
  type HeldUpBy,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager, requireProjectManager } from '../access';
import { myPerson } from '../commitments/load';
import { orgProcedure, router } from '../trpc';
import { currentFacts, todayOf } from '../living/load';
import { dayOrNone, projectClock } from '../plan/clock';
import { peopleOf, personRef, registerRole } from '../registers/load';
import { composeChangeDocument, liveDocument, mustReadChange, readChangeDocs } from '../decisions/changes';
import { queueDecisionJob } from '../decisions/jobs';
import { changedSince, listItem, mustReadDecision, optionsOf, optionView, readDecisions, readingOf, ruleDatesNow, scheduleNow, withReadableCites, type DecisionRow } from '../decisions/load';
import { REGISTER_FORMATS, signRegisterLink } from '../money/links';
import { slipFacts } from '../decisions/slips';
import { draftMomentLessons } from '../knowledge/moments';
import { citationsFor } from '../reading/shared';
import { codeOptionText } from '@almodeer/i18n';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const projectInput = z.object({ projectId: z.uuid() });
const rowInput = z.object({ id: z.uuid(), version: z.number().int() });
const language = z.enum(['en', 'ar']);
const people = z.array(z.uuid()).max(30);
const words = (max: number) => z.string().trim().min(1).max(max);

async function isMe(tx: Tx, personId: string): Promise<boolean> {
  return (await tx.execute<{ ok: boolean | null }>(sql`select app.is_me(${personId}) as ok`)).rows[0]?.ok ?? false;
}

async function isProjectManager(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${projectId}) as ok`)).rows[0]?.ok ?? false;
}

/** The managers' own option ids, unique within the decision. */
const newOptionId = (options: readonly DecisionOption[]) => {
  let n = options.filter((o) => o.origin === 'manager').length + 1;
  while (options.some((o) => o.id === `manager-${n}`)) n++;
  return `manager-${n}`;
};

/** The project's sponsors, as people of the project, who can be asked a question. */
async function sponsorsOf(tx: Tx, projectId: string): Promise<{ personId: string; name: string }[]> {
  return (
    await tx.execute<{ personId: string; name: string }>(
      sql`select pe.id as "personId", pe.name from person pe
          join project_member pm on pm.project_id = pe.project_id and pm.user_id = pe.user_id and pm.role = 'sponsor'
          where pe.project_id = ${projectId} order by pe.name, pe.id`,
    )
  ).rows;
}

/** What a question to the sponsor needs to be addressed, or asked: what is asked, to whom, and the options that follow. */
const askInput = z.object({ personId: z.uuid(), asks: z.enum(SPONSOR_ASKS) });

/**
 * The evidence kept when the project manager decides (section 10.5): the facts the options cite
 * (and, for a request, the confirmed scope facts it was read against), the contract dates they cite
 * and a request's assessment date, and the dates of the decision's task and the tasks cited.
 */
export async function evidenceFor(tx: Tx, row: DecisionRow, userId: string, today: string, pinned: string | undefined): Promise<DecisionEvidence> {
  const options = optionsOf(row);
  const cites = options.flatMap((o) => o.cites ?? []);
  const facts = await currentFacts(tx, row.project_id);
  const factIds = new Set(cites.filter((c) => c.kind === 'fact').map((c) => c.id));
  if (row.kind === 'request') for (const f of facts) if (f.item.kind === 'scope') factIds.add(f.id);
  const dueIds = [...new Set(cites.filter((c) => c.kind === 'due').map((c) => c.id))];
  const dueNow = await ruleDatesNow(tx, row.project_id, userId, pinned, dueIds);
  const dueDates = dueIds.flatMap((id) => (dueNow.has(id) ? [{ ruleId: id, on: dueNow.get(id)! }] : []));
  if (row.kind === 'request' && row.change_request_id) {
    const cr = await mustReadChange(tx, row.change_request_id);
    if (cr.assess_rule_id && cr.assess_by) dueDates.push({ ruleId: cr.assess_rule_id, on: cr.assess_by });
  }
  const schedule = await scheduleNow(tx, row.project_id, userId, today);
  const taskIds = [...new Set([...(row.task_id ? [row.task_id] : []), ...cites.filter((c) => c.kind === 'task').map((c) => c.id)])];
  return {
    facts: facts.filter((f) => factIds.has(f.id)).slice(0, 50).map((f) => f.link),
    dueDates: dueDates.slice(0, 50),
    tasks: taskIds.flatMap((id) => {
      const t = schedule.get(id);
      return t ? [{ id, start: t.start, finish: t.finish, deadline: t.deadline }] : [];
    }).slice(0, 50),
  };
}

/** Each change since the decision, named for the page: a task by its name, a contract date by its rule. */
async function namedChanges(tx: Tx, row: DecisionRow, changes: DecisionChange[]) {
  const tasks = new Map((await tx.execute<{ id: string; name: string }>(sql`select id, name from plan_task where project_id = ${row.project_id}`)).rows.map((t) => [t.id, t.name]));
  const rules = new Map((await tx.execute<{ id: string; label: string }>(sql`select id, label from due_rule where project_id = ${row.project_id}`)).rows.map((r) => [r.id, r.label]));
  const people = await peopleOf(tx, row.project_id);
  const named = (h: HeldUpBy) => ({ ...h, owners: h.owners.map((id) => personRef(people, id)?.name ?? '').filter(Boolean) });
  return changes.map((c) => ({
    ...(c.kind === 'passed' || c.kind === 'heldUp' ? { ...c, heldUpBy: c.heldUpBy.map(named) } : c),
    name: c.kind === 'fact' ? c.label : c.kind === 'due' ? (rules.get(c.ruleId) ?? null) : (tasks.get(c.taskId) ?? null),
  }));
}

export const decisionsRouter = router({
  /** Every decision the reader may read, with what the reader may do. Anyone who reads none gets an empty log. */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!role) return { today, canManage: false, canDecide: false, decisions: [] };
      const rows = await withReadableCites(tx, await readDecisions(tx, input.projectId), role === 'manager');
      const ppl = await peopleOf(tx, input.projectId);
      const me = await myPerson(tx, input.projectId);
      const tasks = new Map((await tx.execute<{ id: string; name: string }>(sql`select id, name from plan_task where project_id = ${input.projectId}`)).rows.map((t) => [t.id, t.name]));
      return {
        today,
        canManage: role === 'manager',
        canDecide: await isProjectManager(tx, input.projectId),
        decisions: decisionsInOrder(rows.map((r) => listItem(r, ppl, tasks, today, me))),
      };
    }),
  ),

  /**
   * One decision's page: the question, its options with where each came from and its consequence,
   * the choice and its reason; what happened since (its task's progress, or its change request's
   * status and dates), and, for the managers, what has changed since it was decided; how it turned
   * out, and the lesson drafted from that.
   */
  get: orgProcedure.input(z.object({ projectId: z.uuid(), id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      // Deputy's work is read before the decision: an answer that lands in between then reads as still
      // running, and the page asks again, rather than as finished beside the options from before it.
      // Either manager sees a run whoever asked for it (app.decision_runs).
      const deputyRuns = (await tx.execute<{ n: number }>(sql`select app.decision_runs(${input.id}) as n`)).rows[0]!.n;
      const lastAnswer = (
        await tx.execute<{ status: string; error: string | null; kept: number; dropped: number; proposal: { questions?: { text: string }[] } | null; model: string | null }>(
          sql`select status, error, kept, dropped, proposal, model from assistant_action where subject_type = 'decision' and subject_id = ${input.id} and task = 'decision_options'
              order by created_at desc limit 1`,
        )
      ).rows[0];
      const row = await mustReadDecision(tx, input.id);
      if (row.project_id !== input.projectId) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const role = await registerRole(tx, row.project_id);
      const managing = role === 'manager';
      // The options with the sources the reader may read; the managers read them all.
      const [shown] = await withReadableCites(tx, [row], managing);
      const pm = await isProjectManager(tx, row.project_id);
      const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
      const ppl = await peopleOf(tx, row.project_id);
      const schedule = await scheduleNow(tx, row.project_id, ctx.userId, today);
      const tasks = new Map([...schedule].map(([id, t]) => [id, t.name]));
      const task = row.task_id ? schedule.get(row.task_id) : undefined;
      const all = await readDecisions(tx, row.project_id);
      const replacedBy = all.find((d) => d.replaces_id === row.id) ?? null;
      const replaces = row.replaces_id ? (all.find((d) => d.id === row.replaces_id) ?? null) : null;
      // Deputy's questions worth asking first, from its latest answer on this decision.
      const lastOptions = managing ? lastAnswer : undefined;
      const running = managing && deputyRuns > 0;
      const lesson = managing
        ? ((
            await tx.execute<{ id: string; state: string; version: number; title: string; label: string | null }>(
              sql`select e.id, e.state, e.version, e.title, case when e.number is null then null else 'L' || e.number end as label
                  from record_link l join register_entry e on e.id = l.to_id
                  where l.from_type = 'decision' and l.from_id = ${row.id} and l.to_type = 'register_entry' and e.kind = 'lesson' and e.state <> 'set_aside'
                  order by e.created_at desc limit 1`,
            )
          ).rows[0] ?? null)
        : null;
      const change = managing && row.change_request_id ? await mustReadChange(tx, row.change_request_id) : null;
      const doc = change ? liveDocument(await readChangeDocs(tx, { projectId: row.project_id }).then((d) => d.filter((x) => x.change_request_id === change.id))) : null;
      const changed = managing && row.status === 'decided' ? await namedChanges(tx, row, await changedSince(tx, row, ctx.userId, today, ctx.config.ALMODEER_TODAY)) : null;
      // The issue it decides, for "Settle the issue with this decision": the reading's, or the issue log's.
      const issue = !managing
        ? null
        : row.finding_id
          ? ((
              await tx.execute<{ id: string; title: string; status: string; version: number }>(sql`select id, title, status, version from finding where id = ${row.finding_id}`)
            ).rows[0] ?? null)
          : row.issue_id
            ? ((await tx.execute<{ id: string; title: string; status: string; version: number }>(sql`select id, title, status, version from register_entry where id = ${row.issue_id}`)).rows[0] ??
              null)
            : null;
      const risks = managing
        ? (
            await tx.execute<{ id: string; state: string; version: number; title: string; label: string | null }>(
              sql`select e.id, e.state, e.version, e.title, case when e.number is null then null else 'R' || e.number end as label
                  from record_link l join register_entry e on e.id = l.from_id
                  where l.from_type = 'register_entry' and l.to_type = 'decision' and l.to_id = ${row.id} and l.relation = 'raised_in'
                    and e.kind = 'risk' and e.state <> 'set_aside'
                  order by e.created_at, e.id`,
            )
          ).rows
        : [];
      // A question prepared for the sponsor is the managers' until the project manager asks it; once asked, everyone who reads the decision reads to whom.
      const addressedTo = row.addressed_to_person_id ? personRef(ppl, row.addressed_to_person_id) : null;
      const mine = !managing && role === 'sponsor' && !!addressedTo && (await isMe(tx, addressedTo.id));
      // A reminder is between the project's managers and the sponsor it went to; anyone else the decision involves reads none.
      const remindedOn = managing || mine ? dayOrNone(await projectClock(tx, row.project_id, ctx.config.ALMODEER_TODAY), row.reminded_at) : null;
      const ask = row.asks && addressedTo && (managing || row.asked_at) ? { person: addressedTo, asks: row.asks, askedAt: row.asked_at, askedBy: row.asked_by_name, remindedOn, mine } : null;
      return {
        ask,
        sponsors: managing ? await sponsorsOf(tx, row.project_id) : [],
        issue: issue ? { kind: row.finding_id ? ('finding' as const) : ('entry' as const), id: issue.id, title: issue.title, open: issue.status === 'open', version: issue.version } : null,
        slip: row.kind === 'slip' ? await slipFacts(tx, row, ctx.userId, ctx.config.ALMODEER_TODAY) : null,
        risks,
        canRaiseRisk: managing && row.status === 'decided',
        today,
        decision: { ...listItem(shown!, ppl, tasks, today), context: row.context, newDueOn: row.new_due_on, outcomeOn: row.outcome_on, outcomeBy: row.outcome_by_name, version: row.version },
        options: optionsOf(shown!).map(optionView),
        canManage: managing,
        // A question asked of the sponsor is theirs to answer, on their home.
        canDecide: pm && row.status === 'open' && !row.asked_at,
        task: task && row.task_id ? { id: row.task_id, name: task.name, percent: task.percent, status: task.status, start: task.start, finish: task.finish, deadline: task.deadline, doneOn: task.doneOn } : null,
        change: change ? { id: change.id, number: change.number, document: doc ? { id: doc.id, status: doc.status, sentOn: doc.sent_on, outcome: doc.outcome, outcomeOn: doc.outcome_on } : null } : null,
        changed,
        replacedBy: replacedBy ? { id: replacedBy.id, question: replacedBy.question } : null,
        replaces: replaces ? { id: replaces.id, question: replaces.question } : null,
        deputy: managing
          ? {
              available: ctx.ai().available,
              running,
              failed: lastOptions && lastOptions.status === 'failed' ? (lastOptions.error ?? 'failed') : null,
              questions: lastOptions?.status === 'succeeded' ? (lastOptions.proposal?.questions ?? []).map((q) => q.text) : [],
              kept: lastOptions?.status === 'succeeded' ? lastOptions.kept : null,
              dropped: lastOptions?.status === 'succeeded' ? lastOptions.dropped : null,
              handWritten: lastOptions?.model === 'hand-written-e2e-fixture',
            }
          : null,
        reading: managing && row.kind === 'request' ? readingOf(row) : null,
        lesson,
      };
    }),
  ),

  /** The project's sponsors a question can be addressed to, for the managers who prepare one. */
  sponsors: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      return sponsorsOf(tx, input.projectId);
    }),
  ),

  /** A manager records a general decision, with its options if they have any yet. */
  create: orgProcedure
    .input(
      projectInput.extend({
        question: words(500),
        context: z.string().trim().max(4000).nullable(),
        decideBy: isoDate.nullable(),
        taskId: z.uuid().nullable(),
        involved: people,
        options: z.array(z.object({ label: words(500), consequence: z.string().trim().max(1000).nullable() })).max(8),
        /** Addressed to the sponsor as it is recorded: prepared, for the project manager to ask from its page. */
        ask: askInput.nullable().default(null),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        const own: DecisionOption[] = input.options.map((o, i) => ({ id: `manager-${i + 1}`, label: o.label, origin: 'manager', consequence: o.consequence || null }));
        const asked = input.ask ? askOptions(input.ask.asks, own) : { options: own };
        if ('refused' in asked) throw bad(asked.refused);
        return (
          await tx.execute<{ id: string; version: number }>(
            sql`insert into decision (id, org_id, project_id, kind, question, context, task_id, involved_person_ids, decide_by, options, raised_on, created_by,
                                      addressed_to_person_id, asks)
                values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, 'general', ${input.question}, ${input.context || null}, ${input.taskId},
                        ${sql.param(input.involved)}::uuid[], ${input.decideBy}, ${JSON.stringify(asked.options)}::jsonb, ${today}, app.user_id(),
                        ${input.ask?.personId ?? null}, ${input.ask?.asks ?? null})
                returning id, version`,
          )
        ).rows[0]!;
      }),
    ),

  /**
   * Addresses an open general decision to the project's sponsor (docs/reports-and-sponsor.md section
   * 11.2): what is asked and the date to decide by. Either manager prepares it, and the sponsor reads
   * nothing of it until it is asked; `ask` asks it, which only the project manager may. The database
   * records who asked and when, and from then keeps whom it is addressed to, what is asked, the
   * question and its options as the sponsor read them.
   */
  addressSponsor: orgProcedure.input(rowInput.extend(askInput.shape).extend({ decideBy: isoDate.nullable(), ask: z.boolean() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadDecision(tx, input.id);
      await requireManager(tx, row.project_id);
      if (input.ask) await requireProjectManager(tx, row.project_id);
      if (row.kind !== 'general') throw bad('optionsByCode');
      if (row.status !== 'open') throw bad('alreadyDecided');
      if (row.asked_at) throw bad('askedChanged');
      const asked = askOptions(input.asks, optionsOf(row));
      if ('refused' in asked) throw bad(asked.refused);
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update decision set addressed_to_person_id = ${input.personId}, asks = ${input.asks}, decide_by = ${input.decideBy},
                     options = ${JSON.stringify(asked.options)}::jsonb, asked_at = ${input.ask ? sql`now()` : sql`null`}
              where id = ${row.id} and version = ${input.version} and status = 'open' returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'decision', row.id) };
    }),
  ),

  /** Removes a prepared question to the sponsor, and the choices code gave it, before it is asked; a question asked stays asked. */
  withdrawAsk: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadDecision(tx, input.id);
      await requireManager(tx, row.project_id);
      if (row.status !== 'open') throw bad('alreadyDecided');
      if (row.asked_at) throw bad('askedChanged');
      const own = row.asks === 'decide' ? optionsOf(row) : [];
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update decision set addressed_to_person_id = null, asks = null, options = ${JSON.stringify(own)}::jsonb
              where id = ${row.id} and version = ${input.version} and status = 'open' returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'decision', row.id) };
    }),
  ),

  /**
   * "Remind Omar" (docs/ui/pages/sheets-states.md section 3): the project manager reminds the sponsor of
   * a question they asked and has no answer to. The sponsor meets the reminder beside the question on
   * their Today, and nothing is sent anywhere. Once a day; `on: false` takes today's back.
   */
  remind: orgProcedure.input(z.object({ id: z.uuid(), on: z.boolean() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadDecision(tx, input.id);
      await requireProjectManager(tx, row.project_id);
      const clock = await projectClock(tx, row.project_id, ctx.config.ALMODEER_TODAY);
      const today = dayOrNone(clock, row.reminded_at) === clock.today;
      if (today !== input.on) await tx.execute(sql`select app.remind_sponsor(${row.id}, ${input.on})`);
      return { remindedOn: dayOrNone(clock, (await mustReadDecision(tx, row.id)).reminded_at) };
    }),
  ),

  /**
   * "Decide this issue" (docs/living-plans.md section 10.4; docs/spaces-and-registers.md section 10):
   * opens a decision on an open issue of the reading, or of the issue log, or returns the one already
   * open on it. For a contradiction or an ambiguity of the reading whose quotes code can read, two
   * reporting rhythms or two dates, the options are worded by code, each citing both clauses; any
   * other issue gets its options from the manager or Deputy.
   */
  fromIssue: orgProcedure
    .input(z.object({ projectId: z.uuid(), findingId: z.uuid().optional(), entryId: z.uuid().optional(), language }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        if (!input.findingId === !input.entryId) throw bad('invalid');
        const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        const open = (column: 'finding_id' | 'issue_id', id: string) =>
          tx.execute<{ id: string }>(sql`select id from decision where project_id = ${input.projectId} and ${sql.raw(column)} = ${id} and status = 'open' order by created_at limit 1`);
        if (input.findingId) {
          const finding = (
            await tx.execute<{ id: string; kind: string; title: string; explanation: string | null; status: string }>(
              sql`select f.id, f.kind, f.title, f.explanation, f.status from finding f join extraction_run r on r.id = f.run_id
                  where f.id = ${input.findingId} and r.project_id = ${input.projectId}`,
            )
          ).rows[0];
          if (!finding) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
          if (finding.status !== 'open') throw bad('issueClosed');
          const already = (await open('finding_id', finding.id)).rows[0];
          if (already) return { id: already.id };
          const client = (await tx.execute<{ name: string }>(sql`select name from party where project_id = ${input.projectId} and kind = 'client' order by created_at, id limit 1`)).rows[0]?.name;
          const quotes = (await citationsFor(tx, 'finding', [finding.id])).get(finding.id) ?? [];
          const coded =
            client && (finding.kind === 'contradiction' || finding.kind === 'ambiguity')
              ? issueOptions(quotes.map((q) => ({ passageId: q.passageId, clause: q.clauseRef, text: q.quote })), client)
              : null;
          const options: DecisionOption[] = (coded ?? []).map((o) => {
            const text = codeOptionText(input.language, o.id, o.words)!;
            return { ...o, label: text.label.slice(0, 500), consequence: text.consequence.slice(0, 1000) };
          });
          return (
            await tx.execute<{ id: string }>(
              sql`insert into decision (id, org_id, project_id, kind, question, context, finding_id, options, raised_on, created_by)
                  values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, 'general', ${finding.title.slice(0, 500)}, ${finding.explanation?.slice(0, 4000) || null},
                          ${finding.id}, ${JSON.stringify(options)}::jsonb, ${today}, app.user_id())
                  returning id`,
            )
          ).rows[0]!;
        }
        const entry = (
          await tx.execute<{ id: string; title: string; description: string | null; status: string }>(
            sql`select id, title, description, status from register_entry
                where id = ${input.entryId!} and project_id = ${input.projectId} and kind = 'issue' and state = 'confirmed'`,
          )
        ).rows[0];
        if (!entry) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        if (entry.status !== 'open') throw bad('issueClosed');
        const already = (await open('issue_id', entry.id)).rows[0];
        if (already) return { id: already.id };
        return (
          await tx.execute<{ id: string }>(
            sql`insert into decision (id, org_id, project_id, kind, question, context, issue_id, options, raised_on, created_by)
                values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, 'general', ${entry.title.slice(0, 500)}, ${entry.description?.slice(0, 4000) || null},
                        ${entry.id}, '[]'::jsonb, ${today}, app.user_id())
                returning id`,
          )
        ).rows[0]!;
      }),
    ),

  /**
   * "Raise a risk from this consequence" (docs/spaces-and-registers.md section 10): after deciding, a
   * manager drafts a risk from one option's consequence. It waits in the risk register as a draft until
   * a manager confirms it, its effect the consequence as written, and linked to the decision it was
   * raised in.
   */
  raiseRisk: orgProcedure.input(z.object({ id: z.uuid(), optionId: z.string().min(1).max(64), title: words(300), language })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadDecision(tx, input.id);
      await requireManager(tx, row.project_id);
      if (row.status !== 'decided') throw bad('notDecided');
      const option = optionsOf(row).find((o) => o.id === input.optionId);
      if (!option) throw bad('unknownOption');
      const consequence = optionView(option).coded ? codeOptionText(input.language, option.id, option.words)?.consequence : option.consequence;
      if (!consequence) throw bad('noConsequence');
      const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
      const fields = { likelihood: null, impact: null, cause: null, effect: consequence.slice(0, 1000), response: null, earlySign: null };
      const risk = (
        await tx.execute<{ id: string }>(
          sql`insert into register_entry (id, org_id, project_id, kind, title, description, owner_person_id, named_person_ids, status, raised_on, fields, refs, state, origin, sharing, created_by)
              values (app.uuidv7(), ${ctx.orgId}, ${row.project_id}, 'risk', ${input.title}, null, null, '{}', 'open', ${today}, ${JSON.stringify(fields)}::jsonb,
                      '[]'::jsonb, 'draft', 'decision', 'internal', app.user_id())
              returning id`,
        )
      ).rows[0]!;
      await tx.execute(
        sql`insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
            values (app.uuidv7(), ${ctx.orgId}, ${row.project_id}, 'register_entry', ${risk.id}, 'decision', ${row.id}, 'raised_in', app.user_id())`,
      );
      return { id: risk.id };
    }),
  ),

  /** Changes an open decision's question, context, "decide by" date, task or the people involved. */
  update: orgProcedure
    .input(rowInput.extend({ question: words(500), context: z.string().trim().max(4000).nullable(), decideBy: isoDate.nullable(), taskId: z.uuid().nullable(), involved: people }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustReadDecision(tx, input.id);
        await requireManager(tx, row.project_id);
        if (row.status !== 'open') throw bad('alreadyDecided');
        const rows = (
          await tx.execute<{ version: number }>(
            sql`update decision set question = ${input.question}, context = ${input.context || null}, decide_by = ${input.decideBy}, task_id = ${input.taskId},
                       involved_person_ids = ${sql.param(input.involved)}::uuid[]
                where id = ${row.id} and version = ${input.version} and status = 'open' returning version`,
          )
        ).rows;
        return { version: await expectUpdated(tx, rows, 'decision', row.id) };
      }),
    ),

  /** A manager adds an option of their own to an open decision. */
  addOption: orgProcedure.input(rowInput.extend({ label: words(500), consequence: z.string().trim().max(1000).nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadDecision(tx, input.id);
      await requireManager(tx, row.project_id);
      if (row.kind !== 'general') throw bad('optionsByCode');
      if (row.status !== 'open') throw bad('alreadyDecided');
      const options = optionsOf(row);
      if (options.length >= 8) throw bad('tooManyOptions');
      const next = [...options, { id: newOptionId(options), label: input.label, origin: 'manager' as const, consequence: input.consequence || null }];
      const rows = (
        await tx.execute<{ version: number }>(sql`update decision set options = ${JSON.stringify(next)}::jsonb where id = ${row.id} and version = ${input.version} and status = 'open' returning version`)
      ).rows;
      return { version: await expectUpdated(tx, rows, 'decision', row.id) };
    }),
  ),

  /** Removes a manager's or Deputy's option from an open decision; the options worded by code stay. */
  removeOption: orgProcedure.input(rowInput.extend({ optionId: z.string().min(1).max(64) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadDecision(tx, input.id);
      await requireManager(tx, row.project_id);
      if (row.status !== 'open') throw bad('alreadyDecided');
      const options = optionsOf(row);
      const option = options.find((o) => o.id === input.optionId);
      if (!option || option.origin === 'code') throw bad('invalid');
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update decision set options = ${JSON.stringify(options.filter((o) => o.id !== option.id))}::jsonb where id = ${row.id} and version = ${input.version} and status = 'open' returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'decision', row.id) };
    }),
  ),

  /** Asks Deputy for options. The managers ask; Deputy's options sit beside the others and recommend none. */
  askDeputy: orgProcedure.input(z.object({ id: z.uuid(), language })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadDecision(tx, input.id);
      await requireManager(tx, row.project_id);
      if (row.status !== 'open') throw bad('alreadyDecided');
      // A client request's and a slip's options are worded by code alone (docs/living-plans.md section 10.2).
      if (row.kind !== 'general') throw bad('optionsByCode');
      if (!ctx.ai().available) throw bad('deputyOff');
      await queueDecisionJob(tx, ctx.orgId, 'decision_options', row.id, input.language);
      return { ok: true as const };
    }),
  ),

  /**
   * The project manager decides: one of the options, with a reason of 1 to 2,000 characters, who
   * agreed and the date to look back on, on the day it was decided: today, or an earlier day when it was
   * said on a call and is recorded after. The evidence as it stands is kept. A request treated as a
   * change composes its change request in the same step (docs/living-plans.md section 8.1).
   */
  decide: orgProcedure
    .input(rowInput.extend({ optionId: z.string().min(1).max(64), reason: z.string().trim().min(1).max(2000), agreedWith: people, lookBackOn: isoDate.nullable(), newDueOn: isoDate.nullable().optional(), decidedOn: isoDate.nullable().default(null), language }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustReadDecision(tx, input.id);
        await requireProjectManager(tx, row.project_id);
        // A question asked of the sponsor is theirs to answer (sponsor.answer).
        if (row.asked_at) throw bad('askedOfSponsor');
        const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
        if (input.lookBackOn && input.lookBackOn < today) throw bad('lookBackPast');
        const decidedOn = input.decidedOn ?? today;
        if (decidedOn > today) throw bad('decidedAhead');
        if (decidedOn < row.raised_on) throw bad('decidedBeforeRaised');
        // Moving a slip's date takes the new date, and its look-back defaults to the day after (section 10.6).
        const moving = row.kind === 'slip' && input.optionId === 'move_date';
        const newDueOn = moving ? (input.newDueOn ?? null) : null;
        if (moving && !newDueOn) throw bad('newDueNeeded');
        const lookBackOn = input.lookBackOn ?? (newDueOn ? slipLookBack(newDueOn) : null);
        const evidence = await evidenceFor(tx, row, ctx.userId, today, ctx.config.ALMODEER_TODAY);
        const version = (
          await tx.execute<{ v: number }>(
            sql`select app.decide_decision(${row.id}, ${input.version}, ${input.optionId}, ${input.reason}, ${sql.param(input.agreedWith)}::uuid[], ${lookBackOn}::date,
                                           ${newDueOn}::date, ${JSON.stringify(evidence)}::jsonb, ${decidedOn}::date) as v`,
          )
        ).rows[0]!.v;
        // A slip decided drafts a lesson for the managers (docs/knowledge-and-archive.md section 13.3).
        if (row.kind === 'slip') {
          await draftMomentLessons(tx, { orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY }, row.project_id, today, { moment: 'slip', id: row.id });
        }
        let documentId: string | null = null;
        if (row.kind === 'request' && input.optionId === 'change' && row.change_request_id) {
          const decided = await mustReadDecision(tx, row.id);
          const doc = await composeChangeDocument(tx, { orgId: ctx.orgId }, await mustReadChange(tx, row.change_request_id), { ...decided, reason: decided.reason! }, input.language, await peopleOf(tx, row.project_id));
          documentId = doc.id;
        }
        return { version, documentId };
      }),
    ),

  /**
   * How it turned out (section 10.6): a manager records the outcome and a note once the decision is
   * decided. An outcome of worse, better or mixed drafts a lesson for the managers to confirm, its
   * "what happened" taken from the decision (section 6.7).
   */
  recordOutcome: orgProcedure
    .input(rowInput.extend({ outcome: z.enum(DECISION_OUTCOMES), note: z.string().trim().max(2000).nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustReadDecision(tx, input.id);
        await requireManager(tx, row.project_id);
        if (row.status !== 'decided') throw bad('notDecided');
        if (row.outcome) throw bad('outcomeRecorded');
        const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
        const rows = (
          await tx.execute<{ version: number }>(
            sql`update decision set outcome = ${input.outcome}, outcome_note = ${input.note || null}, outcome_on = ${today}
                where id = ${row.id} and version = ${input.version} and outcome is null returning version`,
          )
        ).rows;
        const version = await expectUpdated(tx, rows, 'decision', row.id);
        let lessonId: string | null = null;
        if (outcomeDraftsLesson(input.outcome)) {
          const chosen = optionsOf(row).find((o) => o.id === row.chosen_option);
          const happened = (input.note || chosen?.label || row.question).slice(0, 1000);
          const fields = { whatHappened: happened, learned: null, nextTime: null };
          lessonId = (
            await tx.execute<{ id: string }>(
              sql`insert into register_entry (id, org_id, project_id, kind, title, description, owner_person_id, named_person_ids, status, raised_on, fields, refs, state, origin, sharing, created_by)
                  values (app.uuidv7(), ${ctx.orgId}, ${row.project_id}, 'lesson', ${row.question.slice(0, 300)}, null, null, '{}', 'open', ${today}, ${JSON.stringify(fields)}::jsonb,
                          '[]'::jsonb, 'draft', 'decision', 'internal', app.user_id())
                  returning id`,
            )
          ).rows[0]!.id;
          await tx.execute(
            sql`insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
                values (app.uuidv7(), ${ctx.orgId}, ${row.project_id}, 'decision', ${row.id}, 'register_entry', ${lessonId}, 'became', app.user_id())`,
          );
        }
        return { version, lessonId };
      }),
    ),

  /** Moves the date to look back on; a decided decision keeps everything else. */
  setLookBack: orgProcedure.input(rowInput.extend({ lookBackOn: isoDate.nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadDecision(tx, input.id);
      await requireManager(tx, row.project_id);
      const rows = (await tx.execute<{ version: number }>(sql`update decision set look_back_on = ${input.lookBackOn} where id = ${row.id} and version = ${input.version} returning version`)).rows;
      return { version: await expectUpdated(tx, rows, 'decision', row.id) };
    }),
  ),

  /** Deletes an open decision; the deletion is audited. A decided decision is kept. */
  remove: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadDecision(tx, input.id);
      await requireManager(tx, row.project_id);
      if (row.status !== 'open' || row.kind === 'request') throw bad('kept');
      if (row.asked_at) throw bad('askedChanged');
      const rows = (await tx.execute<{ version: number }>(sql`delete from decision where id = ${row.id} and version = ${input.version} and status = 'open' returning version`)).rows;
      await expectUpdated(tx, rows, 'decision', row.id);
      return { ok: true as const };
    }),
  ),

  /** A five-minute link to the decision log in Excel, Word or PDF, as the reader may read it. */
  exportLink: orgProcedure.input(projectInput.extend({ format: z.enum(REGISTER_FORMATS), language })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (!(await registerRole(tx, input.projectId))) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      return { url: signRegisterLink(ctx.config.FILE_SIGNING_SECRET, { projectId: input.projectId, register: 'decisions', format: input.format, language: input.language, userId: ctx.userId, orgId: ctx.orgId }) };
    }),
  ),
});

