/**
 * The contract's calendar (docs/living-plans.md 4): the view, Coming up, rules proposed from facts
 * or read from a clause, confirming and stopping rules, marks, and the step that prepares work on
 * opening. The manager and co-manager share this work; keeping a fact off the calendar is the
 * project manager's call. Dates are computed on every read and never stored.
 */
import {
  ALL_DATES,
  asksForDate,
  calendarView,
  comingUp,
  DUE_DIRECTIONS,
  DUE_EVENTS,
  DUE_MARK_STATUSES,
  DUE_MODES,
  DUE_RULE_SOURCES,
  DUE_UNITS,
  gaveWay,
  isIsoDate,
  MAX_EVERY,
  MAX_OFFSET,
  occurrences,
  ON_SILENCE,
  promisesClosureReport,
  proposeRule,
  readTiming,
  SIDES,
  undatedBy,
  type DueAnchor,
  type DueContext,
  type DueRule,
  type ItemFields,
  type Occurrence,
  type OutgoingOutcome,
  type OutgoingStatus,
  type RuleProposal,
  type UndatedBy,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager, requireProjectManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { citationsFor } from '../reading/shared';
import { clauseOf, currentFacts, factById, loadDue, todayOf, type AnsweredIssue, type DueData, type LiveFact } from '../living/load';
import { apart } from '../living/apart';
import { prepare, refreshReviewEnds } from '../living/prepare';
import { composeSlips } from '../decisions/slips';
import { exactQuote, passageOf, storeQuote } from '../living/quotes';
import { prepareDueReports } from '../reports/jobs';
import { refreshStatus } from '../status/pipeline';

const projectInput = z.object({ projectId: z.uuid() });
const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');

const offsetInput = z.object({ n: z.number().int().min(0).max(MAX_OFFSET), unit: z.enum(DUE_UNITS), direction: z.enum(DUE_DIRECTIONS) });
const anchorInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('fact'), factId: z.uuid() }),
  z.object({ kind: z.literal('task_start'), taskId: z.uuid() }),
  z.object({ kind: z.literal('task_finish'), taskId: z.uuid() }),
  z.object({ kind: z.literal('date'), on: isoDate }),
]);
/** A rule as the manager confirms it. Links to facts are given by id; the server computes their keys and fingerprints. */
const ruleInput = z.object({
  mode: z.enum(DUE_MODES),
  label: z.string().trim().min(1).max(200),
  owedBy: z.enum(SIDES),
  source: z.enum(DUE_RULE_SOURCES),
  factId: z.uuid().nullable(),
  anchor: anchorInput.nullable(),
  offset: offsetInput.nullable(),
  every: z.object({ n: z.number().int().min(1).max(MAX_EVERY), unit: z.enum(['weeks', 'months']) }).nullable(),
  firstOn: isoDate.nullable(),
  untilOn: isoDate.nullable(),
  event: z.enum(DUE_EVENTS).nullable(),
  onSilence: z.enum(ON_SILENCE),
  silenceFactId: z.uuid().nullable(),
  remindDays: z.number().int().min(0).max(60),
});
type RuleInput = z.infer<typeof ruleInput>;
const quoteInput = z.object({ passageId: z.uuid(), quote: z.string().min(1).max(2000) });

/** The facts a rule input names, as links: its own fact, its anchor's and its silence clause's. */
function linksOf(input: RuleInput, facts: readonly LiveFact[]) {
  if (input.source === 'fact' && !input.factId) throw bad('invalid');
  return {
    fact: input.factId ? factById(facts, input.factId, ['obligation', 'deliverable']).link : null,
    anchor: input.anchor?.kind === 'fact' ? factById(facts, input.anchor.factId).link : null,
    silence: input.silenceFactId ? factById(facts, input.silenceFactId, ['acceptance_criterion']).link : null,
  };
}

