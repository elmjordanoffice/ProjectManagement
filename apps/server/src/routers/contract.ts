/**
 * About the contract (docs/living-plans.md 4.5): the client party, the fee and the VAT basis quoted
 * from the contract, and the payment term that gives the payment period. Code finds candidates and
 * lists every one with its quote; the project manager picks and confirms. Code never picks.
 */
import { findAmounts, readVatBasis, resolveFactLink, toMinor, vatMentions } from '@almodeer/domain';
import { sql } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager, requireProjectManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { citationsFor, latestRun } from '../reading/shared';
import { clauseOf, currentFacts, factById, linkFrom } from '../living/load';
import { dueUnitOf, readSetup } from '../living/payments';
import { exactQuote, passageOf, sentenceAround, storeQuote } from '../living/quotes';

const projectInput = z.object({ projectId: z.uuid() });
const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

/** The smallest unit a currency is counted in: 2 decimal places for SAR, 3 for KWD, none for JPY. */
function minorDigits(currency: string): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    throw bad('invalid');
  }
}

async function clientParties(tx: Parameters<typeof readSetup>[0], projectId: string) {
  return (
    await tx.execute<{ id: string; name: string }>(sql`select id, name from party where project_id = ${projectId} and kind = 'client' order by created_at, id`)
  ).rows;
}

