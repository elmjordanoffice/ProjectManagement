/**
 * What the Contract page says of the contract beside its dates (docs/ui/pages/roles.md section 17): the shares
 * of the fee with the milestone that releases each, what a delay costs, what would date each promise nobody
 * has dated, and the files the contract names that nobody holds. Worked out by code from the confirmed facts,
 * each time it is read; nothing here is stored. The managers' only, as the calendar is.
 */
import { missingFiles, paidOnSignature, percentOf, releasingMilestone, undatedBy, type ItemFields, type UndatedBy } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { z } from 'zod';
import { requireManager } from '../access';
import { clauseOf, loadDue, type LiveFact } from '../living/load';
import { unrequested } from '../living/payments';
import { agreementDaysOf } from '../reading/agreement';
import { orgProcedure, router } from '../trpc';
import { isPaymentPeriod, preview, proposalFor } from './dates';

const projectInput = z.object({ projectId: z.uuid() });

const fieldsOf = <K extends 'payment_term' | 'penalty' | 'obligation' | 'deliverable'>(f: LiveFact): ItemFields<K> => f.item.fields as ItemFields<K>;

/** When the contract says a promise is due, in its own words, as one line. */
function saidWhen(f: LiveFact): string | null {
  const said = f.kind === 'obligation' ? [fieldsOf<'obligation'>(f).recurrence, fieldsOf<'obligation'>(f).dueRule] : [fieldsOf<'deliverable'>(f).dueRule];
  return said.find((s) => s?.trim())?.trim() ?? null;
}

async function missing(tx: Tx, projectId: string) {
  const documents = (
    await tx.execute<{ title: string; file_name: string | null }>(sql`select title, file_name from source_document where project_id = ${projectId}`)
  ).rows;
  const passages = (
    await tx.execute<{ id: string; document_id: string; clause: string | null; text: string; language: 'en' | 'ar' }>(
      sql`select p.id, p.document_id, p.clause_ref as clause, p.text, d.language from passage p join source_document d on d.id = p.document_id
          where d.project_id = ${projectId} and d.kind in ('contract', 'annex') order by (d.kind = 'contract') desc, d.created_at, d.id, p.ordinal`,
    )
  ).rows.map((p) => ({ id: p.id, documentId: p.document_id, clause: p.clause, text: p.text, language: p.language }));
  return missingFiles(passages, documents.flatMap((d) => [d.title, d.file_name?.replace(/[-_]+/g, ' ') ?? '']));
}

