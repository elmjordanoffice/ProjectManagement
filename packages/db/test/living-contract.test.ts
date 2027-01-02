/**
 * Contract dates and money (migration 0013): who reads and writes each table, role by role, and what
 * people who are not managers read through the two functions made for them; the status functions
 * that only the project manager (or, for an answer, the client's representative) may call; the
 * amount, the evidence and the quotes checked again on approval; the approval that must match what
 * is sent; the freezes; the append-only log of what Deputy did; citations; the audit trail;
 * readiness; and isolation from another organisation.
 */
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planId } from '../seed/plan';
import { Conn, DEMO, OTHER, READING, U, prepareTestDatabase, type Query } from './harness';

let app: Conn;
let owner: Conn;

/** An observer on the demo project, and a client representative of another project of the same organisation. */
const OBSERVER = { id: '01a230a1-0000-7000-8000-0000000000b1', email: 'observer@sarab.example', name: 'Project observer' };
const ELSEWHERE = {
  project: '01a230a1-0000-7000-8000-0000000000b2',
  party: '01a230a1-0000-7000-8000-0000000000b3',
  rep: { id: '01a230a1-0000-7000-8000-0000000000b4', email: 'rep@elsewhere.example', name: 'Client representative elsewhere' },
};
/** A second client party on the demo project, and its representative: the deliveries are not owed to them. */
const SECOND_CLIENT = {
  party: '01a230a1-0000-7000-8000-0000000000b5',
  rep: { id: '01a230a1-0000-7000-8000-0000000000b6', email: 'rep@second-client.example', name: 'Second client representative' },
};

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
  owner = await Conn.open('owner');
  await owner.commitAs(null, null, async (q) => {
    for (const u of [OBSERVER, ELSEWHERE.rep, SECOND_CLIENT.rep]) await q('insert into app_user (id, email, name) values ($1, $2, $3)', [u.id, u.email, u.name]);
    await q("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'member')", [DEMO.org, OBSERVER.id]);
    await q("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'observer', $4)", [
      DEMO.org, DEMO.project, OBSERVER.id, DEMO.partyUs,
    ]);
    await q("insert into project (id, org_id, name, code) values ($1, $2, 'Another project', 'ANP')", [ELSEWHERE.project, DEMO.org]);
    await q("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Another client', 'client')", [ELSEWHERE.party, DEMO.org, ELSEWHERE.project]);
    await q("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Second client', 'client')", [SECOND_CLIENT.party, DEMO.org, DEMO.project]);
    for (const [user, project, party] of [
      [ELSEWHERE.rep.id, ELSEWHERE.project, ELSEWHERE.party],
      [SECOND_CLIENT.rep.id, DEMO.project, SECOND_CLIENT.party],
    ]) {
      await q("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'guest')", [DEMO.org, user]);
      await q("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'client_rep', $4)", [
        DEMO.org, project, user, party,
      ]);
    }
  });
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.close();
});

const TODAY = '2027-03-10';
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);
const actAs = (q: Query, userId: string, orgId: string = DEMO.org) =>
  q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [userId, orgId]);

/** Runs each statement in a savepoint, so one refusal does not abort the rest of the test's transaction. */
const guarded =
  (q: Query): Query =>
  async (text, params) => {
    await q('savepoint attempt');
    try {
      const rows = await q(text, params);
      await q('release savepoint attempt');
      return rows;
    } catch (e) {
      await q('rollback to savepoint attempt');
      throw e;
    }
  };

/** The SQLSTATE a statement fails with, or 'ok'. */
async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'ok';
  } catch (e) {
    return (e as { code?: string }).code ?? 'error';
  }
}

/** Tries a statement and undoes it whatever happens: 'ok' when it returned rows, 'none' when it touched none, or the SQLSTATE. */
async function attempt(q: Query, text: string, params: unknown[] = []): Promise<string> {
  await q('savepoint attempt');
  try {
    const rows = await q(text, params);
    return rows.length > 0 ? 'ok' : 'none';
  } catch (e) {
    return (e as { code?: string }).code ?? 'error';
  } finally {
    await q('rollback to savepoint attempt');
  }
}

const version = async (q: Query, table: string, id: string) => Number((await q(`select version from ${table} where id = $1`, [id]))[0]!.version);

// The status functions.
const share = (q: Query, id: string, v: number) => q('select app.share_acceptance($1, $2) as v', [id, v]);
const answer = (q: Query, id: string, v: number, accept: boolean, note: string | null = null, today = TODAY) =>
  q('select app.answer_acceptance($1, $2, $3, $4, $5::date) as v', [id, v, accept, note, today]);
const deem = (q: Query, id: string, v: number, on: string, today: string) => q('select app.record_deemed_acceptance($1, $2, $3::date, $4::date) as v', [id, v, on, today]);
const approve = (q: Query, id: string, v: number) => q('select app.approve_outgoing($1, $2) as v', [id, v]);
const reopen = (q: Query, id: string, v: number) => q('select app.reopen_outgoing($1, $2) as v', [id, v]);
const cancel = (q: Query, id: string, v: number) => q('select app.cancel_outgoing($1, $2) as v', [id, v]);
const markSent = (q: Query, id: string, v: number, roles: string[] = [], invoice: string | null = null, due: string | null = null, sentOn: string | null = TODAY) =>
  q('select app.mark_outgoing_sent($1, $2, $3::date, $4::project_role[], $5::date, $6::date) as v', [id, v, sentOn, roles, invoice, due]);
const invoiceReceived = (q: Query, id: string, v: number, on: string, due: string | null) =>
  q('select app.set_invoice_received($1, $2, $3::date, $4::date) as v', [id, v, on, due]);
const setOutcome = (q: Query, id: string, v: number, outcome: string, on: string) =>
  q('select app.set_outgoing_outcome($1, $2, $3::outgoing_outcome, $4::date) as v', [id, v, outcome, on]);
const correctDay = (q: Query, id: string, v: number, which: string, on: string | null, due: string | null = null) =>
  q('select app.correct_payment_day($1, $2, $3, $4::date, $5::date) as v', [id, v, which, on, due]);

interface Fact {
  id: string;
  key: string;
  hash: string;
  label: string;
  fields: Record<string, unknown>;
  /** The citation of its quote in the demo contract, or null for a fact with none. */
  cited: string | null;
}

const passage = async (q: Query, clause: string) =>
  (await q('select id from passage where document_id = $1 and clause_ref = $2', [DEMO.docContract, clause]))[0]!.id as string;
const cite = async (q: Query, subjectType: string, subjectId: string, passageId: string, quote: string, start = 0) =>
  (
    await q(
      'insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset) values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $7, $8) returning id',
      [DEMO.org, DEMO.project, subjectType, subjectId, passageId, quote, start, start + quote.length],
    )
  )[0]!.id as string;

/** A clause of the demo contract and words from it. */
type Quote = readonly [clause: string, words: string];

/** The quote each kind of fact rests on in the demo contract, unless a test names another. */
const QUOTE_BY_KIND: Record<string, Quote> = {
  payment_term: ['8.2', 'The fee is payable in instalments'],
  acceptance_criterion: ['7.3', 'the deliverable is deemed accepted'],
  obligation: ['6.2', 'a written progress report every two weeks'],
};

const link = (id: string, kind: string, fields: Record<string, unknown>) => ({
  id,
  key: `${kind}:${id}`,
  hash: createHash('sha256').update(JSON.stringify(fields)).digest('hex'),
  label: `A ${kind} fact`,
  fields,
});

/** The link to a fact that already exists, with its quote stored as a reading stores it (`quote: null` for a fact with none). */
async function quotedLink(q: Query, id: string, kind: string, fields: Record<string, unknown>, quote: Quote | null = QUOTE_BY_KIND[kind]!): Promise<Fact> {
  return { ...link(id, kind, fields), cited: quote ? await cite(q, 'contract_item', id, await passage(q, quote[0]), quote[1]) : null };
}

/** A fact the manager added and confirmed (or left proposed), with its quote, as the reading review would hold it. */
async function fact(
  q: Query,
  kind: string,
  fields: Record<string, unknown>,
  o: { status?: 'confirmed' | 'proposed'; quote?: Quote | null } = {},
): Promise<Fact> {
  const reviewed = (o.status ?? 'confirmed') === 'confirmed';
  const [row] = await q(
    `insert into contract_item (id, org_id, project_id, kind, fields, origin, review_status, reviewed_by, reviewed_at)
     values (app.uuidv7(), $1, $2, $3, $4, 'manual', $5, $6, $7) returning id`,
    [DEMO.org, DEMO.project, kind, fields, o.status ?? 'confirmed', reviewed ? U.layla.id : null, reviewed ? new Date() : null],
  );
  return quotedLink(q, row!.id as string, kind, fields, o.quote === undefined ? QUOTE_BY_KIND[kind]! : o.quote);
}
const linkValues = (f: Fact | null) => (f ? [f.id, f.key, f.hash, f.label] : [null, null, null, null]);

const INSTALMENT = { trigger: 'on acceptance of the solution design document', amount: null, currency: null, percentage: 20, daysToPay: null };
const SIGNATURE = { trigger: 'on signature', amount: null, currency: null, percentage: 10, daysToPay: null };
const GO_LIVE = { trigger: 'on Go-live', amount: null, currency: null, percentage: 30, daysToPay: null };
const WARRANTY = { trigger: 'at the end of the warranty period', amount: null, currency: null, percentage: 10, daysToPay: null };
const PERIOD = { trigger: 'on receipt of a valid invoice', amount: null, currency: null, percentage: null, daysToPay: 45 };
const SILENCE = { deliverable: null, criterion: 'A deliverable is deemed accepted if the Client does not respond within the review period', measurable: true };
const OBLIGATION = { owedBy: 'supplier', kind: 'report', description: 'Report progress', dueRule: null, recurrence: null, noticeDays: null };

/** Clause 8.1 of the demo contract quotes the fee and the VAT basis. */
const FEE_QUOTE = 'The total fee is SAR 4,800,000';
const VAT_QUOTE = 'excluding VAT';
/** Clause 8.3 gives the payment period; clause 7.1 the review. */
const PERIOD_QUOTE: Quote = ['8.3', 'within forty-five (45) days of receipt'];
const REVIEW_QUOTE: Quote = ['7.1', 'within ten (10) working days of receipt'];
/** A citation id that names no citation: content composed before the contract basics are confirmed uses it, and cannot be approved. */
const NO_CITATION = '01a230a1-0000-7000-8000-0000000000c2';

interface Setup {
  id: string;
  /** The citations of the fee and of the VAT basis. */
  fee: string;
  vat: string;
  /** The payment term that gives the days to pay (clause 8.3). */
  period: Fact;
}

/** About the contract, as the project manager confirms it: the quotes are stored first, then the row that points at them. */
async function confirmContract(q: Query, o: { feeMinor?: string; currency?: string; digits?: number; days?: number } = {}): Promise<Setup> {
  const id = (await q('select app.uuidv7() as id'))[0]!.id as string;
  const clause = await passage(q, '8.1');
  const fee = await cite(q, 'contract_setup', id, clause, FEE_QUOTE);
  const vat = await cite(q, 'contract_setup', id, clause, VAT_QUOTE, 87);
  const period = await fact(q, 'payment_term', { ...PERIOD, daysToPay: o.days ?? 45 }, { quote: PERIOD_QUOTE });
  await q(
    `insert into contract_setup (id, org_id, project_id, client_party_id, fee_minor, currency, minor_digits, vat_basis, fee_citation_id, vat_citation_id,
       pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label, confirmed_by)
     values ($1, $2, $3, $4, $5, $6, $7, 'excluded', $8, $9, $10, $11, $12, $13, app.user_id())`,
    [id, DEMO.org, DEMO.project, DEMO.partyClient, o.feeMinor ?? '480000000', o.currency ?? 'SAR', o.digits ?? 2, fee, vat, ...linkValues(period)],
  );
  return { id, fee, vat, period };
}

/**
 * Clause 7.1: ten working days after a delivery, with silence counted as acceptance when a criterion
 * is linked. The rule's sentence is stored first, then the rule that points at it.
 */
async function reviewRule(q: Query, silence: Fact | null, label = 'Review each deliverable', unit = 'working_days'): Promise<string> {
  const id = (await q('select app.uuidv7() as id'))[0]!.id as string;
  const sentence = await cite(q, 'due_rule', id, await passage(q, REVIEW_QUOTE[0]), REVIEW_QUOTE[1]);
  await q(
    `insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, citation_id, event_kind, offset_n, offset_unit, offset_direction, on_silence,
       silence_fact_id, silence_fact_key, silence_fact_hash, silence_fact_label, confirmed_by, confirmed_on)
     values ($1, $2, $3, 'on_event', $4, 'client', 'clause', $5, 'delivery', 10, $6, 'after', $7, $8, $9, $10, $11, app.user_id(), $12)`,
    [id, DEMO.org, DEMO.project, label, sentence, unit, silence ? 'deemed_accepted' : 'nothing', ...linkValues(silence), TODAY],
  );
  return id;
}

/** Clause 6.2: every two weeks from a first date the manager typed. */
async function reportRule(q: Query, label = 'Written progress report'): Promise<string> {
  const [row] = await q(
    `insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, every_n, every_unit, first_on, confirmed_by, confirmed_on)
     values (app.uuidv7(), $1, $2, 'repeats', $3, 'supplier', 'manager', 2, 'weeks', '2027-03-11', app.user_id(), $4) returning id`,
    [DEMO.org, DEMO.project, label, TODAY],
  );
  return row!.id as string;
}

async function deliver(q: Query, task: string, o: { rule?: string | null; reviewDue?: string | null; pay?: Fact | null } = {}): Promise<string> {
  const [row] = await q(
    `insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, review_rule_id, review_due,
       pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label, recorded_by)
     values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, app.user_id()) returning id`,
    [DEMO.org, DEMO.project, planId(task), DEMO.partyClient, TODAY, o.rule ?? null, o.reviewDue ?? null, ...linkValues(o.pay ?? null)],
  );
  return row!.id as string;
}

/** The manager records an acceptance received by letter, as on the task sheet. */
const acceptByLetter = (q: Query, id: string, on = TODAY) =>
  q("update acceptance set status = 'accepted', accepted_on = $1, evidence = 'letter', version = version + 1 where id = $2", [on, id]);

/** A payment request's content, the shape packages/domain composes (PaymentRequestContent). */
interface Content {
  kind: 'payment_request';
  milestone: { taskId: string; label: string } | null;
  acceptance: { id: string; status: string; on: string | null; evidence: string; answeredBy: string | null; silenceCitationIds: string[] } | null;
  event: { on: string } | null;
  basis: {
    method: string;
    percentage: number | null;
    instalment: { id: string; key: string; hash: string; label: string };
    instalmentCitationIds: string[];
    feeMinor: string;
    currency: string;
    digits: number;
    feeCitationId: string;
  };
  amountMinor: string;
  rounded: boolean;
  vat: { basis: string; citationId: string | null };
  due: { term: { id: string; key: string; hash: string; label: string }; days: number; unit: string; citationIds: string[] };
  note: string;
}

/** What a payment request claims: the instalment, released by an acceptance or by an event the project manager entered. */
interface Claim {
  instalment: Fact;
  acceptance?: string;
  triggerOn?: string;
}

type Figures = Partial<{ method: string; feeMinor: string; currency: string; digits: number; amountMinor: string; days: number; unit: string }>;

/**
 * The content code would compose now, from the confirmed contract basics and the records, as the
 * acting manager reads them: who answered, how, the silence clause of a delivery counted as accepted,
 * and the quotes of the instalment and the payment period. Before the basics are confirmed it uses
 * the demo's figures and names no citation. `figures` replaces what a test needs to be wrong.
 */
async function paymentContent(q: Query, claim: Claim, figures: Figures = {}): Promise<Content> {
  const [setup] = await q(
    `select cs.fee_minor::text as fee, cs.currency, cs.minor_digits as digits, cs.fee_citation_id, cs.vat_basis, cs.vat_citation_id,
       cs.pay_fact_id, cs.pay_fact_key, cs.pay_fact_hash, cs.pay_fact_label, p.fields->'daysToPay' as days,
       (select c.id from citation c where c.subject_type = 'contract_item' and c.subject_id = cs.pay_fact_id order by c.id limit 1) as period_quote
     from contract_setup cs left join contract_item p on p.id = cs.pay_fact_id where cs.project_id = $1`,
    [DEMO.project],
  );
  let acceptance: Content['acceptance'] = null;
  let milestone: Content['milestone'] = null;
  if (claim.acceptance) {
    const [a] = await q(
      `select a.id, a.status, to_char(a.accepted_on, 'YYYY-MM-DD') as on, coalesce(a.evidence::text, 'other') as evidence, a.task_id, u.name as answered_by,
         coalesce((select jsonb_agg(c.id order by c.id) from citation c
                   where a.status = 'deemed' and c.subject_type = 'contract_item' and c.subject_id = a.deemed_fact_id), '[]') as silence
       from acceptance a left join app_user u on u.id = a.answered_by where a.id = $1`,
      [claim.acceptance],
    );
    acceptance = {
      id: a!.id as string,
      status: a!.status as string,
      on: a!.on as string | null,
      evidence: a!.evidence as string,
      answeredBy: a!.answered_by as string | null,
      silenceCitationIds: a!.silence as string[],
    };
    milestone = { taskId: a!.task_id as string, label: 'Solution design accepted' };
  }
  const method = figures.method ?? 'percentage';
  const feeMinor = figures.feeMinor ?? (setup?.fee as string | undefined) ?? '480000000';
  const digits = figures.digits ?? (setup?.digits as number | undefined) ?? 2;
  const { percentage, amount } = claim.instalment.fields as { percentage: number | null; amount: number | null };
  const exact = method === 'percentage' ? (Number(feeMinor) * Number(percentage)) / 100 : Number(amount) * 10 ** digits;
  const { id, key, hash, label } = claim.instalment;
  return {
    kind: 'payment_request',
    milestone,
    acceptance,
    event: claim.triggerOn ? { on: claim.triggerOn } : null,
    basis: {
      method,
      percentage,
      instalment: { id, key, hash, label },
      instalmentCitationIds: [claim.instalment.cited ?? NO_CITATION],
      feeMinor,
      currency: figures.currency ?? (setup?.currency as string | undefined) ?? 'SAR',
      digits,
      feeCitationId: (setup?.fee_citation_id as string | undefined) ?? NO_CITATION,
    },
    amountMinor: figures.amountMinor ?? String(Math.round(exact)),
    rounded: !Number.isInteger(exact),
    vat: { basis: (setup?.vat_basis as string | undefined) ?? 'excluded', citationId: (setup?.vat_citation_id as string | null | undefined) ?? null },
    due: {
      term: setup?.pay_fact_id
        ? { id: setup.pay_fact_id as string, key: setup.pay_fact_key as string, hash: setup.pay_fact_hash as string, label: setup.pay_fact_label as string }
        : { id: NO_CITATION, key: 'payment_term:none', hash: '0'.repeat(64), label: 'No payment period yet' },
      days: figures.days ?? (setup?.days as number | undefined) ?? 45,
      unit: figures.unit ?? 'calendar_days',
      citationIds: [(setup?.period_quote as string | undefined) ?? NO_CITATION],
    },
    note: '',
  };
}

