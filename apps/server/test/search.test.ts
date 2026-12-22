/**
 * The command palette's search (UX-17) over the demo project: what each role finds, read under their
 * own row-level security, so nobody finds what they could not open.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { OTHER, prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import type { SearchHit } from '../src/routers/search';
import { baseEnv, client as clientFor, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;

const WHO = ['layla', 'yousef', 'omar', 'salma', 'rami', 'faris'] as const;
type Who = (typeof WHO)[number];
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);

async function find(who: Who, query: string, browse: ('brief' | 'risk')[] = []): Promise<SearchHit[]> {
  return (await api(who).search.find.query({ projectId: P, query, browse })).hits;
}
const of = <K extends SearchHit['kind']>(hits: SearchHit[], kind: K) => hits.filter((h): h is Extract<SearchHit, { kind: K }> => h.kind === kind);

const RISKS = [
  { id: '01a2309f-0000-7000-8000-0000000000d1', title: 'The hospital system interface is late', owner: DEMO.people.sami, response: 'Agree a test harness early', sign: 'No test endpoint by April' },
  { id: '01a2309f-0000-7000-8000-0000000000d2', title: 'Client reviewers are away', owner: DEMO.people.layla, response: 'Book review dates now', sign: 'Review dates not confirmed' },
];

/**
 * Two risks written straight into the live risk register (docs/spaces-and-registers.md section 13),
 * as drafts or confirmed, so the search can be tested without drafting them. Written by the test, not by Deputy.
 */
async function riskRegister(state: 'draft' | 'confirmed') {
  await owner.query('delete from register_entry where id = any($1::uuid[])', [RISKS.map((r) => r.id)]);
  for (const r of RISKS) {
    await owner.query(
      `insert into register_entry (id, org_id, project_id, kind, title, owner_person_id, status, raised_on, fields, state, origin, confirmed_by, created_by)
       values ($1, $2, $3, 'risk', $4, $5, 'open', '2027-03-01', $6, $7, 'manager', $8, $9)`,
      [r.id, DEMO.org, P, r.title, r.owner, { likelihood: 4, impact: 4, cause: null, effect: null, response: r.response, earlySign: r.sign }, state,
        state === 'confirmed' ? DEMO.users.layla.id : null, DEMO.users.layla.id],
    );
  }
}

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
}, 90_000);

