/**
 * The scope guard (docs/living-plans.md section 8; docs/spaces-and-registers.md sections 6.5 and 9):
 * Plan → Scope and quality → Changes. The managers record a client request as received, with who it
 * came from and when; code sets the date to assess it by from the contract's rule for requests and
 * opens its decision with the three options worded by code; Deputy, when set up, reads it against the
 * contract. Only the project manager decides. Treated as a change, the request gets its change request,
 * an outgoing document the project manager completes, approves, exports, marks sent and records as
 * signed, declined or withdrawn. The change log's status is read from the decision and the document.
 */
import { CHANGE_ORIGINS, changeRequestGaps, isIsoDate, latestOf, OUTCOMES_BY_KIND, type OutgoingStatus } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager, requireProjectManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { EXPORT_FORMATS, signLink } from '../exports/links';
import { outgoingText } from '../living/export';
import { currentFacts, todayOf } from '../living/load';
import { approvalDay } from '../living/outgoing';
import { citationsFor, latestRun, type CitationView } from '../reading/shared';
import { peopleOf } from '../registers/load';
import {
  assessmentFor,
  changeApprovalMatches as approvalMatches,
  changeDocSource as docSource,
  changeItem,
  composeChangeDocument,
  layoutChangeRequest,
  liveDocument,
  mustReadChange,
  mustReadChangeDoc as mustReadDoc,
  readChangeDocs,
  readChanges,
  requestOptions,
  type ChangeDocRow,
} from '../decisions/changes';
import { queueDecisionJob } from '../decisions/jobs';
import { optionsOf, optionView, readDecisions, readingOf, type DecisionRow } from '../decisions/load';
import { REGISTER_FORMATS, signRegisterLink } from '../money/links';
import { draftMomentLessons } from '../knowledge/moments';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const projectInput = z.object({ projectId: z.uuid() });
const rowInput = z.object({ id: z.uuid(), version: z.number().int() });
const language = z.enum(['en', 'ar']);
const SHARE_ROLES = ['team', 'sponsor', 'observer'] as const;