/** Composes a payment request as code would, addressed to the client unless `to` says otherwise. `edit` makes the content wrong on purpose. */
async function compose(q: Query, o: Claim & { figures?: Figures; edit?: (c: Content) => Content; to?: string }): Promise<string> {
  const content = await paymentContent(q, o, o.figures);
  const [row] = await q(
    `insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, acceptance_id,
       trigger_fact_id, trigger_fact_key, trigger_fact_hash, trigger_fact_label, trigger_on, content, created_by)
     values (app.uuidv7(), $1, $2, 'payment_request', 'Payment request', 'en', $3, $4, $5, $6, $7, $8, $9, $10, app.user_id()) returning id`,
    [DEMO.org, DEMO.project, o.to ?? DEMO.partyClient, o.acceptance ?? null, ...linkValues(o.instalment), o.triggerOn ?? null, o.edit ? o.edit(content) : content],
  );
  return row!.id as string;
}

/** Replaces a draft's content, as editing or composing again does. */
const setContent = (q: Query, id: string, content: object) =>
  q('update outgoing set content = $1, version = version + 1 where id = $2', [content, id]);

async function action(q: Query, task: string, subjectType: string, subjectId: string): Promise<string> {
  const [row] = await q(
    `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, input_key, status, kept, dropped)
     values (app.uuidv7(), $1, $2, $3, $4, $5, app.user_id(), $6, 'succeeded', 4, 1) returning id`,
    [DEMO.org, DEMO.project, task, subjectType, subjectId, 'a'.repeat(64)],
  );
  return row!.id as string;
}

async function actionEvent(q: Query, actionId: string, event = 'approved'): Promise<string> {
  const [row] = await q(
    'insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id) values (app.uuidv7(), $1, $2, $3, $4, app.user_id()) returning id',
    [DEMO.org, DEMO.project, actionId, event],
  );
  return row!.id as string;
}

type Facts = Awaited<ReturnType<typeof facts>>;

/** The facts a reading review would have confirmed, with their quotes: the 20% and 10% instalments and the acceptance criterion of clause 7.3. */
async function facts(q: Query) {
  return {
    instalment: await fact(q, 'payment_term', INSTALMENT, { quote: ['8.2', '20% on acceptance of the solution design document'] }),
    signature: await fact(q, 'payment_term', SIGNATURE, { quote: ['8.2', '10% on signature'] }),
    criterion: await fact(q, 'acceptance_criterion', SILENCE),
  };
}

/** One row of each kind, built through the same calls the app makes. */
interface World {
  facts: Facts;
  contract: Setup;
  setup: string;
  rules: { review: string; report: string };
  mark: string;
  /** Accepted by Salma in the app; its payment request was approved and sent. */
  shared: string;
  /** Delivered, not yet shared with the client. */
  waiting: string;
  /** Delivered and shared with the client, who has not answered yet. */
  asked: string;
  /** Sent, shared with the team, the sponsor and observers. */
  sent: string;
  /** A draft for a payment event the project manager entered. */
  draft: string;
  approval: string;
  actions: { team: string; manager: string };
  events: { team: string; manager: string };
}

async function world(q: Query): Promise<World> {
  await actAs(q, U.layla.id);
  const f = await facts(q);
  const setup = await confirmContract(q);
  const review = await reviewRule(q, f.criterion);
  const report = await reportRule(q);
  const [mark] = await q("insert into due_mark (id, org_id, project_id, rule_id, occurs_on, status, marked_by) values (app.uuidv7(), $1, $2, $3, '2027-03-11', 'done', app.user_id()) returning id", [
    DEMO.org, DEMO.project, report,
  ]);
  const shared = await deliver(q, 'm2', { rule: review, reviewDue: '2027-03-24', pay: f.instalment });
  await share(q, shared, 1);
  await actAs(q, U.salma.id);
  await answer(q, shared, 2, true);
  await actAs(q, U.layla.id);
  const sent = await compose(q, { acceptance: shared, instalment: f.instalment });
  await approve(q, sent, 1);
  await markSent(q, sent, 2, ['team', 'sponsor', 'observer'], TODAY, '2027-04-24');
  const [approval] = await q('select id from outgoing_approval where outgoing_id = $1', [sent]);
  const waiting = await deliver(q, 'm3', { rule: review });
  const asked = await deliver(q, 'm4', { rule: review, reviewDue: '2027-03-24' });
  await share(q, asked, 1);
  const draft = await compose(q, { triggerOn: '2027-01-10', instalment: f.signature });
  const manager = await action(q, 'read_documents', 'extraction_run', READING.run);
  const managerEvent = await actionEvent(q, manager);
  await actAs(q, U.yousef.id);
  const team = await action(q, 'draft_progress', 'progress_draft', '01a230a1-0000-7000-8000-0000000000c1');
  const teamEvent = await actionEvent(q, team);
  await actAs(q, U.layla.id);
  return {
    facts: f,
    contract: setup,
    setup: setup.id,
    rules: { review, report },
    mark: mark!.id as string,
    shared,
    waiting,
    asked,
    sent,
    draft,
    approval: approval!.id as string,
    actions: { team, manager },
    events: { team: teamEvent, manager: managerEvent },
  };
}

const ROLES = {
  manager: U.layla.id,
  coManager: U.hana.id,
  team: U.yousef.id,
  sponsor: U.omar.id,
  client: U.salma.id,
  /** A client representative on the demo project for a party the deliveries are not owed to. */
  secondClient: SECOND_CLIENT.rep.id,
  vendor: U.rami.id,
  observer: OBSERVER.id,
  owner: U.faris.id,
  admin: U.maha.id,
  portfolioLead: U.noura.id,
  otherOrganisation: OTHER.pm.id,
} as const;
type RoleKey = keyof typeof ROLES;
const ROLE_KEYS = Object.keys(ROLES) as RoleKey[];

/** Acts as the role in the demo organisation; the other organisation's manager points the context at it too. */
const actAsRole = (q: Query, role: RoleKey) => actAs(q, ROLES[role]);

/** 'ok', or 'refused' for no rows or a permission or row-level refusal; any other failure keeps its SQLSTATE. */
const verdict = (outcome: string) => (outcome === 'ok' ? 'ok' : outcome === 'none' || outcome === '42501' ? 'refused' : outcome);
const expected = (allowed: readonly RoleKey[]) => Object.fromEntries(ROLE_KEYS.map((r) => [r, allowed.includes(r) ? 'ok' : 'refused']));

const TABLES = ['contract_setup', 'due_rule', 'due_mark', 'acceptance', 'outgoing', 'outgoing_approval', 'assistant_action', 'assistant_action_event'] as const;
type Table = (typeof TABLES)[number];

const MANAGERS: RoleKey[] = ['manager', 'coManager'];

/**
 * The rows of the world each role reads in the tables (docs/living-plans.md section 13). Anyone not
 * listed reads none: the deliveries and the documents are the managers', and everyone else reads them
 * through the functions below.
 */
const SEES: Record<Table, Partial<Record<RoleKey, number>>> = {
  contract_setup: { manager: 1, coManager: 1 },
  due_rule: { manager: 2, coManager: 2 },
  due_mark: { manager: 1, coManager: 1 },
  acceptance: { manager: 3, coManager: 3 },
  outgoing: { manager: 2, coManager: 2 },
  outgoing_approval: { manager: 1, coManager: 1 },
  assistant_action: { manager: 2, coManager: 2, team: 1 },
  assistant_action_event: { manager: 2, coManager: 2, team: 1 },
};

/** The rows of the world each role reads through the two functions for people who are not managers. */
const READS_THROUGH: Record<'shared_outgoing' | 'my_party_acceptances', Partial<Record<RoleKey, number>>> = {
  // The sent request, shared with the team, the sponsor and observers, and addressed to Qamar.
  shared_outgoing: { team: 1, sponsor: 1, observer: 1, client: 1 },
  // The two deliveries Salma was asked about: the one they accepted and the one still waiting for them.
  my_party_acceptances: { client: 2 },
};

const worldRows = (w: World): Record<Table, string[]> => ({
  contract_setup: [w.setup],
  due_rule: [w.rules.review, w.rules.report],
  due_mark: [w.mark],
  acceptance: [w.shared, w.waiting, w.asked],
  outgoing: [w.sent, w.draft],
  outgoing_approval: [w.approval],
  assistant_action: [w.actions.team, w.actions.manager],
  assistant_action_event: [w.events.team, w.events.manager],
});

/** A row of the world, and who may change or delete it. */
interface Target {
  row: (w: World) => string;
  allowed: RoleKey[];
}

/** One change per table, aimed at each row that tells the roles apart, and who may make it. */
const UPDATES: Record<Table, { sql: string; targets: Target[] }> = {
  contract_setup: { sql: "update contract_setup set vat_basis = 'included', version = version + 1 where id = $1 returning id", targets: [{ row: (w) => w.setup, allowed: ['manager'] }] },
  due_rule: { sql: 'update due_rule set remind_days = 3, version = version + 1 where id = $1 returning id', targets: [{ row: (w) => w.rules.report, allowed: MANAGERS }] },
  due_mark: { sql: "update due_mark set note = 'Changed' where id = $1 returning id", targets: [{ row: (w) => w.mark, allowed: [] }] },
  acceptance: {
    sql: "update acceptance set delivered_on = '2027-03-11', version = version + 1 where id = $1 returning id",
    targets: [
      { row: (w) => w.waiting, allowed: MANAGERS },
      // Shared with Salma and not answered yet: they answer through app.answer_acceptance, never by changing the row.
      { row: (w) => w.asked, allowed: MANAGERS },
    ],
  },
  outgoing: {
    sql: "update outgoing set title = 'Payment request (edited)', version = version + 1 where id = $1 returning id",
    targets: [
      { row: (w) => w.draft, allowed: MANAGERS },
      // Sent, and shared with the team, the sponsor, observers and Qamar: nobody changes it.
      { row: (w) => w.sent, allowed: [] },
    ],
  },
  outgoing_approval: { sql: 'update outgoing_approval set approved_at = now() where id = $1 returning id', targets: [{ row: (w) => w.approval, allowed: [] }] },
  assistant_action: { sql: 'update assistant_action set kept = 9 where id = $1 returning id', targets: [{ row: (w) => w.actions.team, allowed: [] }] },
  assistant_action_event: { sql: "update assistant_action_event set event = 'rejected' where id = $1 returning id", targets: [{ row: (w) => w.events.team, allowed: [] }] },
};

const DELETES: Record<Table, Target[]> = {
  contract_setup: [{ row: (w) => w.setup, allowed: [] }],
  due_rule: [{ row: (w) => w.rules.report, allowed: [] }],
  due_mark: [{ row: (w) => w.mark, allowed: MANAGERS }],
  acceptance: [
    { row: (w) => w.waiting, allowed: ['manager'] },
    { row: (w) => w.asked, allowed: ['manager'] },
    // Accepted, with its payment request sent.
    { row: (w) => w.shared, allowed: [] },
  ],
  outgoing: [
    { row: (w) => w.draft, allowed: [] },
    { row: (w) => w.sent, allowed: [] },
  ],
  outgoing_approval: [{ row: (w) => w.approval, allowed: [] }],
  assistant_action: [{ row: (w) => w.actions.team, allowed: [] }],
  assistant_action_event: [{ row: (w) => w.events.team, allowed: [] }],
};

/** What each role gets from every update and delete of the matrix, keyed by table, statement and target. */
async function writeVerdicts(q: Query, w: World, table: Table): Promise<Record<string, Record<string, string>>> {
  const got: Record<string, Record<string, string>> = {};
  const attempts: [string, string, Target][] = [
    ...UPDATES[table].targets.map((t, i): [string, string, Target] => [`update ${i}`, UPDATES[table].sql, t]),
    ...DELETES[table].map((t, i): [string, string, Target] => [`delete ${i}`, `delete from ${table} where id = $1 returning id`, t]),
  ];
  for (const [name, sql, target] of attempts) {
    got[name] = {};
    for (const role of ROLE_KEYS) {
      await actAsRole(q, role);
      got[name][role] = verdict(await attempt(q, sql, [target.row(w)]));
    }
  }
  return got;
}

const expectedWrites = (table: Table) =>
  Object.fromEntries([
    ...UPDATES[table].targets.map((t, i) => [`update ${i}`, expected(t.allowed)]),
    ...DELETES[table].map((t, i) => [`delete ${i}`, expected(t.allowed)]),
  ]);

/** What exists before the inserts are tried: the facts, two rules, a draft, and one Deputy action each for Layla and Yousef. */
interface Before {
  instalment: Fact;
  /** A payment request's content, composed by the project manager for the inserts to use. */
  content: Content;
  report: string;
  draft: string;
  actions: { team: string; manager: string };
}

async function before(q: Query): Promise<Before> {
  await actAs(q, U.layla.id);
  const f = await facts(q);
  const report = await reportRule(q);
  const draft = await compose(q, { triggerOn: '2027-01-10', instalment: f.signature });
  const content = await paymentContent(q, { triggerOn: '2027-08-31', instalment: f.instalment });
  const manager = await action(q, 'read_documents', 'extraction_run', READING.run);
  await actAs(q, U.yousef.id);
  const team = await action(q, 'draft_progress', 'progress_draft', '01a230a1-0000-7000-8000-0000000000c1');
  return { instalment: f.instalment, content, report, draft, actions: { team, manager } };
}

/** One insert per table, each with the acting person in its "who" column, and who may make it. */
const INSERTS: Record<Table, { run: (q: Query, b: Before) => Promise<string>; allowed: RoleKey[] }[]> = {
  contract_setup: [
    {
      // The client party alone: a fee would need its quote first, and the quotes have a test of their own.
      run: (q) =>
        attempt(q, "insert into contract_setup (id, org_id, project_id, client_party_id, vat_basis, confirmed_by) values (app.uuidv7(), $1, $2, $3, 'not_stated', app.user_id()) returning id", [
          DEMO.org, DEMO.project, DEMO.partyClient,
        ]),
      allowed: ['manager'],
    },
  ],
  due_rule: [
    {
      run: (q) =>
        attempt(q, "insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, confirmed_by, confirmed_on) values (app.uuidv7(), $1, $2, 'ongoing', 'Confidentiality', 'both', 'manager', app.user_id(), $3) returning id", [
          DEMO.org, DEMO.project, TODAY,
        ]),
      allowed: MANAGERS,
    },
  ],
  due_mark: [
    {
      run: (q, b) =>
        attempt(q, "insert into due_mark (id, org_id, project_id, rule_id, occurs_on, status, marked_by) values (app.uuidv7(), $1, $2, $3, '2027-03-25', 'not_needed', app.user_id()) returning id", [
          DEMO.org, DEMO.project, b.report,
        ]),
      allowed: MANAGERS,
    },
  ],
  acceptance: [
    {
      run: (q) =>
        attempt(q, 'insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, recorded_by) values (app.uuidv7(), $1, $2, $3, $4, $5, app.user_id()) returning id', [
          DEMO.org, DEMO.project, planId('m2'), DEMO.partyClient, TODAY,
        ]),
      allowed: MANAGERS,
    },
  ],
  outgoing: [
    {
      run: (q, b) =>
        attempt(
          q,
          `insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, trigger_fact_id, trigger_fact_key, trigger_fact_hash, trigger_fact_label,
             trigger_on, content, created_by)
           values (app.uuidv7(), $1, $2, 'payment_request', 'Payment request', 'en', $3, $4, $5, $6, $7, '2027-08-31', $8, app.user_id()) returning id`,
          [DEMO.org, DEMO.project, DEMO.partyClient, ...linkValues(b.instalment), b.content],
        ),
      allowed: MANAGERS,
    },
  ],
  outgoing_approval: [
    {
      run: (q, b) =>
        attempt(q, 'insert into outgoing_approval (id, org_id, project_id, outgoing_id, content_hash, approved_by) values (app.uuidv7(), $1, $2, $3, $4, app.user_id()) returning id', [
          DEMO.org, DEMO.project, b.draft, 'b'.repeat(64),
        ]),
      allowed: [],
    },
  ],
  assistant_action: [
    {
      run: (q) =>
        attempt(q, "insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, input_key, status) values (app.uuidv7(), $1, $2, 'brief_topic', 'meeting_brief', app.uuidv7(), app.user_id(), $3, 'failed') returning id", [
          DEMO.org, DEMO.project, 'c'.repeat(64),
        ]),
      allowed: ['manager', 'coManager', 'team', 'sponsor'],
    },
  ],
  assistant_action_event: [
    // On Layla's action: the managers record what became of any answer.
    {
      run: (q, b) =>
        attempt(q, "insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id) values (app.uuidv7(), $1, $2, $3, 'rejected', app.user_id()) returning id", [
          DEMO.org, DEMO.project, b.actions.manager,
        ]),
      allowed: MANAGERS,
    },
    // On Yousef's action: they record what became of their own.
    {
      run: (q, b) =>
        attempt(q, "insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id) values (app.uuidv7(), $1, $2, $3, 'rejected', app.user_id()) returning id", [
          DEMO.org, DEMO.project, b.actions.team,
        ]),
      allowed: ['manager', 'coManager', 'team'],
    },
  ],
};

