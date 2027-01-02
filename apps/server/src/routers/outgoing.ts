/**
 * Documents that leave the project (docs/living-plans.md 7): payment requests in gate 3a. The
 * manager and co-manager edit drafts and compose them again; only the project manager approves,
 * reopens, cancels, marks sent and records what followed. Copy, export and "Mark as sent" need the
 * latest approval to match the document exactly, and approving and marking sent need every fact the
 * document rests on to be as it was. The product sends nothing: the project manager does.
 */
import { ChangeRequestContent, isIsoDate, OUTCOMES_BY_KIND, OUTGOING_OUTCOMES, outgoingFactLinks, paidOnSignature, paymentDue, resolveFactLink, type OutgoingContent, type OutgoingOutcome, type OutgoingStatus } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager, requireProjectManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { EXPORT_FORMATS, signLink } from '../exports/links';
import { headOf, layoutOutgoing, outgoingText } from '../living/export';
import { currentFacts, factById, linkFrom, projectCalendar, todayOf, type LiveFact } from '../living/load';
import { approvalDay, approvalMatches, readOutgoing, readShared, sharedSource, sourceFor, type OutgoingRow } from '../living/outgoing';
import { composeFromAcceptance, composeFromEvent, instalmentClaim, methodChoiceFor, recompose, requestTitle, unrequested } from '../living/payments';
import { refreshLinks } from '../living/prepare';
import { agreementDaysOf } from '../reading/agreement';
import { changeApprovalMatches, layoutChangeRequest, readChangeDocs } from '../decisions/changes';
import { layoutWordRequest, readWordRequest, type WordRequestContent } from '../foresight/wordRequestExport';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const rowInput = z.object({ id: z.uuid(), version: z.number().int() });
const languageInput = z.enum(['en', 'ar']);
const methodInput = z.enum(['percentage', 'amount']);
/** What is read as a document of its own. A report and a closure pack have pages of theirs. */
const PAPERS: readonly string[] = ['payment_request', 'change_request', 'word_request'];
/** Who besides the client may read a sent document in the app, ticked by the project manager. */
const SHARE_ROLES = ['team', 'sponsor', 'observer'] as const;

async function mustRead(tx: Tx, id: string): Promise<OutgoingRow> {
  // Only the managers read the row itself (RLS); to anyone else it does not exist.
  const row = await readOutgoing(tx, id);
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}


