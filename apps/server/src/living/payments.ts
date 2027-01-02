/**
 * Payment requests, composed entirely by code (docs/living-plans.md 6.2 and 6.3): the confirmed
 * fee, the instalment the manager picked, the VAT basis and the payment period, with the citations
 * they rest on. The document holds citation ids, never the quotes' words. The database computes
 * the amount again when the project manager approves (app.approve_outgoing).
 */
import {
  composePaymentRequest,
  dueUnitFromQuote,
  isAccepted,
  methodChoice,
  resolveFactLink,
  type AcceptanceEvidence,
  type AcceptanceStatus,
  type ComposeProblem,
  type FactLink,
  type OutgoingContent,
  type RequestToPrepare,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { paymentNamed, type Locale } from '@almodeer/i18n';
import { currentFacts, linkFrom, type LiveFact } from './load';

/**
 * Why a payment request cannot be composed now, beyond the instalment's own problems:
 * - no_setup: "About the contract" is not confirmed;
 * - instalment_changed: the instalment's fact changed or is gone since it was picked;
 * - payment_period_changed: the payment term confirmed in "About the contract" changed or is gone;
 * - payment_period_unclear: its quote does not say plainly how its days are counted, and nobody has said it;
 * - duplicate: another delivery already claims the instalment.
 */
export type PaymentProblem = ComposeProblem | 'no_setup' | 'instalment_changed' | 'payment_period_changed' | 'payment_period_unclear' | 'duplicate';

export type ComposeOutcome = { ok: true; id: string | null } | { ok: false; problem: PaymentProblem };

/**
 * The two figures the project manager chooses between when the instalment's percentage and amount
 * disagree, each in minor units of the fee's currency, or null when it cannot be used as it stands.
 */
export interface MethodChoice {
  percent: number;
  percentage: string | null;
  amount: string | null;
  currency: string;
  digits: number;
}

/** What there is to choose between for an instalment, with the fee confirmed now; null when there is nothing to choose. */
function choiceOf(setup: SetupRow | undefined, instalment: LiveFact): MethodChoice | null {
  if (!setup || setup.fee_minor === null || setup.currency === null || setup.minor_digits === null || instalment.item.kind !== 'payment_term') return null;
  const { amount, currency, percentage } = instalment.item.fields;
  const figures = methodChoice({ feeMinor: BigInt(setup.fee_minor), digits: setup.minor_digits, currency: setup.currency, term: { amount, currency, percentage } });
  if (!figures || percentage === null) return null;
  return { percent: percentage, percentage: figures.percentage?.toString() ?? null, amount: figures.amount?.toString() ?? null, currency: setup.currency, digits: setup.minor_digits };
}

/** How the days to pay are counted. */
export type DueCount = 'calendar_days' | 'working_days';

export type SetupRow = {
  id: string;
  client_party_id: string;
  fee_minor: string | null;
  currency: string | null;
  minor_digits: number | null;
  vat_basis: 'excluded' | 'included' | 'not_stated' | null;
  fee_citation_id: string | null;
  vat_citation_id: string | null;
  pay_fact_id: string | null;
  pay_fact_key: string | null;
  pay_fact_hash: string | null;
  pay_fact_label: string | null;
  /** How the days to pay are counted, said by the project manager where the term's own words don't. */
  pay_unit: DueCount | null;
  confirmed_by: string;
  confirmed_by_name: string | null;
  confirmed_at: Date;
  version: number;
};

export async function readSetup(tx: Tx, projectId: string): Promise<SetupRow | undefined> {
  return (
    await tx.execute<SetupRow>(
      sql`select s.id, s.client_party_id, s.fee_minor::text, s.currency, s.minor_digits, s.vat_basis, s.fee_citation_id, s.vat_citation_id,
                 s.pay_fact_id, s.pay_fact_key, s.pay_fact_hash, s.pay_fact_label, s.pay_unit, s.confirmed_by, u.name as confirmed_by_name, s.confirmed_at, s.version
          from contract_setup s left join app_user u on u.id = s.confirmed_by where s.project_id = ${projectId}`,
    )
  ).rows[0];
}

/** The quotes of a fact, by the id a link keeps, at most the four a document may cite. */
async function quotesOf(tx: Tx, factId: string): Promise<{ id: string; quote: string }[]> {
  return (
    await tx.execute<{ id: string; quote: string }>(
      sql`select c.id, c.quote from citation c join passage p on p.id = c.passage_id
          where c.subject_type = 'contract_item' and c.subject_id = ${factId} order by p.ordinal, c.start_offset, c.id limit 4`,
    )
  ).rows;
}

/** The language a person reads in: a document they compose is written in it. */
export async function myLanguage(tx: Tx): Promise<'en' | 'ar'> {
  return (await tx.execute<{ locale: 'en' | 'ar' }>(sql`select locale from app_user where id = app.user_id()`)).rows[0]?.locale ?? 'en';
}

/**
 * How the payment period's days are counted, read from the quotes of the payment term: calendar
 * days unless a quote says working days. Null when no quote says plainly, or two disagree.
 */
export function dueUnitOf(quotes: readonly string[], days: number): DueCount | null {
  const units = new Set(quotes.map((q) => dueUnitFromQuote(q, days)).filter((u) => u !== null));
  return units.size === 1 ? [...units][0]! : null;
}

/** A fact a link points to, when it is the same fact, unchanged, under the same id: what composing rests on. */
function exactly(link: FactLink | null, facts: readonly LiveFact[]): LiveFact | null {
  if (!link) return null;
  const { state, fact } = resolveFactLink(link, facts);
  return state === 'current' && fact?.id === link.id ? fact : null;
}

/**
 * What claims an instalment already: another delivery that releases it, or its payment request (`delivery`), or a request that was
 * asked for by hand (`request`), which stands for whichever delivery releases the instalment afterwards. The client is never asked
 * to pay one instalment twice; the database refuses it too (app.check_instalment_claim).
 */
export async function instalmentClaim(tx: Tx, projectId: string, link: Pick<FactLink, 'id' | 'key'>, acceptanceId: string | null): Promise<'delivery' | 'request' | null> {
  const rows = (
    await tx.execute<{ by: 'delivery' | 'request' }>(sql`
      select 'delivery' as by from acceptance a
      where a.project_id = ${projectId} and (a.pay_fact_key = ${link.key} or a.pay_fact_id = ${link.id}) and a.id is distinct from ${acceptanceId}::uuid
      union all
      select case when o.acceptance_id is null then 'request' else 'delivery' end from outgoing o
      where o.project_id = ${projectId} and o.kind = 'payment_request' and o.status <> 'cancelled'
        and (o.trigger_fact_key = ${link.key} or o.trigger_fact_id = ${link.id})
        and (${acceptanceId}::uuid is null or o.acceptance_id is distinct from ${acceptanceId}::uuid)
      order by 1
      limit 1`)
  ).rows;
  return rows[0]?.by ?? null;
}

/** Of a payment request `o` and a delivery `a`: it asks for what the delivery releases, composed from it or asked for by hand before. */
export const asksFor = sql`(o.acceptance_id = a.id or (o.acceptance_id is null and o.project_id = a.project_id and o.kind = 'payment_request' and o.trigger_fact_key = a.pay_fact_key))`;

/**
 * The same, where it is the project manager's own word on the delivery's payment: one they cancelled before there was a delivery says
 * nothing of it.
 */
const decidedFor = sql`(${asksFor} and (o.acceptance_id is not null or o.status <> 'cancelled' or o.updated_at > a.created_at))`;

interface Trigger {
  milestone: OutgoingContent['milestone'];
  acceptance: OutgoingContent['acceptance'];
  event: OutgoingContent['event'];
}

/** Composes the content from the confirmed contract basics and the instalment, as they stand now. */
async function compose(
  tx: Tx,
  facts: readonly LiveFact[],
  setup: SetupRow | undefined,
  instalment: LiveFact,
  trigger: Trigger,
  options: { method?: 'percentage' | 'amount'; note: string },
): Promise<{ ok: true; content: OutgoingContent } | { ok: false; problem: PaymentProblem }> {
  if (!setup) return { ok: false, problem: 'no_setup' };
  // The payment term as "About the contract" keeps it. After a new reading only the project manager
  // who confirmed it points it at the fact's new id; until then the same fact, unchanged, found again
  // by its key, is still the term confirmed, and the document cites it under the id the database
  // checks the approval against.
  const termLink = linkFrom(setup, 'pay');
  const resolved = termLink ? resolveFactLink(termLink, facts) : null;
  const term = resolved?.state === 'current' ? resolved.fact : null;
  if (!termLink || !term || term.item.kind !== 'payment_term' || term.item.fields.daysToPay === null) return { ok: false, problem: 'payment_period_changed' };
  const days = term.item.fields.daysToPay;
  const termQuotes = await quotesOf(tx, termLink.id);
  const unit =
    dueUnitOf(
      termQuotes.map((q) => q.quote),
      days,
    ) ?? setup.pay_unit;
  if (!unit) return { ok: false, problem: 'payment_period_unclear' };
  if (instalment.item.kind !== 'payment_term') return { ok: false, problem: 'instalment_changed' };
  const fields = instalment.item.fields;
  const result = composePaymentRequest({
    ...trigger,
    instalment: {
      link: instalment.link,
      citationIds: (await quotesOf(tx, instalment.id)).map((q) => q.id),
      amount: fields.amount,
      currency: fields.currency,
      percentage: fields.percentage,
    },
    method: options.method,
    fee:
      setup.fee_minor !== null && setup.currency !== null && setup.minor_digits !== null
        ? { minor: BigInt(setup.fee_minor), digits: setup.minor_digits, currency: setup.currency, citationId: setup.fee_citation_id }
        : null,
    vat: { basis: setup.vat_basis ?? 'not_stated', citationId: setup.vat_citation_id },
    due: { term: termLink, days, unit, citationIds: termQuotes.map((q) => q.id) },
    note: options.note,
  });
  return result.ok ? { ok: true, content: result.content } : { ok: false, problem: result.reason };
}

type AcceptanceRow = {
  id: string;
  project_id: string;
  task_id: string;
  task_name: string;
  status: AcceptanceStatus;
  accepted_on: string | null;
  evidence: AcceptanceEvidence | null;
  answered_by_name: string | null;
  deemed_fact_id: string | null;
  pay_fact_id: string | null;
  pay_fact_key: string | null;
  pay_fact_hash: string | null;
  pay_fact_label: string | null;
};

async function readAcceptance(tx: Tx, acceptanceId: string): Promise<AcceptanceRow | undefined> {
  return (
    await tx.execute<AcceptanceRow>(
      sql`select a.id, a.project_id, a.task_id, t.name as task_name, a.status, a.accepted_on::text, a.evidence, u.name as answered_by_name,
                 a.deemed_fact_id, a.pay_fact_id, a.pay_fact_key, a.pay_fact_hash, a.pay_fact_label
          from acceptance a join plan_task t on t.id = a.task_id left join app_user u on u.id = a.answered_by
          where a.id = ${acceptanceId}`,
    )
  ).rows[0];
}

/** What the document says about the acceptance: how, when and by whom, and for a delivery counted as accepted, the clause. */
async function acceptanceTrigger(tx: Tx, a: AcceptanceRow): Promise<Trigger> {
  const deemed = a.status === 'deemed';
  return {
    milestone: { taskId: a.task_id, label: a.task_name.slice(0, 300) },
    acceptance: {
      id: a.id,
      status: deemed ? 'deemed' : 'accepted',
      on: a.accepted_on!,
      // A delivery counted as accepted has no evidence of its own; the clause stands in for it.
      evidence: a.evidence ?? 'other',
      answeredBy: a.answered_by_name,
      silenceCitationIds: deemed && a.deemed_fact_id ? (await quotesOf(tx, a.deemed_fact_id)).map((q) => q.id) : [],
    },
    event: null,
  };
}

/** What a request is called in every list: the milestone it is for or, where no delivery releases it, its share of the fee and what does. */
export const requestTitle = (language: Locale, { milestone, basis }: OutgoingContent): string =>
  (milestone?.label ?? paymentNamed(language, { percent: basis.method === 'percentage' ? basis.percentage : null, releases: basis.instalment.label })).slice(0, 300);

const insertRequest = (
  tx: Tx,
  r: {
    projectId: string;
    title: string;
    language: 'en' | 'ar';
    toPartyId: string;
    acceptanceId: string | null;
    trigger: FactLink;
    triggerOn: string | null;
    triggerNote: string | null;
    content: OutgoingContent;
    /** The project manager's choice between the percentage and the amount, when they made one. */
    methodChoice: 'percentage' | 'amount' | null;
  },
) =>
  tx.execute<{ id: string }>(sql`
    insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, acceptance_id, trigger_fact_id, trigger_fact_key,
                          trigger_fact_hash, trigger_fact_label, trigger_on, trigger_note, method_choice, content, created_by)
    values (app.uuidv7(), app.org_id(), ${r.projectId}, 'payment_request', ${r.title}, ${r.language}::locale, ${r.toPartyId}, ${r.acceptanceId}::uuid,
            ${r.trigger.id}, ${r.trigger.key}, ${r.trigger.hash}, ${r.trigger.label}, ${r.triggerOn}::date, ${r.triggerNote}, ${r.methodChoice},
            ${JSON.stringify(r.content)}::jsonb, app.user_id())
    on conflict (acceptance_id) where status <> 'cancelled' and acceptance_id is not null do nothing
    returning id`);

/**
 * What the payment request for an accepted delivery would say as things stand now; null where there is nothing to request: it is
 * not accepted, no instalment was picked for it, or its instalment was asked for by hand before. `instalment` is the fact its link stands for.
 */
async function draftFor(tx: Tx, a: AcceptanceRow | undefined, instalment: LiveFact | null, facts: readonly LiveFact[], method?: 'percentage' | 'amount') {
  if (!a || !linkFrom(a, 'pay') || !isAccepted(a.status)) return null;
  if (!instalment) return { ok: false as const, problem: 'instalment_changed' as const, choice: null };
  const claim = await instalmentClaim(tx, a.project_id, instalment.link, a.id);
  if (claim === 'request') return null;
  if (claim) return { ok: false as const, problem: 'duplicate' as const, choice: null };
  const setup = await readSetup(tx, a.project_id);
  const composed = await compose(tx, facts, setup, instalment, await acceptanceTrigger(tx, a), { method, note: '' });
  if (!composed.ok) return { ...composed, choice: composed.problem === 'choose_method' ? choiceOf(setup, instalment) : null };
  return { ok: true as const, content: composed.content, toPartyId: setup!.client_party_id };
}

/** A delivery's own link to its instalment follows the fact it finds, so the approval finds the two in agreement. */
async function followInstalment(tx: Tx, a: AcceptanceRow, instalment: LiveFact): Promise<void> {
  const stored = linkFrom(a, 'pay')!;
  if (stored.id === instalment.id && stored.hash === instalment.hash) return;
  await tx.execute(sql`update acceptance set pay_fact_id = ${instalment.link.id}, pay_fact_key = ${instalment.link.key},
                         pay_fact_hash = ${instalment.link.hash}, pay_fact_label = ${instalment.link.label}, updated_at = now(), version = version + 1
                       where id = ${a.id}`);
}

/**
 * The payment request for an accepted delivery, composed as a draft. Two people composing at once
 * leave one: the second insert meets the first on outgoing_acceptance_idx and does nothing.
 *
 * `byHand`: the project manager asks for it, and will read it before it is approved. As with "Compose again", a term that was
 * corrected since the delivery then counts as it stands now; without them it waits.
 */
export async function composeFromAcceptance(
  tx: Tx,
  acceptanceId: string,
  facts: readonly LiveFact[],
  { method, byHand = false }: { method?: 'percentage' | 'amount' | undefined; byHand?: boolean } = {},
): Promise<ComposeOutcome> {
  const a = await readAcceptance(tx, acceptanceId);
  const link = a ? linkFrom(a, 'pay') : null;
  const instalment = byHand && link ? resolveFactLink(link, facts).fact : exactly(link, facts);
  const composed = await draftFor(tx, a, instalment, facts, method);
  if (!composed) return { ok: true, id: null };
  if (!composed.ok) return { ok: false, problem: composed.problem };
  await followInstalment(tx, a!, instalment!);
  const language = await myLanguage(tx);
  const inserted = await insertRequest(tx, {
    projectId: a!.project_id,
    title: requestTitle(language, composed.content),
    language,
    toPartyId: composed.toPartyId,
    acceptanceId: a!.id,
    trigger: instalment!.link,
    triggerOn: null,
    triggerNote: null,
    content: composed.content,
    methodChoice: method ?? null,
  });
  return { ok: true, id: inserted.rows[0]?.id ?? null };
}

/** The accepted deliveries with an instalment that no payment request was ever drafted for. One the project manager cancelled was their decision. */
export async function neverRequested(tx: Tx, projectId: string): Promise<string[]> {
  return (
    await tx.execute<{ id: string }>(
      sql`select a.id from acceptance a
          where a.project_id = ${projectId} and a.status in ('accepted', 'deemed') and a.pay_fact_id is not null
            and not exists (select 1 from outgoing o where ${decidedFor})
          order by a.accepted_on, a.id`,
    )
  ).rows.map((r) => r.id);
}

/**
 * The milestones whose payment request waits for the project manager, because the step that drafts them on opening cannot: the
 * clause gives two sums, or the contract doesn't say enough. An instalment that is claimed already is asked for elsewhere.
 */
export async function requestsToPrepare(tx: Tx, projectId: string): Promise<RequestToPrepare[]> {
  const accepted = await neverRequested(tx, projectId);
  if (accepted.length === 0) return [];
  const facts = await currentFacts(tx, projectId);
  const waiting: RequestToPrepare[] = [];
  for (const id of accepted) {
    const a = await readAcceptance(tx, id);
    const composed = await draftFor(tx, a, a ? exactly(linkFrom(a, 'pay'), facts) : null, facts);
    if (a && composed && !composed.ok && composed.problem !== 'duplicate') waiting.push({ taskId: a.task_id, name: a.task_name, sum: composed.problem === 'choose_method' });
  }
  return waiting;
}

/** An accepted delivery whose instalment nothing asks for: why, and what may be done about it. */
export interface Unrequested {
  acceptanceId: string;
  /** The number of the last request, where the project manager cancelled it. No other takes its place until they ask for one. */
  cancelled: number | null;
  problem: PaymentProblem | null;
  /** Where the instalment's percentage and amount disagree, what the project manager chooses between. */
  choice: MethodChoice | null;
}

/** Why an accepted delivery has no payment request; null while it has one, or there is nothing to request. */
export async function unrequested(tx: Tx, acceptanceId: string, facts: readonly LiveFact[], isProjectManager: boolean): Promise<Unrequested | null> {
  const a = await readAcceptance(tx, acceptanceId);
  const link = a ? linkFrom(a, 'pay') : null;
  if (!link) return null;
  const requests = (await tx.execute<{ sequence: number; status: string }>(sql`select o.sequence, o.status from outgoing o join acceptance a on ${decidedFor} where a.id = ${acceptanceId} order by o.sequence desc`)).rows;
  if (requests.some((r) => r.status !== 'cancelled')) return null;
  const { state, fact } = resolveFactLink(link, facts);
  const composed = await draftFor(tx, a, isProjectManager || state === 'current' ? fact : null, facts);
  if (!composed) return null;
  return { acceptanceId, cancelled: requests[0]?.sequence ?? null, ...(composed.ok ? { problem: null, choice: null } : { problem: composed.problem, choice: composed.choice }) };
}

/**
 * The payment request for an instalment no acceptance releases (signature, Go-live, the end of the
 * warranty): the project manager enters the day the event happened, with a note. Code never
 * computes that day. When the instalment's percentage and amount disagree, the answer carries both
 * figures for the project manager to choose between.
 *
 * The note is for the managers: it is kept beside the request, and is in neither its title nor its content.
 */
export async function composeFromEvent(
  tx: Tx,
  projectId: string,
  instalment: LiveFact,
  event: { on: string; note: string },
  facts: readonly LiveFact[],
  method?: 'percentage' | 'amount',
): Promise<{ ok: true; id: string } | { ok: false; problem: PaymentProblem; choice?: MethodChoice | null }> {
  const setup = await readSetup(tx, projectId);
  const composed = await compose(tx, facts, setup, instalment, { milestone: null, acceptance: null, event: { on: event.on } }, { method, note: '' });
  if (!composed.ok) return composed.problem === 'choose_method' ? { ...composed, choice: choiceOf(setup, instalment) } : composed;
  const language = await myLanguage(tx);
  const inserted = await insertRequest(tx, {
    projectId,
    title: requestTitle(language, composed.content),
    language,
    toPartyId: setup!.client_party_id,
    acceptanceId: null,
    trigger: instalment.link,
    triggerOn: event.on,
    triggerNote: event.note || null,
    content: composed.content,
    methodChoice: method ?? null,
  });
  return { ok: true, id: inserted.rows[0]!.id };
}

export type DraftRow = {
  id: string;
  project_id: string;
  acceptance_id: string | null;
  trigger_fact_id: string;
  trigger_fact_key: string;
  trigger_fact_hash: string;
  trigger_fact_label: string;
  trigger_on: string | null;
  trigger_note: string | null;
  content: OutgoingContent;
};

/** The project manager's choice between the percentage and the amount for a draft, when they made one. */
async function chosenMethod(tx: Tx, id: string): Promise<'percentage' | 'amount' | undefined> {
  const row = (await tx.execute<{ method_choice: 'percentage' | 'amount' | null }>(sql`select method_choice from outgoing where id = ${id}`)).rows[0];
  return row?.method_choice ?? undefined;
}

/** What the project manager chooses between for a draft's instalment as it stands now; null when there is nothing to choose. */
export async function methodChoiceFor(
  tx: Tx,
  row: Pick<DraftRow, 'id' | 'project_id' | 'trigger_fact_id' | 'trigger_fact_key' | 'trigger_fact_hash' | 'trigger_fact_label'>,
  facts: readonly LiveFact[],
): Promise<(MethodChoice & { chosen: 'percentage' | 'amount' | null }) | null> {
  const instalment = resolveFactLink(linkFrom(row, 'trigger')!, facts).fact;
  const choice = instalment ? choiceOf(await readSetup(tx, row.project_id), instalment) : null;
  return choice ? { ...choice, chosen: (await chosenMethod(tx, row.id)) ?? null } : null;
}

/**
 * A draft composed again from the data as it stands now: "Compose again", or the project manager's
 * choice between a percentage and an amount. A fact corrected since keeps its place, so the draft
 * picks up the correction and its links are current again; a fact that is gone cannot be claimed.
 *
 * Only a choice the project manager made carries over. A method code worked out, because the term
 * gave one figure or both came to the same amount, is worked out again, so a percentage and an
 * amount that no longer agree go back to the project manager.
 */
export async function recompose(
  tx: Tx,
  row: DraftRow,
  facts: readonly LiveFact[],
  options: { method?: 'percentage' | 'amount'; note?: string },
): Promise<{ ok: true; content: OutgoingContent; trigger: FactLink } | { ok: false; problem: PaymentProblem }> {
  const setup = await readSetup(tx, row.project_id);
  const method = options.method ?? (await chosenMethod(tx, row.id));
  const note = options.note ?? row.content.note;
  if (row.acceptance_id) {
    const a = await readAcceptance(tx, row.acceptance_id);
    const stored = a ? linkFrom(a, 'pay') : null;
    const instalment = stored ? resolveFactLink(stored, facts).fact : null;
    if (!a || !instalment || !isAccepted(a.status)) return { ok: false, problem: 'instalment_changed' };
    const composed = await compose(tx, facts, setup, instalment, await acceptanceTrigger(tx, a), { method, note });
    if (!composed.ok) return composed;
    await followInstalment(tx, a, instalment);
    return { ok: true, content: composed.content, trigger: instalment.link };
  }
  const instalment = resolveFactLink(linkFrom(row, 'trigger')!, facts).fact;
  if (!instalment || !row.trigger_on) return { ok: false, problem: 'instalment_changed' };
  const composed = await compose(tx, facts, setup, instalment, { milestone: null, acceptance: null, event: { on: row.trigger_on } }, { method, note });
  return composed.ok ? { ok: true, content: composed.content, trigger: instalment.link } : composed;
}
