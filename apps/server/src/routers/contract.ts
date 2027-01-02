/**
 * About the contract (docs/living-plans.md 4.5): the client party, the fee and the VAT basis quoted
 * from the contract, and the payment term that gives the payment period. Code finds candidates and
 * lists every one with its quote; the project manager picks and confirms. Code never picks. What the
 * contract's file doesn't have, or a project with no file, is typed by the project manager who
 * confirms it, and says that no clause stands behind it.
 */
import { findAmounts, payPeriodMentions, projectDayOf, readVatBasis, resolveFactLink, toMinor, vatMentions, type FactLink } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager, requireProjectManager } from '../access';
import { carryChange } from '../decisions/changes';
import { projectClock } from '../plan/clock';
import { orgProcedure, router } from '../trpc';
import { citationsFor, latestRun } from '../reading/shared';
import { clauseOf, currentFacts, factById, linkFrom, todayOf } from '../living/load';
import { dueUnitOf, readSetup } from '../living/payments';
import { addPayTerm } from '../reading/byHand';
import { exactQuote, passageOf, sentenceAround, storeQuote } from '../living/quotes';

const projectInput = z.object({ projectId: z.uuid() });
/** The sentence that a figure stands in; none for one that was typed. */
const quoteInput = { passageId: z.uuid().optional(), quote: z.string().min(1).max(2000).optional() };
const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

/** The smallest unit a currency is counted in: 2 decimal places for SAR, 3 for KWD, none for JPY. */
function minorDigits(currency: string): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    throw bad('invalid');
  }
}

async function clientParties(tx: Tx, projectId: string) {
  return (
    await tx.execute<{ id: string; name: string }>(sql`select id, name from party where project_id = ${projectId} and kind = 'client' order by created_at, id`)
  ).rows;
}

/** The sentence that a figure is said to stand in, word for word; null for one that was typed. */
async function quoted(tx: Tx, projectId: string, given: { passageId?: string | undefined; quote?: string | undefined }) {
  if (!given.passageId && !given.quote) return null;
  if (!given.passageId || !given.quote) throw bad('invalid');
  const passage = await passageOf(tx, projectId, given.passageId);
  return { passage, quote: exactQuote(passage, given.quote).quote };
}

