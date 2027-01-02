/**
 * Whose turn it is with Deputy, and how much one person and one organisation may ask of it (docs/architecture.md section 5.6).
 * Deputy answers here with what the test says, and each answer takes 2,000 tokens as they are paid for.
 */
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AiError, type AiProvider, type AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { OTHER, prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client, code, message, signIn } from './helpers';

const USAGE = { inputTokens: 500, outputTokens: 300, cacheReadTokens: 0, cacheWriteTokens: 0 };
/** An answer that says nothing was found. */
const OUTPUTS: Record<string, unknown> = { ask_terms: { terms: ['hosting'] }, ask_answer: { outcome: 'not_found', refusal: null, place: 'none', sentences: [] } };

let calls = 0;
let unusable = false;
const provider: AiProvider = {
  name: 'test',
  model: 'test-model',
  complete: (request) => {
    calls += 1;
    if (unusable) return Promise.reject(new AiError('invalid_output', request.task, USAGE));
    return Promise.resolve({ output: request.schema.parse(OUTPUTS[request.task]), model: 'test-model', usage: USAGE, replayed: false });
  },
};
const ai: AiSetup = { available: true, effort: 'high', provider };

const env = loadEnv({ ...baseEnv, ALMODEER_DEPUTY_DAY_LIMIT: '0.01' });
let owner: pg.Client;
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let as: Record<'hana' | 'layla' | 'other', ReturnType<typeof client>>;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(env, pools, { ai: () => ai });
  as = {
    hana: client(built.app, await signIn(built.app, DEMO.users.hana.email)),
    layla: client(built.app, await signIn(built.app, DEMO.users.layla.email)),
    other: client(built.app, await signIn(built.app, OTHER.pm.email), OTHER.org),
  };
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

beforeEach(async () => {
  await owner.query('delete from job');
  await owner.query('delete from job_turn');
  await owner.query('delete from deputy_day');
  calls = 0;
  unusable = false;
});

const ask = (who: keyof typeof as, question = 'When is hosting approved?') => as[who].ask.ask.mutate({ question, projectId: null });
const stateOf = async (who: keyof typeof as, id: string) => (await as[who].ask.question.query({ id })).state;
const used = async (org: string) => Number((await owner.query('select coalesce(sum(used), 0) as n from deputy_day where org_id = $1', [org])).rows[0].n);
const refusalOf = async (asked: Promise<unknown>) => asked.then(() => 'taken', (e: unknown) => `${code(e)} ${message(e)}`);

describe('whose turn it is', () => {
  /** Work of a kind for somebody, in the order given, without the work itself. */
  const queue = async (work: [who: 'hana' | 'layla', kind: string][]) => {
    for (const [i, [who, kind]] of work.entries()) {
      await owner.query(
        "insert into job (id, org_id, kind, subject_id, requested_by, run_after) values (gen_random_uuid(), $1, $2, gen_random_uuid(), $3, now() - interval '1 hour' + $4 * interval '1 second')",
        [DEMO.org, kind, DEMO.users[who].id, i],
      );
    }
  };
  const takenUp = async (n: number) => {
    const taken: string[] = [];
    for (let i = 0; i < n; i += 1) {
      const { rows } = await pools.app.query<{ kind: string; requested_by: string }>('select * from app.claim_job(600)');
      taken.push(`${rows[0]!.requested_by === DEMO.users.hana.id ? 'hana' : 'layla'} ${rows[0]!.kind}`);
    }
    return taken;
  };

  it('goes round the people who wait, so nobody stands behind another’s pile', async () => {
    await queue([...Array.from({ length: 4 }, () => ['hana', 'answer_question'] as ['hana', string]), ['layla', 'answer_question'], ['layla', 'answer_question']]);
    expect(await takenUp(6)).toEqual(['hana', 'layla', 'hana', 'layla', 'hana', 'hana'].map((who) => `${who} answer_question`));
  });

  it('gives a contract and a report turns of their own beside the questions of whoever brought them', async () => {
    await queue([['hana', 'answer_question'], ['hana', 'draft_plan'], ['hana', 'answer_question'], ['hana', 'parse_document'], ['hana', 'draft_report']]);
    expect(await takenUp(5)).toEqual(['hana answer_question', 'hana parse_document', 'hana draft_report', 'hana draft_plan', 'hana answer_question']);
  });

  it('is kept by the database alone', async () => {
    for (const table of ['job_turn', 'deputy_day']) await expect(pools.app.query(`select * from ${table}`)).rejects.toThrow(/permission denied/);
  });
});

describe('a person’s questions', () => {
  it('are five at most while they wait, however they are sent, and the next is taken once one is answered', async () => {
    const sent = await Promise.all(Array.from({ length: 8 }, (_, i) => refusalOf(ask('hana', `Question ${i}?`))));
    expect(sent.filter((s) => s === 'taken')).toHaveLength(5);
    expect(new Set(sent.filter((s) => s !== 'taken'))).toEqual(new Set(['BAD_REQUEST questionsWaiting']));
    // One of a report counts with them, and another person's with none of them.
    await owner.query("update job set kind = 'custom_report_query' where id = (select id from job limit 1)");
    expect(await refusalOf(ask('hana'))).toBe('BAD_REQUEST questionsWaiting');
    expect(await refusalOf(ask('layla'))).toBe('taken');
    await owner.query("update job set kind = 'answer_question' where kind = 'custom_report_query'");
    await built.worker.runOnce();
    expect(await refusalOf(ask('hana'))).toBe('taken');
  });
});

describe('an organisation’s day', () => {
  it('ends when its tokens are used: what waits stops and says why, and no more is asked until the next day', async () => {
    const waiting = [];
    for (const who of ['hana', 'layla', 'hana'] as const) waiting.push([who, (await ask(who)).id] as const);
    const theirs = (await ask('other')).id;
    await built.worker.drain();
    // 10,000 a day: two questions of two answers each, and the first answer of the third.
    expect(await used(DEMO.org)).toBe(10_000);
    expect(calls).toBe(5 + 2);
    expect(await Promise.all(waiting.map(([who, id]) => stateOf(who, id)))).toEqual(['not_found', 'not_found', 'failed']);
    expect((await owner.query("select last_error from job where status = 'failed'")).rows).toEqual([{ last_error: 'ai.day_done' }]);
    expect(await refusalOf(ask('hana'))).toBe('BAD_REQUEST deputyDayDone');
    expect(await refusalOf(as.layla.reading.start.mutate({ projectId: DEMO.project }))).toBe('BAD_REQUEST deputyDayDone');
    // Another organisation has a day of its own.
    expect(await stateOf('other', theirs)).toBe('not_found');
    expect(await refusalOf(ask('other'))).toBe('taken');
    // And the next day it goes on.
    await owner.query('update deputy_day set day = day - 1');
    expect(await refusalOf(ask('hana'))).toBe('taken');
  });

  it('counts an answer that couldn’t be used, which is paid for like any other', async () => {
    unusable = true;
    await ask('hana');
    await built.worker.drain();
    expect([calls, await used(DEMO.org)]).toEqual([1, 2000]);
  });

  it('is written by the worker alone', async () => {
    const c = await pools.app.connect();
    try {
      await c.query('begin');
      await c.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.hana.id, DEMO.org]);
      await expect(c.query('select app.deputy_uses($1, 1)', [OTHER.org])).rejects.toThrow(/only the worker/);
    } finally {
      await c.query('rollback');
      c.release();
    }
  });
});