async function isProjectManager(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${projectId}) as ok`)).rows[0]?.ok ?? false;
}

/** The decisions that classify a request, oldest first, and the latest of them. */
function chainOf(decisions: readonly DecisionRow[], changeId: string) {
  const mine = decisions.filter((d) => d.change_request_id === changeId);
  return { mine, latest: latestOf(mine.map((d) => ({ ...d, replacesId: d.replaces_id }))) };
}

function requireApprovalMatches(doc: ChangeDocRow): void {
  if (approvalMatches(doc)) return;
  throw bad(doc.status === 'approved' || doc.status === 'sent' ? 'approvalStale' : 'notApproved');
}

function docActions(doc: ChangeDocRow, pm: boolean) {
  const draft = doc.status === 'draft';
  const matches = approvalMatches(doc);
  return {
    edit: draft,
    approve: pm && draft && changeRequestGaps(doc.content).length === 0,
    reopen: pm && doc.status === 'approved',
    cancel: pm && (draft || doc.status === 'approved'),
    markSent: pm && doc.status === 'approved' && matches,
    outcome: pm && doc.status === 'sent' && doc.outcome === null,
    export: matches,
  };
}

export const changesRouter = router({
  /** The change log: every request, from receipt to outcome, with its status read from its decision and document. The managers only. */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const [rows, decisions, docs, people] = [await readChanges(tx, input.projectId), await readDecisions(tx, input.projectId), await readChangeDocs(tx, { projectId: input.projectId }), await peopleOf(tx, input.projectId)];
      return { today, canDecide: await isProjectManager(tx, input.projectId), log: rows.map((r) => changeItem(r, decisions, docs, people)) };
    }),
  ),

  /**
   * A request's page: the request as received, the date to assess it by and the rule that set it,
   * what the contract says about scope (the confirmed scope facts with their quotes), Deputy's
   * reading with the clauses quoted word for word, the decision with its three options, and the
   * change request once there is one, laid out as it is exported.
   */
  get: orgProcedure.input(z.object({ projectId: z.uuid(), id: z.uuid(), language: language.optional() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      // Deputy's reading is checked for before the request's decisions are read: a reading that lands
      // in between then reads as still running, and the page asks again, rather than as finished with
      // no reading beside it. Either manager sees a reading whoever asked for it (app.decision_runs).
      const checking =
        (await tx.execute<{ n: number }>(sql`select coalesce(sum(app.decision_runs(d.id)), 0)::int as n from decision d where d.change_request_id = ${input.id}`)).rows[0]!.n > 0;
      const row = await mustReadChange(tx, input.id);
      if (row.project_id !== input.projectId) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, row.project_id);
      const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
      const pm = await isProjectManager(tx, row.project_id);
      const decisions = await readDecisions(tx, row.project_id);
      const allDocs = await readChangeDocs(tx, { projectId: row.project_id });
      const people = await peopleOf(tx, row.project_id);
      const item = changeItem(row, decisions, allDocs, people);
      const { mine, latest } = chainOf(decisions, row.id);
      const facts = (await currentFacts(tx, row.project_id)).filter((f) => f.item.kind === 'scope');
      const factQuotes = await citationsFor(tx, 'contract_item', facts.map((f) => f.id));
      const reading = latest ? readingOf(latest) : null;
      const readingQuotes = latest ? await citationsFor(tx, 'decision', [latest.id]) : new Map<string, CitationView[]>();
      const quoteById = new Map((readingQuotes.get(latest?.id ?? '') ?? []).map((q) => [q.citationId, q]));
      const running = checking;
      const lastCheck = latest
        ? (
            await tx.execute<{ status: string; error: string | null; model: string | null }>(
              sql`select status, error, model from assistant_action where subject_type = 'decision' and subject_id = ${latest.id} and task = 'check_request' order by created_at desc limit 1`,
            )
          ).rows[0]
        : undefined;
      const scopePlan = (
        await tx.execute<{ text: string | null }>(
          sql`select v.content->'sections'->'changes'->>'text' as text from plan_document d join plan_version v on v.id = d.approved_version_id
              where d.project_id = ${row.project_id} and d.kind = 'scope'`,
        )
      ).rows[0]?.text?.trim();
      const doc = liveDocument(allDocs.filter((d) => d.change_request_id === row.id));
      const shownLanguage = input.language ?? doc?.language ?? 'en';
      return {
        today,
        canDecide: pm && latest?.status === 'open',
        isPm: pm,
        request: item,
        decisions: mine.map((d) => ({
          id: d.id,
          status: d.status,
          raisedOn: d.raised_on,
          decideBy: d.decide_by,
          chosen: d.chosen_option,
          reason: d.reason,
          decidedOn: d.decided_on,
          decidedBy: d.decided_by_name,
          lookBackOn: d.look_back_on,
          replacesId: d.replaces_id,
          options: optionsOf(d).map(optionView),
          version: d.version,
        })),
        currentDecisionId: latest?.id ?? null,
        scope: facts.map((f) => {
          const fields = f.item.fields as { statement: string; boundary: 'included' | 'excluded' };
          return { id: f.id, statement: fields.statement, boundary: fields.boundary, quotes: factQuotes.get(f.id) ?? [] };
        }),
        reading: reading
          ? {
              reading: reading.reading,
              reason: reading.reason,
              summary: reading.summary,
              relied: reading.reliedCitationIds.map((id) => quoteById.get(id)).filter((q) => !!q),
              procedure: reading.procedureCitationIds.map((id) => quoteById.get(id)).filter((q) => !!q),
              kept: reading.kept,
              dropped: reading.dropped,
              handWritten: lastCheck?.model === 'hand-written-e2e-fixture',
            }
          : null,
        deputy: {
          available: ctx.ai().available,
          read: (await latestRun(tx, row.project_id, true)) !== null,
          running,
          failed: lastCheck?.status === 'failed' && !reading ? (lastCheck.error ?? 'failed') : null,
        },
        scopePlanChanges: scopePlan || null,
        document: doc
          ? {
              id: doc.id,
              status: doc.status as OutgoingStatus,
              version: doc.version,
              language: doc.language,
              doc: layoutChangeRequest(await docSource(tx, doc, today), shownLanguage),
              change: doc.content.change,
              effects: doc.content.effects,
              gaps: changeRequestGaps(doc.content),
              actions: docActions(doc, pm),
              approvedOn: doc.status === 'approved' || doc.status === 'sent' ? approvalDay(doc, today) : null,
              sentOn: doc.sent_on,
              outcome: doc.outcome,
              outcomeOn: doc.outcome_on,
            }
          : null,
      };
    }),
  ),

  /**
   * A manager records a request: as received (up to 4,000 characters), the day it was received
   * (today at the latest), and who it came from. Code sets the date to assess it by from the
   * contract's rule for requests, opens its decision with the three options worded by code, and asks
   * Deputy to read it when Deputy is set up.
   */
  record: orgProcedure
    .input(projectInput.extend({ request: z.string().trim().min(1).max(4000), receivedOn: isoDate, fromPersonId: z.uuid().nullable(), origin: z.enum(CHANGE_ORIGINS), language }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        if (input.receivedOn > today) throw bad('dateInFuture');
        const assess = await assessmentFor(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY, input.receivedOn);
        const change = (
          await tx.execute<{ id: string; number: number }>(
            sql`insert into change_request (id, org_id, project_id, number, origin, request, received_on, from_person_id, assess_by, assess_rule_id, created_by)
                values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, 1, ${input.origin}, ${input.request}, ${input.receivedOn}, ${input.fromPersonId},
                        ${assess?.on ?? null}, ${assess?.ruleId ?? null}, app.user_id())
                returning id, number`,
          )
        ).rows[0]!;
        const decision = (
          await tx.execute<{ id: string }>(
            sql`insert into decision (id, org_id, project_id, kind, question, change_request_id, decide_by, options, raised_on, created_by)
                values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, 'request', ${input.request.slice(0, 500)}, ${change.id}, ${assess?.on ?? null},
                        ${JSON.stringify(requestOptions(input.language))}::jsonb, ${today}, app.user_id())
                returning id`,
          )
        ).rows[0]!;
        // Deputy reads the request against the contract's reading; before the first reading there is nothing to read it against.
        if (ctx.ai().available && (await latestRun(tx, input.projectId, true))) await queueDecisionJob(tx, ctx.orgId, 'check_request', decision.id, input.language);
        return { id: change.id, number: change.number, assessBy: assess?.on ?? null };
      }),
    ),

  /** Corrects a request while it is being assessed: its words, the day it was received and who it came from. The date to assess it by follows. */
  edit: orgProcedure
    .input(rowInput.extend({ request: z.string().trim().min(1).max(4000), receivedOn: isoDate, fromPersonId: z.uuid().nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustReadChange(tx, input.id);
        await requireManager(tx, row.project_id);
        const { latest } = chainOf(await readDecisions(tx, row.project_id), row.id);
        if (latest?.status !== 'open') throw bad('alreadyDecided');
        const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
        if (input.receivedOn > today) throw bad('dateInFuture');
        const assess = row.assess_rule_id || !row.assess_by ? await assessmentFor(tx, row.project_id, ctx.userId, ctx.config.ALMODEER_TODAY, input.receivedOn) : null;
        const assessBy = assess ? assess.on : row.assess_by;
        const rows = (
          await tx.execute<{ version: number }>(
            sql`update change_request set request = ${input.request}, received_on = ${input.receivedOn}, from_person_id = ${input.fromPersonId},
                       assess_by = ${assessBy}, assess_rule_id = ${assess?.ruleId ?? row.assess_rule_id}
                where id = ${row.id} and version = ${input.version} returning version`,
          )
        ).rows;
        const version = await expectUpdated(tx, rows, 'change_request', row.id);
        await tx.execute(sql`update decision set question = ${input.request.slice(0, 500)}, decide_by = ${assessBy} where id = ${latest.id} and status = 'open'`);
        return { version };
      }),
    ),

  /** The date to assess a request by, entered by a manager when no rule of the contract runs from a request. */
  setAssessBy: orgProcedure.input(rowInput.extend({ assessBy: isoDate })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadChange(tx, input.id);
      await requireManager(tx, row.project_id);
      if (row.assess_rule_id) throw bad('setByRule');
      if (input.assessBy < row.received_on) throw bad('beforeReceived');
      const rows = (await tx.execute<{ version: number }>(sql`update change_request set assess_by = ${input.assessBy} where id = ${row.id} and version = ${input.version} returning version`)).rows;
      const version = await expectUpdated(tx, rows, 'change_request', row.id);
      const { latest } = chainOf(await readDecisions(tx, row.project_id), row.id);
      if (latest?.status === 'open') await tx.execute(sql`update decision set decide_by = ${input.assessBy} where id = ${latest.id}`);
      return { version };
    }),
  ),

  /** Asks Deputy to read the request against the contract again. */
  askDeputy: orgProcedure.input(z.object({ id: z.uuid(), language })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadChange(tx, input.id);
      await requireManager(tx, row.project_id);
      const { latest } = chainOf(await readDecisions(tx, row.project_id), row.id);
      if (latest?.status !== 'open') throw bad('alreadyDecided');
      if (!ctx.ai().available) throw bad('deputyOff');
      if (!(await latestRun(tx, row.project_id, true))) throw bad('noReading');
      await queueDecisionJob(tx, ctx.orgId, 'check_request', latest.id, input.language);
      return { ok: true as const };
    }),
  ),

  /**
   * "Decide again", once the client answered a request that waited for them: a new decision with the
   * three options replaces the first (docs/living-plans.md section 8.2).
   */
  decideAgain: orgProcedure.input(z.object({ id: z.uuid(), language })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadChange(tx, input.id);
      await requireManager(tx, row.project_id);
      const { latest } = chainOf(await readDecisions(tx, row.project_id), row.id);
      if (!latest || latest.status !== 'decided' || latest.chosen_option !== 'ask_client') throw bad('notWaiting');
      const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
      const created = (
        await tx.execute<{ id: string }>(
          sql`insert into decision (id, org_id, project_id, kind, question, change_request_id, replaces_id, decide_by, options, raised_on, created_by)
              values (app.uuidv7(), ${ctx.orgId}, ${row.project_id}, 'request', ${latest.question}, ${row.id}, ${latest.id},
                      ${row.assess_by && row.assess_by >= today ? row.assess_by : null}, ${JSON.stringify(requestOptions(input.language))}::jsonb, ${today}, app.user_id())
              returning id`,
        )
      ).rows[0]!;
      return { decisionId: created.id };
    }),
  ),

  /** Composes the change request again for a request treated as a change whose document was cancelled. */
  composeDocument: orgProcedure.input(z.object({ id: z.uuid(), language })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustReadChange(tx, input.id);
      await requireManager(tx, row.project_id);
      const { latest } = chainOf(await readDecisions(tx, row.project_id), row.id);
      if (!latest || latest.status !== 'decided' || latest.chosen_option !== 'change' || !latest.reason) throw bad('notAChange');
      const live = (await readChangeDocs(tx, { projectId: row.project_id })).find((d) => d.change_request_id === row.id && d.status !== 'cancelled');
      if (live) return { id: live.id };
      return composeChangeDocument(tx, { orgId: ctx.orgId }, row, { ...latest, reason: latest.reason }, input.language, await peopleOf(tx, row.project_id));
    }),
  ),

  /** The project manager or co-manager completes a draft change request: the change, and its effect on scope, dates and fee. */
  editDocument: orgProcedure
    .input(rowInput.extend({ change: z.string().trim().max(4000), effects: z.object({ scope: z.string().trim().max(2000), dates: z.string().trim().max(2000), fee: z.string().trim().max(2000) }) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const doc = await mustReadDoc(tx, input.id);
        await requireManager(tx, doc.project_id);
        if (doc.status !== 'draft') throw bad('notDraft');
        const content = { ...doc.content, change: input.change, effects: input.effects };
        const rows = (
          await tx.execute<{ version: number }>(
            sql`update outgoing set content = ${JSON.stringify(content)}::jsonb, updated_at = now(), version = version + 1
                where id = ${doc.id} and version = ${input.version} and status = 'draft' returning version`,
          )
        ).rows;
        return { version: await expectUpdated(tx, rows, 'outgoing', doc.id) };
      }),
    ),

  /** The project manager approves the change request once the change and its three effects are written; the approval keeps its fingerprint. */
  approve: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const doc = await mustReadDoc(tx, input.id);
      await requireProjectManager(tx, doc.project_id);
      if (doc.status !== 'draft') throw bad('notDraft');
      if (changeRequestGaps(doc.content).length > 0) throw bad('changeIncomplete');
      return { version: (await tx.execute<{ v: number }>(sql`select app.approve_outgoing(${doc.id}, ${input.version}) as v`)).rows[0]!.v };
    }),
  ),

  reopen: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const doc = await mustReadDoc(tx, input.id);
      await requireProjectManager(tx, doc.project_id);
      return { version: (await tx.execute<{ v: number }>(sql`select app.reopen_outgoing(${doc.id}, ${input.version}) as v`)).rows[0]!.v };
    }),
  ),

  cancel: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const doc = await mustReadDoc(tx, input.id);
      await requireProjectManager(tx, doc.project_id);
      return { version: (await tx.execute<{ v: number }>(sql`select app.cancel_outgoing(${doc.id}, ${input.version}) as v`)).rows[0]!.v };
    }),
  ),

  /** The project manager sent it from their own mail: the date, and who besides the client may read it in the app. */
  markSent: orgProcedure.input(rowInput.extend({ sentOn: isoDate, share: z.array(z.enum(SHARE_ROLES)).max(3) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const doc = await mustReadDoc(tx, input.id);
      await requireProjectManager(tx, doc.project_id);
      requireApprovalMatches(doc);
      const today = await todayOf(tx, doc.project_id, ctx.config.ALMODEER_TODAY);
      if (input.sentOn > today) throw bad('dateInFuture');
      const approved = approvalDay(doc, today);
      if (approved !== null && input.sentOn < approved) throw bad('beforeApproval');
      const version = (
        await tx.execute<{ v: number }>(
          sql`select app.mark_outgoing_sent(${doc.id}, ${input.version}, ${input.sentOn}::date, ${sql.param([...new Set(input.share)])}::project_role[], null::date, null::date) as v`,
        )
      ).rows[0]!.v;
      return { version };
    }),
  ),

  /** Signed, declined or withdrawn, on a day no earlier than it was sent. Recorded once. */
  outcome: orgProcedure.input(rowInput.extend({ outcome: z.enum(['signed', 'declined', 'withdrawn']), on: isoDate })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const doc = await mustReadDoc(tx, input.id);
      await requireProjectManager(tx, doc.project_id);
      if (!OUTCOMES_BY_KIND.change_request.includes(input.outcome)) throw bad('invalid');
      if (input.on > (await todayOf(tx, doc.project_id, ctx.config.ALMODEER_TODAY))) throw bad('dateInFuture');
      if (doc.sent_on !== null && input.on < doc.sent_on) throw bad('beforeSent');
      const version = (await tx.execute<{ v: number }>(sql`select app.set_outgoing_outcome(${doc.id}, ${input.version}, ${input.outcome}::outgoing_outcome, ${input.on}::date) as v`)).rows[0]!.v;
      // A change request signed drafts a lesson for the managers (docs/knowledge-and-archive.md section 13.3).
      if (input.outcome === 'signed') {
        const today = await todayOf(tx, doc.project_id, ctx.config.ALMODEER_TODAY);
        await draftMomentLessons(tx, { orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY }, doc.project_id, today, { moment: 'change_request', id: doc.id });
      }
      return { version };
    }),
  ),

  /** A five-minute link to the change request in Word or PDF while the approval matches. */
  documentLink: orgProcedure.input(z.object({ id: z.uuid(), format: z.enum(EXPORT_FORMATS), language })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const doc = await mustReadDoc(tx, input.id);
      await requireManager(tx, doc.project_id);
      requireApprovalMatches(doc);
      return { url: signLink(ctx.config.FILE_SIGNING_SECRET, 'outgoing', { id: doc.id, format: input.format, language: input.language, userId: ctx.userId, orgId: ctx.orgId }) };
    }),
  ),

  /** The change request as plain text, for the project manager's own email, while the approval matches. */
  documentText: orgProcedure.input(z.object({ id: z.uuid(), language })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const doc = await mustReadDoc(tx, input.id);
      await requireManager(tx, doc.project_id);
      requireApprovalMatches(doc);
      const today = await todayOf(tx, doc.project_id, ctx.config.ALMODEER_TODAY);
      return { text: outgoingText(layoutChangeRequest(await docSource(tx, doc, today), input.language)) };
    }),
  ),

  /** A five-minute link to the change log in Excel, Word or PDF. The managers only. */
  exportLink: orgProcedure.input(projectInput.extend({ format: z.enum(REGISTER_FORMATS), language })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      return { url: signRegisterLink(ctx.config.FILE_SIGNING_SECRET, { projectId: input.projectId, register: 'changes', format: input.format, language: input.language, userId: ctx.userId, orgId: ctx.orgId }) };
    }),
  ),
});