export const contractRouter = router({
  /** What is confirmed, with its quotes, for the manager and co-manager. */
  setup: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const canConfirm = (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${input.projectId}) as ok`)).rows[0]?.ok ?? false;
      const parties = await clientParties(tx, input.projectId);
      const setup = await readSetup(tx, input.projectId);
      if (!setup) return { setup: null, clientParties: parties, canConfirm };
      const quotes = (await citationsFor(tx, 'contract_setup', [setup.id])).get(setup.id) ?? [];
      const quote = (id: string | null) => (id ? (quotes.find((q) => q.citationId === id) ?? null) : null);
      const facts = await currentFacts(tx, input.projectId);
      const pay = linkFrom(setup, 'pay');
      const resolved = pay ? resolveFactLink(pay, facts) : null;
      // The days to pay as the fact gives them now, so the summary says "45 days to pay" and not only the term's trigger.
      const payFact = resolved?.fact ?? null;
      const days = payFact?.item.kind === 'payment_term' ? payFact.item.fields.daysToPay : null;
      const payQuotes = payFact && days !== null ? ((await citationsFor(tx, 'contract_item', [payFact.id])).get(payFact.id) ?? []) : [];
      return {
        setup: {
          id: setup.id,
          version: setup.version,
          clientPartyId: setup.client_party_id,
          fee:
            setup.fee_minor !== null && setup.currency !== null && setup.minor_digits !== null
              ? { minor: setup.fee_minor, digits: setup.minor_digits, currency: setup.currency, quote: quote(setup.fee_citation_id) }
              : null,
          vat: { basis: setup.vat_basis ?? 'not_stated', quote: quote(setup.vat_citation_id) },
          payment:
            pay && resolved
              ? { fact: pay, state: resolved.state, clause: clauseOf(resolved.fact), daysToPay: days, unit: days !== null ? dueUnitOf(payQuotes.map((q) => q.quote), days) : null }
              : null,
        },
        clientParties: parties,
        canConfirm,
      };
    }),
  ),

  /**
   * Every amount written next to a currency in the latest reading's documents, every place they say
   * whether VAT is in the price, each with the sentence around it; the client parties; and the
   * confirmed payment terms that give days to pay.
   */
  propose: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const run = await latestRun(tx, input.projectId, true);
      const passages = run
        ? (
            await tx.execute<{ id: string; text: string; clause_ref: string | null; document_title: string }>(
              sql`select p.id, p.text, p.clause_ref, d.title as document_title
                  from passage p join source_document d on d.id = p.document_id
                  where d.id = any((select document_ids from extraction_run where id = ${run})::uuid[])
                  order by array_position((select document_ids from extraction_run where id = ${run})::uuid[], d.id), p.ordinal`,
            )
          ).rows
        : [];
      const fees = passages.flatMap((p) =>
        findAmounts(p.text).map((a) => ({
          passageId: p.id,
          clause: p.clause_ref,
          documentTitle: p.document_title,
          amount: a.amount,
          currency: a.currency,
          quote: sentenceAround(p.text, a.start, a.end),
        })),
      );
      const vat = passages.flatMap((p) =>
        vatMentions(p.text).map((v) => ({ passageId: p.id, clause: p.clause_ref, documentTitle: p.document_title, basis: v.basis, quote: sentenceAround(p.text, v.start, v.end) })),
      );
      const facts = await currentFacts(tx, input.projectId);
      const terms = facts.filter((f) => f.item.kind === 'payment_term' && f.item.fields.daysToPay !== null);
      const quotes = await citationsFor(tx, 'contract_item', terms.map((t) => t.id));
      const paymentPeriods = terms.map((t) => {
        const days = t.item.kind === 'payment_term' ? t.item.fields.daysToPay! : 0;
        const own = quotes.get(t.id) ?? [];
        return { fact: t.link, clause: clauseOf(t), daysToPay: days, unit: dueUnitOf(own.map((q) => q.quote), days), quotes: own };
      });
      return { fees, vat, clientParties: await clientParties(tx, input.projectId), paymentPeriods };
    }),
  ),

  /**
   * Confirms the contract basics. The project manager only. The fee and the VAT basis must be in the
   * quotes the manager picked, and the payment period must be a confirmed payment term with days to
   * pay. The fee is kept in whole minor units of its currency.
   */
  confirm: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        version: z.number().int().optional(),
        clientPartyId: z.uuid(),
        fee: z
          .object({
            passageId: z.uuid(),
            quote: z.string().min(1).max(2000),
            amount: z.string().regex(/^\d{1,15}(\.\d{1,3})?$/),
            currency: z.string().regex(/^[A-Z]{3}$/),
          })
          .nullable(),
        vat: z.object({ basis: z.enum(['excluded', 'included', 'not_stated']), passageId: z.uuid().optional(), quote: z.string().min(1).max(2000).optional() }),
        payFactId: z.uuid().nullable(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireProjectManager(tx, input.projectId);
        // Payment requests are addressed to this party and shown to its representatives: it must be a client of the project.
        if (!(await clientParties(tx, input.projectId)).some((p) => p.id === input.clientPartyId)) throw bad('notClientParty');
        const existing = (
          await tx.execute<{ id: string; version: number }>(sql`select id, version from contract_setup where project_id = ${input.projectId} for update`)
        ).rows[0];
        if (existing && input.version !== existing.version) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        const id = existing?.id ?? (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;

        let fee: { minor: bigint; digits: number; currency: string; citationId: string } | null = null;
        if (input.fee) {
          const digits = minorDigits(input.fee.currency);
          let minor: bigint;
          try {
            minor = toMinor(input.fee.amount, digits);
          } catch {
            throw bad('invalid');
          }
          const passage = await passageOf(tx, input.projectId, input.fee.passageId);
          const { quote } = exactQuote(passage, input.fee.quote);
          // The figure must be one the quote states, in the same currency: nothing typed, nothing guessed.
          const stated = findAmounts(quote).some((a) => {
            if (a.currency !== input.fee!.currency) return false;
            try {
              return toMinor(a.amount, digits) === minor;
            } catch {
              return false;
            }
          });
          if (!stated || minor <= 0n) throw bad('feeNotInQuote');
          fee = { minor, digits, currency: input.fee.currency, citationId: await storeQuote(tx, input.projectId, { type: 'contract_setup', id }, passage, quote) };
        }

        let vatCitationId: string | null = null;
        if (input.vat.basis !== 'not_stated') {
          if (!input.vat.passageId || !input.vat.quote) throw bad('invalid');
          const passage = await passageOf(tx, input.projectId, input.vat.passageId);
          const { quote } = exactQuote(passage, input.vat.quote);
          if (readVatBasis(quote) !== input.vat.basis) throw bad('vatNotInQuote');
          vatCitationId = await storeQuote(tx, input.projectId, { type: 'contract_setup', id }, passage, quote);
        }

        let pay: { id: string; key: string; hash: string; label: string } | null = null;
        if (input.payFactId) {
          const fact = factById(await currentFacts(tx, input.projectId), input.payFactId, ['payment_term']);
          if (fact.item.kind !== 'payment_term' || fact.item.fields.daysToPay === null) throw bad('invalid');
          pay = fact.link;
        }

        const values = {
          party: input.clientPartyId,
          minor: fee ? fee.minor.toString() : null,
          currency: fee?.currency ?? null,
          digits: fee?.digits ?? null,
          feeCitation: fee?.citationId ?? null,
        };
        const rows = existing
          ? (
              await tx.execute<{ version: number }>(sql`
                update contract_setup set client_party_id = ${values.party}, fee_minor = ${values.minor}::bigint, currency = ${values.currency},
                  minor_digits = ${values.digits}::smallint, vat_basis = ${input.vat.basis}, fee_citation_id = ${values.feeCitation}::uuid,
                  vat_citation_id = ${vatCitationId}::uuid, pay_fact_id = ${pay?.id ?? null}::uuid, pay_fact_key = ${pay?.key ?? null},
                  pay_fact_hash = ${pay?.hash ?? null}, pay_fact_label = ${pay?.label ?? null}, confirmed_by = app.user_id(), confirmed_at = now(),
                  updated_at = now(), version = version + 1
                where id = ${id} returning version`)
            ).rows
          : (
              await tx.execute<{ version: number }>(sql`
                insert into contract_setup (id, org_id, project_id, client_party_id, fee_minor, currency, minor_digits, vat_basis, fee_citation_id,
                  vat_citation_id, pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label, confirmed_by)
                values (${id}, app.org_id(), ${input.projectId}, ${values.party}, ${values.minor}::bigint, ${values.currency}, ${values.digits}::smallint,
                  ${input.vat.basis}, ${values.feeCitation}::uuid, ${vatCitationId}::uuid, ${pay?.id ?? null}::uuid, ${pay?.key ?? null},
                  ${pay?.hash ?? null}, ${pay?.label ?? null}, app.user_id())
                returning version`)
            ).rows;
        return { id, version: rows[0]!.version };
      }),
    ),
});