/** A rule input as the domain computes with it, for a preview. */
function draftRule(input: RuleInput, facts: readonly LiveFact[], today: string): DueRule {
  const links = linksOf(input, facts);
  let anchor: DueAnchor | null = null;
  if (input.anchor?.kind === 'fact') anchor = { kind: 'fact', link: links.anchor! };
  else if (input.anchor?.kind === 'date') anchor = { kind: 'date', on: input.anchor.on };
  else if (input.anchor) anchor = { kind: input.anchor.kind, taskId: input.anchor.taskId };
  return {
    id: 'preview',
    kind: 'duty',
    mode: input.mode,
    label: input.label,
    owedBy: input.owedBy,
    source: input.source,
    fact: links.fact,
    anchor,
    offset: input.offset,
    every: input.every,
    firstOn: input.firstOn,
    untilOn: input.untilOn,
    event: input.event,
    onSilence: input.onSilence,
    silence: links.silence,
    remindDays: input.remindDays,
    status: 'active',
    confirmedOn: today,
    confirmedByName: '',
    clause: null,
  };
}

/** The next three dates a rule gives from today; for a single date already past, that date, so the manager sees where it fell. */
export function preview(rule: Partial<DueRule>, ctx: DueContext): Occurrence[] {
  if (!rule.mode) return [];
  const full: DueRule = {
    id: 'preview',
    kind: 'duty',
    mode: rule.mode,
    label: rule.label ?? '',
    owedBy: rule.owedBy ?? 'other',
    source: rule.source ?? 'manager',
    fact: rule.fact ?? null,
    anchor: rule.anchor ?? null,
    offset: rule.offset ?? null,
    every: rule.every ?? null,
    firstOn: rule.firstOn ?? null,
    untilOn: rule.untilOn ?? null,
    event: rule.event ?? null,
    onSilence: rule.onSilence ?? 'nothing',
    silence: rule.silence ?? null,
    remindDays: rule.remindDays ?? 5,
    status: 'active',
    confirmedOn: ctx.today,
    confirmedByName: '',
    clause: null,
  };
  const dated = occurrences(full, ctx, ALL_DATES).filter((o) => o.on !== null);
  const next = dated.filter((o) => o.on! >= ctx.today).slice(0, 3);
  return next.length > 0 ? next : dated.slice(-1);
}

/** The rule the closed grammar proposes for a confirmed obligation or deliverable, counting from the contract's other dated facts. */
export function proposalFor(due: Pick<DueData, 'facts'>, fact: LiveFact): RuleProposal {
  const anchors = due.facts
    .filter((f) => f.id !== fact.id && (f.kind === 'milestone' || f.kind === 'deliverable'))
    .map((f) => ({ link: f.link, title: f.link.label, date: f.date }));
  return proposeRule({ link: fact.link, kind: fact.kind as 'obligation' | 'deliverable', fields: fact.item.fields as Record<string, unknown> }, fact.language, anchors);
}

export interface UndatedPromise {
  fact: LiveFact;
  rule: RuleProposal['rule'];
  /** What its clause reads as, which nobody has confirmed. */
  read: Occurrence | null;
  by: UndatedBy;
  /** It waits for one of the two dates the contract gives. */
  twice: boolean;
  /** The day it was kept, where the project holds that: its milestone was delivered or is done, or the report that closes the project was given. */
  doneOn: string | null;
  /** Somebody has to set its date. */
  asks: boolean;
  /** Its own date gave way to the contract's other one, and this is what settled it. */
  gaveWayTo: AnsweredIssue | null;
}