export const contractPageRouter = router({
  view: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const due = await loadDue(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const milestones = due.snapshot.tasks.filter((t) => t.milestone);
      const setup = (
        await tx.execute<{ fee_minor: string | null; currency: string | null; minor_digits: number | null }>(
          sql`select fee_minor::text, currency, minor_digits from contract_setup where project_id = ${input.projectId}`,
        )
      ).rows[0];
      const fee = setup?.fee_minor && setup.currency && setup.minor_digits !== null ? { minor: BigInt(setup.fee_minor), currency: setup.currency, digits: setup.minor_digits } : null;

      // A delivery the managers recorded says itself which share it releases; before that, the contract's words do.
      const released = new Map(
        (await tx.execute<{ key: string; id: string; task_id: string }>(sql`select pay_fact_key as key, id, task_id from acceptance where project_id = ${input.projectId} and pay_fact_key is not null`)).rows.map((r) => [r.key, r]),
      );
      const requests = (
        await tx.execute<{ id: string; key: string; status: 'draft' | 'approved' | 'sent'; paid: boolean; event_on: string | null }>(
          sql`select id, trigger_fact_key as key, status, coalesce(outcome = 'paid', false) as paid, content->'event'->>'on' as event_on from outgoing
              where project_id = ${input.projectId} and kind = 'payment_request' and status <> 'cancelled' order by sequence`,
        )
      ).rows;
      const isProjectManager = (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${input.projectId}) as ok`)).rows[0]?.ok ?? false;
      const agreement = await agreementDaysOf(tx, input.projectId);
      const shares = [];
      for (const f of due.facts) {
        if (f.kind !== 'payment_term' || isPaymentPeriod(f)) continue;
        const { trigger, percentage, amount, currency } = fieldsOf<'payment_term'>(f);
        const delivery = released.get(f.key);
        const task = milestones.find((t) => t.id === delivery?.task_id) ?? releasingMilestone(trigger, milestones);
        const request = requests.find((r) => r.key === f.key);
        const signed = paidOnSignature(trigger) ? agreement : null;
        shares.push({
          id: f.id,
          trigger,
          clause: clauseOf(f),
          percentage,
          amount,
          currency,
          taskId: task?.id ?? null,
          // The day a manager gave the event when they asked for this share, and until then, of the signature, the day the contract says it was made: it has no milestone of its own.
          happenedOn: request?.event_on ?? signed?.made?.on ?? null,
          /** Of the share paid when the agreement is signed: the day its words say it was made, and the day they say it starts, which is another. */
          signed,
          request: request ? { id: request.id, status: request.status, paid: request.paid } : null,
          /** A recorded delivery releases it, so its request comes from there and from no day given by hand. */
          delivery: delivery ? { unrequested: await unrequested(tx, delivery.id, due.facts, isProjectManager) } : null,
        });
      }

      const penalties = due.facts
        .filter((f) => f.kind === 'penalty')
        .map((f) => {
          const p = fieldsOf<'penalty'>(f);
          const clauses = [...new Set(f.spans.flatMap((s) => (s.clause ? [s.clause] : [])))];
          const task = p.kind === 'delay' ? releasingMilestone(p.trigger, milestones) : null;
          const ofFee = fee !== null && /fee|price|contract (value|sum)|أتعاب|قيمة العقد/i.test(p.rateBase ?? '');
          const share = (percent: number | null) => (ofFee && percent !== null ? percentOf(fee.minor, percent).minor.toString() : null);
          return {
            id: f.id,
            ...p,
            language: f.language,
            rateClause: clauses[0] ?? null,
            capClause: p.capPercent !== null || p.capAmount !== null ? (clauses.at(-1) ?? null) : null,
            taskId: task?.id ?? null,
            /** The sums, once the fee is confirmed. */
            sums: ofFee ? { each: share(p.ratePercent), most: share(p.capPercent), currency: fee.currency, digits: fee.digits } : null,
          };
        });

      const undated = due.unplaced.flatMap((u) => {
        const f = due.facts.find((x) => x.id === u.fact.id);
        if (!f) return [];
        const { rule } = proposalFor(due, f);
        const read = preview(rule, due.ctx)[0] ?? null;
        const by: UndatedBy = undatedBy(rule, read);
        return [
          {
            id: f.id,
            label: f.link.label,
            owedBy: rule.owedBy ?? ('other' as const),
            clause: clauseOf(f),
            passageIds: f.spans.map((s) => s.passageId),
            language: f.language,
            by,
            on: by === 'words' ? read!.on : null,
            /** It waits for one of the two dates the contract gives. */
            twice: (read?.candidates?.length ?? 0) > 1,
            mode: rule.mode ?? null,
            event: rule.event ?? null,
            every: rule.every ?? null,
            offset: rule.offset ?? null,
            /** What it counts from, as the contract names it. */
            from: rule.anchor?.kind === 'fact' && rule.anchor.link.key !== f.key ? rule.anchor.link.label : null,
            said: saidWhen(f),
            /** The rule that takes the day its words give, for `dates.save`. */
            rule:
              by === 'words' && rule.anchor?.kind === 'fact' && rule.offset
                ? {
                    mode: 'once' as const,
                    label: f.link.label.slice(0, 200),
                    owedBy: rule.owedBy ?? ('other' as const),
                    source: 'fact' as const,
                    factId: f.id,
                    anchor: { kind: 'fact' as const, factId: rule.anchor.link.id },
                    offset: rule.offset,
                    every: null,
                    firstOn: null,
                    untilOn: null,
                    event: null,
                    onSilence: 'nothing' as const,
                    silenceFactId: null,
                    remindDays: rule.remindDays ?? 5,
                  }
                : null,
          },
        ];
      });

      return { shares, penalties, undated, missing: await missing(tx, input.projectId) };
    }),
  ),

  /** The files the contract and its annexes name that the project doesn't hold, for Documents and for the paper itself. */
  missing: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      return missing(tx, input.projectId);
    }),
  ),
});
