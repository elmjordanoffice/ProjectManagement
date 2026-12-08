/**
 * What the server hands the sponsor (decision E32; docs/spaces-and-registers.md sections 1.2.10 and
 * 16): signed in as Omar Saleh, this reads every answer the sponsor's pages ask for (Run → Commitments
 * and Today's commitments at risk, each task's history, the plan, the registers, search, the people
 * prompts and the progress drafts) and fails if any holds another person's check-in, its confidence,
 * its words, or a reason that comes from an owner's mark (will miss, at risk). The check-in read policy
 * keeps those rows from the sponsor in the database; this proves no answer brings them back. The
 * managers still read them, so the test cannot pass by reading nothing.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { FIXTURE, SEEDED, addObserver, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
const cookies = {} as Record<'layla' | 'omar', string>;
const api = (who: 'layla' | 'omar') => clientFor(built.app, cookies[who]);

/** Yousef's check-in today, marking the design document at risk, in words the sponsor must never read. */
const YOUSEF_NOTE = 'Section 5 waits on the interface specification from the hospital.';
/** Everyone else's check-ins, gathered with the owner role, and Omar's own. */
const forbidden = { ids: [] as string[], notes: [] as string[] };
let ownCheckin = '';

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
  await owner.query('begin');
  await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.yousef.id, DEMO.org]);
  await owner.query("select app.check_in($1, $2, 'at_risk', 70::smallint, $3, null, $4)", [planId('sdd'), DEMO.people.yousef, YOUSEF_NOTE, TODAY]);
  // A task assigned to Omar, so they have a check-in of their own to read.
  await owner.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, P, planId('handover'), DEMO.people.omar]);
  await owner.query("select set_config('app.user_id', $1, true)", [DEMO.users.omar.id]);
  ownCheckin = (await owner.query("select checkin_id from app.check_in($1, $2, 'likely', null, 'On track for the handover.', null, $3)", [planId('handover'), DEMO.people.omar, TODAY])).rows[0].checkin_id;
  await owner.query('commit');
  for (const r of (await owner.query('select id, note from commitment_checkin where project_id = $1 and person_id <> $2', [P, DEMO.people.omar])).rows) {
    forbidden.ids.push(r.id);
    if (r.note) forbidden.notes.push(r.note);
  }
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  cookies.layla = await signIn(built.app, DEMO.users.layla.email);
  cookies.omar = await signIn(built.app, DEMO.users.omar.email);
}, 90_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

/** A run of six words or more of a check-in note, found anywhere in what was read. */
function sharesSixWords(text: string, note: string): boolean {
  const words = note.toLowerCase().split(/\s+/);
  const hay = text.toLowerCase();
  for (let i = 0; i + 6 <= words.length; i++) if (hay.includes(words.slice(i, i + 6).join(' '))) return true;
  return false;
}

/** Everything a reader's pages ask the server for, by what asked. */
async function everything(who: 'layla' | 'omar') {
  const a = api(who);
  const commitments = await a.commitments.list.query({ projectId: P });
  const tasks = (await a.plan.get.query({ projectId: P })).tasks;
  const activity: Record<string, unknown> = {};
  for (const t of tasks) activity[t.id] = await a.tasks.activity.query({ taskId: t.id });
  const search: Record<string, unknown> = {};
  for (const words of ['booking flow', 'clinicians', 'interface specification', 'Section 5', 'Dana', 'Yousef', 'handover']) search[words] = await a.search.find.query({ projectId: P, query: words });
  const registers: Record<string, unknown> = {};
  for (const view of ['risks', 'raid', 'issues', 'assumptions', 'dependencies', 'lessons', 'benefits'] as const) registers[view] = await a.registers.entries.query({ projectId: P, view });
  return {
    commitments,
    plan: tasks,
    activity,
    search,
    registers,
    issue: await a.registers.entry.query({ entryId: FIXTURE.issue }),
    prompts: await a.people.prompts.query({ projectId: P }),
    drafts: await a.commitments.drafts.query({ projectId: P }),
  };
}

describe('what the server hands the sponsor', () => {
  it('Run → Commitments and Today’s commitments at risk give Omar dated reasons only, and only their own confidence', async () => {
    const { commitments } = await everything('omar');
    for (const c of commitments.commitments) {
      expect([c.name, c.reasons.filter((r) => r === 'will_miss' || r === 'at_risk')]).toEqual([c.name, []]);
      if (c.taskId !== planId('handover')) expect([c.name, c.confidence]).toEqual([c.name, null]);
      for (const o of c.owners) if (o.personId !== DEMO.people.omar) expect([c.name, o.confidence, o.raisedOn]).toEqual([c.name, null, null]);
    }
    // The design document is still at risk for Omar, by its dates: overdue, never because Yousef said so.
    const sdd = commitments.commitments.find((c) => c.taskId === planId('sdd'))!;
    expect(sdd.reasons).toContain('overdue');
  });

  it('no answer Omar’s pages ask for holds another person’s check-in, its confidence or its words; their own check-in is there', async () => {
    const read = await everything('omar');
    const text = JSON.stringify(read);
    for (const id of forbidden.ids) expect(text, id).not.toContain(id);
    for (const note of forbidden.notes) expect(sharesSixWords(text, note), note).toBe(false);
    // Each task's history shows Omar their own check-in, and no one else's.
    const checkIns = Object.values(read.activity).flatMap((a) => (a as { items: { kind: string; id: string; personName?: string }[] }).items.filter((i) => i.kind === 'checkin'));
    expect(checkIns.map((c) => c.id)).toEqual([ownCheckin]);
    // Apart from Omar's own commitment and its history, no answer names a confidence level at all.
    const others = { plan: read.plan, search: read.search, registers: read.registers, issue: read.issue, prompts: read.prompts, drafts: read.drafts };
    expect(JSON.stringify(others)).not.toMatch(/"confidence":"(sure|likely|at_risk|will_miss)"/);
    expect(read.commitments.commitments.flatMap((c) => (c.confidence ? [c.taskId] : []))).toEqual([planId('handover')]);
    expect(read.prompts.visible).toBe(false);
    // The issue drafted from Dana Yassin's check-in shows Omar neither the check-in nor its words.
    expect(read.issue.checkin).toBeNull();
    const dana = (await owner.query('select note from commitment_checkin where id = $1', [SEEDED.danaCheckin])).rows[0].note as string;
    expect(sharesSixWords(JSON.stringify(read.issue), dana)).toBe(false);
  }, 120_000);

  it('the project manager reads them all, so the sponsor’s answers are filtered, not empty', async () => {
    const read = await everything('layla');
    const sdd = read.commitments.commitments.find((c) => c.taskId === planId('sdd'))!;
    expect(sdd.reasons).toContain('at_risk');
    const text = JSON.stringify(read);
    expect(text).toContain(YOUSEF_NOTE);
    for (const id of forbidden.ids) expect(text, id).toContain(id);
  }, 120_000);
});