describe('row-level security, role by role (docs/living-plans.md section 13)', () => {
  it.each(TABLES)('%s: each role reads exactly the rows it may', async (table) => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const ids = worldRows(await world(q))[table];
      const seen: Record<string, number> = {};
      for (const role of ROLE_KEYS) {
        await actAsRole(q, role);
        seen[role] = await count(q, `select count(*) as n from ${table} where id = any($1::uuid[])`, [ids]);
      }
      expect(seen).toEqual(Object.fromEntries(ROLE_KEYS.map((r) => [r, SEES[table][r] ?? 0])));
    });
  });

  it.each(TABLES)('%s: each role inserts only what it may', async (table) => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const b = await before(q);
      for (const [i, insert] of INSERTS[table].entries()) {
        const got: Record<string, string> = {};
        for (const role of ROLE_KEYS) {
          await actAsRole(q, role);
          got[role] = verdict(await insert.run(q, b));
        }
        expect([i, got]).toEqual([i, expected(insert.allowed)]);
      }
    });
  });

  it.each(TABLES)('%s: each role changes and deletes only what it may', async (table) => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await writeVerdicts(q, await world(q), table)).toEqual(expectedWrites(table));
    });
  });

  it.each(Object.keys(READS_THROUGH) as (keyof typeof READS_THROUGH)[])('app.%s: each role reads exactly the rows it may', async (fn) => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await world(q);
      const seen: Record<string, number> = {};
      for (const role of ROLE_KEYS) {
        await actAsRole(q, role);
        seen[role] = await count(q, `select count(*) as n from app.${fn}($1)`, [DEMO.project]);
      }
      expect(seen).toEqual(Object.fromEntries(ROLE_KEYS.map((r) => [r, READS_THROUGH[fn][r] ?? 0])));
    });
  });

  it('a sent document reaches only the roles it was shared with and the party it is addressed to, once sent', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const w = await world(q);
      const shared = async () => (await q('select id from app.shared_outgoing($1)', [DEMO.project])).map((r) => r.id);
      for (const role of ['team', 'sponsor', 'observer', 'client'] as const) {
        await actAsRole(q, role);
        expect([role, await shared()]).toEqual([role, [w.sent]]);
      }
      await actAsRole(q, 'manager');
      // The world's draft claims the signature instalment; a second document claims another one.
      const goLive = await fact(q, 'payment_term', GO_LIVE, { quote: ['8.2', '30% on Go-live'] });
      const draft = await compose(q, { triggerOn: '2027-08-31', instalment: goLive });
      await approve(q, draft, 1);
      await actAsRole(q, 'sponsor');
      expect(await shared()).toEqual([w.sent]);
      await actAsRole(q, 'manager');
      await markSent(q, draft, 2, ['sponsor']);
      // The second client's representative reads nothing addressed to Qamar, and Rami nothing at all.
      for (const [role, n] of [['team', 1], ['sponsor', 2], ['observer', 1], ['client', 2], ['secondClient', 0], ['vendor', 0]] as const) {
        await actAsRole(q, role);
        expect([role, (await shared()).length]).toEqual([role, n]);
      }
    });
  });
});

describe('the write policies on their own', () => {
  /** A policy that lets everyone read every row, committed for one test and dropped after it. */
  const readsAll = (table: Table) => `${table}_reads_all_for_test`;

  it('with every row readable by everyone, each role still changes and deletes only what it may', async () => {
    // Only the managers read most of these rows, so in the matrix above a refusal may come from the
    // read policy. Here everyone reads everything, and a refusal can only come from the update and
    // delete policies, the grants and the triggers.
    await owner.commitAs(null, null, async (q) => {
      for (const table of TABLES) await q(`create policy ${readsAll(table)} on ${table} for select using (true)`);
    });
    try {
      await app.as(U.layla.id, DEMO.org, async (q) => {
        const w = await world(q);
        for (const table of TABLES) {
          const ids = worldRows(w)[table];
          for (const role of ROLE_KEYS) {
            await actAsRole(q, role);
            expect([table, role, await count(q, `select count(*) as n from ${table} where id = any($1::uuid[])`, [ids])]).toEqual([table, role, ids.length]);
          }
          expect([table, await writeVerdicts(q, w, table)]).toEqual([table, expectedWrites(table)]);
        }
      });
    } finally {
      await owner.commitAs(null, null, async (q) => {
        for (const table of TABLES) await q(`drop policy if exists ${readsAll(table)} on ${table}`);
      });
    }
  });
});

describe('what people who are not managers read (docs/living-plans.md 7 and 13)', () => {
  /** Everything of a fact that carries the reading's words, or finds the fact: its id, key, fingerprint and label. */
  const traces = (...links: { id: string; key: string; hash: string; label: string }[]) => links.flatMap((l) => [l.id, l.key, l.hash, l.label]);

  it('a sent document comes without the facts it rests on, and each quote as its clause number only', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const w = await world(q);
      const forbidden = [
        ...traces(w.facts.instalment, w.contract.period, w.facts.criterion),
        INSTALMENT.trigger,
        PERIOD.trigger,
        FEE_QUOTE,
        VAT_QUOTE,
        PERIOD_QUOTE[1],
        '20% on acceptance',
      ];
      for (const role of ['team', 'sponsor', 'observer', 'client'] as const) {
        await actAsRole(q, role);
        const rows = await q('select * from app.shared_outgoing($1)', [DEMO.project]);
        expect([role, rows.length]).toEqual([role, 1]);
        const [row] = rows as { id: string; content: Content; clauses: Record<string, string | null> }[];
        expect(Object.keys(row!).sort()).toEqual(
          [
            'clauses', 'content', 'due_on', 'id', 'invoice_received_on', 'kind', 'language', 'outcome', 'outcome_on', 'sent_by_name', 'sent_on', 'sequence', 'title', 'to_party_id',
            // From step 3c: who it went to and, for a report, its kind, audience and period.
            'recipients', 'report_kind', 'audience', 'period_from', 'period_to',
          ].sort(),
        );
        // Who sent it, so the reader knows whose copy has the full text.
        expect([role, (row as { sent_by_name?: string }).sent_by_name]).toEqual([role, 'Layla Haddad']);
        expect([role, 'instalment' in row!.content.basis, 'term' in row!.content.due]).toEqual([role, false, false]);
        const text = JSON.stringify(row);
        for (const trace of forbidden) expect([role, trace, text.includes(trace)]).toEqual([role, trace, false]);
        // The amount, the instalment's share and the clause numbers stay, so the document still reads "Clause 8.1".
        expect([row!.content.amountMinor, row!.content.basis.percentage]).toEqual(['96000000', 20]);
        expect(row!.clauses).toEqual({
          [w.facts.instalment.cited!]: '8.2',
          [w.contract.fee]: '8.1',
          [w.contract.vat]: '8.1',
          [w.contract.period.cited!]: '8.3',
        });
      }
    });
  });

  it('a payment that no delivery releases reaches its reader with what released it in the contract’s words, never with what a manager wrote of it', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q);
      const id = await compose(q, { triggerOn: '2027-01-10', instalment: f.signature });
      await q("update outgoing set trigger_note = 'Salma told me on the phone' where id = $1", [id]);
      await approve(q, id, 1);
      await markSent(q, id, 2, ['sponsor']);
      for (const role of ['sponsor', 'client'] as const) {
        await actAsRole(q, role);
        const [row] = (await q('select * from app.shared_outgoing($1) where id = $2', [DEMO.project, id])) as { content: Record<string, unknown> }[];
        expect([role, row!.content.event]).toEqual([role, { on: '2027-01-10', what: f.signature.label }]);
        expect([role, JSON.stringify(row).includes('on the phone')]).toEqual([role, false]);
        expect([role, (await q("select id from app.search_memory($1, 'phone')", [DEMO.project])).length]).toEqual([role, 0]);
      }
    });
  });

  it('a delivery reaches its party’s representative once they are asked, without its rule, instalment or criterion', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const w = await world(q);
      await actAsRole(q, 'client');
      const rows = await q('select * from app.my_party_acceptances($1)', [DEMO.project]);
      // Both delivered on 10 March, so they are listed by name.
      expect(rows.map((r) => [r.id, r.task_name, r.status])).toEqual([
        [w.asked, 'Release for user acceptance testing', 'delivered'],
        [w.shared, 'Solution design accepted', 'accepted'],
      ]);
      expect(Object.keys(rows[0]!).sort()).toEqual(
        [
          'accepted_on', 'answered_at', 'answered_by', 'defects_note', 'defects_on', 'delivered_on', 'evidence', 'evidence_note', 'id', 'review_due', 'round',
          'shared_at', 'status', 'task_id', 'task_name', 'version',
        ].sort(),
      );
      const text = JSON.stringify(rows);
      for (const trace of [...traces(w.facts.instalment, w.facts.criterion), w.rules.review, INSTALMENT.trigger, SILENCE.criterion]) {
        expect([trace, text.includes(trace)]).toEqual([trace, false]);
      }
    });
  });

  it('a note a manager wrote about an answer received outside the app stays with the managers', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const byLetter = await deliver(q, 'm2');
      await share(q, byLetter, 1);
      await q("update acceptance set status = 'accepted', accepted_on = $1, evidence = 'letter', evidence_note = 'Signed by the deputy director', version = version + 1 where id = $2", [
        TODAY, byLetter,
      ]);
      const inApp = await deliver(q, 'm3');
      await share(q, inApp, 1);
      await actAs(q, U.salma.id);
      await answer(q, inApp, 2, false, 'The interface list is incomplete.');
      expect(
        (await q('select id, status, evidence, evidence_note, defects_note from app.my_party_acceptances($1)', [DEMO.project])).map((r) => [
          r.id, r.status, r.evidence, r.evidence_note, r.defects_note,
        ]),
      ).toEqual([
        [inApp, 'defects', null, null, 'The interface list is incomplete.'],
        [byLetter, 'accepted', 'letter', null, null],
      ]);
    });
  });
});

describe('the status functions', () => {
  const STATUS_CALLS: [string, (q: Query, w: World) => Promise<unknown>][] = [
    ['share_acceptance', (q, w) => share(q, w.waiting, 1)],
    ['record_deemed_acceptance', (q, w) => deem(q, w.waiting, 1, '2027-03-25', '2027-03-26')],
    ['approve_outgoing', (q, w) => approve(q, w.draft, 1)],
    ['reopen_outgoing', (q, w) => reopen(q, w.draft, 1)],
    ['cancel_outgoing', (q, w) => cancel(q, w.draft, 1)],
    ['mark_outgoing_sent', (q, w) => markSent(q, w.draft, 1)],
    ['set_invoice_received', (q, w) => invoiceReceived(q, w.sent, 3, TODAY, '2027-04-24')],
    ['set_outgoing_outcome', (q, w) => setOutcome(q, w.sent, 3, 'paid', TODAY)],
    ['correct_payment_day', (q, w) => correctDay(q, w.sent, 3, 'paid', null)],
  ];

  it.each(STATUS_CALLS)('%s refuses everyone but the project manager, the owner and the portfolio lead included', async (_name, call) => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const w = await world(q);
      const others = ['coManager', 'team', 'sponsor', 'client', 'secondClient', 'vendor', 'observer', 'owner', 'admin', 'portfolioLead'] as const;
      expect([...others, 'manager', 'otherOrganisation'].sort()).toEqual([...ROLE_KEYS].sort());
      for (const role of others) {
        await actAsRole(q, role);
        expect([role, await code(call(q, w))]).toEqual([role, '42501']);
      }
    });
  });

  it('only the client’s representative answers: the managers, the team and the owner are refused', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const w = await world(q);
      await share(q, w.waiting, 1);
      for (const role of ['manager', 'coManager', 'team', 'sponsor', 'observer', 'owner', 'secondClient'] as const) {
        await actAsRole(q, role);
        expect([role, await code(answer(q, w.waiting, 2, true))]).toEqual([role, '42501']);
      }
      await actAsRole(q, 'client');
      expect((await answer(q, w.waiting, 2, true))[0]!.v).toBe(3);
    });
  });

  it('a row of another organisation is not found', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(share(q, OTHER.acceptance, 1)).rejects.toThrow(/acceptance not found/);
      await expect(approve(q, OTHER.outgoing, 1)).rejects.toThrow(/document not found/);
      await expect(markSent(q, OTHER.outgoing, 2)).rejects.toThrow(/document not found/);
      // The other organisation's manager, pointing the context at the demo organisation, is refused too.
      const w = await world(q);
      await actAsRole(q, 'otherOrganisation');
      expect(await code(approve(q, w.draft, 1))).toBe('42501');
    });
  });

  it('a stale row version is refused', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const w = await world(q);
      await expect(share(q, w.waiting, 7)).rejects.toThrow(/version_conflict/);
      await expect(approve(q, w.draft, 7)).rejects.toThrow(/version_conflict/);
    });
  });
});

describe('the client answers in the app', () => {
  it('only once asked, only for their own party, once, and nothing else changes', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q);
      const id = await deliver(q, 'm2', { rule: await reviewRule(q, f.criterion), reviewDue: '2027-03-24', pay: f.instalment });
      await compose(q, { triggerOn: '2027-01-10', instalment: f.signature });
      const plan = async () => q('select id, version, status, percent_complete from plan_task order by id');
      const outgoing = async () => q('select id, version, status from outgoing order by id');
      const [planBefore, outgoingBefore] = [await plan(), await outgoing()];

      await actAs(q, U.rami.id);
      expect(await code(answer(q, id, 1, true))).toBe('42501');
      await actAs(q, ELSEWHERE.rep.id);
      expect(await code(answer(q, id, 1, true))).toBe('42501');
      await actAs(q, U.salma.id);
      const asked = () => count(q, 'select count(*) as n from app.my_party_acceptances($1)', [DEMO.project]);
      expect(await asked()).toBe(0);
      await expect(answer(q, id, 1, true)).rejects.toThrow(/notShared/);

      await actAs(q, U.layla.id);
      expect((await share(q, id, 1))[0]!.v).toBe(2);
      // The representative of another client party on the same project neither sees nor answers it.
      await actAs(q, SECOND_CLIENT.rep.id);
      expect(await asked()).toBe(0);
      expect(await code(answer(q, id, 2, true))).toBe('42501');
      const asks = () => q('select * from app.my_party_asked($1)', [DEMO.project]);
      expect(await asks()).toEqual([]);
      await actAs(q, U.salma.id);
      expect(await asked()).toBe(1);
      expect(await count(q, 'select count(*) as n from acceptance')).toBe(0);
      // What it hands over is named once a manager ties the milestone to it, and to nobody else; the days and the silence are the contract's.
      const told = { task_id: planId('m2'), review_days: 10, silence_accepts: true };
      expect(await asks()).toEqual([{ ...told, things: [] }]);
      await actAs(q, U.layla.id);
      expect(await asks()).toEqual([]);
      const handed = await fact(q, 'deliverable', { title: 'Solution design document' }, { quote: null });
      await q(
        `insert into record_link (id, org_id, project_id, from_type, from_fact_id, from_fact_key, from_fact_hash, from_fact_label, to_type, to_id, relation, created_by)
         values (gen_random_uuid(), $1, $2, 'deliverable', $3, 'k', $4, 'Solution design document', 'plan_task', $5, 'related', $6)`,
        [DEMO.org, DEMO.project, handed.id, handed.hash, planId('m2'), U.layla.id],
      );
      await actAs(q, U.salma.id);
      expect(await asks()).toEqual([{ ...told, things: ['Solution design document'] }]);
      // So is one that nobody tied but whose own date is the milestone's end, and not one that is due some days after it.
      await actAs(q, U.layla.id);
      for (const [title, days] of [['Annex B, completed', 0], ['Lessons of the design', 5]] as const) {
        const due = await fact(q, 'deliverable', { title }, { quote: null });
        await q(
          `insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, fact_fact_id, fact_fact_key, fact_fact_hash, fact_fact_label,
             anchor, anchor_task_id, offset_n, offset_unit, offset_direction, confirmed_by, confirmed_on)
           values (app.uuidv7(), $1, $2, 'once', $7, 'supplier', 'fact', $3, $4, $5, $7, 'task_finish', $6, $8, 'calendar_days', 'after', app.user_id(), $9)`,
          [DEMO.org, DEMO.project, due.id, due.key, due.hash, planId('m2'), title, days, TODAY],
        );
      }
      await actAs(q, U.salma.id);
      expect(await asks()).toEqual([{ ...told, things: ['Annex B, completed', 'Solution design document'] }]);
      // The rule itself, which Scope and quality reads by, tells her nothing.
      expect(await q('select * from app.deliverable_tasks($1)', [DEMO.project])).toEqual([]);
      // An answer cannot come before the delivery.
      await expect(answer(q, id, 2, true, null, '2027-03-09')).rejects.toThrow(/check constraint/);
      expect((await answer(q, id, 2, true, 'Accepted at the steering meeting.', '2027-03-12'))[0]!.v).toBe(3);
      await expect(answer(q, id, 3, false, 'Changed my mind.')).rejects.toThrow(/alreadyAnswered/);

      await actAs(q, U.layla.id);
      expect((await q('select status, accepted_on::text, evidence, evidence_note, answered_by from acceptance where id = $1', [id]))[0]).toEqual({
        status: 'accepted',
        accepted_on: '2027-03-12',
        evidence: 'in_app',
        evidence_note: 'Accepted at the steering meeting.',
        answered_by: U.salma.id,
      });
      expect(await plan()).toEqual(planBefore);
      expect(await outgoing()).toEqual(outgoingBefore);
    });
  });

  it('listing defects records the note and the date, and the client cannot change their answer', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = await deliver(q, 'm2');
      await share(q, id, 1);
      await actAs(q, U.salma.id);
      await expect(answer(q, id, 2, false, 'Section 5 is missing.', '2027-03-09')).rejects.toThrow(/check constraint/);
      await answer(q, id, 2, false, 'Section 5 is missing.', '2027-03-15');
      expect((await q('select status, defects_on::text, defects_note from app.my_party_acceptances($1) where id = $2', [DEMO.project, id]))[0]).toEqual({
        status: 'defects',
        defects_on: '2027-03-15',
        defects_note: 'Section 5 is missing.',
      });
      expect(await q("update acceptance set status = 'accepted' where id = $1 returning id", [id])).toEqual([]);
    });
  });
});

