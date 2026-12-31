/**
 * No confidence for the sponsor, tested again for the sponsor's home (docs/reports-and-sponsor.md
 * section 1, item 10; docs/architecture.md section 4.1): signed in as Omar Saleh, this makes every
 * request the sponsor's home makes, its list of projects, each project's blocks, the risks, the
 * notes and the comments on the status, and fails if any answer holds another person's check-in, a
 * confidence level tied to a person, a people prompt, or a task, entry or person under the confidence
 * reason. Yousef Karim's answer on a commitment owed to Qamar Health Cluster is at risk and has held
 * for five working days, so the confidence reason counts for everyone: the managers read whose answer
 * it is, the sponsor a count. There is no private review in this phase to read.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { recordSeededStatus } from '../src/status/seed';
import { baseEnv, client as clientFor, signIn } from './helpers';

const P = DEMO.project;
const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' });
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
const cookies = {} as Record<'layla' | 'omar', string>;
const api = (who: 'layla' | 'omar') => clientFor(built.app, cookies[who]);

/** Yousef's answer, at risk, on a commitment owed to Qamar Health Cluster, in words the sponsor must never read. */
const YOUSEF_NOTE = 'The hospital has not granted access to its integration test system yet.';
const forbidden = { checkins: [] as string[], notes: [] as string[], prompts: [] as string[] };

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await insertRegisterFixture(owner);
  await recordSeededStatus(roleUrl('owner', TEST_DB));
  await owner.query('begin');
  await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.yousef.id, DEMO.org]);
  await owner.query("select app.check_in($1, $2, 'at_risk', null, $3, null, '2027-03-10')", [planId('m3'), DEMO.people.yousef, YOUSEF_NOTE]);
  await owner.query('commit');
  for (const r of (await owner.query('select id, note from commitment_checkin where project_id = $1', [P])).rows) {
    forbidden.checkins.push(r.id);
    if (r.note) forbidden.notes.push(r.note);
  }
  forbidden.prompts = (await owner.query('select id from people_prompt')).rows.map((r) => r.id);
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  cookies.layla = await signIn(built.app, DEMO.users.layla.email);
  cookies.omar = await signIn(built.app, DEMO.users.omar.email);
  // Read each working day, as the sponsor's home is opened, until Yousef's answer has held for five.
  for (const day of ['2027-03-10', '2027-03-11', '2027-03-14', '2027-03-15', '2027-03-16', '2027-03-17']) {
    env.ALMODEER_TODAY = day;
    await api('omar').status.read.query({ projectId: P });
  }
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

/** Every request the sponsor's home makes, as the person signed in. */
async function everything(who: 'layla' | 'omar') {
  const a = api(who);
  const home = await a.sponsor.home.query({ projectId: P });
  return {
    projects: who === 'omar' ? await a.sponsor.projects.query() : [],
    home,
    status: await a.status.read.query({ projectId: P }),
    notes: await a.status.notes.query({ projectId: P }),
    comments: home.status.snapshotId ? await a.comments.list.query({ projectId: P, subjectType: 'status_snapshot', subjectId: home.status.snapshotId }) : null,
    risks: await a.registers.entries.query({ projectId: P, view: 'risks' }),
    report: await a.status.reportHome.query({ projectId: P }),
  };
}

/** A run of six words or more of a check-in note, found anywhere in what was read. */
function sharesSixWords(text: string, note: string): boolean {
  const words = note.toLowerCase().split(/\s+/);
  const hay = text.toLowerCase();
  for (let i = 0; i + 6 <= words.length; i++) if (hay.includes(words.slice(i, i + 6).join(' '))) return true;
  return false;
}

const json = (x: unknown) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v));

/** Every object in an answer that ties a confidence level to someone. */
function confidenceByPerson(x: unknown, out: string[] = [], at = '$'): string[] {
  if (Array.isArray(x)) x.forEach((v, i) => confidenceByPerson(v, out, `${at}[${i}]`));
  else if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if ((o.confidence ?? null) !== null || (Array.isArray(o.owedNames) && o.owedNames.length > 0)) out.push(at);
    for (const [k, v] of Object.entries(o)) confidenceByPerson(v, out, `${at}.${k}`);
  }
  return out;
}