afterAll(async () => {
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('the project manager', () => {
  it('finds tasks by name with their phase and owners, and by row number', async () => {
    const tasks = of(await find('layla', 'booking'), 'task');
    expect(tasks.map((t) => t.name)).toEqual(['Build appointment booking', 'Keep the phone booking line running']);
    expect(tasks[0]).toMatchObject({ phase: 'Build and integrate', owners: ['Tariq Habib'], milestone: false, summary: false });
    const plan = await api('layla').plan.get.query({ projectId: P });
    const sdd = plan.tasks.find((t) => t.name === 'Write the solution design document')!;
    const byRow = of(await find('layla', String(sdd.row)), 'task');
    expect(byRow[0]).toMatchObject({ id: sdd.id, row: sdd.row });
    expect(of(await find('layla', `#${sdd.row}`), 'task')[0]?.id).toBe(sdd.id);
    // A phase is found too, without a phase of its own.
    expect(of(await find('layla', 'Testing'), 'task')[0]).toMatchObject({ name: 'Testing', summary: true, phase: null });
  });

  it('finds commitments by who owes them, leaving out the tasks already found by name', async () => {
    const hits = await find('layla', 'Salma');
    expect(of(hits, 'commitment').map((c) => c.name).sort()).toEqual(['Anonymised test data from the client', 'Client review of the design']);
    expect(of(hits, 'commitment')[0]).toMatchObject({ owners: ['Salma Rahman'], opensTask: true });
    // "client" names tasks; those are tasks, not repeated as commitments.
    const client = await find('layla', 'client review');
    expect(of(client, 'task').map((t) => t.name)).toEqual(['Client review of the design']);
    expect(of(client, 'commitment')).toEqual([]);
  });

  it('finds what is owed to a party by its name', async () => {
    const owed = of(await find('layla', 'Qamar'), 'commitment');
    expect(owed.length).toBeGreaterThan(0);
    expect(owed.every((c) => c.owedTo === 'Qamar Health Cluster' || c.owners.includes('Salma Rahman'))).toBe(true);
  });

  it('finds meeting briefs, and lists them all when asked', async () => {
    const { parties } = await api('layla').commitments.list.query({ projectId: P });
    const clientParty = parties.find((p) => p.kind === 'client')!.id;
    await api('layla').briefs.create.mutate({ projectId: P, with: 'client', partyId: clientParty, meetsOn: '2027-03-15', title: 'Design sign-off', language: 'en' });
    expect(of(await find('layla', 'sign-off'), 'brief')).toEqual([expect.objectContaining({ title: 'Design sign-off', meetsOn: '2027-03-15', past: false, partyName: 'Qamar Health Cluster' })]);
    expect(of(await find('layla', 'brief', ['brief']), 'brief')).toHaveLength(1);
    expect(of(await find('layla', 'nothing like it'), 'brief')).toEqual([]);
  });

  it('finds risks in the live register, drafts marked as drafts', async () => {
    await riskRegister('draft');
    expect(of(await find('layla', 'interface'), 'risk')).toEqual([
      { kind: 'risk', id: RISKS[0]!.id, label: null, risk: 'The hospital system interface is late', owner: 'Sami Odeh', sign: 'No test endpoint by April', draft: true },
    ]);
    // By early sign and response as well, and every risk when the words name the register.
    expect(of(await find('layla', 'review dates'), 'risk').map((r) => r.id)).toEqual([RISKS[1]!.id]);
    expect(of(await find('layla', 'risks', ['risk']), 'risk').map((r) => r.id)).toEqual(RISKS.map((r) => r.id));
  });

  it('finds contract passages', async () => {
    expect(of(await find('layla', 'penalty'), 'passage').map((p) => p.clauseRef)).toContain('9.1');
  });
});

describe('other roles find only what they may open', () => {
  it('a team member finds tasks but no brief, and no draft risk', async () => {
    await riskRegister('draft');
    expect(of(await find('yousef', 'booking'), 'task')).toHaveLength(2);
    expect(of(await find('yousef', 'brief', ['brief']), 'brief')).toEqual([]);
    expect(of(await find('yousef', 'interface', ['risk']), 'risk')).toEqual([]);
  });

  it('a confirmed risk is found by the sponsor; a team member finds only the risks they own or are named in (decision E37), and no client finds it', async () => {
    await riskRegister('confirmed');
    expect(of(await find('omar', 'interface'), 'risk')).toEqual([expect.objectContaining({ id: RISKS[0]!.id, label: 'R1', draft: false })]);
    expect(of(await find('yousef', 'interface', ['risk']), 'risk')).toEqual([]);
    expect(of(await find('salma', 'interface', ['risk']), 'risk')).toEqual([]);
  });

  it('a client representative finds no task, only the commitments on their own page', async () => {
    const hits = await find('salma', 'review');
    expect(of(hits, 'task')).toEqual([]);
    expect(of(hits, 'commitment')).toEqual([expect.objectContaining({ name: 'Client review of the design', opensTask: false, overdue: false })]);
    // A date the contract gives twice is found with both days, by them as by the team.
    const unsettled = [expect.objectContaining({ name: 'Release for user acceptance testing', due: '2027-06-15', otherDue: '2027-06-22' })];
    expect(of(await find('salma', 'Release for user acceptance'), 'commitment')).toEqual(unsettled);
    expect(of(await find('layla', 'Qamar'), 'commitment').filter((c) => c.otherDue)).toEqual(unsettled);
    // Their side's work and what is owed to them, never our internal tasks.
    expect(of(await find('salma', 'booking'), 'commitment')).toEqual([]);
  });

  it('the vendor finds no passage of the contract they may not read', async () => {
    expect(of(await find('rami', 'penalty'), 'passage')).toEqual([]);
    expect(of(await find('rami', 'booking'), 'task')).toEqual([]);
  });

  it('the organisation owner without a project role finds no task or commitment', async () => {
    const hits = await find('faris', 'booking');
    expect(of(hits, 'task')).toEqual([]);
    expect(of(hits, 'commitment')).toEqual([]);
  });

  it('someone in another organisation finds nothing of this project', async () => {
    const cookie = await signIn(built.app, OTHER.pm.email);
    const other = clientFor(built.app, cookie, OTHER.org);
    const { hits } = await other.search.find.query({ projectId: P, query: 'booking', browse: ['brief', 'risk'] });
    expect(hits).toEqual([]);
  });
});