describe('counting a silent delivery as accepted', () => {
  it('needs a date after the review ended and no later than today, and a rule that links a confirmed criterion', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const proposed = await fact(q, 'acceptance_criterion', SILENCE, { status: 'proposed' });
      const id = await deliver(q, 'm2', { rule: await reviewRule(q, f.criterion), reviewDue: '2027-03-24' });
      for (const on of ['2027-03-24', '2027-03-20', '2027-03-27']) {
        await expect(deem(q, id, 1, on, '2027-03-26')).rejects.toThrow(/reviewNotEnded/);
      }
      const silent = await deliver(q, 'm3', { rule: await reviewRule(q, null, 'Review, no silence clause'), reviewDue: '2027-03-24' });
      await expect(deem(q, silent, 1, '2027-03-25', '2027-03-26')).rejects.toThrow(/deemedNeedsClause/);
      const unconfirmed = await deliver(q, 'm4', { rule: await reviewRule(q, proposed, 'Review, criterion not confirmed'), reviewDue: '2027-03-24' });
      await expect(deem(q, unconfirmed, 1, '2027-03-25', '2027-03-26')).rejects.toThrow(/deemedNeedsClause/);
      const noReview = await deliver(q, 'm5');
      await expect(deem(q, noReview, 1, '2027-03-25', '2027-03-26')).rejects.toThrow(/reviewNotEnded/);

      expect((await deem(q, id, 1, '2027-03-25', '2027-03-26'))[0]!.v).toBe(2);
      expect((await q('select status, deemed_on::text, accepted_on::text, deemed_fact_id, deemed_fact_key from acceptance where id = $1', [id]))[0]).toEqual({
        status: 'deemed',
        deemed_on: '2027-03-25',
        accepted_on: '2027-03-25',
        deemed_fact_id: f.criterion.id,
        deemed_fact_key: f.criterion.key,
      });
      await expect(deem(q, id, 2, '2027-03-26', '2027-03-26')).rejects.toThrow(/alreadyAnswered/);
    });
  });

  it('needs the criterion to be of the current reading and of the right kind, and the rule to be active', async () => {
    // The database owner writes what only a reading writes: a fact read from the contract, and a new reading.
    await owner.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [read] = await q(
        `insert into contract_item (id, org_id, project_id, run_id, kind, fields, origin, review_status, reviewed_by, reviewed_at)
         values (app.uuidv7(), $1, $2, $3, 'acceptance_criterion', $4, 'extracted', 'confirmed', $5, now()) returning id`,
        [DEMO.org, DEMO.project, READING.run, SILENCE, U.layla.id],
      );
      const rule = await reviewRule(q, await quotedLink(q, read!.id as string, 'acceptance_criterion', SILENCE));
      const first = await deliver(q, 'm2', { rule, reviewDue: '2027-03-24' });
      expect((await deem(q, first, 1, '2027-03-25', '2027-03-26'))[0]!.v).toBe(2);
      // The contract is read again: the criterion now belongs to an earlier reading.
      await q(
        "insert into extraction_run (id, org_id, project_id, document_ids, language, status, step, requested_by, started_at, finished_at) values (app.uuidv7(), $1, $2, $3, 'en', 'succeeded', 'done', $4, clock_timestamp(), clock_timestamp())",
        [DEMO.org, DEMO.project, [DEMO.docContract], U.layla.id],
      );
      const second = await deliver(q, 'm3', { rule, reviewDue: '2027-03-24' });
      await expect(deem(q, second, 1, '2027-03-25', '2027-03-26')).rejects.toThrow(/deemedNeedsClause/);
      // A confirmed fact of another kind does not make silence count.
      const wrongKind = await deliver(q, 'm4', { rule: await reviewRule(q, await fact(q, 'obligation', OBLIGATION), 'Review, wrong kind of fact'), reviewDue: '2027-03-24' });
      await expect(deem(q, wrongKind, 1, '2027-03-25', '2027-03-26')).rejects.toThrow(/deemedNeedsClause/);
      // A stopped rule no longer applies; active again, it does.
      const stopped = await reviewRule(q, await fact(q, 'acceptance_criterion', SILENCE), 'Review, stopped');
      const fourth = await deliver(q, 'm5', { rule: stopped, reviewDue: '2027-03-24' });
      await q("update due_rule set status = 'stopped' where id = $1", [stopped]);
      await expect(deem(q, fourth, 1, '2027-03-25', '2027-03-26')).rejects.toThrow(/deemedNeedsClause/);
      await q("update due_rule set status = 'active' where id = $1", [stopped]);
      expect((await deem(q, fourth, 1, '2027-03-25', '2027-03-26'))[0]!.v).toBe(2);
    });
  });

  it('needs clause 7.3 quoted: a criterion confirmed without a quote does not make silence count', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const unquoted = await fact(q, 'acceptance_criterion', SILENCE, { quote: null });
      const id = await deliver(q, 'm2', { rule: await reviewRule(q, unquoted), reviewDue: '2027-03-24' });
      await expect(deem(q, id, 1, '2027-03-25', '2027-03-26')).rejects.toThrow(/deemedNeedsClause/);
      // Once the criterion has its quote, the same delivery can be counted.
      await cite(q, 'contract_item', unquoted.id, await passage(q, '7.3'), 'the deliverable is deemed accepted');
      expect((await deem(q, id, 1, '2027-03-25', '2027-03-26'))[0]!.v).toBe(2);
    });
  });

  it('refuses a review end set earlier than the rule allows', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      // Ten working days from 10 March end on 24 March. The co-manager writes 10 March instead.
      const id = await deliver(q, 'm2', { rule: await reviewRule(q, f.criterion), reviewDue: '2027-03-24' });
      await actAs(q, U.hana.id);
      await q("update acceptance set review_due = '2027-03-10', version = version + 1 where id = $1", [id]);
      await actAs(q, U.layla.id);
      await expect(deem(q, id, 2, '2027-03-11', '2027-03-26')).rejects.toThrow(/reviewNotEnded/);
      // 19 March is nine days after the delivery: ten working days cannot end so soon.
      await q("update acceptance set review_due = '2027-03-19', version = version + 1 where id = $1", [id]);
      await expect(deem(q, id, 3, '2027-03-20', '2027-03-26')).rejects.toThrow(/reviewNotEnded/);
      await q("update acceptance set review_due = '2027-03-24', version = version + 1 where id = $1", [id]);
      expect((await deem(q, id, 4, '2027-03-25', '2027-03-26'))[0]!.v).toBe(5);
      // Ten calendar days end exactly on 20 March: a day later is refused as well as a day earlier.
      const calendar = await deliver(q, 'm3', { rule: await reviewRule(q, f.criterion, 'Review in calendar days', 'calendar_days'), reviewDue: '2027-03-21' });
      await expect(deem(q, calendar, 1, '2027-03-22', '2027-03-26')).rejects.toThrow(/reviewNotEnded/);
      await q("update acceptance set review_due = '2027-03-20', version = version + 1 where id = $1", [calendar]);
      expect((await deem(q, calendar, 2, '2027-03-21', '2027-03-26'))[0]!.v).toBe(3);
    });
  });
});

