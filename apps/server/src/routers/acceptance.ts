/**
 * Delivery and acceptance of a milestone owed to a party (docs/living-plans.md 6.1). The manager or
 * co-manager records deliveries and answers received outside the app; only the project manager asks
 * the client to answer in the app or counts a silent client as having accepted; the client's
 * representative answers for their own party. An accepted delivery gets its payment request at once.
 */
import {
  acceptanceActions,
  deemedDateProblem,
  isIsoDate,
  RECORDED_EVIDENCE,
  releasingMilestone,
  resolveFactLink,
  reviewDue,
  reviewState,
  unansweredInTime,
  type AcceptanceEvidence,
  type AcceptanceStatus,
  type AcceptedMilestone,
  type ItemFields,
  type OutgoingOutcome,
  type OutgoingStatus,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager, requireProjectManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { citationsFor } from '../reading/shared';
import { clauseOf, currentFacts, factById, linkFrom, loadDue, projectCalendar, readRules, todayOf, toDueRule, type LiveFact } from '../living/load';
import { asksFor, composeFromAcceptance, instalmentClaim, requestsToPrepare, unrequested, type ComposeOutcome } from '../living/payments';
import { refreshLinks, reviewEndNow } from '../living/prepare';
import { isPaymentPeriod, proposalFor } from './dates';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const rowInput = z.object({ id: z.uuid(), version: z.number().int() });

type AcceptanceRow = {
  id: string;
  project_id: string;
  task_id: string;
  party_id: string;
  round: number;
  delivered_on: string;
  review_rule_id: string | null;
  review_due: string | null;
  status: AcceptanceStatus;
  shared_at: Date | null;
  accepted_on: string | null;
  evidence: AcceptanceEvidence | null;
  evidence_note: string | null;
  defects_on: string | null;
  defects_note: string | null;
  answered_by_name: string | null;
  /** The client answered in the app themselves. */
  answered_in_app: boolean;
  /** The round before this one is kept, for its Undo (app.take_back_delivery). */
  replaces_kept: boolean;
  deemed_on: string | null;
  deemed_fact_id: string | null;
  deemed_fact_key: string | null;
  deemed_fact_hash: string | null;
  deemed_fact_label: string | null;
  pay_fact_id: string | null;
  pay_fact_key: string | null;
  pay_fact_hash: string | null;
  pay_fact_label: string | null;
  version: number;
};

/** A delivery's payment request, and what came of it. */
interface Asked extends Record<string, unknown> {
  id: string;
  sequence: number;
  status: OutgoingStatus;
  sentOn: string | null;
  outcome: OutgoingOutcome | null;
  outcomeOn: string | null;
}

async function readAcceptance(tx: Tx, where: { id: string } | { taskId: string }): Promise<AcceptanceRow | undefined> {
  const filter = 'id' in where ? sql`a.id = ${where.id}` : sql`a.task_id = ${where.taskId}`;
  return (
    await tx.execute<AcceptanceRow>(
      sql`select a.id, a.project_id, a.task_id, a.party_id, a.round, a.delivered_on::text, a.review_rule_id, a.review_due::text, a.status, a.shared_at,
                 a.accepted_on::text, a.evidence, a.evidence_note, a.defects_on::text, a.defects_note, u.name as answered_by_name,
                 a.answered_by is not null as answered_in_app, a.replaced is not null as replaces_kept, a.deemed_on::text,
                 a.deemed_fact_id, a.deemed_fact_key, a.deemed_fact_hash, a.deemed_fact_label,
                 a.pay_fact_id, a.pay_fact_key, a.pay_fact_hash, a.pay_fact_label, a.version
          from acceptance a left join app_user u on u.id = a.answered_by where ${filter}`,
    )
  ).rows[0];
}

async function mustRead(tx: Tx, id: string): Promise<AcceptanceRow> {
  const row = await readAcceptance(tx, { id });
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}



/** An active rule that runs from a delivery: the review window (clause 7.1 in the demo). */
async function deliveryRule(tx: Tx, projectId: string, ruleId: string, facts: readonly LiveFact[]) {
  const row = (await readRules(tx, projectId, ruleId))[0];
  if (!row || row.status !== 'active' || row.mode !== 'on_event' || row.event_kind !== 'delivery' || row.offset_unit === 'hours') throw bad('invalid');
  return toDueRule(row, facts);
}

/** The review window's last day, counted from the delivery on the project's calendar. */
export async function reviewEnds(tx: Tx, projectId: string, deliveredOn: string, ruleId: string | null, facts: readonly LiveFact[]): Promise<string | null> {
  if (!ruleId) return null;
  return reviewDue(deliveredOn, await deliveryRule(tx, projectId, ruleId, facts), await projectCalendar(tx, projectId));
}

/** After an acceptance: links pointed at the current facts, then the payment request composed. */
async function afterAcceptance(tx: Tx, a: { id: string; project_id: string }): Promise<ComposeOutcome> {
  const facts = await currentFacts(tx, a.project_id);
  await refreshLinks(tx, a.project_id, facts);
  return composeFromAcceptance(tx, a.id, facts);
}

export const acceptanceRouter = router({
  /**
   * The task sheet's Delivery and acceptance block: the delivery rules, the payment terms with their
   * quotes, the delivery as it stands with what the person may do next, and its payment request.
   */
  forTask: orgProcedure.input(z.object({ taskId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const task = (
        await tx.execute<{ id: string; project_id: string; name: string; owed_to_party_id: string | null; party_name: string | null }>(
          sql`select t.id, t.project_id, t.name, t.owed_to_party_id, pa.name as party_name
              from plan_task t left join party pa on pa.id = t.owed_to_party_id where t.id = ${input.taskId}`,
        )
      ).rows[0];
      if (!task) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, task.project_id);
      const isProjectManager = (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${task.project_id}) as ok`)).rows[0]?.ok ?? false;
      const now = await todayOf(tx, task.project_id, ctx.config.ALMODEER_TODAY);
      const facts = await currentFacts(tx, task.project_id);
      const calendar = await projectCalendar(tx, task.project_id);
      const rules = (await readRules(tx, task.project_id))
        .filter((r) => r.status === 'active' && r.mode === 'on_event' && r.event_kind === 'delivery' && r.offset_unit !== 'hours')
        .map((r) => toDueRule(r, facts));
      // What a manager still has to confirm in the contract's dates before a review can be counted, offered where none was confirmed.
      const unconfirmed = rules.length
        ? []
        : (await loadDue(tx, task.project_id, ctx.userId, ctx.config.ALMODEER_TODAY)).unplaced.flatMap((u) => {
            const fact = facts.find((f) => f.id === u.fact.id);
            const rule = fact && proposalFor({ facts }, fact).rule;
            return fact && rule?.mode === 'on_event' && rule.event === 'delivery' && rule.offset && rule.offset.unit !== 'hours' ? [{ factId: fact.id, label: fact.link.label, offset: rule.offset, clause: clauseOf(fact) }] : [];
          });
      // The shares of the fee and the sums. How long there is to pay is a payment term too, and nothing releases it.
      const terms = facts.filter((f) => f.kind === 'payment_term' && !isPaymentPeriod(f));
      const termQuotes = await citationsFor(tx, 'contract_item', terms.map((t) => t.id));
      const milestones = (
        await tx.execute<{ id: string; name: string }>(
          sql`select t.id, t.name from plan_task t
              where t.project_id = ${task.project_id} and (t.id = ${task.id} or (t.duration = 0 and not exists (select 1 from plan_task c where c.parent_id = t.id))) order by t.position, t.id`,
        )
      ).rows;
      /** The milestone that a payment's own words name, where they name one. */
      const releases = (t: (typeof terms)[number]) => releasingMilestone((t.item.fields as ItemFields<'payment_term'>).trigger, milestones);
      const namesAnother = (t: (typeof terms)[number]) => {
        const named = releases(t);
        return named && named.id !== task.id ? named.name : null;
      };
      // A share that another delivery releases is that one's; one that was asked for by hand can still be this delivery's.
      const claims = (
        await tx.execute<{ key: string; milestone: string | null; sequence: number | null; status: OutgoingStatus | null; sentOn: string | null; outcome: OutgoingOutcome | null; outcomeOn: string | null }>(sql`
          select a.pay_fact_key as key, t.name as milestone, null::integer as sequence, null as status, null as "sentOn", null as outcome, null as "outcomeOn"
            from acceptance a join plan_task t on t.id = a.task_id where a.project_id = ${task.project_id} and a.task_id <> ${task.id} and a.pay_fact_key is not null
          union all
          select trigger_fact_key, null, sequence, status::text, sent_on::text, outcome::text, outcome_on::text
            from outgoing where project_id = ${task.project_id} and kind = 'payment_request' and status <> 'cancelled' and acceptance_id is null`)
      ).rows;
      const paymentTerms = terms.map((t) => {
        const own = claims.filter((c) => c.key === t.key);
        const asked = own.find((c) => c.status);
        return {
          fact: t.link,
          clause: clauseOf(t),
          quotes: termQuotes.get(t.id) ?? [],
          namesAnother: namesAnother(t),
          /** The other milestone whose delivery releases it. */
          releasedWith: own.find((c) => c.milestone)?.milestone ?? null,
          /** The request for it that was made by hand, before this delivery. */
          asked: asked ? { sequence: asked.sequence!, status: asked.status!, sentOn: asked.sentOn, outcome: asked.outcome, outcomeOn: asked.outcomeOn } : null,
        };
      });
      const itsOwn = terms.filter((t, i) => !paymentTerms[i]!.releasedWith && releases(t)?.id === task.id);
      // The words each review rule stands on: its own clause, or the fact it was read from.
      const factOf = new Map(rules.map((r) => [r.id, r.source === 'fact' && r.fact ? (resolveFactLink(r.fact, facts).fact?.id ?? null) : null]));
      const ruleQuotes = await citationsFor(tx, 'due_rule', rules.filter((r) => r.source === 'clause').map((r) => r.id));
      const factQuotes = await citationsFor(tx, 'contract_item', [...factOf.values()].filter((id): id is string => id !== null));
      const a = await readAcceptance(tx, { taskId: task.id });
      let delivery = null;
      if (a) {
        const asked = (
          await tx.execute<Asked & { own: boolean }>(
            sql`select o.id, o.sequence, o.status, o.sent_on::text as "sentOn", o.outcome, o.outcome_on::text as "outcomeOn", o.acceptance_id is not null as own
                from outgoing o join acceptance a on ${asksFor} where a.id = ${a.id} and o.status <> 'cancelled' order by own desc, o.created_at desc limit 1`,
          )
        ).rows[0];
        const rule = a.review_rule_id ? rules.find((r) => r.id === a.review_rule_id) : undefined;
        const silence = rule?.onSilence === 'deemed_accepted' && rule.silence ? resolveFactLink(rule.silence, facts) : null;
        const silenceQuotes = silence?.fact ? ((await citationsFor(tx, 'contract_item', [silence.fact.id])).get(silence.fact.id) ?? []) : [];
        const pay = linkFrom(a, 'pay');
        // As the calendar counts it, from the rule as it stands now.
        const due = reviewEndNow(a, rules, calendar);
        delivery = {
          id: a.id,
          version: a.version,
          round: a.round,
          deliveredOn: a.delivered_on,
          reviewRuleId: a.review_rule_id,
          reviewDue: due,
          reviewState: reviewState({ status: a.status, reviewDue: due }, now),
          status: a.status,
          shared: a.shared_at !== null,
          acceptedOn: a.accepted_on,
          evidence: a.evidence,
          evidenceNote: a.evidence_note,
          defectsOn: a.defects_on,
          defectsNote: a.defects_note,
          answeredBy: a.answered_by_name,
          deemedOn: a.deemed_on,
          instalment: pay ? { fact: pay, state: resolveFactLink(pay, facts).state } : null,
          silence: silence?.fact ? { state: silence.state, clause: clauseOf(silence.fact), quotes: silenceQuotes } : null,
          request: asked ? { id: asked.id, sequence: asked.sequence, status: asked.status, sentOn: asked.sentOn, outcome: asked.outcome, outcomeOn: asked.outcomeOn } : null,
          /** Accepted, with a payment that nothing asks for. */
          unrequested: await unrequested(tx, a.id, facts, isProjectManager),
          actions: acceptanceActions(
            {
              status: a.status,
              reviewDue: due,
              shared: a.shared_at !== null,
              // One asked for by hand before rests on no answer, so it holds none.
              frozen: asked !== undefined && asked.own && asked.status !== 'draft',
              silenceCounts: silence?.state === 'current',
              round: a.round,
              replacesKept: a.replaces_kept,
              answeredInApp: a.answered_in_app,
            },
            now,
            { manages: true, isProjectManager },
          ),
        };
      }
      return {
        today: now,
        task: { id: task.id, name: task.name, partyId: task.owed_to_party_id, partyName: task.party_name },
        rules: rules.map((r) => ({ id: r.id, label: r.label, offset: r.offset, onSilence: r.onSilence, clause: r.clause, quotes: ruleQuotes.get(r.id) ?? factQuotes.get(factOf.get(r.id) ?? '') ?? [] })),
        // Pre-set only when exactly one delivery rule applies, and the one payment whose own words name this milestone.
        presetRuleId: rules.length === 1 ? rules[0]!.id : null,
        presetPayId: itsOwn.length === 1 ? itsOwn[0]!.id : null,
        unconfirmed,
        paymentTerms,
        delivery,
        isProjectManager,
      };
    }),
  ),

  /**
   * Every delivery of the project with where it stands, for Today: the deliveries the client did not
   * answer in time, and the accepted milestones still open in the Schedule, which the managers may
   * mark met. The managers only.
   */
  forProject: orgProcedure.input(z.object({ projectId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const now = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      // Review ends as the calendar counts them, from the rules as they stand now.
      const rules = (await readRules(tx, input.projectId)).map((r) => toDueRule(r, []));
      const calendar = await projectCalendar(tx, input.projectId);
      const rows = (
        await tx.execute<{
          id: string; task_id: string; task_name: string; task_status: AcceptedMilestone['recorded']['status'] | 'done'; task_percent: number; task_version: number; task_met: boolean; party_name: string; round: number; status: AcceptanceStatus;
          delivered_on: string; review_rule_id: string | null; review_due: string | null; accepted_on: string | null; deemed_on: string | null; shared: boolean;
          request_id: string | null; request_sequence: number | null; request_status: string | null;
        }>(
          sql`select a.id, a.task_id, t.name as task_name, t.status as task_status, t.percent_complete as task_percent, t.version as task_version,
                     t.id in (select m.task_id from app.accepted_milestones(${input.projectId}) m) and not exists (select 1 from plan_task c where c.parent_id = t.id) as task_met, pa.name as party_name, a.round, a.status,
                     a.delivered_on::text, a.review_rule_id, a.review_due::text, a.accepted_on::text, a.deemed_on::text, a.shared_at is not null as shared,
                     o.id as request_id, o.sequence as request_sequence, o.status::text as request_status
              from acceptance a
              join plan_task t on t.id = a.task_id
              join party pa on pa.id = a.party_id
              left join lateral (select o.id, o.sequence, o.status from outgoing o where ${asksFor} and o.status <> 'cancelled'
                                 order by o.acceptance_id is not null desc, o.created_at desc limit 1) o on true
              where a.project_id = ${input.projectId}
              order by a.delivered_on, a.id`,
        )
      ).rows;
      const deliveries = rows.map((r) => {
        const due = reviewEndNow(r, rules, calendar);
        return {
          id: r.id,
          task: { id: r.task_id, name: r.task_name, done: r.task_status === 'done' },
          partyName: r.party_name,
          round: r.round,
          status: r.status,
          deliveredOn: r.delivered_on,
          reviewDue: due,
          reviewState: reviewState({ status: r.status, reviewDue: due }, now),
          shared: r.shared,
          acceptedOn: r.accepted_on,
          deemedOn: r.deemed_on,
          request: r.request_id ? { id: r.request_id, sequence: r.request_sequence!, status: r.request_status! } : null,
        };
      });
      return {
        today: now,
        deliveries,
        unansweredInTime: unansweredInTime(deliveries, now),
        // Today asks for these to be marked met: the Schedule stays the managers' own to edit.
        acceptedStillOpen: rows.flatMap((r): AcceptedMilestone[] => {
          const { task_id: taskId, task_name: name, task_version: version, task_status: status, task_percent: percent } = r;
          const acceptedOn = r.accepted_on ?? r.deemed_on;
          return r.task_met && status !== 'done' && acceptedOn ? [{ taskId, name, acceptedOn, deemed: r.status === 'deemed', version, recorded: { status, percent } }] : [];
        }),
        toPrepare: await requestsToPrepare(tx, input.projectId),
      };
    }),
  ),

  /**
   * Records a delivery of a milestone owed to a party, on a day that has come. Code computes when the
   * review ends. The instalment it releases must not be claimed already, by another delivery or by a
   * payment request for an event.
   */
  deliver: orgProcedure
    .input(z.object({ taskId: z.uuid(), deliveredOn: isoDate, reviewRuleId: z.uuid().nullable(), payFactId: z.uuid().nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const task = (
          await tx.execute<{ project_id: string; owed_to_party_id: string | null }>(sql`select project_id, owed_to_party_id from plan_task where id = ${input.taskId}`)
        ).rows[0];
        if (!task) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        await requireManager(tx, task.project_id);
        // A milestone owed to nobody has no one to accept it.
        if (!task.owed_to_party_id) throw bad('notOwedToParty');
        // A delivery that has not happened would start a review window and, later, a payment request.
        if (input.deliveredOn > (await todayOf(tx, task.project_id, ctx.config.ALMODEER_TODAY))) throw bad('dateInFuture');
        const facts = await currentFacts(tx, task.project_id);
        const pay = input.payFactId ? factById(facts, input.payFactId, ['payment_term']).link : null;
        if (pay && (await instalmentClaim(tx, task.project_id, pay, null)) === 'delivery') throw new TRPCError({ code: 'CONFLICT', message: 'instalmentClaimed' });
        const due = await reviewEnds(tx, task.project_id, input.deliveredOn, input.reviewRuleId, facts);
        const row = (
          await tx.execute<{ id: string; version: number }>(sql`
            insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, review_rule_id, review_due,
              pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label, recorded_by)
            values (app.uuidv7(), app.org_id(), ${task.project_id}, ${input.taskId}, ${task.owed_to_party_id}, ${input.deliveredOn}::date,
              ${input.reviewRuleId}::uuid, ${due}::date, ${pay?.id ?? null}::uuid, ${pay?.key ?? null}, ${pay?.hash ?? null}, ${pay?.label ?? null},
              app.user_id())
            returning id, version`)
        ).rows[0]!;
        return { id: row.id, version: row.version, reviewDue: due };
      }),
    ),

  /**
   * The work delivered again after defects: the next round, waiting for an answer, with its own review
   * window. It is delivered after the defects were listed, and no later than today.
   */
  deliverAgain: orgProcedure.input(rowInput.extend({ deliveredOn: isoDate })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const a = await mustRead(tx, input.id);
      await requireManager(tx, a.project_id);
      if (a.status !== 'defects') throw bad('noLongerValid');
      const now = await todayOf(tx, a.project_id, ctx.config.ALMODEER_TODAY);
      if (input.deliveredOn > now) throw bad('dateInFuture');
      if (a.defects_on !== null && input.deliveredOn < a.defects_on) throw bad('beforeDefects');
      const due = await reviewEnds(tx, a.project_id, input.deliveredOn, a.review_rule_id, await currentFacts(tx, a.project_id));
      const rows = (
        await tx.execute<{ version: number }>(sql`
          update acceptance set round = round + 1, status = 'delivered', delivered_on = ${input.deliveredOn}::date, review_due = ${due}::date,
            updated_at = now(), version = version + 1
          where id = ${a.id} and version = ${input.version} returning version`)
      ).rows;
      return { version: await expectUpdated(tx, rows, 'acceptance', a.id), reviewDue: due };
    }),
  ),

  /**
   * An answer received outside the app: an acceptance with its evidence, or defects with a note.
   * An acceptance composes the payment request at once.
   */
  record: orgProcedure
    .input(
      rowInput.extend({
        answer: z.discriminatedUnion('kind', [
          z.object({ kind: z.literal('accepted'), on: isoDate, evidence: z.enum(RECORDED_EVIDENCE), note: z.string().trim().max(500).nullable() }),
          z.object({ kind: z.literal('defects'), on: isoDate, note: z.string().trim().max(2000).nullable() }),
        ]),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const a = await mustRead(tx, input.id);
        await requireManager(tx, a.project_id);
        if (a.status !== 'delivered') throw bad('alreadyAnswered');
        const now = await todayOf(tx, a.project_id, ctx.config.ALMODEER_TODAY);
        if (input.answer.on > now) throw bad('dateInFuture');
        // An answer comes after the delivery it answers.
        if (input.answer.on < a.delivered_on) throw bad('beforeDelivery');
        const change =
          input.answer.kind === 'accepted'
            ? sql`status = 'accepted', accepted_on = ${input.answer.on}::date, evidence = ${input.answer.evidence}::acceptance_evidence,
                  evidence_note = ${input.answer.note || null}`
            : sql`status = 'defects', defects_on = ${input.answer.on}::date, defects_note = ${input.answer.note || null}`;
        const rows = (
          await tx.execute<{ version: number }>(sql`update acceptance set ${change}, updated_at = now(), version = version + 1
                                                    where id = ${a.id} and version = ${input.version} and status = 'delivered' returning version`)
        ).rows;
        const version = await expectUpdated(tx, rows, 'acceptance', a.id);
        const payment = input.answer.kind === 'accepted' ? await afterAcceptance(tx, a) : null;
        return { version, payment };
      }),
    ),

  /** The project manager asks the client to answer in the app. Until then the client sees nothing. */
  share: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const a = await mustRead(tx, input.id);
      await requireProjectManager(tx, a.project_id);
      const version = (await tx.execute<{ v: number }>(sql`select app.share_acceptance(${a.id}, ${input.version}) as v`)).rows[0]!.v;
      return { version };
    }),
  ),

  /**
   * The project manager counts a silent client as having accepted, under the clause that says so,
   * on a date after the review ended and no later than today. Code never picks the day. The review
   * ends as the calendar shows it now, which is stored with the delivery for the database to check.
   */
  countAsAccepted: orgProcedure.input(rowInput.extend({ deemedOn: isoDate })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const a = await mustRead(tx, input.id);
      await requireProjectManager(tx, a.project_id);
      if (a.status !== 'delivered') throw bad('alreadyAnswered');
      const facts = await currentFacts(tx, a.project_id);
      // A new reading gives the clause a new id: the rule follows it first, so the database's check by id finds it.
      await refreshLinks(tx, a.project_id, facts);
      const rule = a.review_rule_id ? (await readRules(tx, a.project_id, a.review_rule_id))[0] : undefined;
      const silence = rule ? linkFrom(rule, 'silence') : null;
      // The clause must still say what it said when the rule was confirmed.
      if (silence && resolveFactLink(silence, facts).state !== 'current') throw bad('evidenceChanged');
      const now = await todayOf(tx, a.project_id, ctx.config.ALMODEER_TODAY);
      const due = reviewEndNow(a, rule ? [toDueRule(rule, facts)] : [], await projectCalendar(tx, a.project_id));
      if (due !== a.review_due) await tx.execute(sql`update acceptance set review_due = ${due}::date, updated_at = now() where id = ${a.id} and status = 'delivered'`);
      const problem = due === null ? 'review_not_ended' : deemedDateProblem(input.deemedOn, due, now);
      if (problem) throw bad(problem === 'after_today' ? 'dateInFuture' : 'reviewNotEnded');
      const version = (
        await tx.execute<{ v: number }>(sql`select app.record_deemed_acceptance(${a.id}, ${input.version}, ${input.deemedOn}::date, ${now}::date) as v`)
      ).rows[0]!.v;
      return { version, payment: await afterAcceptance(tx, a) };
    }),
  ),

  /**
   * Takes back what was recorded last of a delivery, where it was a mistake: a delivery made again, so the one before it stands as
   * it stood, or an answer a manager recorded for the client, so the delivery waits for one again. A delivery the client was asked
   * about, and an answer they gave in the app, stay. The manager or co-manager, who record both.
   */
  takeBack: orgProcedure.input(rowInput.extend({ what: z.enum(['delivery', 'answer']) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const a = await mustRead(tx, input.id);
      await requireManager(tx, a.project_id);
      if (input.what === 'delivery') return { version: (await tx.execute<{ v: number }>(sql`select app.take_back_delivery(${a.id}, ${input.version}) as v`)).rows[0]!.v };
      if (a.status !== 'defects' || a.answered_in_app) throw bad('noLongerValid');
      const rows = (
        await tx.execute<{ version: number }>(sql`
          update acceptance set status = 'delivered', defects_on = null, defects_note = null, updated_at = now(), version = version + 1
          where id = ${a.id} and version = ${input.version} and status = 'defects' and answered_by is null returning version`)
      ).rows;
      return { version: await expectUpdated(tx, rows, 'acceptance', a.id) };
    }),
  ),

  /**
   * Removes a delivery recorded in error: the first, while nobody has answered it. What the client said of it, in any round, isn't
   * removed with it: an answer recorded by mistake is taken back first. The project manager only.
   */
  remove: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const a = await mustRead(tx, input.id);
      await requireProjectManager(tx, a.project_id);
      if (a.status !== 'delivered' || a.round > 1) throw bad('alreadyAnswered');
      const rows = (
        await tx.execute<{ id: string }>(sql`delete from acceptance where id = ${a.id} and version = ${input.version} and status = 'delivered' and round = 1 returning id`)
      ).rows;
      if (rows.length === 0) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      return { ok: true };
    }),
  ),

  /** For the client's representative: the deliveries they were asked about that wait for their answer, by the deliverable each hands over where a manager tied it to one. */
  waiting: orgProcedure.input(z.object({ projectId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rows = (
        await tx.execute<{ id: string; task_id: string; task_name: string; round: number; delivered_on: string; review_due: string | null; version: number; things: string[]; review_days: number | null; silence_accepts: boolean }>(
          sql`select m.id, m.task_id, m.task_name, m.round, m.delivered_on::text, m.review_due::text, m.version, k.things, k.review_days, k.silence_accepts
              from app.my_party_acceptances(${input.projectId}) with ordinality m
              join app.my_party_asked(${input.projectId}) k on k.task_id = m.task_id where m.status = 'delivered' order by m.ordinality`,
        )
      ).rows;
      return rows.map((r) => ({
        id: r.id, taskId: r.task_id, taskName: r.task_name, round: r.round, deliveredOn: r.delivered_on, reviewDue: r.review_due, version: r.version,
        things: r.things, reviewDays: r.review_days, silenceAccepts: r.silence_accepts,
      }));
    }),
  ),

  /**
   * The client's representative accepts or lists defects, dated with the project's today. It records
   * their answer and nothing else. A note with an acceptance is kept as its evidence note, which holds
   * 500 characters; a list of defects holds 2,000.
   */
  answer: orgProcedure
    .input(
      rowInput
        .extend({ projectId: z.uuid(), accept: z.boolean(), note: z.string().trim().max(2000).nullable() })
        .refine((v) => !v.accept || (v.note ?? '').length <= 500, { path: ['note'], message: 'Too long for an acceptance (500 characters)' }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        // The day is the project's the delivery belongs to: the delivery must be one the caller was
        // asked about in that project. Any other delivery gets no date, and the database refuses it
        // for the reason that applies (not shared, not theirs, already answered).
        const mine = (await tx.execute(sql`select 1 from app.my_party_acceptances(${input.projectId}) where id = ${input.id}`)).rows.length > 0;
        const now = mine ? await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY) : null;
        const version = (
          await tx.execute<{ v: number }>(sql`select app.answer_acceptance(${input.id}, ${input.version}, ${input.accept}, ${input.note}, ${now}::date) as v`)
        ).rows[0]!.v;
        return { version };
      }),
    ),
});
