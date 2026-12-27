/**
 * Shared setup for the contract dates and money tests: the app over the test database, the demo
 * contract read with the HAND-WRITTEN end-to-end answers (apps/e2e/fixtures, never model output),
 * every fact confirmed, "About the contract" confirmed, and the rules of journey J1
 * (docs/living-plans.md 4.6) confirmed through the API.
 */
import pg from 'pg';
import { vi } from 'vitest';
import { AiError, FIXTURE_MODEL, FixtureProvider, NO_USAGE, type AiProvider, type AiRequest, type AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import type { DueRule } from '@almodeer/domain';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { fixtures } from '../../e2e/fixtures';
import { createApp } from '../src/app';
import { loadEnv, type Env } from '../src/env';
import { baseEnv, client as clientFor, signIn } from './helpers';

export const P = DEMO.project;
export const TODAY = '2027-03-10';
export const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'faris', 'maha', 'noura'] as const;
export type Who = (typeof WHO)[number];

export interface Living {
  env: Env;
  built: ReturnType<typeof createApp>;
  owner: pg.Client;
  pools: { app: pg.Pool; auth: pg.Pool };
  api: (who: Who) => ReturnType<typeof clientFor>;
  /** The tasks the AI provider was asked for, in order. */
  calls: string[];
  /** Tasks the AI provider refuses while they are listed here, as a provider that declines would. */
  refusing: Set<string>;
  /** Tasks that get this hand-written answer while they are listed here, in place of the shared ones. */
  answering: Map<string, (request: AiRequest<unknown>) => unknown | Promise<unknown>>;
  /** Tasks that fail with an unexpected error while they are listed here, as a fault in the code around them would. */
  breaking: Set<string>;
  /** Every line the server logged. */
  logs: string[];
  /** Sets the project's today, as ALMODEER_TODAY does, or, with undefined, leaves it to the real clock. */
  setToday: (on: string | undefined) => void;
}

/** The app with the hand-written answers, everyone signed in, and the server's log captured. */
export async function startLiving(): Promise<Living> {
  await prepareTestDatabase();
  const logs: string[] = [];
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
    logs.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'));
    return true;
  });
  const pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY });
  const calls: string[] = [];
  const refusing = new Set<string>();
  const answering: Living['answering'] = new Map();
  const breaking = new Set<string>();
  const answers = new FixtureProvider(fixtures);
  const provider: AiProvider = {
    name: 'fixture',
    model: FIXTURE_MODEL,
    complete: async (request) => {
      calls.push(request.task);
      if (refusing.has(request.task)) throw new AiError('refused');
      if (breaking.has(request.task)) throw new Error('fault');
      const own = answering.get(request.task);
      if (own) return { output: request.schema.parse(await own(request)), model: FIXTURE_MODEL, usage: NO_USAGE, replayed: false };
      return answers.complete(request);
    },
  };
  const ai: AiSetup = { available: true, provider, effort: 'high' };
  const built = createApp(env, pools, { ai: () => ai });
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  // The database harness seeds a reading of the demo project for its access tests; these tests read the contract themselves.
  await owner.query('delete from extraction_run where project_id = $1', [P]);
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  const cookies = {} as Record<Who, string>;
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  return {
    env,
    built,
    owner,
    pools,
    api: (who) => clientFor(built.app, cookies[who]),
    calls,
    refusing,
    answering,
    breaking,
    logs,
    setToday: (on) => {
      (env as { ALMODEER_TODAY?: string }).ALMODEER_TODAY = on;
    },
  };
}

export async function stopLiving(l: Living | undefined): Promise<void> {
  vi.restoreAllMocks();
  await l?.built.pdf.stop();
  await l?.owner.end();
  await l?.pools.app.end();
  await l?.pools.auth.end();
}

/** Reads the demo documents and confirms every fact, as the project manager. */
export async function readAndConfirm(l: Living): Promise<void> {
  await l.api('layla').reading.start.mutate({ projectId: P });
  await l.built.worker.drain();
  for (const item of await l.api('layla').reading.items.query({ projectId: P })) {
    if (item.reviewStatus === 'proposed') await l.api('layla').reading.review.mutate({ action: 'confirm', itemId: item.id, version: item.version });
  }
}

export interface FactRow {
  id: string;
  kind: string;
  fields: Record<string, unknown>;
  version: number;
}

/** The confirmed fact of the latest reading whose fields mention the words. */
export async function fact(l: Living, kind: string, words: string): Promise<FactRow> {
  const rows = (
    await l.owner.query<FactRow>(
      `select id, kind, fields, version from contract_item
       where project_id = $1 and kind = $2 and fields::text like $3 and review_status in ('confirmed', 'corrected')
         and run_id = (select id from extraction_run where project_id = $1 and status = 'succeeded' order by finished_at desc, id desc limit 1)`,
      [P, kind, `%${words}%`],
    )
  ).rows;
  if (rows.length !== 1) throw new Error(`${rows.length} ${kind} facts mention "${words}"`);
  return rows[0]!;
}