describe('approving an outgoing document', () => {
  it('stores the fingerprint of exactly what was approved', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q);
      const accepted = await deliver(q, 'm2', { pay: f.instalment });
      await acceptByLetter(q, accepted);
      const id = await compose(q, { acceptance: accepted, instalment: f.instalment });
      expect((await approve(q, id, 1))[0]!.v).toBe(2);
      const [row] = await q(
        `select o.status, o.approved_by, o.content_hash = encode(sha256(convert_to(o.content::text, 'UTF8')), 'hex') as hashed,
                (select a.content_hash from outgoing_approval a where a.outgoing_id = o.id) = o.content_hash as matches
         from outgoing o where o.id = $1`,
        [id],
      );
      expect(row).toEqual({ status: 'approved', approved_by: U.layla.id, hashed: true, matches: true });
      await expect(approve(q, id, 2)).rejects.toThrow(/notDraft/);
    });
  });

  it('computes the amount again: a changed fee or an edited amount is refused', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const setup = await confirmContract(q);
      const claim = { triggerOn: '2027-03-01', instalment: f.instalment };
      const first = await compose(q, claim);
      await q('update contract_setup set fee_minor = 500000000, version = version + 1 where id = $1', [setup.id]);
      await expect(approve(q, first, 1)).rejects.toThrow(/amountMismatch/);
      await q('update contract_setup set fee_minor = 480000000, version = version + 1 where id = $1', [setup.id]);
      await setContent(q, first, await paymentContent(q, claim, { amountMinor: '96000001' }));
      await expect(approve(q, first, 2)).rejects.toThrow(/amountMismatch/);
      await setContent(q, first, await paymentContent(q, claim, { currency: 'USD' }));
      await expect(approve(q, first, 3)).rejects.toThrow(/amountMismatch/);
      await setContent(q, first, await paymentContent(q, claim));
      await approve(q, first, 4);
    });
  });

  it('20% of 480,000,000 halalas is 96,000,000, and 12.5% of 333 rounds half up to 42', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const setup = await confirmContract(q);
      // Each draft refused at approval is cancelled: an instalment is claimed by one live request at a time.
      for (const [i, wrong] of ['95999999', '96000001'].entries()) {
        const id = await compose(q, { triggerOn: `2027-03-0${i + 1}`, instalment: f.instalment, figures: { amountMinor: wrong } });
        await expect(approve(q, id, 1)).rejects.toThrow(/amountMismatch/);
        await cancel(q, id, 1);
      }
      const exact = await compose(q, { triggerOn: '2027-03-03', instalment: f.instalment });
      expect((await q("select content->>'amountMinor' as amount from outgoing where id = $1", [exact]))[0]!.amount).toBe('96000000');
      await approve(q, exact, 1);

      await q('update contract_setup set fee_minor = 333, version = version + 1 where id = $1', [setup.id]);
      const eighth = await fact(q, 'payment_term', { ...INSTALMENT, percentage: 12.5 });
      const down = await compose(q, { triggerOn: '2027-03-04', instalment: eighth, figures: { amountMinor: '41' } });
      await expect(approve(q, down, 1)).rejects.toThrow(/amountMismatch/);
      await cancel(q, down, 1);
      // A rounded amount says so.
      const unsaid = await compose(q, { triggerOn: '2027-03-05', instalment: eighth, figures: { amountMinor: '42' }, edit: (c) => ({ ...c, rounded: false }) });
      await expect(approve(q, unsaid, 1)).rejects.toThrow(/amountMismatch/);
      await cancel(q, unsaid, 1);
      const up = await compose(q, { triggerOn: '2027-03-06', instalment: eighth, figures: { amountMinor: '42' } });
      expect((await q("select content->'rounded' as rounded from outgoing where id = $1", [up]))[0]!.rounded).toBe(true);
      await approve(q, up, 1);
      // The app reaches the amount only through approval.
      await expect(q('select app.payment_amount($1)', [up])).rejects.toThrow(/permission denied/);
    });
  });

  it('a fixed amount is used as stated, in the fee’s currency only', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await confirmContract(q);
      const riyals = await fact(q, 'payment_term', { trigger: 'on go-live', amount: 1000.5, currency: 'SAR', percentage: null, daysToPay: null });
      const dollars = await fact(q, 'payment_term', { trigger: 'on go-live', amount: 1000.5, currency: 'USD', percentage: null, daysToPay: null });
      const fixed = await compose(q, { triggerOn: '2027-08-31', instalment: riyals, figures: { method: 'amount', amountMinor: '100050' } });
      await approve(q, fixed, 1);
      const foreign = await compose(q, { triggerOn: '2027-08-30', instalment: dollars, figures: { method: 'amount', amountMinor: '100050' } });
      await expect(approve(q, foreign, 1)).rejects.toThrow(/amountMismatch/);
    });
  });

  it('refuses a request for a delivery that is no longer accepted, or that no longer releases the instalment', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q);
      const delivery = await deliver(q, 'm2', { pay: f.instalment });
      await acceptByLetter(q, delivery);
      const claim = { acceptance: delivery, instalment: f.instalment };
      // The document states 25% while the instalment is 20%.
      const request = await compose(q, { ...claim, edit: (c) => ({ ...c, basis: { ...c.basis, percentage: 25 } }) });
      await expect(approve(q, request, 1)).rejects.toThrow(/amountMismatch/);
      await setContent(q, request, await paymentContent(q, claim));
      // The co-manager records defects and takes the instalment off the delivery.
      await actAs(q, U.hana.id);
      await q(
        `update acceptance set status = 'defects', accepted_on = null, evidence = null, defects_on = $1,
           pay_fact_id = null, pay_fact_key = null, pay_fact_hash = null, pay_fact_label = null, version = version + 1 where id = $2`,
        [TODAY, delivery],
      );
      await actAs(q, U.layla.id);
      await expect(approve(q, request, 2)).rejects.toThrow(/evidenceChanged/);
      await expect(markSent(q, request, 2)).rejects.toThrow(/notApproved/);
      // Accepted again, but releasing another instalment.
      await q(
        `update acceptance set status = 'accepted', accepted_on = $1, evidence = 'letter', defects_on = null,
           pay_fact_id = $2, pay_fact_key = $3, pay_fact_hash = $4, pay_fact_label = $5, version = version + 1 where id = $6`,
        [TODAY, ...linkValues(f.signature), delivery],
      );
      await expect(approve(q, request, 2)).rejects.toThrow(/evidenceChanged/);
      await q('update acceptance set pay_fact_id = $1, pay_fact_key = $2, pay_fact_hash = $3, pay_fact_label = $4, version = version + 1 where id = $5', [
        ...linkValues(f.instalment), delivery,
      ]);
      expect((await approve(q, request, 2))[0]!.v).toBe(3);
    });
  });

  it('refuses a document that no longer says what the records say', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const setup = await confirmContract(q);
      const delivery = await deliver(q, 'm2', { pay: f.instalment });
      await acceptByLetter(q, delivery);
      const claim = { acceptance: delivery, instalment: f.instalment };
      const request = await compose(q, claim);
      const right = await paymentContent(q, claim);
      const wrong: [string, object][] = [
        ['evidenceChanged', { ...right, acceptance: { ...right.acceptance!, status: 'deemed' } }],
        ['evidenceChanged', { ...right, acceptance: { ...right.acceptance!, on: '2027-03-11' } }],
        ['evidenceChanged', { ...right, acceptance: { ...right.acceptance!, id: OTHER.acceptance } }],
        ['evidenceChanged', { ...right, milestone: { ...right.milestone!, taskId: planId('m3') } }],
        ['evidenceChanged', { ...right, event: { on: TODAY } }],
        ['evidenceChanged', { ...right, due: { ...right.due, days: 44 } }],
        ['evidenceChanged', { ...right, due: { ...right.due, unit: 'months' } }],
        ['amountMismatch', { ...right, basis: { ...right.basis, instalment: { ...right.basis.instalment, id: f.signature.id } } }],
        ['amountMismatch', { ...right, basis: { ...right.basis, instalment: { ...right.basis.instalment, hash: f.signature.hash } } }],
        ['amountMismatch', { ...right, basis: { ...right.basis, percentage: null } }],
        ['amountMismatch', { ...right, basis: { ...right.basis, feeCitationId: setup.vat } }],
        ['amountMismatch', { ...right, vat: { ...right.vat, basis: 'included' } }],
        ['amountMismatch', { ...right, vat: { ...right.vat, citationId: null } }],
        // The instalment's quotes must be its own: not the fee's, not another instalment's, and not none.
        ['amountMismatch', { ...right, basis: { ...right.basis, instalmentCitationIds: [setup.fee] } }],
        ['amountMismatch', { ...right, basis: { ...right.basis, instalmentCitationIds: [f.instalment.cited!, f.signature.cited!] } }],
        ['amountMismatch', { ...right, basis: { ...right.basis, instalmentCitationIds: [] } }],
        ['amountMismatch', { ...right, rounded: true }],
        // How it was accepted: by letter, recorded by a manager, with no silence clause.
        ['evidenceChanged', { ...right, acceptance: { ...right.acceptance!, evidence: 'in_app' } }],
        ['evidenceChanged', { ...right, acceptance: { ...right.acceptance!, answeredBy: 'Salma Rahman' } }],
        ['evidenceChanged', { ...right, acceptance: { ...right.acceptance!, silenceCitationIds: [f.criterion.cited!] } }],
        // The payment period's term and quotes must be those confirmed in "About the contract".
        ['evidenceChanged', { ...right, due: { ...right.due, term: { ...right.due.term, id: f.signature.id } } }],
        ['evidenceChanged', { ...right, due: { ...right.due, term: { ...right.due.term, key: f.signature.key } } }],
        ['evidenceChanged', { ...right, due: { ...right.due, term: { ...right.due.term, hash: f.signature.hash } } }],
        ['evidenceChanged', { ...right, due: { days: right.due.days, unit: right.due.unit, citationIds: right.due.citationIds } }],
        ['evidenceChanged', { ...right, due: { ...right.due, citationIds: [setup.fee] } }],
        ['evidenceChanged', { ...right, due: { ...right.due, citationIds: [] } }],
      ];
      for (const [i, [message, content]] of wrong.entries()) {
        await setContent(q, request, content);
        expect([i, await approve(q, request, i + 2).then(() => 'approved', (e: Error) => e.message)]).toEqual([i, message]);
      }
      await setContent(q, request, right);
      expect((await approve(q, request, wrong.length + 2))[0]!.v).toBe(wrong.length + 3);
    });
  });

  it('refuses a request whose event date, recipient, instalment or payment period changed after it was composed', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const setup = await confirmContract(q);
      const claim = { triggerOn: '2027-01-10', instalment: f.signature };
      // The co-manager moves the event's date after the draft was composed.
      const moved = await compose(q, claim);
      await actAs(q, U.hana.id);
      await q("update outgoing set trigger_on = '2027-01-11', version = version + 1 where id = $1", [moved]);
      await actAs(q, U.layla.id);
      await expect(approve(q, moved, 2)).rejects.toThrow(/evidenceChanged/);
      await setContent(q, moved, await paymentContent(q, { ...claim, triggerOn: '2027-01-11' }));
      expect((await approve(q, moved, 3))[0]!.v).toBe(4);
      // Addressed to someone other than the client of "About the contract" (the signature instalment is claimed, so another one).
      const goLive = await fact(q, 'payment_term', GO_LIVE, { quote: ['8.2', '30% on Go-live'] });
      const vendor = await compose(q, { triggerOn: '2027-01-12', instalment: goLive, to: DEMO.partyVendor });
      await expect(approve(q, vendor, 1)).rejects.toThrow(/evidenceChanged/);
      // An instalment that is not a confirmed payment term.
      for (const instalment of [await fact(q, 'payment_term', SIGNATURE, { status: 'proposed' }), await fact(q, 'acceptance_criterion', { ...SILENCE, percentage: 10 })]) {
        await expect(approve(q, await compose(q, { triggerOn: '2027-01-13', instalment }), 1)).rejects.toThrow(/amountMismatch/);
      }
      // The payment period is confirmed again as 30 days: a draft that says 45 is out of date.
      const warranty = { triggerOn: '2027-01-14', instalment: await fact(q, 'payment_term', WARRANTY, { quote: ['8.2', '10% at the end of the warranty period'] }) };
      const draft = await compose(q, warranty);
      const period = await fact(q, 'payment_term', { ...PERIOD, daysToPay: 30 }, { quote: PERIOD_QUOTE });
      await q('update contract_setup set pay_fact_id = $1, pay_fact_key = $2, pay_fact_hash = $3, pay_fact_label = $4, version = version + 1 where id = $5', [
        ...linkValues(period), setup.id,
      ]);
      await expect(approve(q, draft, 1)).rejects.toThrow(/evidenceChanged/);
      // Without a payment period nothing can say when it is due.
      await q('update contract_setup set pay_fact_id = null, pay_fact_key = null, pay_fact_hash = null, pay_fact_label = null, version = version + 1 where id = $1', [setup.id]);
      await setContent(q, draft, await paymentContent(q, warranty, { days: 30 }));
      await expect(approve(q, draft, 2)).rejects.toThrow(/evidenceChanged/);
    });
  });

  it('a percentage kept to four places is a rounding too, and the document says so', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await confirmContract(q);
      // 33.33335% is kept as 33.3334%, and 33.3334% of 480,000,000 halalas is 160,000,320 exactly.
      const third = await fact(q, 'payment_term', { ...INSTALMENT, percentage: 33.33335 });
      const claim = { triggerOn: '2027-03-01', instalment: third, figures: { amountMinor: '160000320' } };
      const unsaid = await compose(q, { ...claim, edit: (c) => ({ ...c, rounded: false }) });
      await expect(approve(q, unsaid, 1)).rejects.toThrow(/amountMismatch/);
      await cancel(q, unsaid, 1);
      const said = await compose(q, { ...claim, triggerOn: '2027-03-02', edit: (c) => ({ ...c, rounded: true }) });
      expect((await approve(q, said, 1))[0]!.v).toBe(2);
    });
  });

  it('states how the delivery was accepted: in the app and by whom, or counted as accepted under the silence clause', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const setup = await confirmContract(q);
      const rule = await reviewRule(q, f.criterion);
      // Salma accepts the solution design in the app.
      const inApp = await deliver(q, 'm2', { rule, reviewDue: '2027-03-24', pay: f.instalment });
      await share(q, inApp, 1);
      await actAs(q, U.salma.id);
      await answer(q, inApp, 2, true);
      await actAs(q, U.layla.id);
      const salma = { acceptance: inApp, instalment: f.instalment };
      const byApp = await paymentContent(q, salma);
      expect(byApp.acceptance).toMatchObject({ evidence: 'in_app', answeredBy: 'Salma Rahman', silenceCitationIds: [] });
      // Integration is counted as accepted after the review ended in silence.
      const silent = await deliver(q, 'm3', { rule, reviewDue: '2027-03-24', pay: f.signature });
      await deem(q, silent, 1, '2027-03-25', '2027-03-26');
      const silence = { acceptance: silent, instalment: f.signature };
      const bySilence = await paymentContent(q, silence);
      expect(bySilence.acceptance).toMatchObject({ status: 'deemed', evidence: 'other', answeredBy: null, silenceCitationIds: [f.criterion.cited] });

      const cases: [string, object, string][] = [
        ['salma', { ...byApp, acceptance: { ...byApp.acceptance!, answeredBy: null } }, 'evidenceChanged'],
        ['salma', { ...byApp, acceptance: { ...byApp.acceptance!, answeredBy: 'Hana Aziz' } }, 'evidenceChanged'],
        ['salma', { ...byApp, acceptance: { ...byApp.acceptance!, evidence: 'letter' } }, 'evidenceChanged'],
        ['silence', { ...bySilence, acceptance: { ...bySilence.acceptance!, silenceCitationIds: [] } }, 'evidenceChanged'],
        ['silence', { ...bySilence, acceptance: { ...bySilence.acceptance!, silenceCitationIds: [setup.fee] } }, 'evidenceChanged'],
        ['silence', { ...bySilence, acceptance: { ...bySilence.acceptance!, evidence: 'letter' } }, 'evidenceChanged'],
        ['silence', { ...bySilence, acceptance: { ...bySilence.acceptance!, answeredBy: 'Salma Rahman' } }, 'evidenceChanged'],
      ];
      const requests = { salma: await compose(q, salma), silence: await compose(q, silence) };
      for (const [i, [which, content, message]] of cases.entries()) {
        const id = requests[which as keyof typeof requests];
        await setContent(q, id, content);
        expect([i, await approve(q, id, await version(q, 'outgoing', id)).then(() => 'approved', (e: Error) => e.message)]).toEqual([i, message]);
      }
      await setContent(q, requests.salma, byApp);
      await setContent(q, requests.silence, bySilence);
      for (const id of Object.values(requests)) await approve(q, id, await version(q, 'outgoing', id));
    });
  });

  it('states the day the project manager entered, and is refused while it holds what they wrote of it', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q);
      const claim = { triggerOn: '2027-01-10', instalment: f.signature };
      const id = await compose(q, claim);
      await q("update outgoing set trigger_note = 'Signed at the Riyadh office', version = version + 1 where id = $1", [id]);
      const right = await paymentContent(q, claim);
      for (const event of [{ on: '2027-01-10', note: 'Signed at the Riyadh office' }, { on: '2027-01-10', note: '' }, { on: '2027-01-11' }]) {
        await setContent(q, id, { ...right, event });
        await expect(approve(q, id, await version(q, 'outgoing', id))).rejects.toThrow(/evidenceChanged/);
      }
      await setContent(q, id, right);
      expect((await approve(q, id, await version(q, 'outgoing', id)))[0]!.v).toBe(7);
    });
  });

  it('goes to a client party, the one the accepted delivery is owed to', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const setup = await confirmContract(q);
      // About the contract names a client party, never the vendor.
      await expect(q('update contract_setup set client_party_id = $1, version = version + 1 where id = $2', [DEMO.partyVendor, setup.id])).rejects.toThrow(
        /client of the contract is a client party/,
      );
      const delivery = await deliver(q, 'm2', { pay: f.instalment });
      await acceptByLetter(q, delivery);
      // The contract's client becomes the second client party: a request addressed to it for Qamar's acceptance is refused.
      await q('update contract_setup set client_party_id = $1, version = version + 1 where id = $2', [SECOND_CLIENT.party, setup.id]);
      const request = await compose(q, { acceptance: delivery, instalment: f.instalment, to: SECOND_CLIENT.party });
      await expect(approve(q, request, 1)).rejects.toThrow(/evidenceChanged/);
      await q('update contract_setup set client_party_id = $1, version = version + 1 where id = $2', [DEMO.partyClient, setup.id]);
      await q('update outgoing set to_party_id = $1, version = version + 1 where id = $2', [DEMO.partyClient, request]);
      expect((await approve(q, request, 2))[0]!.v).toBe(3);
    });
  });
});

describe('marking a document sent', () => {
  it('is refused once it was reopened and edited, and when the latest approval no longer matches', async () => {
    await owner.as(U.layla.id, DEMO.org, async (raw) => {
      // The database owner stands in for a path that sets the status without approving, which the app cannot.
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q);
      const claim = { triggerOn: '2027-03-01', instalment: f.instalment };
      const id = await compose(q, claim);
      await approve(q, id, 1);
      await reopen(q, id, 2);
      await setContent(q, id, { ...(await paymentContent(q, claim)), note: 'Edited after approval' });
      await expect(markSent(q, id, 4)).rejects.toThrow(/notApproved/);
      await q("update outgoing set status = 'approved' where id = $1", [id]);
      await expect(markSent(q, id, 4)).rejects.toThrow(/approvalStale/);
      await expect(approve(q, id, 4)).rejects.toThrow(/notDraft/);
      await q("update outgoing set status = 'draft' where id = $1", [id]);
      await approve(q, id, 4);
      expect((await markSent(q, id, 5))[0]!.v).toBe(6);
    });
  });

  it('checks a due date in calendar days against the invoice receipt', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q);
      const accepted = await deliver(q, 'm2', { pay: f.instalment });
      await acceptByLetter(q, accepted);
      const id = await compose(q, { acceptance: accepted, instalment: f.instalment });
      await approve(q, id, 1);
      await expect(markSent(q, id, 2, [], TODAY, '2027-04-23')).rejects.toThrow(/does not follow the payment period/);
      await expect(markSent(q, id, 2, [], TODAY, null)).rejects.toThrow(/due date comes with the invoice receipt/);
      await expect(markSent(q, id, 2, [], null, '2027-04-24')).rejects.toThrow(/check constraint/);
      await expect(markSent(q, id, 2, [], null, null, null)).rejects.toThrow(/date it was sent is required/);
      await expect(markSent(q, id, 2, ['client_rep'])).rejects.toThrow(/check constraint/);
      expect((await markSent(q, id, 2, ['team'], TODAY, '2027-04-24'))[0]!.v).toBe(3);
      expect((await q('select status, sent_by, sent_on::text, shared_with_roles, invoice_received_on::text, due_on::text from outgoing where id = $1', [id]))[0]).toEqual({
        status: 'sent',
        sent_by: U.layla.id,
        sent_on: TODAY,
        shared_with_roles: '{team}',
        invoice_received_on: TODAY,
        due_on: '2027-04-24',
      });
      await expect(invoiceReceived(q, id, 3, TODAY, '2027-04-24')).rejects.toThrow(/recorded once/);
    });
  });

  it('a period in working days only needs the due date on or after the receipt; the server computes it', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q, { days: 10 });
      const id = await compose(q, { triggerOn: '2027-03-01', instalment: f.instalment, figures: { unit: 'working_days' } });
      await approve(q, id, 1);
      await expect(markSent(q, id, 2, [], TODAY, '2027-03-09')).rejects.toThrow(/before the invoice receipt/);
      await markSent(q, id, 2, [], TODAY, '2027-03-24');
    });
  });

  it('the invoice receipt is recorded later, once; then the outcome, which must fit the kind', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q);
      const id = await compose(q, { triggerOn: '2027-03-01', instalment: f.instalment });
      await expect(invoiceReceived(q, id, 1, TODAY, '2027-04-24')).rejects.toThrow(/recorded once, on a sent payment request/);
      await expect(setOutcome(q, id, 1, 'paid', TODAY)).rejects.toThrow(/only a sent document has an outcome/);
      await approve(q, id, 1);
      await markSent(q, id, 2);
      await expect(invoiceReceived(q, id, 3, TODAY, '2027-04-25')).rejects.toThrow(/does not follow the payment period/);
      expect((await invoiceReceived(q, id, 3, TODAY, '2027-04-24'))[0]!.v).toBe(4);
      await expect(invoiceReceived(q, id, 4, '2027-03-11', '2027-04-25')).rejects.toThrow(/recorded once/);
      await expect(setOutcome(q, id, 4, 'signed', '2027-04-20')).rejects.toThrow(/check constraint/);
      expect((await setOutcome(q, id, 4, 'paid', '2027-04-20'))[0]!.v).toBe(5);
      // Recorded once: a second date is not written over the first.
      await expect(setOutcome(q, id, 5, 'paid', '2027-04-21')).rejects.toThrow(/outcome is recorded once/);
      expect((await q('select outcome, outcome_on::text, outcome_by from outgoing where id = $1', [id]))[0]).toEqual({
        outcome: 'paid',
        outcome_on: '2027-04-20',
        outcome_by: U.layla.id,
      });
    });
  });

  it('reopening and cancelling follow the lifecycle', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q);
      const id = await compose(q, { triggerOn: '2027-03-01', instalment: f.instalment });
      await expect(reopen(q, id, 1)).rejects.toThrow(/notApproved/);
      await expect(markSent(q, id, 1)).rejects.toThrow(/notApproved/);
      await approve(q, id, 1);
      await reopen(q, id, 2);
      await approve(q, id, 3);
      expect(await count(q, 'select count(*) as n from outgoing_approval where outgoing_id = $1', [id])).toBe(2);
      await markSent(q, id, 4);
      await expect(cancel(q, id, 5)).rejects.toThrow(/is not cancelled/);
      const other = await compose(q, { triggerOn: '2027-03-02', instalment: f.signature });
      await cancel(q, other, 1);
      await expect(approve(q, other, 2)).rejects.toThrow(/notDraft/);
    });
  });
});