/** A confirmed payment term that gives days to pay. */
async function payTerm(tx: Tx, projectId: string, factId: string): Promise<FactLink> {
  const fact = factById(await currentFacts(tx, projectId), factId, ['payment_term']);
  if (fact.item.kind !== 'payment_term' || fact.item.fields.daysToPay === null) throw bad('invalid');
  return fact.link;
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
              ? { fact: pay, state: resolved.state, clause: clauseOf(resolved.fact), daysToPay: days, unit: days !== null ? (dueUnitOf(payQuotes.map((q) => q.quote), days) ?? setup.pay_unit) : null, quote: payQuotes[0] ?? null }
              : null,
          /** Whose word the four are, and the day: a fee or a basis with no quote was typed by them. */
          confirmed: { by: setup.confirmed_by_name, on: projectDayOf(await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY), setup.confirmed_at) },
        },
        clientParties: parties,
        canConfirm,
      };
    }),
  ),

  /**
   * Every amount written next to a currency in the latest reading's documents, or in the contract and its
   * annexes while nothing has been read, every place they say whether VAT is in the price, each with the sentence around it; the client parties; and the
   * confirmed payment terms that give days to pay, with the sentences that say them and no confirmed term quotes yet.
   */
  propose: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const run = await latestRun(tx, input.projectId);
      const passages = (
        await tx.execute<{ id: string; text: string; clause_ref: string | null; document_title: string }>(
          run
            ? sql`select p.id, p.text, p.clause_ref, d.title as document_title
                  from passage p join source_document d on d.id = p.document_id
                  where d.id = any((select document_ids from extraction_run where id = ${run})::uuid[])
                  order by array_position((select document_ids from extraction_run where id = ${run})::uuid[], d.id), p.ordinal`
            : sql`select p.id, p.text, p.clause_ref, d.title as document_title
                  from passage p join source_document d on d.id = p.document_id
                  where d.project_id = ${input.projectId} and d.purpose = 'source' and d.status = 'parsed' and d.kind in ('contract', 'annex')
                  order by d.kind <> 'contract', d.created_at, p.ordinal`,
        )
      ).rows;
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
      const taken = new Set(paymentPeriods.flatMap((p) => p.quotes.map((q) => `${q.passageId} ${p.daysToPay}`)));
      const paymentWords = passages.flatMap((p) =>
        payPeriodMentions(p.text)
          .filter((m) => !taken.has(`${p.id} ${m.days}`))
          .map((m) => ({ passageId: p.id, clause: p.clause_ref, documentTitle: p.document_title, days: m.days, unit: m.unit, quote: p.text.slice(m.start, m.end) })),
      );
      return { fees, vat, clientParties: await clientParties(tx, input.projectId), paymentPeriods, paymentWords };
    }),
  ),

  /**
   * Confirms the contract basics. The project manager only. A fee or a VAT basis that names its passage
   * must be in the quote the manager picked; one that names none is what they typed. The payment period
   * is a confirmed payment term with days to pay, a sentence of the contract that gives them, or the days they type; the
   * last two then are such a term.
   * The fee is kept in whole minor units of its currency.
   */
  confirm: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        version: z.number().int().optional(),
        clientPartyId: z.uuid(),
        fee: z
          .object({
            ...quoteInput,
            amount: z.string().regex(/^\d{1,15}(\.\d{1,3})?$/),
            currency: z.string().regex(/^[A-Z]{3}$/),
          })
          .nullable(),
        vat: z.object({ basis: z.enum(['excluded', 'included', 'not_stated']), ...quoteInput }),
        /** The term that gives the days to pay. */
        payFactId: z.uuid().nullable(),
        /** The sentence that gives them, where nobody has confirmed a term from it. */
        payWords: z.object({ passageId: z.uuid(), quote: z.string().min(1).max(2000) }).optional(),
        /** The days themselves, typed where no term gives them. */
        payDays: z.number().int().min(1).max(3650).optional(),
        /** How they are counted, where the term's own words don't say it. */
        payUnit: z.enum(['calendar_days', 'working_days']).optional(),
        /** The signed change whose fee this is, where it is confirmed from one. */
        changeId: z.uuid().optional(),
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

        let fee: { minor: bigint; digits: number; currency: string; citationId: string | null } | null = null;
        if (input.fee) {
          const digits = minorDigits(input.fee.currency);
          let minor: bigint;
          try {
            minor = toMinor(input.fee.amount, digits);
          } catch {
            throw bad('invalid');
          }
          if (minor <= 0n) throw bad(input.fee.quote ? 'feeNotInQuote' : 'invalid');
          let citationId: string | null = null;
          const from = await quoted(tx, input.projectId, input.fee);
          if (from) {
            // One that says it stands in the contract is one the quote states, in the same currency.
            const stated = findAmounts(from.quote).some((a) => {
              if (a.currency !== input.fee!.currency) return false;
              try {
                return toMinor(a.amount, digits) === minor;
              } catch {
                return false;
              }
            });
            if (!stated) throw bad('feeNotInQuote');
            citationId = await storeQuote(tx, input.projectId, { type: 'contract_setup', id }, from.passage, from.quote);
          }
          fee = { minor, digits, currency: input.fee.currency, citationId };
        }

        let vatCitationId: string | null = null;
        const vat = input.vat.basis === 'not_stated' ? null : await quoted(tx, input.projectId, input.vat);
        if (vat) {
          if (readVatBasis(vat.quote) !== input.vat.basis) throw bad('vatNotInQuote');
          vatCitationId = await storeQuote(tx, input.projectId, { type: 'contract_setup', id }, vat.passage, vat.quote);
        }

        // The days that a sentence gives are read from it here, whatever was sent.
        const said = input.payWords ? payPeriodMentions(input.payWords.quote) : [];
        if (input.payWords && said.length !== 1) throw bad('invalid');
        const pay = input.payFactId
          ? await payTerm(tx, input.projectId, input.payFactId)
          : said[0]
            ? await addPayTerm(tx, ctx.orgId, input.projectId, said[0].days, input.payWords)
            : input.payDays
              ? await addPayTerm(tx, ctx.orgId, input.projectId, input.payDays)
              : null;
        // Days that were typed have no words of their own to say how they are counted.
        if (!input.payFactId && !said[0] && input.payDays && !input.payUnit) throw bad('invalid');
        const payUnit = pay ? (input.payUnit ?? null) : null;

        const values = {
          party: input.clientPartyId,
          minor: fee ? fee.minor.toString() : null,
          currency: fee?.currency ?? null,
          digits: fee?.digits ?? null,
          feeCitation: fee?.citationId ?? null,
          // What comes with no words of the contract is the project manager's own.
          feeByHand: !!input.fee && !input.fee.quote,
          vatByHand: input.vat.basis !== 'not_stated' && !input.vat.quote,
        };
        const rows = existing
          ? (
              await tx.execute<{ version: number }>(sql`
                update contract_setup set client_party_id = ${values.party}, fee_minor = ${values.minor}::bigint, currency = ${values.currency},
                  minor_digits = ${values.digits}::smallint, vat_basis = ${input.vat.basis}, fee_citation_id = ${values.feeCitation}::uuid,
                  vat_citation_id = ${vatCitationId}::uuid, pay_fact_id = ${pay?.id ?? null}::uuid, pay_fact_key = ${pay?.key ?? null},
                  pay_fact_hash = ${pay?.hash ?? null}, pay_fact_label = ${pay?.label ?? null}, pay_unit = ${payUnit},
                  fee_by_hand = ${values.feeByHand}, vat_by_hand = ${values.vatByHand}, confirmed_by = app.user_id(), confirmed_at = now(),
                  updated_at = now(), version = version + 1
                where id = ${id} returning version`)
            ).rows
          : (
              await tx.execute<{ version: number }>(sql`
                insert into contract_setup (id, org_id, project_id, client_party_id, fee_minor, currency, minor_digits, vat_basis, fee_citation_id,
                  vat_citation_id, pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label, pay_unit, fee_by_hand, vat_by_hand, confirmed_by)
                values (${id}, app.org_id(), ${input.projectId}, ${values.party}, ${values.minor}::bigint, ${values.currency}, ${values.digits}::smallint,
                  ${input.vat.basis}, ${values.feeCitation}::uuid, ${vatCitationId}::uuid, ${pay?.id ?? null}::uuid, ${pay?.key ?? null},
                  ${pay?.hash ?? null}, ${pay?.label ?? null}, ${payUnit}, ${values.feeByHand}, ${values.vatByHand}, app.user_id())
                returning version`)
            ).rows;
        if (input.changeId) await carryChange(tx, input.projectId, input.changeId, 'fee', { as: 'done', on: await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY) });
        return { id, version: rows[0]!.version };
      }),
    ),
});