/** The promises of the contract with no confirmed rule, each with what would date it, by code alone. */
export async function undatedPromises(tx: Tx, projectId: string, due: DueData): Promise<UndatedPromise[]> {
  if (due.unplaced.length === 0) return [];
  const kept = new Map(
    (
      await tx.execute<{ key: string; on: string }>(
        sql`select d.fact_key as key, coalesce(a.delivered_on, t.actual_finish_on)::text as on
            from app.deliverable_tasks(${projectId}) d join plan_task t on t.id = d.task_id left join acceptance a on a.task_id = t.id and a.status <> 'defects'
            where a.id is not null or (t.status = 'done' and t.actual_finish_on is not null)`,
      )
    ).rows.map((r) => [r.key, r.on]),
  );
  // The report that closes the project says every milestone is done, so one given before that closed nothing.
  const closed = due.snapshot.tasks.every((t) => !t.milestone || t.status === 'done')
    ? ((
        await tx.execute<{ on: string | null }>(
          sql`select max(o.sent_on)::text as on from report r join outgoing o on o.id = r.outgoing_id
              where r.project_id = ${projectId} and r.kind = 'milestone_closure' and r.audience = 'client' and o.status = 'sent'`,
        )
      ).rows[0]?.on ?? null)
    : null;
  return due.unplaced.flatMap((u) => {
    const fact = due.facts.find((f) => f.id === u.fact.id);
    if (!fact) return [];
    const { rule } = proposalFor(due, fact);
    const read = preview(rule, due.ctx)[0] ?? null;
    const by = undatedBy(rule, read);
    const twice = (read?.candidates?.length ?? 0) > 1;
    const doneOn = kept.get(fact.key) ?? (fact.kind === 'obligation' && promisesClosureReport(fact.item.fields as ItemFields<'obligation'>) ? closed : null);
    return [{ fact, rule, read, by, twice, doneOn, asks: asksForDate({ by, twice, mode: rule.mode ?? null, doneOn }), gaveWayTo: gaveWay(fact, due.settled) }];
  });
}

/** A payment term that says how long there is to pay, and no share or amount. */
export const isPaymentPeriod = (f: LiveFact): boolean =>
  f.item.kind === 'payment_term' && f.item.fields.percentage === null && f.item.fields.amount === null && f.item.fields.daysToPay !== null;

async function ruleProject(tx: Tx, ruleId: string): Promise<string> {
  const row = (await tx.execute<{ project_id: string }>(sql`select project_id from due_rule where id = ${ruleId}`)).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row.project_id;
}