describe('freezes', () => {
  it('only a draft changes, for the managers and for the database owner alike', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const w = await world(q);
      expect(await q("update outgoing set title = 'Changed' where id = $1 returning id", [w.sent])).toEqual([]);
    });
    await owner.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const w = await world(q);
      await expect(q("update outgoing set title = 'Changed' where id = $1", [w.sent])).rejects.toThrow(/only a draft document changes/);
      await expect(q("update outgoing set sent_on = '2027-03-11' where id = $1", [w.sent])).rejects.toThrow(/keeps how it was sent/);
      await expect(q("update outgoing set status = 'draft' where id = $1", [w.sent])).rejects.toThrow(/keeps its status/);
      await expect(q("update outgoing set invoice_received_on = '2027-03-11', due_on = '2027-04-25' where id = $1", [w.sent])).rejects.toThrow(/recorded once/);
      await setOutcome(q, w.sent, 3, 'paid', '2027-04-20');
      await expect(q("update outgoing set outcome_on = '2027-04-21' where id = $1", [w.sent])).rejects.toThrow(/outcome is recorded once/);
      await cancel(q, w.draft, 1);
      await expect(q("update outgoing set trigger_note = 'Changed' where id = $1", [w.draft])).rejects.toThrow(/only a draft document changes/);
      await expect(q('update outgoing set approved_at = now(), approved_by = $1 where id = $2', [U.layla.id, w.draft])).rejects.toThrow(/cancelled document does not change/);
    });
  });

  it('an acceptance is frozen once its payment request is approved, and free again when it is reopened', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q);
      const id = await deliver(q, 'm2', { pay: f.instalment });
      await q("update acceptance set status = 'accepted', accepted_on = $1, evidence = 'letter', version = version + 1 where id = $2", [TODAY, id]);
      const request = await compose(q, { acceptance: id, instalment: f.instalment });
      await approve(q, request, 1);
      await expect(q("update acceptance set evidence = 'email' where id = $1", [id])).rejects.toThrow(/approved payment request does not change/);
      await expect(q('update acceptance set pay_fact_id = null, pay_fact_key = null, pay_fact_hash = null, pay_fact_label = null where id = $1', [id])).rejects.toThrow(
        /approved payment request does not change/,
      );
      expect(await q('update acceptance set version = version + 1 where id = $1 returning id', [id])).toHaveLength(1);
      await reopen(q, request, 2);
      expect(await q("update acceptance set evidence = 'email', version = version + 1 where id = $1 returning id", [id])).toHaveLength(1);
    });
    await owner.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const w = await world(q);
      await expect(q('delete from acceptance where id = $1', [w.shared])).rejects.toThrow(/approved payment request does not change/);
    });
  });

  it('deleting a milestone does not erase the answer to its delivery', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const removeTask = (task: string) => q('delete from plan_task where id = $1 returning id', [planId(task)]);
      // Accepted by Salma in the app, accepted by letter, and counted as accepted by the project manager.
      const inApp = await deliver(q, 'm2');
      await share(q, inApp, 1);
      await actAs(q, U.salma.id);
      await answer(q, inApp, 2, true);
      await actAs(q, U.hana.id);
      const byLetter = await deliver(q, 'm3');
      await acceptByLetter(q, byLetter);
      await actAs(q, U.layla.id);
      const deemed = await deliver(q, 'm4', { rule: await reviewRule(q, f.criterion), reviewDue: '2027-03-24' });
      await deem(q, deemed, 1, '2027-03-25', '2027-03-26');
      for (const user of [U.hana.id, U.layla.id]) {
        await actAs(q, user);
        for (const task of ['m2', 'm3', 'm4']) await expect(removeTask(task)).rejects.toThrow(/accepted delivery is not deleted/);
      }
      const answers = 'select a.status, a.answered_by from unnest($1::uuid[]) with ordinality as x(id, n) join acceptance a on a.id = x.id order by x.n';
      expect(await q(answers, [[inApp, byLetter, deemed]])).toEqual([
        { status: 'accepted', answered_by: U.salma.id },
        { status: 'accepted', answered_by: null },
        { status: 'deemed', answered_by: null },
      ]);
      // A delivery still waiting for its answer, or sent back with defects, goes with its milestone.
      const waiting = await deliver(q, 'm5');
      const sentBack = await deliver(q, 'm6');
      await q("update acceptance set status = 'defects', defects_on = $1, version = version + 1 where id = $2", [TODAY, sentBack]);
      await actAs(q, U.hana.id);
      expect(await removeTask('m5')).toHaveLength(1);
      expect(await removeTask('m6')).toHaveLength(1);
      expect(await count(q, 'select count(*) as n from acceptance where id = any($1::uuid[])', [[waiting, sentBack]])).toBe(0);
    });
  });

  it('a direct change cannot forge the request to the client, an answer in the app, or a delivery counted as accepted', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await actAs(q, U.layla.id);
      const f = await facts(q);
      const rule = await reviewRule(q, f.criterion);
      await actAs(q, U.hana.id);
      const id = await deliver(q, 'm2', { rule, reviewDue: '2027-03-24' });
      await expect(
        q("update acceptance set status = 'accepted', accepted_on = $1, evidence = 'in_app' where id = $2", [TODAY, id]),
      ).rejects.toThrow(/only the client answers in the app/);
      await expect(q("update acceptance set status = 'deemed', accepted_on = '2027-03-25' where id = $1", [id])).rejects.toThrow(
        /only the project manager counts a delivery as accepted/,
      );
      await expect(q('update acceptance set shared_at = now(), shared_by = $1 where id = $2', [U.hana.id, id])).rejects.toThrow(/permission denied/);
      await expect(q("update acceptance set deemed_on = '2027-03-25' where id = $1", [id])).rejects.toThrow(/permission denied/);
      // Nor can a delivery be recorded as already answered.
      await expect(
        q("insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, status, accepted_on, evidence, recorded_by) values (app.uuidv7(), $1, $2, $3, $4, $5, 'accepted', $5, 'letter', $6)", [
          DEMO.org, DEMO.project, planId('m3'), DEMO.partyClient, TODAY, U.hana.id,
        ]),
      ).rejects.toThrow(/row-level security/);
      await expect(
        q('insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, shared_at, shared_by, recorded_by) values (app.uuidv7(), $1, $2, $3, $4, $5, now(), $6, $6)', [
          DEMO.org, DEMO.project, planId('m3'), DEMO.partyClient, TODAY, U.hana.id,
        ]),
      ).rejects.toThrow(/row-level security/);
      // A delivery is owed to the party of its milestone.
      await expect(
        q('insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, recorded_by) values (app.uuidv7(), $1, $2, $3, $4, $5, $6)', [
          DEMO.org, DEMO.project, planId('m3'), DEMO.partyVendor, TODAY, U.hana.id,
        ]),
      ).rejects.toThrow(/row-level security/);
      await expect(
        q('insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, recorded_by) values (app.uuidv7(), $1, $2, $3, $4, $5, $6)', [
          DEMO.org, DEMO.project, planId('sdd'), DEMO.partyClient, TODAY, U.hana.id,
        ]),
      ).rejects.toThrow(/row-level security/);
      // The co-manager records an answer received outside the app.
      expect(
        await q("update acceptance set status = 'accepted', accepted_on = $1, evidence = 'signed_form', evidence_note = 'Form signed by Khalid Mansour', version = version + 1 where id = $2 returning id", [
          TODAY, id,
        ]),
      ).toHaveLength(1);
      await expect(q("update acceptance set status = 'delivered' where id = $1", [id])).rejects.toThrow(/check constraint/);
    });
  });

  it('an answer given in the app stays as given; a new delivery after defects starts a new round', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const accepted = await deliver(q, 'm2');
      await share(q, accepted, 1);
      const defects = await deliver(q, 'm3', { reviewDue: '2027-03-24' });
      await share(q, defects, 1);
      await actAs(q, U.salma.id);
      await answer(q, accepted, 2, true);
      await answer(q, defects, 2, false, 'The interface list is incomplete.');
      await actAs(q, U.hana.id);
      await expect(q("update acceptance set status = 'defects', defects_on = $1, accepted_on = null, evidence = null where id = $2", [TODAY, accepted])).rejects.toThrow(
        /stays as given/,
      );
      await expect(q("update acceptance set round = 2, status = 'delivered', delivered_on = '2027-03-20' where id = $1", [accepted])).rejects.toThrow(/alreadyAnswered/);
      await expect(q("update acceptance set round = 3, status = 'delivered', defects_on = null, defects_note = null where id = $1", [defects])).rejects.toThrow(/next round/);

      expect(
        await q("update acceptance set round = 2, status = 'delivered', delivered_on = '2027-03-20', review_due = '2027-04-05', version = version + 1 where id = $1 returning id", [defects]),
      ).toHaveLength(1);
      expect((await q('select round, status, shared_at, answered_by, defects_on, defects_note from acceptance where id = $1', [defects]))[0]).toEqual({
        round: 2,
        status: 'delivered',
        shared_at: null,
        answered_by: null,
        defects_on: null,
        defects_note: null,
      });
      await actAs(q, U.salma.id);
      expect((await q('select id from app.my_party_acceptances($1)', [DEMO.project])).map((r) => r.id)).toEqual([accepted]);
      await actAs(q, U.layla.id);
      await share(q, defects, await version(q, 'acceptance', defects));
    });
  });

  // From the code review of 24 December 2026 (migration 0183).
  const takeBack = (q: Query, id: string, v: number) => q('select app.take_back_delivery($1, $2) as v', [id, v]);
  const again = (q: Query, id: string, on = '2027-03-20') =>
    q("update acceptance set round = round + 1, status = 'delivered', delivered_on = $2, review_due = '2027-04-05', version = version + 1 where id = $1 returning id", [id, on]);
  /** The row, but for its version and the moment it was last written. */
  const whole = async (q: Query, id: string) => (await q("select to_jsonb(a) - 'version' - 'updated_at' as row from acceptance a where a.id = $1", [id]))[0]!.row as Record<string, unknown>;

  it('a delivery made again keeps the round it replaced, and taking it back puts back every field of that round', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const id = await deliver(q, 'm3', { rule: await reviewRule(q, f.criterion), reviewDue: '2027-03-24', pay: f.instalment });
      await share(q, id, 1);
      await actAs(q, U.salma.id);
      await answer(q, id, 2, false, 'The interface list is incomplete.');
      await actAs(q, U.hana.id);
      const before = await whole(q, id);
      expect(before).toMatchObject({ round: 1, status: 'defects', defects_note: 'The interface list is incomplete.', answered_by: U.salma.id, replaced: null });
      for (const field of ['delivered_on', 'review_rule_id', 'review_due', 'shared_at', 'shared_by', 'defects_on', 'answered_at']) expect(before[field], field).not.toBeNull();

      await again(q, id);
      expect(await whole(q, id)).toMatchObject({ round: 2, status: 'delivered', delivered_on: '2027-03-20', shared_at: null, defects_on: null, answered_by: null });
      const v = await version(q, 'acceptance', id);
      await expect(takeBack(q, id, v - 1)).rejects.toThrow(/version_conflict/);
      expect((await takeBack(q, id, v))[0]!.v).toBe(v + 1);
      expect(await whole(q, id)).toEqual(before);
      // There is one step to take back, and the client's answer stays as given.
      await expect(takeBack(q, id, v + 1)).rejects.toThrow(/alreadyAnswered/);
      await expect(q("update acceptance set status = 'delivered', defects_on = null, defects_note = null where id = $1", [id])).rejects.toThrow(/stays as given/);
      // What a round replaced is the trigger's to write.
      await expect(q("update acceptance set replaced = '{}' where id = $1", [id])).rejects.toThrow(/permission denied/);
    });
  });

  it('a delivery made again is taken back by the managers alone, before anyone is asked about it', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const first = await deliver(q, 'm3');
      await expect(takeBack(q, first, 1)).rejects.toThrow(/noLongerValid/);
      await q("update acceptance set status = 'defects', defects_on = $1, version = version + 1 where id = $2", [TODAY, first]);
      await again(q, first);
      const v = await version(q, 'acceptance', first);
      for (const role of ROLE_KEYS.filter((r) => !MANAGERS.includes(r))) {
        await actAsRole(q, role);
        await expect(takeBack(q, first, v), role).rejects.toThrow(/only the managers take back a delivery|acceptance not found/);
      }
      await actAs(q, U.layla.id);
      await share(q, first, v);
      await expect(takeBack(q, first, v + 1)).rejects.toThrow(/noLongerValid/);
    });
    // A round that the database's own functions give, as a delivered release does, keeps none to go back to.
    await owner.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = await deliver(q, 'm3');
      await q("update acceptance set status = 'defects', defects_on = $1, version = version + 1 where id = $2", [TODAY, id]);
      await q("update acceptance set round = 2, status = 'delivered', delivered_on = '2027-03-20', defects_on = null, version = version + 1 where id = $1", [id]);
      expect(await whole(q, id)).toMatchObject({ round: 2, replaced: null });
      await expect(takeBack(q, id, await version(q, 'acceptance', id))).rejects.toThrow(/noLongerValid/);
    });
  });

  it('a delivery goes whole only while it is the first and nobody has answered it', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = await deliver(q, 'm3');
      const remove = () => q('delete from acceptance where id = $1 returning id', [id]);
      await q("update acceptance set status = 'defects', defects_on = $1, version = version + 1 where id = $2", [TODAY, id]);
      expect(await remove()).toEqual([]);
      await again(q, id);
      expect(await remove()).toEqual([]);
      await takeBack(q, id, await version(q, 'acceptance', id));
      expect(await remove()).toEqual([]);
      // An answer the manager recorded by mistake is taken back first.
      await q("update acceptance set status = 'delivered', defects_on = null, defects_note = null, version = version + 1 where id = $1", [id]);
      expect(await remove()).toHaveLength(1);
    });
  });
});

describe('append-only tables', () => {
  it('approvals, Deputy’s actions and their events are never changed or deleted, and approvals are written only by approving', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const w = await world(q);
      for (const [table, column, id] of [
        ['outgoing_approval', 'approved_at', w.approval],
        ['assistant_action', 'created_at', w.actions.manager],
        ['assistant_action_event', 'created_at', w.events.manager],
      ] as const) {
        await expect(q(`update ${table} set ${column} = now() where id = $1`, [id])).rejects.toThrow(/permission denied/);
        await expect(q(`delete from ${table} where id = $1`, [id])).rejects.toThrow(/permission denied/);
      }
      await expect(
        q('insert into outgoing_approval (id, org_id, project_id, outgoing_id, content_hash, approved_by) values (app.uuidv7(), $1, $2, $3, $4, $5)', [
          DEMO.org, DEMO.project, w.draft, 'd'.repeat(64), U.layla.id,
        ]),
      ).rejects.toThrow(/permission denied/);
    });
  });
});

describe('what Deputy did', () => {
  it('records the project’s Deputy authority at that moment, whatever the insert says', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [row] = await q(
        "insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, input_key, status, authority) values (app.uuidv7(), $1, $2, 'read_documents', 'extraction_run', $3, $4, $5, 'succeeded', 'act_on_routine') returning authority",
        [DEMO.org, DEMO.project, READING.run, U.layla.id, 'a'.repeat(64)],
      );
      expect(row!.authority).toBe('suggest');
    });
    await owner.as(U.layla.id, DEMO.org, async (q) => {
      await q("update project set deputy_authority = 'act_after_approval' where id = $1", [DEMO.project]);
      expect((await q('select authority from assistant_action where id = $1', [await action(q, 'draft_plan', 'plan_run', READING.run)]))[0]!.authority).toBe('act_after_approval');
    });
  });

  it('keeps no text: an error is a code, and the input is a fingerprint, or nothing when Deputy was never asked', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const insert = (inputKey: string | null, error: string | null) =>
        q(
          "insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, input_key, status, error) values (app.uuidv7(), $1, $2, 'read_documents', 'extraction_run', $3, $4, $5, 'failed', $6)",
          [DEMO.org, DEMO.project, READING.run, U.layla.id, inputKey, error],
        );
      await expect(insert('The total fee is SAR 4,800,000'.padEnd(64, ' '), null)).rejects.toThrow(/check constraint/);
      await expect(insert('a'.repeat(64), 'The model said no')).rejects.toThrow(/check constraint/);
      await insert('a'.repeat(64), 'provider_unavailable');
      // A job that stopped before Deputy was asked sent nothing and has no fingerprint; a job that succeeded always has one.
      await insert(null, 'evidence_changed');
      await expect(
        q("insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, input_key, status) values (app.uuidv7(), $1, $2, 'read_documents', 'extraction_run', $3, $4, null, 'succeeded')", [
          DEMO.org, DEMO.project, READING.run, U.layla.id,
        ]),
      ).rejects.toThrow(/check constraint/);
      await expect(
        q("insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, input_key, status) values (app.uuidv7(), $1, $2, 'send_email', 'outgoing', $3, $4, $5, 'succeeded')", [
          DEMO.org, DEMO.project, READING.run, U.layla.id, 'a'.repeat(64),
        ]),
      ).rejects.toThrow(/check constraint/);
    });
  });

  it('Deputy’s log holds only the jobs that exist (steps 3b, 3c, 3f, 3h and 4b widened gate 3a’s check), and keeps answers only for their jobs', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const insert = (task: string, subjectType: string, proposal: Record<string, unknown> | null = null, subject: string = READING.run) =>
        q(
          "insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, input_key, status, proposal) values (app.uuidv7(), $1, $2, $3, $4, $5, app.user_id(), $6, 'succeeded', $7) returning id",
          [DEMO.org, DEMO.project, task, subjectType, subject, 'a'.repeat(64), proposal],
        );
      for (const [task, subjectType] of [
        ['draft_minutes', 'outgoing'],
        ['draft_report', 'project'],
        ['read_documents', 'decision'],
        ['brief_topic', 'outgoing'],
        ['check_request', 'project'],
        ['draft_registers', 'decision'],
        ['draft_plan', 'project'],
      ] as const) {
        await expect(insert(task, subjectType)).rejects.toThrow(/assistant_action_3ga/);
      }
      await expect(insert('read_documents', 'extraction_run', { items: [] })).rejects.toThrow(/assistant_action_3ga/);
      // draft_registers and custom_report_query are about the project itself, its own id.
      await expect(insert('draft_registers', 'project')).rejects.toThrow(/assistant_action_3ga/);
      await expect(insert('custom_report_query', 'project')).rejects.toThrow(/assistant_action_3ga/);
      await expect(insert('suggest_approach', 'project')).rejects.toThrow(/assistant_action_3ga/);
      // answer_question is about the project itself, its own id, or about no project for "All my projects".
      await expect(insert('answer_question', 'project')).rejects.toThrow(/assistant_action_3ga/);
      await expect(insert('answer_question', 'decision')).rejects.toThrow(/assistant_action_3ga/);
      await expect(insert('answer_question', 'organisation', null, DEMO.org)).rejects.toThrow(/assistant_action_3ga/);
      for (const [task, subjectType] of [
        ['read_documents', 'extraction_run'],
        ['draft_plan', 'plan_run'],
        ['challenge_plan', 'plan_run'],
        ['draft_kickoff', 'kickoff_draft'],
        ['draft_progress', 'progress_draft'],
        ['brief_topic', 'meeting_brief'],
        ['check_request', 'decision'],
        ['decision_options', 'decision'],
      ] as const) {
        expect(await insert(task, subjectType)).toHaveLength(1);
      }
      expect(await insert('decision_options', 'decision', { options: [] })).toHaveLength(1);
      expect(await insert('draft_registers', 'project', { entries: [] }, DEMO.project)).toHaveLength(1);
      expect(await insert('draft_report', 'outgoing', { summary: [] })).toHaveLength(1);
      expect(await insert('custom_report_query', 'project', { query: {} }, DEMO.project)).toHaveLength(1);
      expect(await insert('answer_question', 'project', { outcome: 'not_found' }, DEMO.project)).toHaveLength(1);
    });
  });

  it('observers and guests read none of it, not even rows recorded under their own name', async () => {
    // The database owner writes the rows, standing in for a role these people do not have: the app refuses them (see the matrix above).
    const ids = await owner.commitAs(U.layla.id, DEMO.org, async (q) => {
      const written: string[] = [];
      for (const user of [OBSERVER.id, U.salma.id]) {
        await actAs(q, user);
        written.push(await action(q, 'read_documents', 'extraction_run', READING.run));
      }
      return written;
    });
    try {
      await app.as(U.layla.id, DEMO.org, async (q) => {
        const visible = () => count(q, 'select count(*) as n from assistant_action where id = any($1::uuid[])', [ids]);
        expect(await visible()).toBe(2);
        for (const user of [OBSERVER.id, U.salma.id]) {
          await actAs(q, user);
          expect([user, await visible()]).toEqual([user, 0]);
        }
      });
    } finally {
      await owner.commitAs(null, null, (q) => q('delete from assistant_action where id = any($1::uuid[])', [ids]));
    }
  });
});

