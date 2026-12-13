/**
 * How work in sprints joins the status (docs/delivery-and-agile.md section 17.3; section 1.1, item 16):
 * Wadi Ghaim refill app and its slow fixture, played day by day through the database's own functions
 * with the status rule run after each day's changes, then read as Layla Haddad and as Omar Saleh with
 * the pinned date moved one working day at a time, always the same. The rule's version 2 applies to a
 * project whose work runs in sprints; the Qamar patient portal keeps version 1.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool, DEMO } from '@almodeer/db';
import { STATUS_RULE, STATUS_RULE_V2 } from '@almodeer/domain';
import { warningLine, type ReasonForWords } from '@almodeer/i18n';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { recordSeededStatus } from '../src/status/seed';
import { playWadiGhaim, type WadiGhaimIds } from './fixtures/wadi-ghaim';
import { playSlowWadiGhaim } from './fixtures/wadi-ghaim-slow';
import { baseEnv, client as clientFor, signIn } from './helpers';

const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' });
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
type Who = 'layla' | 'omar';
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
let wg: WadiGhaimIds;
let slow: WadiGhaimIds;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await recordSeededStatus(roleUrl('owner', TEST_DB));
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  const db = createDb(pools.app);
  const query = (text: string, params?: unknown[]) => owner.query(text, params);
  wg = await playWadiGhaim({ db, owner: query }, 'demo');
  slow = await playSlowWadiGhaim({ db, owner: query });
  built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of ['layla', 'omar'] as const) cookies[who] = await signIn(built.app, DEMO.users[who].email);
}, 300_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const read = (who: Who, projectId: string) => api(who).status.read.query({ projectId });
const keys = (rs: readonly { key: string }[]) => rs.map((r) => r.key);

describe('Wadi Ghaim refill app on 10 March 2027', () => {
  it('reads On track for Layla and for Omar, the same, at the rule’s version 2', async () => {
    env.ALMODEER_TODAY = '2027-03-10';
    const layla = await read('layla', wg.project);
    const omar = await read('omar', wg.project);
    for (const v of [layla, omar]) {
      expect(v).toMatchObject({ status: 'on_track', reasons: [], rule: { version: STATUS_RULE_V2.version, since: STATUS_RULE_V2.since } });
    }
    expect(omar.since).toBe(layla.since);
    expect(layla.building).toEqual([]);
  });

  it('is likely to finish on 15 July 2027, 10 working days before the contract date, 29 July 2027 (Clause 3.4)', async () => {
    const layla = await read('layla', wg.project);
    expect(layla.forecast).toMatchObject({ case: 'range', likely: '2027-07-15', contract: { date: '2027-07-29', source: 'Clause 3.4' }, against: { side: 'before', workingDays: 10 } });
    expect(layla.forecast!.agile).toMatchObject({ method: 'mixed', tooEarly: [] });
    expect(layla.forecast!.agile!.releases.map((r) => [r.number, r.done, r.scope, r.likely])).toEqual([
      [1, 60, 96, '2027-04-22'],
      [2, 0, 60, '2027-06-03'],
    ]);
    expect(layla.forecast!.agile!.releases[0]!.perSprint).toBe(16);
  });

  it('keeps the Qamar patient portal at version 1, its status unchanged', async () => {
    const qamar = await read('layla', DEMO.project);
    expect(qamar).toMatchObject({ status: 'at_risk', since: '2027-03-08', rule: { version: STATUS_RULE.version } });
    expect(qamar.forecast!.agile).toBeNull();
  });
});

describe('the slow fixture, read day by day', () => {
  const DAYS = ['2027-02-25', '2027-02-28', '2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-07', '2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-03-14', '2027-03-15'];
  const seen: { day: string; status: string; since: string; building: string[]; reasons: string[]; likely: string | null; warning: string | null }[] = [];

  it('reads the same for Layla and Omar on each working day from 25 February to 15 March', async () => {
    for (const day of DAYS) {
      env.ALMODEER_TODAY = day;
      const layla = await read('layla', slow.project);
      const omar = await read('omar', slow.project);
      expect({ day, status: omar.status, since: omar.since, updated: omar.updated, reasons: keys(omar.reasons) }).toEqual({ day, status: layla.status, since: layla.since, updated: layla.updated, reasons: keys(layla.reasons) });
      expect(omar.building, day).toEqual([]);
      const w = await api('layla').status.warning.query({ projectId: slow.project });
      const toWords = (r: (typeof layla.reasons)[number]) => r as unknown as ReasonForWords;
      seen.push({
        day,
        status: layla.status,
        since: layla.since,
        building: keys(layla.building),
        reasons: keys(layla.reasons),
        likely: layla.forecast?.likely ?? null,
        warning: w?.worse ? warningLine('en', { on: w.worse.on, status: w.worse.status, reasons: w.worse.reasons.map(toWords) }, w.sponsorName, { money: w.money }) : null,
      });
    }
  }, 240_000);

  it('records the reason on 25 February, when Sprint 3 closed, and counts it from 11 March 2027', () => {
    const on = (day: string) => seen.find((s) => s.day === day)!;
    expect(on('2027-02-25')).toMatchObject({ status: 'on_track', building: ['likely_after_contract'] });
    expect(on('2027-03-10')).toMatchObject({ status: 'on_track', building: ['likely_after_contract'], likely: '2027-12-02' });
  });

  it('warns Layla on 10 March of Off track from Thursday 11 March 2027', () => {
    expect(seen.find((s) => s.day === '2027-03-10')!.warning).toBe('From Thursday 11 March 2027, Omar Saleh will see Off track unless the likely finish comes back to 29 July 2027 or earlier.');
  });

  it('reads Off track on both screens from 11 March', () => {
    for (const s of seen.filter((x) => x.day >= '2027-03-11')) expect({ day: s.day, status: s.status, since: s.since, reasons: s.reasons }).toEqual({ day: s.day, status: 'off_track', since: '2027-03-11', reasons: ['likely_after_contract'] });
  });
});