/** The passage of a clause of the contract or its annex. */
export async function passage(l: Living, clause: string): Promise<{ id: string; text: string }> {
  return (
    await l.owner.query<{ id: string; text: string }>(
      'select p.id, p.text from passage p join source_document d on d.id = p.document_id where d.project_id = $1 and p.clause_ref = $2',
      [P, clause],
    )
  ).rows[0]!;
}

/** "About the contract", confirmed by the project manager from the candidates code found. */
export async function confirmContract(l: Living, vat: 'excluded' | 'not_stated' = 'excluded', version?: number) {
  const found = await l.api('layla').contract.propose.query({ projectId: P });
  const fee = found.fees.find((f) => f.clause === '8.1' && f.currency === 'SAR')!;
  const vatQuote = found.vat.find((v) => v.clause === '8.1')!;
  const period = found.paymentPeriods.find((p) => p.daysToPay === 45)!;
  return l.api('layla').contract.confirm.mutate({
    projectId: P,
    version,
    clientPartyId: DEMO.partyClient,
    fee: { passageId: fee.passageId, quote: fee.quote, amount: fee.amount, currency: fee.currency },
    vat: vat === 'excluded' ? { basis: 'excluded', passageId: vatQuote.passageId, quote: vatQuote.quote } : { basis: 'not_stated' },
    payFactId: period.fact.id,
  });
}

type RuleInput = Parameters<ReturnType<Living['api']>['dates']['save']['mutate']>[0]['rule'];

/** A proposed rule as the manager confirms it: links become fact ids; the rest as proposed, with the manager's changes. */
export function toInput(rule: Partial<DueRule>, changes: Partial<RuleInput> = {}): RuleInput {
  const a = rule.anchor;
  const anchor: RuleInput['anchor'] = !a
    ? null
    : a.kind === 'fact'
      ? { kind: 'fact', factId: a.link.id }
      : a.kind === 'date'
        ? { kind: 'date', on: a.on }
        : { kind: a.kind, taskId: a.taskId! };
  return {
    mode: rule.mode!,
    label: rule.label!,
    owedBy: rule.owedBy!,
    source: rule.source ?? 'fact',
    factId: rule.fact?.id ?? null,
    anchor,
    offset: rule.offset ?? null,
    every: rule.every ?? null,
    firstOn: rule.firstOn ?? null,
    untilOn: rule.untilOn ?? null,
    event: rule.event ?? null,
    onSilence: rule.onSilence ?? 'nothing',
    silenceFactId: rule.silence?.id ?? null,
    remindDays: rule.remindDays ?? 5,
    ...changes,
  };
}

/** Confirms the rule code proposes for a fact, with the manager's changes. */
export async function confirmProposed(l: Living, who: Who, factId: string, changes: Partial<RuleInput> = {}) {
  const proposed = await l.api(who).dates.propose.query({ projectId: P, factId });
  return l.api(who).dates.save.mutate({ projectId: P, rule: toInput(proposed.proposal.rule as Partial<DueRule>, changes) });
}

export const CHANGE_QUOTE = 'The Supplier shall assess its effect on scope, schedule and fees within ten (10) working days.';

/** The ids of the J1 rules, by clause. */
export type J1 = Record<'5.1' | '5.2' | '4.2' | '4.3' | '5.3' | '6.2' | 'B.3' | '7.1' | '10.1' | '11.3' | '13.1', string>;

/**
 * The rules of journey J1, confirmed as docs/living-plans.md 4.6 lists them, shared between the
 * project manager and the co-manager; and the three deliverables that follow the Project plan.
 */
