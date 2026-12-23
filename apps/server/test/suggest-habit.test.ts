/**
 * "Suggest a habit" through the routes (docs/foresight.md sections 9.3, 11 and 13.2; gate items 28, 29
 * and 31): on 10 March 2027 Layla Haddad's review of Solution design accepted offers it, her review of
 * Project kick-off, with nothing caught late and no decision, does not. Pressed, Deputy's job runs as
 * Layla and answers from the HAND-WRITTEN end-to-end fixture (apps/e2e/fixtures/demo-habit.ts), never a
 * model; what it reads is the review's own facts, naming no one, never her own words; the suggestion is
 * kept on the review for her alone, chosen as a habit of her own, and its What Deputy did row is read
 * by her alone. When Deputy refuses, the suggestion reads failed; when its habit fails code's checks,
 * dropped. With Deputy off, nothing of it is offered and nothing calls Deputy.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AiError, FixtureProvider, type AiRequest, type AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { fixtures } from '../../e2e/fixtures';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client, code, message, signIn } from './helpers';

const P = DEMO.project;
const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'faris', 'maha', 'noura', 'lina'] as const;
type Who = (typeof WHO)[number];
const OTHERS = WHO.filter((w) => w !== 'layla');
/** A word that is only in Layla's own words, which Deputy never reads. */
const OWN = 'Quillfeather';

let built: ReturnType<typeof createApp>;
let owner: pg.Client;
let pools: { app: pg.Pool; auth: pg.Pool };
const cookies = {} as Record<Who, string>;
const api = (who: Who) => client(built.app, cookies[who]);
const drain = () => built.worker.drain();

/** What Deputy is asked, in order; and how it answers: from the fixture, refusing, or with a habit that names someone. */
const sent: AiRequest<unknown>[] = [];
let answer: 'fixture' | 'refuse' | 'names' = 'fixture';
const answers = new FixtureProvider(fixtures);
const on: AiSetup = {
  available: true,
  effort: 'high',
  provider: {
    name: 'fixture',
    model: answers.model,
    complete: (request) => {
      sent.push(request);
      if (answer === 'refuse') return Promise.reject(new AiError('refused'));
      if (answer === 'names') {
        const fixtureOut = answers.complete(request);
        return fixtureOut.then((r) => ({ ...r, output: { ...(r.output as object), habit: 'Ask Yousef Karim for a check-in before each due date.' } as typeof r.output }));
      }
      return answers.complete(request);
    },
  },
};
const off: AiSetup = { available: false, reason: 'off', effort: 'high' };
let ai: AiSetup = on;

