/**
 * The finish forecast's chances through the routes (docs/foresight.md section 1, items 1 to 5 and 7;
 * journey F2 of section 14.3): on the seed, on 10 March 2027, too early for chances, in the same words for
 * Layla Haddad, Omar Saleh and Yousef Karim; the actual dates of Requirements workshops; QPP's fixture
 * progress played to Sunday 28 March 2027 gives the chances from eight stretches; three check-ins lowered
 * to "Will miss" change nothing; and the outside view, for the managers only, says too few on the demo and
 * gives counts and a range in the second test organisation, naming no project.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { chancesSaid, forecastSentence, outsideLine } from '@almodeer/i18n';
import { OTHER, prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { addObserver, OBSERVER } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { playProgress } from '../../e2e/fixtures/foresight-progress';
import { CURRENT_PROJECT, FINISHED_PROJECTS, insertFinishedProjects } from '../../e2e/fixtures/finished-projects';
import type { Call } from '../../e2e/fixtures/second-project';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { recordSeededStatus } from '../src/status/seed';
import { baseEnv, client as clientFor, signIn } from './helpers';

const P = DEMO.project;
const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' });
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
type Who = 'layla' | 'hana' | 'yousef' | 'omar' | 'salma' | 'faris' | 'observer' | 'other';
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who], who === 'other' ? OTHER.org : DEMO.org);
const pin = (day: string) => {
  env.ALMODEER_TODAY = day;
};

function caller(who: Who): Call {
  return async <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') => {
    const [space, name] = procedure.split('.') as [string, string];
    const node = (api(who) as unknown as Record<string, Record<string, { query: (i: unknown) => Promise<T>; mutate: (i: unknown) => Promise<T> }>>)[space]![name]!;
    return kind === 'query' ? node.query(input) : node.mutate(input);
  };
}

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertFinishedProjects((text, params) => owner.query(text, params as unknown[]));
  await recordSeededStatus(roleUrl('owner', TEST_DB));
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const [who, email] of [
    ['layla', DEMO.users.layla.email],
    ['hana', DEMO.users.hana.email],
    ['yousef', DEMO.users.yousef.email],
    ['omar', DEMO.users.omar.email],
    ['salma', DEMO.users.salma.email],
    ['faris', DEMO.users.faris.email],
    ['observer', OBSERVER.email],
    ['other', OTHER.pm.email],
  ] as const) {
    cookies[who] = await signIn(built.app, email);
  }
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const health = () => api('layla').status.health.query({ projectId: P });
const statusOf = (who: Who) => api(who).status.read.query({ projectId: P });

describe('on the seed, 10 March 2027', () => {
  it('keeps step 3c\'s sentence and says it is too early for chances, the same for Layla, Omar and Yousef (item 2)', async () => {
    const h = await health();
    expect(forecastSentence('en', h.forecast, 'manager')).toBe('Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).');
    expect(h.forecast.chances).toMatchObject({ case: 'too_early', k: 5 });
    const line = { said: 'Too early for chances: they need eight four-week stretches of work, and this project has 5.', each: null };
    expect(chancesSaid('en', h.forecast.chances!)).toEqual(line);
    for (const who of ['omar', 'yousef', 'observer'] as const) {
      const v = await statusOf(who);
      expect(chancesSaid('en', v.forecast!.chances!)).toEqual(line);
      expect(v.forecast!.chances).toEqual(h.forecast.chances);
    }
  });

  it('shows Requirements workshops\' actual dates, and the history\'s first day (item 1)', async () => {
    const plan = await api('yousef').plan.get.query({ projectId: P });
    const workshops = plan.tasks.find((t) => t.id === planId('workshops'))!;
    expect([workshops.actualStartOn, workshops.actualFinishOn]).toEqual(['2027-01-24', '2027-02-04']);
    expect(plan.progressKeptFrom).toBe('2026-12-01');
  });

  it('gives forecast.replay to every reader of the forecast and refuses the client\'s representative and the owner with no project role', async () => {
    const replay = await api('omar').forecast.replay.query({ projectId: P });
    expect(replay.chances).toMatchObject({ case: 'too_early', k: 5 });
    await expect(api('salma').forecast.replay.query({ projectId: P })).rejects.toThrow(/notAllowed|FORBIDDEN/);
    await expect(api('faris').forecast.replay.query({ projectId: P })).rejects.toThrow(/notAllowed|FORBIDDEN/);
  });

  it('tells the managers there are too few finished projects to compare with, and no one else (item 7)', async () => {
    const h = await health();
    expect(h.outside).toEqual({ approach: 'step_by_step', n: 0 });
    expect(outsideLine('en', h.outside!)).toBe('Too few finished projects to compare with: 3 are needed, and the organisation has no other finished project run step by step.');
    await expect(api('omar').status.health.query({ projectId: P })).rejects.toThrow(/notAllowed|FORBIDDEN/);
  });
});

describe('the second test organisation\'s finished projects (item 7)', () => {
  it('gives counts and a range from three, naming none of them', async () => {
    const h = await api('other').status.health.query({ projectId: CURRENT_PROJECT.project });
    expect(h.outside).toEqual({ approach: 'step_by_step', n: 3, late: 3, min: 13, max: 45 });
    expect(outsideLine('en', h.outside!)).toBe("Of our 3 other finished step-by-step projects, 3 finished after their first baseline’s date, by 13 to 45 days.");
    const text = JSON.stringify(h.outside);
    for (const p of FINISHED_PROJECTS) {
      expect(text).not.toContain(p.code);
      expect(text).not.toContain(p.project);
    }
  });
});

describe('QPP played forward to Sunday 28 March 2027 (item 3)', () => {
  let chances: NonNullable<Awaited<ReturnType<typeof health>>['forecast']['chances']>;

  beforeAll(async () => {
    await playProgress(caller('layla'), pin, '2027-03-10', '2027-03-28');
    chances = (await health()).forecast.chances!;
  }, 120_000);

  afterAll(() => pin('2027-03-10'));

  it('has eight stretches, and m of 8 by the contract date with the slowest date', () => {
    expect(chances.case).toBe('chances');
    expect(chances.k).toBe(8);
    expect(chances.m).toBe(chances.stretches.filter((s) => s.byContract).length);
    expect(chances.m!).toBeLessThanOrEqual(8);
    expect(chances.stretches.map((s) => s.to)).toEqual(['2027-03-25', '2027-03-18', '2027-03-11', '2027-03-04', '2027-02-25', '2027-02-18', '2027-02-11', '2027-02-04']);
    // Figures worked out again with the code that ships (docs/foresight.md section 14.4): no stretch finishes by the contract date.
    expect([chances.m, chances.fastest, chances.slowest, chances.slowestBeyond]).toEqual([0, '2028-02-01', '2029-02-08', false]);
    expect(chances.paces).toEqual({ lowest: 0.26, highest: 0.59, last: 0.4 });
    // The design document was done on Thursday, so the client's review and the environments are free only since this morning: the 20
    // days the baseline planned for them by today aren't owed (E180).
    expect(chances.critical).toEqual({ doneDays: 27, plannedDays: 25, value: 1 });
    expect(chancesSaid('en', chances)).toEqual({
      said: 'None of 8 makes 31 August 2027. Slowest: 8 February 2029.',
      each: 'Each is the rest of the plan at the pace of one of the 8 four-week stretches so far.',
    });
  });

  it('gives every reader the same figures', async () => {
    for (const who of ['omar', 'yousef', 'hana', 'observer'] as const) expect((await statusOf(who)).forecast!.chances).toEqual(chances);
  });

  it('never moves when owners lower their check-ins to "Will miss" (item 5, E90)', async () => {
    // Each owner with an account checks in for themselves; Layla records Dana's, who has none.
    const checkIns = [
      ['yousef', 'sdd', DEMO.people.yousef],
      ['layla', 'ux', DEMO.people.dana],
      ['salma', 'review', DEMO.people.salma],
    ] as const;
    for (const [who, task, person] of checkIns) {
      await api(who).commitments.checkIn.mutate({ projectId: P, taskId: planId(task), personId: person, confidence: 'will_miss' });
    }
    const after = (await health()).forecast.chances!;
    expect(after.stretches).toEqual(chances.stretches);
    expect([after.k, after.m, after.slowest]).toEqual([chances.k, chances.m, chances.slowest]);
  });
});