async function isProjectManager(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${projectId}) as ok`)).rows[0]?.ok ?? false;
}

/** Each fact the document rests on, with whether it still says what it said, and which part of the document rests on it. */
function sourceStates(row: OutgoingRow, facts: readonly LiveFact[]) {
  const { basis, due } = row.content;
  return outgoingFactLinks(row.content, linkFrom(row, 'deemed')).map((link) => ({
    fact: link,
    state: resolveFactLink(link, facts).state,
    under: link.id === basis.instalment.id ? ('basis' as const) : link.id === due.term.id ? ('due' as const) : ('milestone' as const),
  }));
}

/** What the plan calls the milestone of a draft, where the draft gives another name: the milestone was renamed since. */
function renamedTo(row: OutgoingRow): string | null {
  const now = row.milestone_now?.slice(0, 300);
  return row.status === 'draft' && row.content.milestone && now && now !== row.content.milestone.label ? now : null;
}

/** Its line in Documents once it is composed again: its name follows the plan's and the contract's, and a name somebody typed stays. */
const titleOver = (row: OutgoingRow, again: OutgoingContent): string => (row.title === requestTitle(row.language, row.content) ? requestTitle(row.language, again) : row.title);

async function requireSourcesHold(tx: Tx, row: OutgoingRow): Promise<void> {
  if (sourceStates(row, await currentFacts(tx, row.project_id)).some((s) => s.state !== 'current')) throw bad('evidenceChanged');
}

/** Copy, export and "Mark as sent" need the latest approval to be of exactly this content. */
function requireApprovalMatches(row: OutgoingRow): void {
  if (approvalMatches(row)) return;
  throw bad(row.status === 'approved' || row.status === 'sent' ? 'approvalStale' : 'notApproved');
}

/** What the person may do with the document now. */
function actionsFor(row: OutgoingRow, pm: boolean) {
  const draft = row.status === 'draft';
  const matches = approvalMatches(row);
  return {
    edit: draft,
    composeAgain: draft,
    approve: pm && draft,
    reopen: pm && row.status === 'approved',
    cancel: pm && (draft || row.status === 'approved'),
    markSent: pm && row.status === 'approved' && matches,
    invoiceReceived: pm && row.status === 'sent' && row.invoice_received_on === null,
    outcome: pm && row.status === 'sent' && row.outcome === null,
    /** The days recorded since, which whoever records them may correct. */
    correct: { invoice: pm && row.status === 'sent' && row.invoice_received_on !== null, paid: pm && row.outcome === 'paid' },
    export: matches,
  };
}


/**
 * What stands in the place of a cancelled payment request: another one for the same instalment, or what a new one would be made
 * from, which only the project manager asks for. Null for any other document.
 */
async function insteadOf(tx: Tx, row: OutgoingRow, facts: readonly LiveFact[], isManager: boolean) {
  if (row.kind !== 'payment_request' || row.status !== 'cancelled') return null;
  const trigger = linkFrom(row, 'trigger')!;
  const { fact } = resolveFactLink(trigger, facts);
  const request = (
    await tx.execute<{ id: string; sequence: number }>(
      sql`select id, sequence from outgoing where project_id = ${row.project_id} and kind = 'payment_request' and status <> 'cancelled'
            and (acceptance_id = ${row.acceptance_id}::uuid or trigger_fact_key = ${trigger.key}) order by sequence desc limit 1`,
    )
  ).rows[0];
  if (request) return { request, delivery: null, event: null };
  const delivery = row.acceptance_id ? await unrequested(tx, row.acceptance_id, facts, isManager) : null;
  const byDay = !row.acceptance_id && row.trigger_on !== null && fact && !(await instalmentClaim(tx, row.project_id, fact.link, null));
  return { request: null, delivery, event: byDay && fact.item.kind === 'payment_term' ? { factId: fact.id, trigger: fact.item.fields.trigger, on: row.trigger_on!, note: row.trigger_note ?? '', signed: paidOnSignature(fact.item.fields.trigger) ? await agreementDaysOf(tx, row.project_id) : null } : null };
}

/** The due date, computed from the invoice receipt, the payment period and the project's calendar. */
async function dueFrom(tx: Tx, row: OutgoingRow, receivedOn: string) {
  return paymentDue(receivedOn, row.content.due.days, row.content.due.unit, await projectCalendar(tx, row.project_id));
}

export const outgoingRouter = router({
  /**
   * The managers' list of every document, or for everyone else the sent documents shared with them
   * ("Sent" in Documents).
   */
  list: orgProcedure.input(z.object({ projectId: z.uuid(), view: z.enum(['outgoing', 'sent']) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      // A due date on a day the project does not work is flagged in the list, never moved.
      const calendar = await projectCalendar(tx, input.projectId);
      const nonWorking = (dueOn: string | null) => dueOn !== null && !calendar.isWorkday(dueOn);
      if (input.view === 'sent') {
        return (await readShared(tx, input.projectId)).map((r) => ({
          id: r.id,
          kind: r.kind as 'payment_request' | 'change_request' | 'report' | 'closure_pack',
          // A change request opens its request's page for the managers; everyone else opens the document.
          changeRequestId: null as string | null,
          sequence: r.sequence,
          title: r.title,
          status: 'sent' as OutgoingStatus,
          amount: r.kind === 'payment_request' ? { minor: r.content.amountMinor, digits: r.content.basis.digits, currency: r.content.basis.currency } : null,
          sentOn: r.sent_on as string | null,
          invoiceReceivedOn: r.invoice_received_on,
          dueOn: r.due_on,
          dueNonWorking: nonWorking(r.due_on),
          outcome: r.outcome,
          outcomeOn: r.outcome_on,
          approvalMatches: true,
          version: null as number | null,
        }));
      }
      await requireManager(tx, input.projectId);
      const ids = (
        await tx.execute<{ id: string }>(
          sql`select id from outgoing where project_id = ${input.projectId} and kind = 'payment_request' order by sequence desc`,
        )
      ).rows;
      const rows = await Promise.all(ids.map((r) => mustRead(tx, r.id)));
      const changes = await readChangeDocs(tx, { projectId: input.projectId });
      // Reports are outgoing documents too (step 3c): listed here, and kept in Report → Reports.
      const reports = (
        await tx.execute<{ id: string; sequence: number; title: string; status: OutgoingStatus; sent_on: string | null; matches: boolean; version: number }>(
          sql`select o.id, o.sequence, o.title, o.status, o.sent_on::text, o.version,
                     coalesce((select ap.content_hash from outgoing_approval ap where ap.outgoing_id = o.id order by ap.approved_at desc, ap.id desc limit 1) = o.content_hash, false) as matches
              from outgoing o where o.project_id = ${input.projectId} and o.kind = 'report' order by o.sequence desc`,
        )
      ).rows;
      const packs = (
        await tx.execute<{ id: string; sequence: number; title: string; status: OutgoingStatus; sent_on: string | null; outcome: OutgoingOutcome | null; outcome_on: string | null; matches: boolean; version: number }>(
          sql`select o.id, o.sequence, o.title, o.status, o.sent_on::text, o.outcome, o.outcome_on::text, o.version,
                     coalesce((select ap.content_hash from outgoing_approval ap where ap.outgoing_id = o.id order by ap.approved_at desc, ap.id desc limit 1) = o.content_hash, false) as matches
              from outgoing o where o.project_id = ${input.projectId} and o.kind::text = 'closure_pack' order by o.created_at desc`,
        )
      ).rows;
      return [
        ...rows.map((r) => ({
          id: r.id,
          kind: r.kind as 'payment_request' | 'change_request' | 'report' | 'closure_pack',
          changeRequestId: null as string | null,
          sequence: r.sequence,
          title: r.title,
          status: r.status,
          amount: { minor: r.content.amountMinor, digits: r.content.basis.digits, currency: r.content.basis.currency } as { minor: string; digits: number; currency: string } | null,
          sentOn: r.sent_on,
          invoiceReceivedOn: r.invoice_received_on,
          dueOn: r.due_on,
          dueNonWorking: nonWorking(r.due_on),
          outcome: r.outcome,
          outcomeOn: r.outcome_on,
          approvalMatches: approvalMatches(r),
          version: r.version as number | null,
        })),
        ...changes.map((r) => ({
          id: r.id,
          kind: 'change_request' as const,
          changeRequestId: r.change_request_id as string | null,
          sequence: r.sequence,
          title: r.title,
          status: r.status,
          amount: null,
          sentOn: r.sent_on,
          invoiceReceivedOn: null as string | null,
          dueOn: null as string | null,
          dueNonWorking: false,
          outcome: r.outcome,
          outcomeOn: r.outcome_on,
          approvalMatches: changeApprovalMatches(r),
          version: r.version as number | null,
        })),
        ...reports.map((r) => ({
          id: r.id,
          kind: 'report' as const,
          changeRequestId: null as string | null,
          sequence: r.sequence,
          title: r.title,
          status: r.status,
          amount: null,
          sentOn: r.sent_on,
          invoiceReceivedOn: null as string | null,
          dueOn: null as string | null,
          dueNonWorking: false,
          outcome: null,
          outcomeOn: null as string | null,
          approvalMatches: r.matches,
          version: r.version as number | null,
        })),
        // Closure packs are outgoing documents too (docs/closure-and-portfolio.md section 4.7): listed here, and kept on Report → Stages.
        ...packs.map((r) => ({
          id: r.id,
          kind: 'closure_pack' as const,
          changeRequestId: null as string | null,
          sequence: r.sequence,
          title: r.title,
          status: r.status,
          amount: null,
          sentOn: r.sent_on,
          invoiceReceivedOn: null as string | null,
          dueOn: null as string | null,
          dueNonWorking: false,
          outcome: r.outcome,
          outcomeOn: r.outcome_on,
          approvalMatches: r.matches,
          version: r.version as number | null,
        })),
      ];
    }),
  ),

  /**
   * One document laid out as it will be exported. The managers get its quotes, the state of each fact
   * it rests on, what they may do, and the dates the forms are bounded by: no date after today, a sent
   * date no earlier than the approval, and a payment no earlier than the day it was sent. Everyone else
   * gets a sent document shared with them, with each quote as its clause number only. A request for word
   * is approved and marked sent from Not heard yet, so here the managers read it as its reader does.
   */
  get: orgProcedure.input(z.object({ projectId: z.uuid(), id: z.uuid(), language: languageInput.optional() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const manages = (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${input.projectId}) as ok`)).rows[0]?.ok ?? false;
      if (!manages) {
        const shared = (await readShared(tx, input.projectId, input.id))[0];
        if (!shared || !PAPERS.includes(shared.kind)) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        const language = input.language ?? shared.language;
        const source = await sharedSource(tx, input.projectId, shared);
        let doc;
        if (shared.kind === 'change_request') {
          // A change request shared with the reader: each quote as its clause number, and who sent the full text.
          doc = layoutChangeRequest(
            { ...source, outcome: shared.outcome, outcomeOn: shared.outcome_on, content: ChangeRequestContent.parse(shared.content) },
            language,
          );
        } else if (shared.kind === 'word_request') {
          doc = layoutWordRequest(
            {
              status: 'sent',
              content: shared.content as unknown as WordRequestContent,
              sent_on: shared.sent_on,
              approved_by: null,
              approved_on: null,
              project: source.project.name,
              code: source.project.code,
              organisation: source.organisation,
            },
            language,
          );
        } else {
          doc = layoutOutgoing(source, language);
        }
        return {
          view: 'shared' as const,
          id: shared.id,
          kind: shared.kind,
          sequence: shared.sequence,
          status: 'sent' as OutgoingStatus,
          title: shared.title,
          language: shared.language,
          head: headOf(source, doc),
          doc,
          sources: [],
          actions: null,
          version: null,
          today: await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY),
          approvedOn: null as string | null,
          sentOn: shared.sent_on as string | null,
          /** What came of it, as the list of what was sent says it. */
          outcome: shared.outcome,
          outcomeOn: shared.outcome_on,
        };
      }
      const word = await readWordRequest(tx, input.id, ctx.config.ALMODEER_TODAY);
      if (word?.project_id === input.projectId) {
        const doc = layoutWordRequest(word, input.language ?? word.language);
        return {
          view: 'shared' as const,
          id: word.id,
          kind: 'word_request' as const,
          sequence: word.sequence,
          status: word.status as OutgoingStatus,
          title: word.title,
          language: word.language,
          head: headOf({ organisation: word.organisation, client: word.content.party.name, project: { name: word.project, code: word.code } }, doc),
          doc,
          sources: [],
          actions: null,
          version: null,
          today: await todayOf(tx, word.project_id, ctx.config.ALMODEER_TODAY),
          approvedOn: word.approved_on,
          sentOn: word.sent_on,
          outcome: null,
          outcomeOn: null,
        };
      }
      const row = await mustRead(tx, input.id);
      if (row.project_id !== input.projectId) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const facts = await currentFacts(tx, row.project_id);
      const now = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
      const source = await sourceFor(tx, row, now);
      const doc = layoutOutgoing(source, input.language ?? row.language);
      const isManager = await isProjectManager(tx, row.project_id);
      return {
        view: 'manager' as const,
        id: row.id,
        kind: row.kind,
        sequence: row.sequence,
        status: row.status,
        title: row.title,
        language: row.language,
        head: headOf(source, doc),
        doc,
        sources: sourceStates(row, facts),
        renamed: renamedTo(row),
        method: row.content.basis.method,
        // A percentage and an amount that disagree: both figures, and the project manager's choice if they made one.
        methodChoice: row.status === 'draft' ? await methodChoiceFor(tx, row, facts) : null,
        note: row.content.note,
        /** What the project manager wrote of the day that released it. The client never reads it, and neither does anyone else it is given to. */
        kept: row.trigger_note,
        /** The payment period, for a page that says what the due date waits for. */
        due: { days: row.content.due.days, unit: row.content.due.unit },
        actions: actionsFor(row, isManager),
        instead: await insteadOf(tx, row, facts, isManager),
        version: row.version,
        today: now,
        approvedOn: row.status === 'approved' || row.status === 'sent' ? approvalDay(row, now) : null,
        sentOn: row.sent_on,
        /** The roles that were given it to read here, besides the managers and the client. */
        readers: row.shared_with_roles as (typeof SHARE_ROLES)[number][],
        // What followed the sending, so the page shows its whole status from one answer.
        invoiceReceivedOn: row.invoice_received_on,
        dueOn: row.due_on,
        dueNonWorking: source.dueNonWorking,
        outcome: row.outcome,
        outcomeOn: row.outcome_on,
      };
    }),
  ),

  /** Changes a draft: its title, its note, or for the project manager's choice, a percentage or an amount. */
  edit: orgProcedure
    .input(
      rowInput.extend({
        patch: z.object({ title: z.string().trim().min(1).max(300).optional(), note: z.string().trim().max(2000).optional(), method: methodInput.optional() }),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustRead(tx, input.id);
        await requireManager(tx, row.project_id);
        if (row.status !== 'draft') throw bad('notDraft');
        // A term whose percentage and amount disagree: which one the request uses is the project manager's choice.
        if (input.patch.method) await requireProjectManager(tx, row.project_id);
        let content = { ...row.content, note: input.patch.note ?? row.content.note };
        let trigger = linkFrom(row, 'trigger')!;
        let title = input.patch.title ?? row.title;
        // Composed even when it names the method the draft already uses: that method may be one code worked out.
        if (input.patch.method) {
          const again = await recompose(tx, row, await currentFacts(tx, row.project_id), { method: input.patch.method, note: content.note });
          if (!again.ok) return { ok: false as const, problem: again.problem };
          content = again.content;
          trigger = again.trigger;
          title = input.patch.title ?? titleOver(row, content);
        }
        const rows = (
          await tx.execute<{ version: number }>(sql`
            update outgoing set title = ${title}, content = ${JSON.stringify(content)}::jsonb,
              trigger_fact_id = ${trigger.id}, trigger_fact_key = ${trigger.key}, trigger_fact_hash = ${trigger.hash}, trigger_fact_label = ${trigger.label},
              method_choice = coalesce(${input.patch.method ?? null}, method_choice), updated_at = now(), version = version + 1
            where id = ${row.id} and version = ${input.version} and status = 'draft' returning version`)
        ).rows;
        return { ok: true as const, version: await expectUpdated(tx, rows, 'outgoing', row.id) };
      }),
    ),

  /** Composes a draft again from the contract as it stands now, keeping its note and the project manager's choice of method. */
  composeAgain: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustRead(tx, input.id);
      await requireManager(tx, row.project_id);
      if (row.status !== 'draft') throw bad('notDraft');
      const again = await recompose(tx, row, await currentFacts(tx, row.project_id), {});
      if (!again.ok) return { ok: false as const, problem: again.problem };
      const rows = (
        await tx.execute<{ version: number }>(sql`
          update outgoing set title = ${titleOver(row, again.content)}, content = ${JSON.stringify(again.content)}::jsonb, trigger_fact_id = ${again.trigger.id},
            trigger_fact_key = ${again.trigger.key}, trigger_fact_hash = ${again.trigger.hash}, trigger_fact_label = ${again.trigger.label},
            updated_at = now(), version = version + 1
          where id = ${row.id} and version = ${input.version} and status = 'draft' returning version`)
      ).rows;
      return { ok: true as const, version: await expectUpdated(tx, rows, 'outgoing', row.id) };
    }),
  ),

  /**
   * The project manager approves. Every fact the document rests on must still say what it said; the
   * database then checks the amount and what happened again, and keeps the approval's fingerprint.
   */
  approve: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const before = await mustRead(tx, input.id);
      await requireProjectManager(tx, before.project_id);
      if (before.status !== 'draft') throw bad('notDraft');
      // A new reading gives the same facts new ids: the draft follows them first, so the database's checks by id find them.
      await refreshLinks(tx, before.project_id, await currentFacts(tx, before.project_id));
      await requireSourcesHold(tx, await mustRead(tx, input.id));
      const version = (await tx.execute<{ v: number }>(sql`select app.approve_outgoing(${input.id}, ${input.version}) as v`)).rows[0]!.v;
      return { version };
    }),
  ),

  /** Back to a draft, to be changed and approved again. The project manager only. */
  reopen: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustRead(tx, input.id);
      await requireProjectManager(tx, row.project_id);
      const version = (await tx.execute<{ v: number }>(sql`select app.reopen_outgoing(${row.id}, ${input.version}) as v`)).rows[0]!.v;
      // One approved while a request still held what the project manager wrote of its day lets go of it now.
      await tx.execute(sql`update outgoing set content = content #- '{event,note}' where id = ${row.id} and content->'event' ? 'note'`);
      return { version };
    }),
  ),

  cancel: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustRead(tx, input.id);
      await requireProjectManager(tx, row.project_id);
      return { version: (await tx.execute<{ v: number }>(sql`select app.cancel_outgoing(${row.id}, ${input.version}) as v`)).rows[0]!.v };
    }),
  ),

  /**
   * The project manager sent it from their own mail: the date, who may read it in the app, and the
   * invoice receipt when it is known, from which code computes the due date.
   */
  markSent: orgProcedure
    .input(rowInput.extend({ sentOn: isoDate, share: z.array(z.enum(SHARE_ROLES)).max(3), invoiceReceivedOn: isoDate.nullable().optional() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustRead(tx, input.id);
        await requireProjectManager(tx, row.project_id);
        requireApprovalMatches(row);
        const now = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
        const received = input.invoiceReceivedOn ?? null;
        // Sent no later than today, and not before it was approved: nothing leaves before the project manager approves it.
        if (input.sentOn > now || (received !== null && received > now)) throw bad('dateInFuture');
        const approved = approvalDay(row, now);
        if (approved !== null && input.sentOn < approved) throw bad('beforeApproval');
        await requireSourcesHold(tx, row);
        const due = received ? await dueFrom(tx, row, received) : null;
        const version = (
          await tx.execute<{ v: number }>(
            sql`select app.mark_outgoing_sent(${row.id}, ${input.version}, ${input.sentOn}::date, ${sql.param([...new Set(input.share)])}::project_role[],
                                              ${received}::date, ${due?.on ?? null}::date) as v`,
          )
        ).rows[0]!.v;
        return { version, dueOn: due?.on ?? null, dueNonWorking: due?.nonWorking ?? false };
      }),
    ),

  /** The client received the invoice: code computes the due date from it. Recorded once; `correctDay` gives another day. */
  invoiceReceived: orgProcedure.input(rowInput.extend({ on: isoDate })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustRead(tx, input.id);
      await requireProjectManager(tx, row.project_id);
      if (input.on > (await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY))) throw bad('dateInFuture');
      const due = await dueFrom(tx, row, input.on);
      const version = (
        await tx.execute<{ v: number }>(sql`select app.set_invoice_received(${row.id}, ${input.version}, ${input.on}::date, ${due.on}::date) as v`)
      ).rows[0]!.v;
      return { version, dueOn: due.on, dueNonWorking: due.nonWorking };
    }),
  ),

  /** Paid on a date (a change request's outcomes come with gate 3b). Recorded once; `correctDay` gives another day. */
  outcome: orgProcedure.input(rowInput.extend({ outcome: z.enum(OUTGOING_OUTCOMES), on: isoDate })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustRead(tx, input.id);
      await requireProjectManager(tx, row.project_id);
      if (!OUTCOMES_BY_KIND[row.kind].includes(input.outcome)) throw bad('invalid');
      if (input.on > (await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY))) throw bad('dateInFuture');
      if (row.sent_on !== null && input.on < row.sent_on) throw bad('beforeSent');
      const version = (
        await tx.execute<{ v: number }>(sql`select app.set_outgoing_outcome(${row.id}, ${input.version}, ${input.outcome}::outgoing_outcome, ${input.on}::date) as v`)
      ).rows[0]!.v;
      return { version };
    }),
  ),

  /**
   * Another day for the invoice or for the payment, or none where nothing had come after all. The request stays sent, and the
   * audit log keeps both days. What was given since (a report, a closure pack) keeps what it said.
   */
  correctDay: orgProcedure.input(rowInput.extend({ which: z.enum(['invoice', 'paid']), on: isoDate.nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustRead(tx, input.id);
      await requireProjectManager(tx, row.project_id);
      if (input.on && input.on > (await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY))) throw bad('dateInFuture');
      if (input.on && input.which === 'paid' && row.sent_on !== null && input.on < row.sent_on) throw bad('beforeSent');
      const due = input.on && input.which === 'invoice' ? await dueFrom(tx, row, input.on) : null;
      const version = (
        await tx.execute<{ v: number }>(sql`select app.correct_payment_day(${row.id}, ${input.version}, ${input.which}, ${input.on}::date, ${due?.on ?? null}::date) as v`)
      ).rows[0]!.v;
      return { version, dueOn: due?.on ?? null };
    }),
  ),

  /**
   * A five-minute download link in Word or PDF, in English or Arabic, while the approval matches. A
   * mutation, like plans.export: signing a link grants access, so it is never a cacheable read.
   */
  exportLink: orgProcedure.input(z.object({ id: z.uuid(), format: z.enum(EXPORT_FORMATS), language: languageInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustRead(tx, input.id);
      await requireManager(tx, row.project_id);
      requireApprovalMatches(row);
      return {
        url: signLink(ctx.config.FILE_SIGNING_SECRET, 'outgoing', { id: row.id, format: input.format, language: input.language, userId: ctx.userId, orgId: ctx.orgId }),
      };
    }),
  ),

  /**
   * The document as plain text, for the project manager to paste into their own email, while the
   * approval matches. A mutation, so the text with its quotes travels in a POST response that no
   * browser or proxy caches, and is never fetched ahead by a page that has not asked for it.
   */
  text: orgProcedure.input(z.object({ id: z.uuid(), language: languageInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = await mustRead(tx, input.id);
      await requireManager(tx, row.project_id);
      requireApprovalMatches(row);
      const now = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
      return { text: outgoingText(layoutOutgoing(await sourceFor(tx, row, now), input.language)) };
    }),
  ),
});