export async function confirmJ1Rules(l: Living): Promise<J1> {
  const ids = {} as J1;
  const obligation = (words: string) => fact(l, 'obligation', words);
  const deliverable = (words: string) => fact(l, 'deliverable', words);
  ids['5.1'] = (await confirmProposed(l, 'layla', (await obligation('Name a project sponsor')).id)).id;
  ids['5.2'] = (await confirmProposed(l, 'hana', (await obligation('test environments')).id)).id;
  ids['4.2'] = (await confirmProposed(l, 'layla', (await deliverable('Solution design document')).id)).id;
  ids['4.3'] = (await confirmProposed(l, 'layla', (await deliverable('Release for user acceptance testing')).id)).id;
  // "Testing starts" names no fact exactly, so the manager picks the plan's testing task.
  ids['5.3'] = (await confirmProposed(l, 'hana', (await obligation('anonymised test data')).id, { anchor: { kind: 'task_start', taskId: planId('uat') } })).id;
  ids['6.2'] = (await confirmProposed(l, 'layla', (await obligation('written progress report')).id, { firstOn: '2027-03-11' })).id;
  ids['B.3'] = (await confirmProposed(l, 'layla', (await obligation('steering committee')).id, { firstOn: '2027-03-31' })).id;
  // Clause 7.3 is picked by the manager from the confirmed acceptance criteria: nothing picks it for them.
  const deemed = await fact(l, 'acceptance_criterion', 'deemed accepted');
  ids['7.1'] = (await confirmProposed(l, 'layla', (await obligation('Review each deliverable')).id, { onSilence: 'deemed_accepted', silenceFactId: deemed.id })).id;
  // Clause 10.1 has no fact behind it: the manager selects its sentence, stored as a verified quote.
  const p = await passage(l, '10.1');
  const read = await l.api('layla').dates.fromClause.query({ projectId: P, passageId: p.id, quote: CHANGE_QUOTE });
  ids['10.1'] = (
    await l.api('layla').dates.save.mutate({
      projectId: P,
      rule: {
        mode: 'on_event',
        label: 'Assess a requested change',
        owedBy: 'supplier',
        source: 'clause',
        factId: null,
        anchor: null,
        offset: read.reading.proposal.offset ?? null,
        every: null,
        firstOn: null,
        untilOn: null,
        event: 'request',
        onSilence: 'nothing',
        silenceFactId: null,
        remindDays: 5,
      },
      citation: { passageId: p.id, quote: read.quote },
    })
  ).id;
  ids['11.3'] = (await confirmProposed(l, 'hana', (await obligation('personal data breach')).id)).id;
  ids['13.1'] = (await confirmProposed(l, 'hana', (await obligation('confidential information')).id)).id;
  for (const [words, task] of [
    ['Production release', 'cutover'],
    ['Training materials', 'materials'],
    ['Operations handbook', 'handbook'],
  ] as const) {
    const f = await deliverable(words);
    await l.api('layla').dates.save.mutate({
      projectId: P,
      rule: {
        mode: 'once',
        label: words,
        owedBy: 'supplier',
        source: 'fact',
        factId: f.id,
        anchor: { kind: 'task_finish', taskId: planId(task) },
        offset: { n: 0, unit: 'calendar_days', direction: 'after' },
        every: null,
        firstOn: null,
        untilOn: null,
        event: null,
        onSilence: 'nothing',
        silenceFactId: null,
        remindDays: 5,
      },
    });
  }
  return ids;
}

/** The payment terms of clause 8.2, by their trigger. */
export async function instalment(l: Living, trigger: string): Promise<FactRow> {
  return fact(l, 'payment_term', `"trigger": "${trigger}"`);
}

/**
 * Holds the per-project lock that composing a payment request takes (app.outgoing_sequence and
 * app.check_instalment_claim) on a connection of its own, so a test can make two requests wait on it
 * together and then let them go: their transactions are then known to overlap.
 */
export async function holdPaymentLock(projectId: string) {
  const holder = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await holder.connect();
  await holder.query('begin');
  await holder.query("select pg_advisory_xact_lock(hashtextextended($1::text || 'payment_request', 0))", [projectId]);
  return {
    /** Resolves once this many other transactions wait for an advisory lock. */
    async untilWaiting(count: number): Promise<void> {
      for (let i = 0; i < 400; i++) {
        const waiting = (await holder.query("select count(*)::int as n from pg_locks where locktype = 'advisory' and not granted")).rows[0].n as number;
        if (waiting >= count) return;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      throw new Error(`fewer than ${count} transactions waited for the lock`);
    },
    async release(): Promise<void> {
      await holder.query('commit');
      await holder.end();
    },
  };
}

/** Intl puts a no-break space between the currency code and the figure. */
export const plain = (s: string) => s.replace(/ /g, ' ');

/** The paragraphs, notes and label-value pairs of a laid-out document, as plain text. */
export function docText(doc: { title: string; meta: string[]; sections: { heading: string; blocks: { type: string }[] }[] }): string[] {
  const out = [doc.title, ...doc.meta];
  for (const s of doc.sections) {
    out.push(s.heading);
    for (const b of s.blocks as ({ type: 'paragraph' | 'note'; text: string } | { type: 'fields'; rows: { label: string; value: string }[] } | { type: string })[]) {
      if ('text' in b) out.push(b.text);
      if ('rows' in b) for (const r of b.rows) out.push(`${r.label}: ${r.value}`);
    }
  }
  return out.map(plain);
}