export const datesRouter = router({
  /** The whole calendar, in its groups, with what the header and the instalments under "When it happens" need. */
  view: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const due = await loadDue(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const isProjectManager = (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${input.projectId}) as ok`)).rows[0]?.ok ?? false;
      const requests = (
        await tx.execute<{ id: string; trigger_fact_key: string; sequence: number; status: OutgoingStatus; acceptance_id: string | null; sent_on: string | null; outcome: OutgoingOutcome | null; outcome_on: string | null }>(
          sql`select id, trigger_fact_key, sequence, status, acceptance_id, sent_on::text, outcome, outcome_on::text from outgoing
              where project_id = ${input.projectId} and kind = 'payment_request' order by sequence`,
        )
      ).rows;
      const setup = (await tx.execute<{ id: string }>(sql`select id from contract_setup where project_id = ${input.projectId}`)).rows[0];
      const undated = await undatedPromises(tx, input.projectId, due);
      const { groups } = calendarView(due.rules, due.unplaced, due.ctx);
      return {
        today: due.today,
        workingWeekdays: due.snapshot.calendar.workingWeekdays,
        holidays: due.snapshot.calendar.holidays.length,
        groups,
        /** How many dates somebody has to set: of the rules that lost theirs, and of the promises nobody has dated that can have one. */
        toSet: groups.needs_a_date.filter((r) => r.rule).length + undated.filter((u) => u.asks).length,
        versions: Object.fromEntries(due.rows.map((r) => [r.id, r.version])),
        // With the fact as it stands now, so the project manager can put it back by confirming a rule for it.
        offCalendar: due.rows
          .filter((r) => r.status === 'off_calendar')
          .map((r) => ({ id: r.id, label: r.label, note: r.note, version: r.version, factId: due.facts.find((f) => f.key === r.fact_fact_key)?.id ?? null })),
        // What the clause of each fact not sorted yet reads as, by the same grammar the rule sheet proposes with. It
        // is shown beside the row as not confirmed, and is in no group and no count until a manager confirms a rule.
        reads: Object.fromEntries(undated.flatMap(({ fact, read }) => (read ? [[fact.id, read] as const] : []))) as Record<string, Occurrence>,
        // The payment terms that are a share or an amount, with their triggers, and every payment request composed
        // for them: where none stands, the one that was cancelled is what became of the share.
        instalments: due.facts
          .filter((f) => f.kind === 'payment_term' && !isPaymentPeriod(f))
          .map((f) => ({
            fact: f.link,
            clause: clauseOf(f),
            requests: requests.filter((r) => r.trigger_fact_key === f.key).map((r) => ({ id: r.id, sequence: r.sequence, status: r.status, sentOn: r.sent_on, outcome: r.outcome, outcomeOn: r.outcome_on, fromDelivery: r.acceptance_id !== null })),
          })),
        // How long the contract gives to pay, which is no instalment: "45 days to pay each valid invoice".
        paymentPeriods: due.facts.filter(isPaymentPeriod).map((f) => {
          const { trigger, daysToPay } = f.item.fields as { trigger: string; daysToPay: number };
          return { id: f.id, trigger, days: daysToPay, clause: clauseOf(f) };
        }),
        setupConfirmed: setup !== undefined,
        isProjectManager,
      };
    }),
  ),

  /** The Overview's Coming up: dates whose reminder has started, and dates passed unmarked. */
  comingUp: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const due = await loadDue(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      return { today: due.today, rows: comingUp(calendarView(due.rules, due.unplaced, due.ctx), 5) };
    }),
  ),

  /** A rule proposed by the closed grammar for a confirmed obligation or deliverable, with its quotes and a preview. */
  propose: orgProcedure.input(projectInput.extend({ factId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const due = await loadDue(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const fact = factById(due.facts, input.factId, ['obligation', 'deliverable']);
      const proposal = proposalFor(due, fact);
      return {
        proposal,
        clause: clauseOf(fact),
        quotes: (await citationsFor(tx, 'contract_item', [fact.id])).get(fact.id) ?? [],
        preview: preview(proposal.rule, due.ctx),
      };
    }),
  ),

  /** A sentence the manager selected in a clause, read by the closed grammar. It must be in the passage word for word. */
  fromClause: orgProcedure.input(projectInput.merge(quoteInput)).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const passage = await passageOf(tx, input.projectId, input.passageId);
      const { quote } = exactQuote(passage, input.quote);
      return { quote, clause: passage.clause_ref, reading: readTiming(quote, passage.language) };
    }),
  ),

  /** The next three dates of a rule as the manager is setting it up, computed by the same code as the calendar. */
  preview: orgProcedure.input(projectInput.extend({ rule: ruleInput })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const due = await loadDue(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      return preview(draftRule(input.rule, due.facts, due.today), due.ctx);
    }),
  ),

  /**
   * Confirms a rule, new or changed. A rule from a clause keeps the sentence it rests on as a
   * verified quote, stored before the rule. The day it is confirmed is the project's today: dates
   * before it are "Earlier". A change to when its dates fall, or putting a fact kept off the calendar
   * back on it, confirms the rule again, by the caller and on today. A change that leaves the dates
   * as they were keeps who confirmed them and when: a date already missed stays missed, and is not
   * moved to "Earlier" by an edit to its label.
   */
  save: orgProcedure
    .input(projectInput.extend({ id: z.uuid().optional(), version: z.number().int().optional(), rule: ruleInput, citation: quoteInput.optional() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const facts = await currentFacts(tx, input.projectId);
        const links = linksOf(input.rule, facts);
        const r = input.rule;
        const v = {
          fact: links.fact,
          anchorFact: links.anchor,
          anchorTask: r.anchor?.kind === 'task_start' || r.anchor?.kind === 'task_finish' ? r.anchor.taskId : null,
          anchorOn: r.anchor?.kind === 'date' ? r.anchor.on : null,
          silence: links.silence,
        };

        if (input.id) {
          // Read without a lock: the update below changes the row only at the version the caller saw.
          // A lock would also hide a rule kept off the calendar from the co-manager, whom the update
          // policy refuses it, and they would be told it does not exist instead of that it is not theirs.
          // `redecided`: the rule now gives other dates, or the fact comes back on the calendar.
          const current = (
            await tx.execute<{ source: string; status: string; redecided: boolean }>(sql`
              select source, status,
                status = 'off_calendar' or (fact_fact_key, mode, anchor, anchor_fact_key, anchor_task_id, anchor_on, offset_n, offset_unit,
                  offset_direction, every_n, every_unit, first_on, until_on, event_kind)
                is distinct from (${v.fact?.key ?? null}::text, ${r.mode}::due_mode, ${r.anchor?.kind ?? null}::due_anchor,
                  ${v.anchorFact?.key ?? null}::text, ${v.anchorTask}::uuid, ${v.anchorOn}::date, ${r.offset?.n ?? null}::integer,
                  ${r.offset?.unit ?? null}::due_unit, ${r.offset?.direction ?? null}::due_direction, ${r.every?.n ?? null}::smallint,
                  ${r.every?.unit ?? null}::due_unit, ${r.firstOn}::date, ${r.untilOn}::date, ${r.event}::due_event) as redecided
              from due_rule where id = ${input.id} and project_id = ${input.projectId}`)
          ).rows[0];
          if (!current) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
          // Putting a fact kept off the calendar back on it reverses the project manager's decision.
          if (current.status === 'off_calendar') await requireProjectManager(tx, input.projectId);
          if (current.source !== r.source || current.status === 'stopped') throw bad('invalid');
          const confirmed = current.redecided
            ? sql`confirmed_by = app.user_id(), confirmed_on = ${await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY)}::date,`
            : sql.empty();
          const citationId =
            input.citation && r.source === 'clause'
              ? await storeQuote(tx, input.projectId, { type: 'due_rule', id: input.id }, await passageOf(tx, input.projectId, input.citation.passageId), input.citation.quote)
              : null;
          const rows = (
            await tx.execute<{ version: number }>(sql`
              update due_rule set label = ${r.label}, owed_by = ${r.owedBy}, mode = ${r.mode}::due_mode,
                fact_fact_id = ${v.fact?.id ?? null}::uuid, fact_fact_key = ${v.fact?.key ?? null}, fact_fact_hash = ${v.fact?.hash ?? null},
                fact_fact_label = ${v.fact?.label ?? null}, citation_id = coalesce(${citationId}::uuid, citation_id), anchor = ${r.anchor?.kind ?? null}::due_anchor,
                anchor_fact_id = ${v.anchorFact?.id ?? null}::uuid, anchor_fact_key = ${v.anchorFact?.key ?? null},
                anchor_fact_hash = ${v.anchorFact?.hash ?? null}, anchor_fact_label = ${v.anchorFact?.label ?? null},
                anchor_task_id = ${v.anchorTask}::uuid, anchor_on = ${v.anchorOn}::date, offset_n = ${r.offset?.n ?? null}::integer,
                offset_unit = ${r.offset?.unit ?? null}::due_unit, offset_direction = ${r.offset?.direction ?? null}::due_direction,
                every_n = ${r.every?.n ?? null}::smallint, every_unit = ${r.every?.unit ?? null}::due_unit, first_on = ${r.firstOn}::date,
                until_on = ${r.untilOn}::date, event_kind = ${r.event}::due_event, on_silence = ${r.onSilence},
                silence_fact_id = ${v.silence?.id ?? null}::uuid, silence_fact_key = ${v.silence?.key ?? null},
                silence_fact_hash = ${v.silence?.hash ?? null}, silence_fact_label = ${v.silence?.label ?? null},
                remind_days = ${r.remindDays}::smallint, status = 'active', note = null, ${confirmed} updated_at = now(), version = version + 1
              where id = ${input.id} and version = ${input.version ?? -1} returning version`)
          ).rows;
          const version = await expectUpdated(tx, rows, 'due_rule', input.id);
          // A review rule's new length moves the end of each review still waiting for the client's
          // answer, and the client's list shows the stored end, so it is stored again now.
          await refreshReviewEnds(tx, input.projectId);
          return { id: input.id, version };
        }

        const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
        let citationId: string | null = null;
        if (r.source === 'clause') {
          if (!input.citation) throw bad('invalid');
          citationId = await storeQuote(tx, input.projectId, { type: 'due_rule', id }, await passageOf(tx, input.projectId, input.citation.passageId), input.citation.quote);
        }
        const confirmedOn = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        const rows = (
          await tx.execute<{ version: number }>(sql`
            insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, fact_fact_id, fact_fact_key, fact_fact_hash, fact_fact_label,
              citation_id, anchor, anchor_fact_id, anchor_fact_key, anchor_fact_hash, anchor_fact_label, anchor_task_id, anchor_on,
              offset_n, offset_unit, offset_direction, every_n, every_unit, first_on, until_on, event_kind, on_silence,
              silence_fact_id, silence_fact_key, silence_fact_hash, silence_fact_label, remind_days, confirmed_by, confirmed_on)
            values (${id}, app.org_id(), ${input.projectId}, ${r.mode}::due_mode, ${r.label}, ${r.owedBy}, ${r.source},
              ${v.fact?.id ?? null}::uuid, ${v.fact?.key ?? null}, ${v.fact?.hash ?? null}, ${v.fact?.label ?? null},
              ${citationId}::uuid, ${r.anchor?.kind ?? null}::due_anchor, ${v.anchorFact?.id ?? null}::uuid, ${v.anchorFact?.key ?? null},
              ${v.anchorFact?.hash ?? null}, ${v.anchorFact?.label ?? null}, ${v.anchorTask}::uuid, ${v.anchorOn}::date,
              ${r.offset?.n ?? null}::integer, ${r.offset?.unit ?? null}::due_unit, ${r.offset?.direction ?? null}::due_direction,
              ${r.every?.n ?? null}::smallint, ${r.every?.unit ?? null}::due_unit, ${r.firstOn}::date, ${r.untilOn}::date,
              ${r.event}::due_event, ${r.onSilence}, ${v.silence?.id ?? null}::uuid, ${v.silence?.key ?? null}, ${v.silence?.hash ?? null},
              ${v.silence?.label ?? null}, ${r.remindDays}::smallint, app.user_id(), ${confirmedOn}::date)
            returning version`)
        ).rows;
        return { id, version: rows[0]!.version };
      }),
    ),

  /**
   * Keeps a confirmed obligation or deliverable off the calendar, with the reason. The project
   * manager's call (docs/living-plans.md 1.1): it is how a fact the contract binds us to is set aside.
   */
  keepOff: orgProcedure.input(projectInput.extend({ factId: z.uuid(), note: z.string().trim().min(1).max(500) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireProjectManager(tx, input.projectId);
      const fact = factById(await currentFacts(tx, input.projectId), input.factId, ['obligation', 'deliverable']);
      const owedBy = fact.item.kind === 'obligation' ? fact.item.fields.owedBy : 'supplier';
      const confirmedOn = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const row = (
        await tx.execute<{ id: string; version: number }>(sql`
          insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, fact_fact_id, fact_fact_key, fact_fact_hash, fact_fact_label,
            status, note, confirmed_by, confirmed_on)
          values (app.uuidv7(), app.org_id(), ${input.projectId}, null, ${fact.link.label}, ${owedBy}, 'fact', ${fact.link.id}, ${fact.link.key},
            ${fact.link.hash}, ${fact.link.label}, 'off_calendar', ${input.note}, app.user_id(), ${confirmedOn}::date)
          returning id, version`)
      ).rows[0]!;
      return { id: row.id, version: row.version };
    }),
  ),

  /**
   * Stops a rule. It is never deleted: its marks and the audit keep what it said. A fact kept off the
   * calendar has no rule to stop: the project manager puts it back by confirming a rule for it.
   */
  stop: orgProcedure.input(z.object({ id: z.uuid(), version: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const projectId = await ruleProject(tx, input.id);
      await requireManager(tx, projectId);
      const status = (await tx.execute<{ status: string }>(sql`select status from due_rule where id = ${input.id}`)).rows[0]?.status;
      if (status === 'off_calendar') {
        await requireProjectManager(tx, projectId);
        throw bad('keptOffCalendar');
      }
      const rows = (
        await tx.execute<{ version: number }>(sql`update due_rule set status = 'stopped', updated_at = now(), version = version + 1
                                                  where id = ${input.id} and version = ${input.version} and status <> 'stopped' returning version`)
      ).rows;
      return { version: await expectUpdated(tx, rows, 'due_rule', input.id) };
    }),
  ),

  /** Marks one date of a rule done or not needed. Only a date the rule gives can be marked. */
  mark: orgProcedure
    .input(z.object({ ruleId: z.uuid(), occursOn: isoDate, status: z.enum(DUE_MARK_STATUSES), note: z.string().trim().max(500).nullable().optional() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const projectId = await ruleProject(tx, input.ruleId);
        await requireManager(tx, projectId);
        const due = await loadDue(tx, projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
        const rule = due.rules.find((r) => r.id === input.ruleId);
        if (!rule) throw bad('invalid');
        const gives = occurrences(rule, due.ctx, { from: input.occursOn, to: input.occursOn }).some(
          (o) => o.on === input.occursOn || o.candidates?.some((c) => c.date === input.occursOn),
        );
        if (!gives) throw bad('invalid');
        await tx.execute(sql`insert into due_mark (id, org_id, project_id, rule_id, occurs_on, status, note, marked_by)
                             values (app.uuidv7(), app.org_id(), ${projectId}, ${input.ruleId}, ${input.occursOn}::date, ${input.status}::due_mark_status,
                                     ${input.note || null}, app.user_id())`);
        return { ok: true };
      }),
    ),

  /** Undo: removes the mark. */
  unmark: orgProcedure.input(z.object({ ruleId: z.uuid(), occursOn: isoDate })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, await ruleProject(tx, input.ruleId));
      const rows = (
        await tx.execute<{ id: string }>(sql`delete from due_mark where rule_id = ${input.ruleId} and occurs_on = ${input.occursOn}::date returning id`)
      ).rows;
      if (rows.length === 0) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true };
    }),
  ),

  /**
   * The step that runs on opening the Overview or Contract dates (docs/living-plans.md 5), which also
   * opens a slip decision for each commitment its owner says will miss (step 3b), and prepares each
   * report due now that the worker's sweep has not (step 3c). Each is held apart (living/apart.ts): one that fails keeps back
   * none of the others. Safe to repeat.
   */
  prepare: orgProcedure.input(projectInput).mutation(async ({ ctx, input }) => {
    // The status pipeline records the project's status first, so a report prepared here carries exactly the status everyone sees.
    await refreshStatus(ctx.db, ctx.orgId, ctx.userId, input.projectId, ctx.config.ALMODEER_TODAY);
    return ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const prepared = await prepare(tx, input.projectId);
      // Reports due now that the worker's sweep has not prepared: the catch-up (step 3c).
      const reports = await apart(tx, input.projectId, 'reports', (one) => prepareDueReports(one, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY, ctx.ai()));
      const slips = await apart(tx, input.projectId, 'slips', (one) => composeSlips(one, ctx.orgId, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY));
      return { ...prepared, reports: reports ?? 0, slips: slips ?? 0 };
    });
  }),
});