export const paymentsRouter = router({
  /**
   * The payment request for an instalment no acceptance releases: the project manager enters the day
   * the event happened, with a note saying what happened (docs/living-plans.md 6.3). An instalment a
   * delivery releases, or a live request already claims, is refused.
   */
  fromEvent: orgProcedure
    .input(z.object({ projectId: z.uuid(), payFactId: z.uuid(), on: isoDate, note: z.string().trim().min(1).max(500), method: methodInput.optional(), signedAtStart: z.boolean().default(false) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireProjectManager(tx, input.projectId);
        if (input.on > (await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY))) throw bad('dateInFuture');
        const facts = await currentFacts(tx, input.projectId);
        const instalment = factById(facts, input.payFactId, ['payment_term']);
        if (await instalmentClaim(tx, input.projectId, instalment.link, null)) throw new TRPCError({ code: 'CONFLICT', message: 'instalmentClaimed' });
        // The day the work starts isn't the day the agreement was signed: the contract's own day stands, and where it gives none a person says that the two are one.
        if (instalment.item.kind === 'payment_term' && paidOnSignature(instalment.item.fields.trigger)) {
          const { made, starts } = await agreementDaysOf(tx, input.projectId);
          if (starts?.on === input.on && made?.on !== input.on && (made || !input.signedAtStart)) throw bad('dayItStarts');
        }
        return composeFromEvent(tx, input.projectId, instalment, { on: input.on, note: input.note }, facts, input.method);
      }),
    ),

  /**
   * The payment request for an accepted delivery that has none: one that could not be composed at once,
   * because "About the contract" wasn't confirmed yet or the project manager has to choose a percentage
   * or an amount, or one in the place of a request that the project manager cancelled.
   */
  fromAcceptance: orgProcedure.input(z.object({ acceptanceId: z.uuid(), method: methodInput.optional() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const a = (await tx.execute<{ project_id: string }>(sql`select project_id from acceptance where id = ${input.acceptanceId}`)).rows[0];
      if (!a) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, a.project_id);
      if (input.method) await requireProjectManager(tx, a.project_id);
      const byHand = await isProjectManager(tx, a.project_id);
      const facts = await currentFacts(tx, a.project_id);
      await refreshLinks(tx, a.project_id, facts);
      return composeFromAcceptance(tx, input.acceptanceId, facts, { method: input.method, byHand });
    }),
  ),
});