describe('what the sponsor’s home hands Omar', () => {
  it('holds no other person’s check-in, no confidence tied to a person and no people prompt', async () => {
    const read = await everything('omar');
    const text = json(read);
    for (const id of forbidden.checkins) expect(text, id).not.toContain(id);
    for (const note of forbidden.notes) expect(sharesSixWords(text, note), note).toBe(false);
    for (const id of forbidden.prompts) expect(text, id).not.toContain(id);
    expect(text).not.toMatch(/"confidence":"(sure|likely|at_risk|will_miss)"/);
    expect(confidenceByPerson(read)).toEqual([]);
    // The confidence reason counts for Omar too, as a count with its day: no task, entry or person behind it.
    const owed = read.status.reasons.find((r) => r.key === 'owed_work_at_risk');
    expect(owed).toMatchObject({ key: 'owed_work_at_risk', count: 1, counting: true });
    expect(Object.keys(owed!).sort()).toEqual(['back', 'count', 'counting', 'countsFrom', 'firstOn', 'held', 'key', 'since'].sort());
    // One that is still building up, and for how many days, is for the managers alone, once a project has had a status: the one
    // case where a sponsor reads it is a project that has none yet because of it (apps/server/test/first-status.test.ts).
    for (const r of read.status.reasons) expect([r.key, r.counting, r.held]).toEqual([r.key, true, null]);
    expect([read.status.building, read.status.first, read.home.status.building, read.home.status.first]).toEqual([[], [], [], []]);
    expect(read.status.owedNames).toEqual([]);
    expect(read.home.status.owedNames).toEqual([]);
    // Nothing for the sponsor to see on Report beyond Stages.
    expect(read.report).toEqual({ kind: 'none' });
  });

  it('block 5 holds the two questions Layla asked Omar, earliest “decide by” first, and the preview holds the same', async () => {
    // The pinned date has reached Wednesday 17 March 2027, so the approval due on Monday 15 March is late.
    const omar = await api('omar').sponsor.home.query({ projectId: P });
    expect(omar.asks.map((a) => ({ asks: a.asks, decideBy: a.decideBy, late: a.late, question: a.question, why: a.why, options: a.options.map((o) => o.id) }))).toEqual([
      {
        asks: 'approve',
        decideBy: '2027-03-15',
        late: true,
        question: 'Add a second developer to the integration with the hospital information system for eight weeks.',
        why: 'The integration now needs 40 working days, against 35 in the baseline.',
        options: ['approve', 'decline'],
      },
      {
        asks: 'escalate',
        decideBy: '2027-03-24',
        late: false,
        question: 'Ask Qamar for the interface specification of the hospital information system.',
        why: 'Section 5 of the solution design, the integration design, waits for it.',
        options: ['take_on', 'back_to_project'],
      },
    ]);
    expect(omar.managerName).toBe('Layla Haddad');
    expect((await api('layla').sponsor.home.query({ projectId: P })).asks).toEqual(omar.asks);
  });

  it('the managers read whose answer it is, so the sponsor’s answers are filtered, not empty; their preview hands them what Omar reads', async () => {
    const layla = await everything('layla');
    expect(layla.status.owedNames).toEqual([{ task: 'Integration complete', owners: ['Yousef Karim'] }]);
    // What the sponsor sees is the sponsor's reading, for the managers too.
    expect(layla.home.status.reader).toBe('sponsor');
    expect(layla.home.status.owedNames).toEqual([]);
    expect(confidenceByPerson(layla.home)).toEqual([]);
    expect(json(layla.home)).not.toContain(YOUSEF_NOTE);
  });
});

describe('the sponsor’s list of projects', () => {
  it('returns the finish at the pace so far apart from the one if the rest goes to plan, so neither stands for the other', async () => {
    const mine = async () => (await api('omar').sponsor.projects.query()).find((p) => p.id === P)!;
    const before = (await mine()).finish!;
    expect(before).toMatchObject({ restToPlan: { on: expect.any(String) }, atPace: { on: expect.any(String) }, noDate: null });
    // With no baseline the pace cannot be measured: only the first date is left, and there is none to call likely.
    await owner.query('delete from plan_baseline where project_id = $1', [P]);
    const after = (await mine()).finish!;
    expect(after).toMatchObject({ restToPlan: before.restToPlan, atPace: null, noDate: 'no_baseline' });
  });
});