let passed: string;
let kickoff: string;

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' }), pools, { ai: () => ai });
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  expect(await api('layla').privateReview.prepare.mutate({ projectId: P })).toEqual({ made: 2 });
  const list = await api('layla').privateReview.list.query({ projectId: P });
  passed = list.find((r) => r.milestone === 'Solution design accepted')!.id;
  kickoff = list.find((r) => r.milestone === 'Project kick-off')!.id;
  // Layla's own words, which Deputy is never given.
  await api('layla').privateReview.save.mutate({ id: passed, habitKey: null, habitOwn: null, ownWords: `${OWN}: the design review needs a firmer hand.` });
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('"Suggest a habit" (gate item 29)', () => {
  it('is offered on a review with something caught late or a decision, and not on one with neither', async () => {
    const review = await api('layla').privateReview.get.query({ id: passed });
    expect([review.suggestOffered, review.suggestion]).toEqual([true, null]);
    expect(review.facts.late.length + review.facts.decisions.length).toBeGreaterThan(0);
    const first = await api('layla').privateReview.get.query({ id: kickoff });
    expect([first.facts.late.length, first.facts.decisions.length, first.suggestOffered]).toEqual([0, 0, false]);
    const e = await api('layla').privateReview.suggestHabit.mutate({ id: kickoff, language: 'en' }).catch((x: unknown) => x);
    expect([code(e), message(e)]).toEqual(['BAD_REQUEST', 'notOffered']);
  });

  it('runs only when pressed, as Layla, and keeps one checked habit citing the review’s facts, labelled hand-written', async () => {
    sent.length = 0;
    await drain();
    expect(sent).toEqual([]);
    expect(await api('layla').privateReview.suggestHabit.mutate({ id: passed, language: 'en' })).toEqual({ state: 'waiting' });
    expect((await api('layla').privateReview.get.query({ id: passed })).suggestion).toMatchObject({ state: 'waiting', habit: null });
    // Pressed twice while it works, it is asked once.
    expect(await api('layla').privateReview.suggestHabit.mutate({ id: passed, language: 'en' })).toEqual({ state: 'waiting' });
    await drain();
    expect(sent.map((r) => r.task)).toEqual(['suggest_habit']);
    const s = (await api('layla').privateReview.get.query({ id: passed })).suggestion!;
    expect(s).toMatchObject({ state: 'done', habit: 'Ask the client for word a week before each of their reviews ends.', fixed: 'ask_before_review_ends', handWritten: true });
    expect(s.reasoning).toMatch(/28 February 2027/);
    expect(s.facts.map((f) => [f.section, f.name])).toEqual([
      ['late', 'Client review of the design'],
      ['late', 'Solution design accepted'],
    ]);
  });

  it('reads the review’s own facts alone: no one’s name or id, not even Layla’s, and never her own words (gate item 28)', async () => {
    const request = sent.find((r) => r.task === 'suggest_habit')!;
    const read = `${request.system}\n${request.documents}\n${request.instruction}`;
    expect(read).not.toContain(OWN);
    const people = (await owner.query<{ id: string; name: string; user_id: string | null }>('select id, name, user_id from person where org_id = $1', [DEMO.org])).rows;
    for (const p of people) expect([p.name, read.includes(p.name), read.includes(p.id)]).toEqual([p.name, false, false]);
    for (const u of Object.values(DEMO.users)) expect([u.name, read.includes(u.name), read.includes(u.id)]).toEqual([u.name, false, false]);
    // Every fact it reads is one of the review's, in code's own words, numbered as the review numbers them, and nothing else.
    const review = await api('layla').privateReview.get.query({ id: passed });
    const lines = request.documents.split('\n').filter((l) => /^F\d+ /.test(l));
    expect(lines.map((l) => l.split(' ')[0])).toEqual([...review.facts.early, ...review.facts.late].map((f) => f.id).concat(review.facts.decisions.map((_, i) => `F${review.facts.early.length + review.facts.late.length + i + 1}`)));
    const names = [...review.facts.early, ...review.facts.late].map((f) => f.record.name).concat(review.facts.decisions.map((d) => d.question));
    lines.forEach((l, i) => expect(l).toContain(names[i]!));
    // The review's facts are held to the same rule by the database: a review naming another person is refused (migration 0105).
    const stored = (await owner.query<{ facts: unknown }>('select facts from private_review where id = $1', [passed])).rows[0]!.facts;
    const facts = JSON.stringify(stored);
    for (const p of people.filter((x) => x.user_id !== DEMO.users.layla.id)) expect([p.name, facts.includes(p.name)]).toEqual([p.name, false]);
  });

  it('is kept on What Deputy did for Layla alone, with no word of the facts or the habit', async () => {
    const mine = (await api('layla').deputy.actions.query({ projectId: P })).actions.filter((a) => a.task === 'suggest_habit');
    expect(mine.map((a) => [a.status, a.kept, a.dropped, a.handWritten])).toEqual([['succeeded', 1, 0, true]]);
    for (const who of OTHERS) {
      const theirs = (await api(who).deputy.actions.query({ projectId: P })).actions.filter((a) => a.task === 'suggest_habit');
      expect([who, theirs]).toEqual([who, []]);
    }
    const row = (await owner.query<{ proposal: unknown; input_key: string }>("select proposal, input_key from assistant_action where task = 'suggest_habit'")).rows[0]!;
    expect(row.proposal).toEqual({ review: passed, outcome: 'kept', facts: expect.any(Array), fixed: 'ask_before_review_ends' });
    expect(JSON.stringify(row.proposal)).not.toMatch(/client|February|review of the design/i);
  });

  it('is chosen like a habit of Layla’s own, and What Deputy did records that it was chosen, for her alone', async () => {
    await api('layla').privateReview.save.mutate({ id: passed, habitKey: null, habitOwn: null, ownWords: `${OWN}.`, suggested: true });
    const review = await api('layla').privateReview.get.query({ id: passed });
    expect([review.habitKey, review.habitOwn]).toEqual([null, 'Ask the client for word a week before each of their reviews ends.']);
    const [action] = (await api('layla').deputy.actions.query({ projectId: P })).actions.filter((a) => a.task === 'suggest_habit');
    expect(action!.outcome).toBe('approved');
    // Choosing it with a habit of the list, or with words of one's own, is refused.
    const e = await api('layla').privateReview.save.mutate({ id: passed, habitKey: 'record_outcomes', habitOwn: null, ownWords: null, suggested: true }).catch((x: unknown) => x);
    expect(code(e)).toBe('BAD_REQUEST');
  });

  it('is pressed by no one else: every other role finds no such review', async () => {
    for (const who of OTHERS) {
      const e = await api(who).privateReview.suggestHabit.mutate({ id: passed, language: 'en' }).catch((x: unknown) => x);
      expect([who, code(e)]).toEqual([who, 'NOT_FOUND']);
    }
  });

  it('reads failed when Deputy stops, and dropped when its habit names someone; asked again, the earlier one is replaced', async () => {
    answer = 'refuse';
    await api('layla').privateReview.suggestHabit.mutate({ id: passed, language: 'ar' });
    await drain();
    expect((await api('layla').privateReview.get.query({ id: passed })).suggestion).toMatchObject({ state: 'failed', habit: null });
    answer = 'names';
    await api('layla').privateReview.suggestHabit.mutate({ id: passed, language: 'en' });
    await drain();
    expect((await api('layla').privateReview.get.query({ id: passed })).suggestion).toMatchObject({ state: 'dropped', habit: null, facts: [] });
    answer = 'fixture';
    await api('layla').privateReview.suggestHabit.mutate({ id: passed, language: 'ar' });
    await drain();
    const s = (await api('layla').privateReview.get.query({ id: passed })).suggestion!;
    expect([s.state, s.habit]).toEqual(['done', 'طلب إفادة من العميل قبل انتهاء كل مراجعة لديه بأسبوع.']);
    const rows = (await api('layla').deputy.actions.query({ projectId: P })).actions.filter((a) => a.task === 'suggest_habit');
    expect(rows.map((a) => [a.status, a.kept, a.dropped])).toEqual([
      ['succeeded', 1, 0],
      ['succeeded', 0, 1],
      ['failed', 0, 0],
      ['succeeded', 1, 0],
    ]);
    // Asked once more, the suggestion before it is recorded as replaced.
    await api('layla').privateReview.suggestHabit.mutate({ id: passed, language: 'ar' });
    await drain();
    const again = (await api('layla').deputy.actions.query({ projectId: P })).actions.filter((a) => a.task === 'suggest_habit');
    expect(again[1]!.outcome).toBe('superseded');
  });
});

describe('with Deputy off (gate item 31)', () => {
  it('offers no "Suggest a habit", refuses it, and calls Deputy for nothing, while the review works in full', async () => {
    ai = off;
    sent.length = 0;
    const review = await api('layla').privateReview.get.query({ id: passed });
    expect(review.suggestOffered).toBe(false);
    const e = await api('layla').privateReview.suggestHabit.mutate({ id: passed, language: 'en' }).catch((x: unknown) => x);
    expect([code(e), message(e)]).toEqual(['BAD_REQUEST', 'deputyOff']);
    await api('layla').privateReview.save.mutate({ id: passed, habitKey: 'record_outcomes', habitOwn: null, ownWords: 'Kept with Deputy off.' });
    expect((await api('layla').privateReview.get.query({ id: passed })).habitKey).toBe('record_outcomes');
    await api('layla').privateReview.prepare.mutate({ projectId: P });
    await api('layla').notHeard.list.query({ projectId: P });
    await drain();
    expect(sent).toEqual([]);
    expect((await owner.query("select count(*)::int as n from job where kind = 'suggest_habit' and status = 'queued'")).rows[0].n).toBe(0);
    ai = on;
  });
});