describe('citations', () => {
  it('the fee and a rule from a clause cite the contract word for word', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const setup = await confirmContract(q);
      const rule = await reportRule(q);
      const fee = await passage(q, '8.1');
      const changes = await passage(q, '10.1');
      await expect(cite(q, 'contract_setup', setup.id, fee, 'The total fee is SAR 5,000,000')).rejects.toThrow(/citation quote not in passage/);
      await expect(cite(q, 'due_rule', rule, changes, 'within five (5) working days')).rejects.toThrow(/citation quote not in passage/);
      await expect(cite(q, 'contract_setup', setup.id, OTHER.passage, 'Secret clause.')).rejects.toThrow(/citation passage not in project|foreign key/);
      await expect(cite(q, 'outgoing', setup.id, fee, FEE_QUOTE)).rejects.toThrow(/check constraint/);
      await cite(q, 'due_rule', rule, changes, 'within ten (10) working days');
      await cite(q, 'contract_item', READING.item, READING.passage, READING.quote);
      // The two quotes confirmContract stored for the fee and the VAT basis, and the rule's sentence.
      expect(await count(q, "select count(*) as n from citation where subject_type in ('contract_setup', 'due_rule')")).toBe(3);
    });
  });

  it('the fee’s quotes are the project manager’s to confirm; the co-manager cites a rule', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const setup = await confirmContract(q);
      const fee = await cite(q, 'contract_setup', setup.id, await passage(q, '8.1'), FEE_QUOTE);
      await actAs(q, U.hana.id);
      const rule = await reportRule(q);
      await expect(cite(q, 'contract_setup', setup.id, await passage(q, '8.1'), FEE_QUOTE)).rejects.toThrow(/row-level security/);
      expect(await q('update contract_setup set fee_citation_id = $1, version = version + 1 where id = $2 returning id', [fee, setup.id])).toEqual([]);
      await cite(q, 'due_rule', rule, await passage(q, '6.2'), 'every two weeks');
    });
  });

  it('contract basics point at their current quotes: confirming again leaves one of each, and the earlier ones stay', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const setup = await confirmContract(q);
      const clause = await passage(q, '8.1');
      const current = async () => (await q('select fee_citation_id as fee, vat_citation_id as vat from contract_setup where id = $1', [setup.id]))[0];
      expect(await current()).toEqual({ fee: setup.fee, vat: setup.vat });
      const fee = await cite(q, 'contract_setup', setup.id, clause, FEE_QUOTE);
      const vat = await cite(q, 'contract_setup', setup.id, clause, VAT_QUOTE, 87);
      await q('update contract_setup set fee_citation_id = $1, vat_citation_id = $2, confirmed_by = app.user_id(), version = version + 1 where id = $3', [fee, vat, setup.id]);
      expect(await current()).toEqual({ fee, vat });
      // A payment request composed before cites the earlier quotes, which stay.
      expect(await count(q, 'select count(*) as n from citation where subject_type = $1 and subject_id = $2', ['contract_setup', setup.id])).toBe(4);

      // A quote of something else, or a citation that does not exist, is refused.
      const sentence = await cite(q, 'due_rule', await reviewRule(q, null), await passage(q, '7.1'), 'ten (10) working days');
      const factQuote = (await q("select id from citation where subject_type = 'contract_item' and subject_id = $1", [READING.item]))[0]!.id as string;
      for (const other of [sentence, factQuote, NO_CITATION]) {
        await expect(q('update contract_setup set fee_citation_id = $1 where id = $2', [other, setup.id])).rejects.toThrow(/not one of this row's citations/);
      }
      // A fee and a stated VAT basis rest on their quotes; VAT "not stated" has nothing to quote, and a fee quote needs a fee.
      for (const change of [
        'fee_citation_id = null',
        'fee_minor = null, currency = null, minor_digits = null',
        'vat_citation_id = null',
        "vat_basis = 'not_stated'",
        'vat_basis = null',
      ]) {
        await expect(q(`update contract_setup set ${change} where id = $1`, [setup.id])).rejects.toThrow(/check constraint/);
      }
      await q("update contract_setup set vat_basis = 'not_stated', vat_citation_id = null where id = $1", [setup.id]);
      await q('update contract_setup set fee_minor = null, currency = null, minor_digits = null, fee_citation_id = null where id = $1', [setup.id]);
    });
  });

  it('a fee or a stated VAT basis is never confirmed without its quote, unless it is said to be written by hand', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const insert = (fee: string | null, vat: string | null, byHand: { fee?: boolean; vat?: boolean } = {}) =>
        q(
          `insert into contract_setup (id, org_id, project_id, client_party_id, fee_minor, currency, minor_digits, vat_basis, fee_by_hand, vat_by_hand, confirmed_by)
           values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $7, $8, $9, app.user_id()) returning id`,
          [DEMO.org, DEMO.project, DEMO.partyClient, fee, fee ? 'SAR' : null, fee ? 2 : null, vat, byHand.fee ?? false, byHand.vat ?? false],
        );
      await expect(insert('480000000', 'not_stated')).rejects.toThrow(/check constraint/);
      await expect(insert(null, 'excluded')).rejects.toThrow(/check constraint/);
      // Nothing is written by hand where there is nothing: no fee, and no basis stated.
      await expect(insert(null, 'not_stated', { fee: true })).rejects.toThrow(/check constraint/);
      await expect(insert(null, 'not_stated', { vat: true })).rejects.toThrow(/check constraint/);
      const { id } = (await insert('480000000', 'excluded', { fee: true, vat: true }))[0]!;
      // Once the contract's words are found, the figure rests on them and on nobody's word.
      const [fee, vat] = [await cite(q, 'contract_setup', id as string, await passage(q, '8.1'), FEE_QUOTE), await cite(q, 'contract_setup', id as string, await passage(q, '8.1'), VAT_QUOTE, 87)];
      await expect(q('update contract_setup set fee_citation_id = $1 where id = $2', [fee, id])).rejects.toThrow(/check constraint/);
      await expect(q('update contract_setup set vat_citation_id = $1 where id = $2', [vat, id])).rejects.toThrow(/check constraint/);
      expect(await q('update contract_setup set fee_citation_id = $1, fee_by_hand = false, vat_citation_id = $2, vat_by_hand = false where id = $3 returning id', [fee, vat, id])).toHaveLength(1);
    });
  });

  it('a rule from a clause points at the sentence it rests on now', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const review = await reviewRule(q, null);
      const first = await cite(q, 'due_rule', review, await passage(q, '7.1'), 'ten (10) working days');
      const second = await cite(q, 'due_rule', review, await passage(q, '7.1'), 'review each deliverable');
      expect(await q('update due_rule set citation_id = $1, version = version + 1 where id = $2 returning id', [first, review])).toHaveLength(1);
      expect(await q('update due_rule set citation_id = $1, version = version + 1 where id = $2 returning citation_id', [second, review])).toEqual([{ citation_id: second }]);
      // A rule from a clause always names its sentence, from the moment it is confirmed.
      await expect(q('update due_rule set citation_id = null where id = $1', [review])).rejects.toThrow(/check constraint/);
      await expect(
        q(
          `insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, event_kind, offset_n, offset_unit, offset_direction, confirmed_by, confirmed_on)
           values (app.uuidv7(), $1, $2, 'on_event', 'Review, no sentence', 'client', 'clause', 'delivery', 10, 'working_days', 'after', app.user_id(), $3)`,
          [DEMO.org, DEMO.project, TODAY],
        ),
      ).rejects.toThrow(/check constraint/);
      // Another rule's sentence is not this rule's; a rule the manager entered has no clause to point at.
      const other = await reviewRule(q, null, 'Another review');
      await expect(q('update due_rule set citation_id = $1 where id = $2', [first, other])).rejects.toThrow(/not one of this row's citations/);
      const report = await reportRule(q);
      const reportQuote = await cite(q, 'due_rule', report, await passage(q, '6.2'), 'every two weeks');
      await expect(q('update due_rule set citation_id = $1 where id = $2', [reportQuote, report])).rejects.toThrow(/check constraint/);
    });
  });

  it('a deleted rule or contract basics take their citations with them', async () => {
    await owner.as(U.layla.id, DEMO.org, async (q) => {
      const setup = await confirmContract(q);
      const rule = await reviewRule(q, null);
      const sentence = await cite(q, 'due_rule', rule, await passage(q, '7.1'), 'ten (10) working days');
      await q('update due_rule set citation_id = $1 where id = $2', [sentence, rule]);
      await q('delete from due_rule where id = $1', [rule]);
      expect(await count(q, "select count(*) as n from citation where subject_type = 'due_rule'")).toBe(0);
      await q('delete from contract_setup where id = $1', [setup.id]);
      expect(await count(q, "select count(*) as n from citation where subject_type = 'contract_setup'")).toBe(0);
    });
  });
});

describe('the rules the tables keep', () => {
  it('the calendar holds duties and, from step 3c, reports, and outgoing documents payment requests, change requests (step 3b) and reports (step 3c): meetings and minutes wait for their steps', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(
        q("insert into due_rule (id, org_id, project_id, kind, mode, label, owed_by, source, confirmed_by, confirmed_on) values (app.uuidv7(), $1, $2, 'meeting', 'ongoing', 'Meeting', 'supplier', 'manager', $3, $4)", [
          DEMO.org, DEMO.project, U.layla.id, TODAY,
        ]),
      ).rejects.toThrow(/due_rule_kind_3c/);
      await q("insert into due_rule (id, org_id, project_id, kind, mode, label, owed_by, source, confirmed_by, confirmed_on) values (app.uuidv7(), $1, $2, 'report', 'ongoing', 'Report', 'supplier', 'manager', $3, $4)", [
        DEMO.org, DEMO.project, U.layla.id, TODAY,
      ]);
      await expect(
        q("insert into outgoing (id, org_id, project_id, kind, title, language, content, created_by) values (app.uuidv7(), $1, $2, 'minutes', 'Minutes', 'en', '{}', $3)", [
          DEMO.org, DEMO.project, U.layla.id,
        ]),
      ).rejects.toThrow(/outgoing_kind_5a/);
    });
  });

  it('a rule has what its kind needs, and one live rule per fact', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const rule = (fields: Record<string, unknown>) => {
        const all = { mode: 'once', label: 'Rule', owed_by: 'client', source: 'manager', confirmed_by: U.layla.id, confirmed_on: TODAY, ...fields };
        const cols = Object.keys(all);
        return q(`insert into due_rule (id, org_id, project_id, ${cols.join(', ')}) values (app.uuidv7(), $1, $2, ${cols.map((_, i) => `$${i + 3}`).join(', ')}) returning id`, [
          DEMO.org, DEMO.project, ...Object.values(all),
        ]);
      };
      const once = { anchor: 'date', anchor_on: '2027-01-10', offset_n: 5, offset_unit: 'working_days', offset_direction: 'after' };
      await expect(rule({ anchor: 'date', anchor_on: '2027-01-10' })).rejects.toThrow(/check constraint/);
      await expect(rule({ ...once, anchor_on: null })).rejects.toThrow(/check constraint/);
      await expect(rule({ ...once, offset_unit: 'hours' })).rejects.toThrow(/check constraint/);
      await expect(rule({ mode: 'repeats', every_n: 2, every_unit: 'days' })).rejects.toThrow(/invalid input value|check constraint/);
      await expect(rule({ mode: 'repeats', every_n: 2, every_unit: 'working_days', first_on: '2027-03-11' })).rejects.toThrow(/check constraint/);
      await expect(rule({ mode: null, status: 'off_calendar' })).rejects.toThrow(/check constraint/);
      await expect(rule({ mode: 'ongoing', source: 'fact' })).rejects.toThrow(/check constraint/);
      await expect(rule({ mode: 'on_event', event_kind: 'request', offset_n: 10, offset_unit: 'working_days', offset_direction: 'after', on_silence: 'deemed_accepted' })).rejects.toThrow(
        /check constraint/,
      );
      await rule({ mode: null, status: 'off_calendar', note: 'The daily stand-up is not a contract date.' });
      await rule({ mode: 'on_event', event_kind: 'other', offset_n: 24, offset_unit: 'hours', offset_direction: 'after' });
      // A task anchor that was deleted leaves the rule needing a new anchor.
      const [{ id: anchored }] = (await rule({ ...once, anchor: 'task_start', anchor_on: null, anchor_task_id: planId('uat'), offset_direction: 'before' })) as [{ id: string }];
      await q('delete from task_link where predecessor_id = $1 or successor_id = $1', [planId('uat')]);
      await q('delete from plan_task where id = $1', [planId('uat')]);
      expect((await q('select anchor, anchor_task_id from due_rule where id = $1', [anchored]))[0]).toEqual({ anchor: 'task_start', anchor_task_id: null });

      const byFact = { mode: 'ongoing', source: 'fact', fact_fact_id: f.criterion.id, fact_fact_key: f.criterion.key, fact_fact_hash: f.criterion.hash, fact_fact_label: f.criterion.label };
      const [{ id: first }] = (await rule(byFact)) as [{ id: string }];
      await expect(rule(byFact)).rejects.toThrow(/due_rule_fact_idx/);
      await expect(rule({ ...byFact, fact_fact_label: null })).rejects.toThrow(/check constraint/);
      await q("update due_rule set status = 'stopped', version = version + 1 where id = $1", [first]);
      await rule(byFact);
    });
  });

  it('a stored answer is whole, even for the database owner who passes the freeze trigger', async () => {
    await owner.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const id = await deliver(q, 'm2', { rule: await reviewRule(q, f.criterion), reviewDue: '2027-03-24' });
      const deemedWith = (acceptedOn: string | null) =>
        q(
          `update acceptance set status = 'deemed', deemed_on = '2027-03-25', accepted_on = $1,
             deemed_fact_id = $2, deemed_fact_key = $3, deemed_fact_hash = $4, deemed_fact_label = $5 where id = $6`,
          [acceptedOn, ...linkValues(f.criterion), id],
        );
      await expect(deemedWith(null)).rejects.toThrow(/check constraint/);
      await expect(deemedWith('2027-03-26')).rejects.toThrow(/check constraint/);
      await deemedWith('2027-03-25');
      await expect(q("update acceptance set status = 'accepted', accepted_on = $1, evidence = null where id = $2", [TODAY, id])).rejects.toThrow(/check constraint/);
    });
  });

  it('payment requests are numbered per project, and one acceptance has one live request', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const accepted = await deliver(q, 'm2', { pay: f.instalment });
      const first = await compose(q, { acceptance: accepted, instalment: f.instalment });
      await expect(compose(q, { acceptance: accepted, instalment: f.instalment })).rejects.toThrow(/outgoing_acceptance_idx/);
      const second = await compose(q, { triggerOn: '2027-01-10', instalment: f.signature });
      expect((await q('select id, sequence from outgoing order by sequence')).map((r) => [r.id, r.sequence])).toEqual([
        [first, 1],
        [second, 2],
      ]);
      await cancel(q, first, 1);
      const again = await compose(q, { acceptance: accepted, instalment: f.instalment });
      expect((await q('select sequence from outgoing where id = $1', [again]))[0]!.sequence).toBe(3);
      await expect(q('delete from acceptance where id = $1', [accepted])).rejects.toThrow(/foreign key/);
    });
  });

  it('an instalment is claimed once: by one delivery and its request, or by one request for an event', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      await confirmContract(q);
      // Two deliveries cannot release the same instalment.
      const design = await deliver(q, 'm2', { pay: f.instalment });
      expect(await code(deliver(q, 'm3', { pay: f.instalment }))).toBe('23505');
      // Nor can a request for an event, or for another delivery, claim it.
      expect(await code(compose(q, { triggerOn: '2027-01-10', instalment: f.instalment }))).toBe('23505');
      const integration = await deliver(q, 'm3');
      expect(await code(compose(q, { acceptance: integration, instalment: f.instalment }))).toBe('23505');
      // The delivery's own request does.
      await compose(q, { acceptance: design, instalment: f.instalment });
      // One that was asked for by hand can be picked for a delivery: the request that stands is its payment's, and no second one is made.
      const signed = await compose(q, { triggerOn: '2027-01-10', instalment: f.signature });
      expect(await code(compose(q, { triggerOn: '2027-01-11', instalment: f.signature }))).toBe('23505');
      expect(await code(q('update acceptance set pay_fact_id = $1, pay_fact_key = $2, pay_fact_hash = $3, pay_fact_label = $4, version = version + 1 where id = $5', [
        ...linkValues(f.signature), integration,
      ]))).toBe('ok');
      expect(await code(compose(q, { acceptance: integration, instalment: f.signature }))).toBe('23505');
      await approve(q, signed, 1);
      await markSent(q, signed, 2);
      expect((await q('select status from outgoing where id = $1', [signed]))[0]!.status).toBe('sent');
      // Another delivery can't pick it as well.
      expect(await code(deliver(q, 'm4', { pay: f.signature }))).toBe('23505');
    });
  });

  it('keeping a fact off the calendar, and changing or stopping that decision, is the project manager’s alone', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const offCalendar = (by: string) =>
        q(
          `insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, status, note, confirmed_by, confirmed_on)
           values (app.uuidv7(), $1, $2, null, 'Operations handbook', 'supplier', 'manager', 'off_calendar', 'Covered by the warranty plan', $3, $4) returning id`,
          [DEMO.org, DEMO.project, by, TODAY],
        );
      expect(await code(offCalendar(U.hana.id))).toBe('42501');
      await actAs(q, U.layla.id);
      const [row] = await offCalendar(U.layla.id);
      await actAs(q, U.hana.id);
      // The co-manager can neither stop the decision nor put the fact back on the calendar.
      expect(await attempt(q, "update due_rule set status = 'stopped', version = version + 1 where id = $1 returning id", [row!.id])).toBe('none');
      expect(
        await attempt(q, "update due_rule set status = 'active', mode = 'ongoing', note = null, version = version + 1 where id = $1 returning id", [row!.id]),
      ).toBe('none');
      // Nor set a rule of their own aside.
      const own = await reportRule(q, 'A report the co-manager confirmed');
      expect(await code(q("update due_rule set status = 'off_calendar', mode = null, note = 'Not needed', version = version + 1 where id = $1", [own]))).toBe('42501');
      await actAs(q, U.layla.id);
      expect(
        await attempt(q, "update due_rule set status = 'active', mode = 'ongoing', note = null, version = version + 1 where id = $1 returning id", [row!.id]),
      ).toBe('ok');
    });
  });

  it('confirming a rule’s dates again is done as oneself, and pointing its links at a new reading confirms nothing', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const id = await reportRule(q, 'A report Layla confirmed');
      const confirmation = async () =>
        (await q('select confirmed_by, confirmed_on::text, confirmed_at from due_rule where id = $1', [id]))[0] as { confirmed_by: string; confirmed_on: string; confirmed_at: Date };
      const first = await confirmation();
      await actAs(q, U.hana.id);
      // The co-manager changes the label, or points the rule at another id: who confirmed it, and when, stay.
      await q("update due_rule set label = 'A report', fact_fact_id = null, version = version + 1 where id = $1", [id]);
      expect(await confirmation()).toEqual(first);
      // Moving the day it was confirmed in another's name is refused; in their own name it is theirs, now.
      expect(await code(q("update due_rule set confirmed_on = '2027-03-24' where id = $1", [id]))).toBe('42501');
      expect(await code(q("update due_rule set confirmed_by = $2, confirmed_on = '2027-03-24' where id = $1", [id, U.yousef.id]))).toBe('42501');
      await q("update due_rule set confirmed_by = app.user_id(), confirmed_on = '2027-03-24' where id = $1", [id]);
      const again = await confirmation();
      expect(again).toMatchObject({ confirmed_by: U.hana.id, confirmed_on: '2027-03-24' });
      expect(again.confirmed_at.getTime()).toBeGreaterThanOrEqual(first.confirmed_at.getTime());
    });
  });

  it('a payment request is for an acceptance or a payment event, never both or neither, and its fingerprint follows its content', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const accepted = await deliver(q, 'm2', { pay: f.instalment });
      await expect(compose(q, { acceptance: accepted, triggerOn: '2027-01-10', instalment: f.instalment })).rejects.toThrow(/check constraint/);
      await expect(compose(q, { instalment: f.signature })).rejects.toThrow(/check constraint/);
      const claim = { triggerOn: '2027-01-10', instalment: f.signature };
      const id = await compose(q, claim);
      const hash = async () => (await q('select content_hash from outgoing where id = $1', [id]))[0]!.content_hash as string;
      const firstHash = await hash();
      await setContent(q, id, { ...(await paymentContent(q, claim)), note: 'Changed' });
      expect(await hash()).not.toBe(firstHash);
      await setContent(q, id, await paymentContent(q, claim));
      expect(await hash()).toBe(firstHash);
      await expect(q("update outgoing set content_hash = $1 where id = $2", ['0'.repeat(64), id])).rejects.toThrow(/permission denied/);
      await expect(q("update outgoing set status = 'approved' where id = $1", [id])).rejects.toThrow(/permission denied/);
      await expect(
        q(
          `insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, trigger_fact_id, trigger_fact_key, trigger_fact_hash, trigger_fact_label,
             trigger_on, content, status, approved_by, approved_at, created_by)
           values (app.uuidv7(), $1, $2, 'payment_request', 'Forged', 'en', $3, $4, $5, $6, $7, '2027-01-10', '{}', 'approved', $8, now(), $8)`,
          [DEMO.org, DEMO.project, DEMO.partyClient, ...linkValues(f.signature), U.layla.id],
        ),
      ).rejects.toThrow(/row-level security/);
    });
  });
});

describe('the audit trail', () => {
  const ALLOWED = ['kind', 'status', 'version', 'rule', 'task', 'acceptance'];
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  it('records every step with ids, enums and versions only', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const f = await facts(q);
      const setup = await confirmContract(q);
      await q("update contract_setup set vat_basis = 'included', version = version + 1 where id = $1", [setup.id]);
      const review = await reviewRule(q, f.criterion, 'A secret label');
      const report = await reportRule(q);
      await q("update due_rule set remind_days = 2, note = 'A secret note', version = version + 1 where id = $1", [report]);
      await q("update due_rule set status = 'stopped', version = version + 1 where id = $1", [report]);
      const standup = await reportRule(q, 'Team stand-up');
      await q("update due_rule set status = 'off_calendar', mode = null, note = 'A secret reason', version = version + 1 where id = $1", [standup]);
      const [mark] = await q("insert into due_mark (id, org_id, project_id, rule_id, occurs_on, status, note, marked_by) values (app.uuidv7(), $1, $2, $3, '2027-03-11', 'done', 'A secret mark', app.user_id()) returning id", [
        DEMO.org, DEMO.project, report,
      ]);
      await q('delete from due_mark where id = $1', [mark!.id]);
      // The design document: delivered, shared, defects listed in the app, delivered again, accepted by letter.
      const design = await deliver(q, 'm2', { rule: review, reviewDue: '2027-03-24', pay: f.instalment });
      await share(q, design, 1);
      await actAs(q, U.salma.id);
      await answer(q, design, 2, false, 'A secret defect');
      await actAs(q, U.hana.id);
      const onceMore = () => q("update acceptance set round = 2, status = 'delivered', delivered_on = '2027-03-20', review_due = '2027-04-05', version = version + 1 where id = $1", [design]);
      await onceMore();
      await q('select app.take_back_delivery($1, $2)', [design, await version(q, 'acceptance', design)]);
      await onceMore();
      await q("update acceptance set status = 'accepted', accepted_on = '2027-03-22', evidence = 'letter', evidence_note = 'A secret letter', version = version + 1 where id = $1", [design]);
      await q('update acceptance set pay_fact_label = $1, version = version + 1 where id = $2', ['A secret instalment', design]);
      await actAs(q, U.layla.id);
      const integration = await deliver(q, 'm3', { rule: review, reviewDue: '2027-03-24' });
      await deem(q, integration, 1, '2027-03-25', '2027-03-26');
      const later = await deliver(q, 'm5');
      await q('delete from acceptance where id = $1', [later]);
      const request = await compose(q, { acceptance: design, instalment: f.instalment });
      await q("update outgoing set title = 'A secret title', version = version + 1 where id = $1", [request]);
      await approve(q, request, 2);
      await reopen(q, request, 3);
      await approve(q, request, 4);
      await markSent(q, request, 5, ['team']);
      await invoiceReceived(q, request, 6, TODAY, '2027-04-24');
      await setOutcome(q, request, 7, 'paid', '2027-04-20');
      await cancel(q, await compose(q, { triggerOn: '2027-01-10', instalment: f.signature }), 1);

      await actAs(q, U.faris.id);
      const rows = (await q(
        "select action, subject_type, details from audit_event where subject_type in ('contract_setup', 'due_rule', 'due_mark', 'acceptance', 'outgoing') order by at, cmin::text::bigint",
      )) as { action: string; subject_type: string; details: Record<string, unknown> }[];
      expect(new Set(rows.map((r) => r.action))).toEqual(
        new Set([
          'contract_setup.confirm',
          'due_rule.confirm',
          'due_rule.change',
          'due_rule.stop',
          'due_rule.off_calendar',
          'due_mark.mark',
          'due_mark.undo',
          'acceptance.deliver',
          'acceptance.share',
          'acceptance.answer',
          'acceptance.deliver_again',
          'acceptance.take_back',
          'acceptance.record',
          'acceptance.change',
          'acceptance.deem',
          'acceptance.delete',
          'outgoing.compose',
          'outgoing.edit',
          'outgoing.approve',
          'outgoing.reopen',
          'outgoing.sent',
          'outgoing.invoice_received',
          'outgoing.outcome',
          'outgoing.cancel',
        ]),
      );
      // The steps share one transaction, so one timestamp, and ids made in the same millisecond are not in order: the
      // version each step leaves on the document gives the order.
      const steps = rows.filter((r) => r.subject_type === 'outgoing' && r.details.acceptance === design);
      expect(steps.sort((x, y) => Number(x.details.version) - Number(y.details.version)).map((r) => r.action)).toEqual([
        'outgoing.compose',
        'outgoing.edit',
        'outgoing.approve',
        'outgoing.reopen',
        'outgoing.approve',
        'outgoing.sent',
        'outgoing.invoice_received',
        'outgoing.outcome',
      ]);
      for (const { details } of rows) {
        for (const [key, value] of Object.entries(details)) {
          expect(ALLOWED).toContain(key);
          const plain = (typeof value === 'number' && Number.isInteger(value)) || (typeof value === 'string' && (UUID.test(value) || /^[a-z_]{1,40}$/.test(value)));
          expect([key, value, plain]).toEqual([key, value, true]);
        }
      }
      expect(JSON.stringify(rows)).not.toMatch(/secret|2027|480000000|96000000/i);
    });
  });

  it('a corrected day of a payment is kept with the day it was, and nothing else changes it', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { sent } = await world(q);
      const row = async () => (await q('select status, invoice_received_on::text as received, due_on::text as due, outcome, outcome_on::text as paid from outgoing where id = $1', [sent]))[0];
      // Its invoice came on the day it was sent; it isn't paid yet, so there is no such day to correct.
      expect(await code(correctDay(q, sent, 3, 'paid', TODAY))).toBe('22023');
      await setOutcome(q, sent, 3, 'paid', '2027-04-20');
      expect(await code(correctDay(q, sent, 3, 'paid', '2027-04-19'))).toBe('40001');
      expect(await code(correctDay(q, sent, 4, 'signed', '2027-04-19'))).toBe('22023');
      // The due date follows the invoice's day, by the contract's days to pay.
      expect(await code(correctDay(q, sent, 4, 'invoice', '2027-03-09', '2027-04-24'))).toBe('23514');
      await correctDay(q, sent, 4, 'invoice', '2027-03-09', '2027-04-23');
      await correctDay(q, sent, 5, 'paid', '2027-04-19');
      expect(await row()).toEqual({ status: 'sent', received: '2027-03-09', due: '2027-04-23', outcome: 'paid', paid: '2027-04-19' });
      // Only that function changes them: recording again is refused as it was, also right after a correction.
      expect(await code(setOutcome(q, sent, 6, 'paid', TODAY))).toBe('22023');
      expect(await code(q("update outgoing set outcome_on = '2027-04-01' where id = $1", [sent]))).toBe('42501');
      await correctDay(q, sent, 6, 'paid', null);
      await correctDay(q, sent, 7, 'invoice', null);
      expect(await row()).toEqual({ status: 'sent', received: null, due: null, outcome: null, paid: null });
      expect(await code(correctDay(q, sent, 8, 'invoice', TODAY, '2027-04-24'))).toBe('22023');

      await actAs(q, U.faris.id);
      const said = (await q("select action, actor_user_id, details->>'was' as was, details->>'now' as now from audit_event where subject_id = $1 and action like 'outgoing.correct%' order by (details->>'version')::int", [sent])) as Record<string, unknown>[];
      expect(said).toEqual([
        { action: 'outgoing.correct_invoice', actor_user_id: U.layla.id, was: '2027-03-10', now: '2027-03-09' },
        { action: 'outgoing.correct_paid', actor_user_id: U.layla.id, was: '2027-04-20', now: '2027-04-19' },
        { action: 'outgoing.correct_paid', actor_user_id: U.layla.id, was: '2027-04-19', now: null },
        { action: 'outgoing.correct_invoice', actor_user_id: U.layla.id, was: '2027-03-09', now: null },
      ]);
    });
  });

  it('the client’s answer is recorded as theirs', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const id = await deliver(q, 'm2');
      await share(q, id, 1);
      await actAs(q, U.salma.id);
      await answer(q, id, 2, true);
      await actAs(q, U.faris.id);
      expect(await q("select actor_user_id, details from audit_event where action = 'acceptance.answer' and subject_id = $1", [id])).toEqual([
        { actor_user_id: U.salma.id, details: { status: 'accepted', version: 3, task: planId('m2') } },
      ]);
    });
  });
});

describe('readiness', () => {
  it('counts acceptances waiting for an answer and payments claimed, for our side of the project only', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const evidence = async () => (await q('select app.readiness_evidence($1) as e', [DEMO.project]))[0]!.e as Record<string, unknown> | null;
      const counts = async () => {
        const e = await evidence();
        return { acceptances: e!.acceptances, payments: e!.payments };
      };
      expect(await counts()).toEqual({ acceptances: { recorded: 0, waiting: 0 }, payments: { due: 0, sent: 0 } });
      const f = await facts(q);
      await confirmContract(q);
      const design = await deliver(q, 'm2', { pay: f.instalment });
      expect(await counts()).toEqual({ acceptances: { recorded: 1, waiting: 1 }, payments: { due: 0, sent: 0 } });
      await q("update acceptance set status = 'accepted', accepted_on = $1, evidence = 'email', version = version + 1 where id = $2", [TODAY, design]);
      await deliver(q, 'm3');
      expect(await counts()).toEqual({ acceptances: { recorded: 2, waiting: 1 }, payments: { due: 1, sent: 0 } });
      const request = await compose(q, { acceptance: design, instalment: f.instalment });
      await approve(q, request, 1);
      await markSent(q, request, 2);
      await cancel(q, await compose(q, { triggerOn: '2027-01-11', instalment: f.signature }), 1);
      const signature = await compose(q, { triggerOn: '2027-01-10', instalment: f.signature });
      expect(await counts()).toEqual({ acceptances: { recorded: 2, waiting: 1 }, payments: { due: 2, sent: 1 } });
      await approve(q, signature, 1);
      await markSent(q, signature, 2);
      expect(await counts()).toEqual({ acceptances: { recorded: 2, waiting: 1 }, payments: { due: 2, sent: 2 } });

      await actAs(q, U.noura.id);
      expect(await counts()).toEqual({ acceptances: { recorded: 2, waiting: 1 }, payments: { due: 2, sent: 2 } });
      for (const user of [U.salma.id, U.rami.id]) {
        await actAs(q, user);
        expect(await evidence()).toBeNull();
      }
    });
  });
});

describe('isolation from another organisation', () => {
  const OTHER_ROWS: [Table, string][] = [
    ['contract_setup', OTHER.contractSetup],
    ['due_rule', OTHER.rule],
    ['due_mark', OTHER.mark],
    ['acceptance', OTHER.acceptance],
    ['outgoing', OTHER.outgoing],
    ['outgoing_approval', OTHER.approval],
    ['assistant_action', OTHER.action],
    ['assistant_action_event', OTHER.actionEvent],
  ];

  it('the other organisation reads its own rows, so the checks are not vacuous', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      for (const [table, id] of OTHER_ROWS) {
        expect([table, await count(q, `select count(*) as n from ${table} where id = $1`, [id])]).toEqual([table, 1]);
      }
      expect(((await q('select app.readiness_evidence($1) as e', [OTHER.project]))[0]!.e as Record<string, unknown>).payments).toEqual({ due: 1, sent: 0 });
    });
  });

  it('no one in the demo organisation reads, changes or acts on them', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      for (const role of ROLE_KEYS.filter((r) => r !== 'otherOrganisation')) {
        await actAsRole(q, role);
        for (const [table, id] of OTHER_ROWS) {
          expect([role, table, await count(q, `select count(*) as n from ${table} where id = $1`, [id])]).toEqual([role, table, 0]);
        }
        for (const fn of Object.keys(READS_THROUGH)) {
          expect([role, fn, await count(q, `select count(*) as n from app.${fn}($1)`, [OTHER.project])]).toEqual([role, fn, 0]);
        }
      }
      await actAsRole(q, 'manager');
      expect(await q("update due_rule set label = 'Taken over' where id = $1 returning id", [OTHER.rule])).toEqual([]);
      expect(await q('delete from due_mark where id = $1 returning id', [OTHER.mark])).toEqual([]);
      await expect(
        q("insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, confirmed_by, confirmed_on) values (app.uuidv7(), $1, $2, 'ongoing', 'Planted', 'both', 'manager', $3, $4)", [
          OTHER.org, OTHER.project, U.layla.id, TODAY,
        ]),
      ).rejects.toThrow(/row-level security/);
      await expect(setOutcome(q, OTHER.outgoing, 1, 'paid', TODAY)).rejects.toThrow(/document not found/);
      expect((await q('select app.readiness_evidence($1) as e', [OTHER.project]))[0]!.e).toBeNull();
    });
  });
});
