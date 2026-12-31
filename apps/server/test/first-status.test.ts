/**
 * A project's first status (docs/reports-and-sponsor.md section 9.3; decision E185), through the routes each page reads: while
 * something builds up against a new project, nobody reads "On track". The managers and the sponsor read what it is and when it would
 * count, the sponsor in their own words; that is the one reason that doesn't count yet they are ever told. The team, the
 * organisation's leaders and the client are told no more than that there is no status, or nothing. No day of it is news.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { STATUS_RULE } from '@almodeer/domain';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, signIn } from './helpers';

const TODAY = '2027-03-10';
const DUE = '2027-09-30';
/** The tenth working day after today: what must hold for ten counts from it. */
const COUNTS = '2027-03-24';
const NOTE = 'The vendor has gone quiet and I doubt this will be ready in time';
const WHO = ['layla', 'omar', 'salma', 'yousef', 'faris'] as const;
type Who = (typeof WHO)[number];
const PROJECTS = ['late', 'edited', 'asked', 'stood', 'before', 'still'] as const;
type Project = (typeof PROJECTS)[number];

let pools: { app: pg.Pool; auth: pg.Pool };
let owner: pg.Client;
let built: ReturnType<typeof createApp>;
const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY });
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
const P = {} as Record<Project, { id: string; work: string; yousef: string }>;

/** A project whose client asks for the service in use on 30 September, with one piece of work before it: 40 days of work end in time, 190 end 61 days late. */
const [SOON, LONG] = [40, 190];
async function begin(key: Project, duration: number, startsOn = '2027-03-01') {
  const layla = api('layla');
  const { projectId: id } = await layla.newProject.create.mutate({
    name: `Clinics ${key}`,
    code: `C${'ABCDEF'[PROJECTS.indexOf(key)]}`,
    client: 'Wadi Ghaim Pharmacies',
    ourParty: null,
    startsOn,
    finishesOn: DUE,
    template: 'blank',
    approach: 'step_by_step',
    managerId: null,
    clientPart: 'our_side',
    people: [],
    language: 'en',
  });
  const { id: stone } = await layla.plan.addTask.mutate({ projectId: id, name: 'Service in use', milestone: true, deadline: DUE });
  const { id: work } = await layla.plan.addTask.mutate({ projectId: id, name: 'Build the search', duration });
  await layla.plan.addLink.mutate({ predecessorId: work, successorId: stone, type: 'FS', lag: 0, lagUnit: 'd' });
  const parties = (await owner.query<{ id: string; kind: string }>('select id, kind from party where project_id = $1', [id])).rows;
  const party = (kind: string) => parties.find((p) => p.kind === kind)!.id;
  await owner.query('update plan_task set owed_to_party_id = $2 where id = $1', [stone, party('client')]);
  let yousef = '';
  for (const [who, role, side] of [
    ['omar', 'sponsor', 'internal'],
    ['yousef', 'team', 'internal'],
    ['salma', 'client_rep', 'client'],
  ] as const) {
    const user = DEMO.users[who];
    const person = (await owner.query<{ id: string }>('insert into person (id, org_id, project_id, party_id, name, user_id) values (app.uuidv7(), $1, $2, $3, $4, $5) returning id', [DEMO.org, id, party(side), user.name, user.id])).rows[0]!.id;
    await owner.query('insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, $4, $5, $6)', [DEMO.org, id, user.id, role, party(side), person]);
    if (who !== 'yousef') continue;
    yousef = person;
    await owner.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, id, stone, person]);
  }
  // Its owner doubts what is owed to the client.
  if (key === 'asked') await as('yousef', "select app.check_in($1, $2, 'at_risk', null, $3, null, $4)", [stone, yousef, NOTE, TODAY]);
  P[key] = { id, work, yousef };
}

/** One statement as that person, past the server. */
async function as(who: Who, text: string, params: unknown[]) {
  await owner.query('begin');
  await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users[who].id, DEMO.org]);
  const { rows } = await owner.query<Record<string, unknown>>(text, params);
  await owner.query('commit');
  return rows;
}

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  await begin('late', LONG);
  await begin('edited', LONG);
  await begin('asked', SOON);
  await begin('stood', SOON);
}, 180_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const read = (who: Who, key: Project) => api(who).status.read.query({ projectId: P[key].id });
const take = async (key: Project, duration: number) => {
  const { version } = (await api('layla').plan.get.query({ projectId: P[key].id })).tasks.find(({ id }) => id === P[key].work)!;
  await api('layla').plan.updateTask.mutate({ taskId: P[key].work, version, duration });
};
const text = (value: unknown) => JSON.stringify(value, (_, leaf: unknown) => (typeof leaf === 'bigint' ? String(leaf) : leaf));
/** Everyone last looked now, so what comes after is what they are told. */
const looked = async (key: Project) => {
  for (const who of ['layla', 'omar', 'yousef', 'faris'] as const)
    await owner.query("insert into last_seen (org_id, project_id, user_id, space, seen_at) values ($1, $2, $3, 'today', clock_timestamp()) on conflict (user_id, project_id, space) do update set seen_at = clock_timestamp(), opened = '{}'", [DEMO.org, P[key].id, DEMO.users[who].id]);
};
const news = async (who: Who, key: Project) => (await api(who).since.list.query({ projectId: P[key].id, space: 'today' })).lines.filter(({ kind }) => kind === 'status');
const jobs = async () => (await owner.query('select kind, count(*)::int as n from job group by kind order by kind')).rows;

describe('a new project whose go-live lands after its contract date', () => {
  it('has no status, and the manager and the sponsor read the same reason, the day it counts from and what the status becomes', async () => {
    const [layla, omar] = [await read('layla', 'late'), await read('omar', 'late')];
    for (const said of [layla, omar])
      expect(said).toMatchObject({ shown: null, noStatus: 'building', reasons: [], building: [], first: [{ on: COUNTS, status: 'off_track', reasons: [{ key: 'likely_after_contract', firstOn: TODAY, contract: DUE }] }], forecast: { against: { side: 'after', days: 61 } } });
    // For how many days it has held is the managers' alone.
    expect([layla, omar].map((said) => said.first[0]!.reasons[0]!.held)).toEqual([{ days: 1, of: 10 }, null]);
    // What the sponsor's own page and the managers' preview of it are given.
    for (const who of ['omar', 'layla'] as const) expect((await api(who).sponsor.home.query({ projectId: P.late.id })).status).toMatchObject({ reader: 'sponsor', shown: null, building: [], first: [{ on: COUNTS, reasons: [{ held: null }] }] });
  });

  it('is told to nobody else: not to the team, not to the leaders, and the client reads nothing of a status', async () => {
    for (const who of ['yousef', 'faris'] as const) expect(await read(who, 'late'), who).toMatchObject({ shown: null, noStatus: 'building', reasons: [], building: [], first: [] });
    expect(text(await read('faris', 'late'))).not.toMatch(/likely_after_contract|2027-11-30|2027-03-24/);
    await expect(read('salma', 'late')).rejects.toThrow();
    const finishes = (await api('salma').status.finishes.query()).filter(({ projectId }) => projectId === P.late.id);
    expect(finishes).toEqual([expect.objectContaining({ status: null, finish: null })]);
    expect(text([finishes, await api('salma').projects.get.query({ projectId: P.late.id })])).not.toMatch(/building|2027-11-30/);
  });

  it('is on track nowhere: not in the list of projects, the sponsor’s projects, All my projects or the portfolio and its counts', async () => {
    const id = P.late.id;
    expect((await api('layla').status.finishes.query()).find(({ projectId }) => projectId === id)).toMatchObject({ status: null, since: null });
    expect((await api('omar').sponsor.projects.query()).find((p) => p.id === id)).toMatchObject({ shown: null });
    expect((await api('layla').today.project.query({ projectId: id })).status).toMatchObject({ shown: null });
    const rows = async (status: 'none' | 'on_track') => (await api('faris').portfolio.list.query({ status })).rows.map((r) => r.id);
    expect([(await rows('none')).includes(id), (await rows('on_track')).includes(id)]).toEqual([true, false]);
    expect((await api('faris').portfolio.list.query()).rows.find((r) => r.id === id)).toMatchObject({ status: null, since: null, unlinked: false });
  });

  it('says why in the sponsor’s report, and in the client’s nothing', async () => {
    const written = async (audience: 'client' | 'sponsor') => {
      const { id } = await api('layla').reports.create.mutate({ projectId: P.late.id, kind: audience === 'client' ? 'client_progress' : 'weekly_status', audience, language: 'both' });
      const draft = await api('layla').reports.get.query({ projectId: P.late.id, id, locale: 'en' });
      if (draft.view !== 'manager') throw new Error('a manager reads the draft');
      return text(draft.laid).replace(/\u00a0/g, ' ').replace(/[\u2060\u2066-\u2069]/g, '');
    };
    const [sponsor, client] = [await written('sponsor'), await written('client')];
    expect(sponsor).toContain('There is no status yet.');
    expect(sponsor).toContain('Service in use lands 61 days after its contract date. If that stays so, the status is Off track from 24 March 2027.');
    expect(sponsor).toContain('وإذا بقي الأمر كذلك، تصبح الحالة «خارج المسار» من 24 مارس 2027.');
    for (const said of [sponsor, client]) expect(said).not.toMatch(/On track|في المسار الصحيح/);
    expect(client).not.toMatch(/no status|If that stays so|لا حالة/);
  });
});

describe('one edit back and forth in the first days', () => {
  it('puts the project on track at once, takes that back at once, and tells nobody anything', async () => {
    expect((await read('omar', 'edited')).shown).toBeNull();
    await looked('edited');
    const queued = await jobs();
    await take('edited', SOON);
    for (const who of ['layla', 'omar', 'yousef', 'faris'] as const) expect(await read(who, 'edited'), who).toMatchObject({ shown: 'on_track', since: TODAY, first: [] });
    await take('edited', LONG);
    expect(await read('omar', 'edited')).toMatchObject({ shown: null, noStatus: 'building', first: [{ on: COUNTS }] });
    for (const who of ['layla', 'omar', 'yousef', 'faris'] as const) expect((await news(who, 'edited')).filter((line) => line.kind === 'status' && (line.status === null || line.before === null || line.status !== line.before.status)), who).toEqual([]);
    expect(await jobs()).toEqual(queued);
  });

  it('writes a note under no status where there was none', async () => {
    await api('layla').status.writeNote.mutate({ projectId: P.edited.id, body: 'We are still putting the plan together.' });
    expect((await read('omar', 'edited')).note).toMatchObject({ under: null, changedSince: false });
    await take('edited', SOON);
    expect((await read('omar', 'edited')).note).toMatchObject({ under: null, changedSince: true });
    expect((await api('omar').status.notes.query({ projectId: P.edited.id })).map(({ under }) => under)).toEqual([null]);
  });
});

describe('an owner’s doubt about what is owed', () => {
  it('reaches the sponsor as a count without a name, for as long as it keeps the first status back', async () => {
    const [layla, omar] = [await read('layla', 'asked'), await read('omar', 'asked')];
    expect(omar).toMatchObject({ shown: null, noStatus: 'building', owedNames: [], first: [{ on: '2027-03-17', status: 'at_risk', reasons: [{ key: 'owed_work_at_risk', count: 1, held: null }] }] });
    expect(Object.keys(omar.first[0]!.reasons[0]!).sort()).toEqual(['back', 'count', 'counting', 'countsFrom', 'firstOn', 'held', 'key', 'since']);
    expect(text(omar)).not.toMatch(new RegExp(`${DEMO.users.yousef.name}|${P.asked.yousef}|vendor`));
    expect(layla.owedNames).toEqual([{ task: 'Service in use', owners: [DEMO.users.yousef.name] }]);
  });
});

describe('a status recorded before this rule', () => {
  const rows = async () => (await owner.query('select id, status, since_on::text, computed_on::text, computed_at, likely_on::text, earliest_on::text, latest_on::text, reasons, rule_version from status_snapshot where project_id = $1 order by computed_at, id', [P.before.id])).rows;

  it('keeps the word it had; the project has no status from now on while its first days last, and that is no news', async () => {
    await begin('before', LONG);
    // As version 1 recorded it: on track, with the lateness building up since the day before.
    const { fingerprint } = (await as('layla', 'select fingerprint from app.status_evidence($1, $2)', [P.before.id, TODAY]))[0]!;
    await as('layla', "select * from app.record_status($1, $2, $3, 'on_track', '2027-03-09', null, '2027-11-30', null, $4, 1)", [P.before.id, TODAY, fingerprint, JSON.stringify([{ key: 'likely_after_contract', count: 1, counting: false, from: '2027-03-09' }])]);
    const was = await rows();
    expect(was.at(-1)).toMatchObject({ status: 'on_track', rule_version: 1 });
    await looked('before');
    const queued = await jobs();
    for (const who of ['layla', 'omar', 'yousef', 'faris'] as const) expect(await news(who, 'before'), who).toEqual([]);
    // The day it began is kept, so it counts when it would have.
    expect(await read('omar', 'before')).toMatchObject({ shown: null, noStatus: 'building', first: [{ on: '2027-03-23', status: 'off_track' }], rule: { version: STATUS_RULE.version, since: STATUS_RULE.since } });
    expect(await jobs()).toEqual(queued);
    const now = await rows();
    expect(now.slice(0, -1)).toEqual(was);
    expect(now.at(-1)).toMatchObject({ status: 'on_track', rule_version: STATUS_RULE.version, reasons: was.at(-1)!.reasons });
  });
});

describe('once the days are over', () => {
  it('a reason that has held for all of them gives the project its status, and that is news to everyone', async () => {
    await looked('late');
    for (const day of ['2027-03-23', COUNTS]) {
      env.ALMODEER_TODAY = day;
      for (const who of ['layla', 'omar', 'yousef', 'faris'] as const) expect((await read(who, 'late')).shown, `${day} ${who}`).toBe(day === COUNTS ? 'off_track' : null);
    }
    expect(await read('omar', 'late')).toMatchObject({ since: COUNTS, first: [], reasons: [{ key: 'likely_after_contract' }] });
    for (const who of ['layla', 'omar', 'yousef', 'faris'] as const) expect(await news(who, 'late'), who).toEqual([expect.objectContaining({ status: 'off_track', since: COUNTS })]);
  });

  it('"On track" that has stood for ten of them stays while something builds up, and that is the managers’ alone again', async () => {
    env.ALMODEER_TODAY = TODAY;
    expect(await read('omar', 'stood')).toMatchObject({ shown: 'on_track', since: TODAY });
    env.ALMODEER_TODAY = COUNTS;
    await take('stood', LONG);
    const [layla, omar] = [await read('layla', 'stood'), await read('omar', 'stood')];
    expect(layla).toMatchObject({ shown: 'on_track', since: TODAY, first: [], building: [{ key: 'likely_after_contract', held: { days: 1, of: 10 } }] });
    expect(omar).toMatchObject({ shown: 'on_track', since: TODAY, noStatus: null, reasons: [], building: [], first: [] });
    expect(text({ ...omar, forecast: null })).not.toContain('likely_after_contract');
  });
});

describe('a status that last changed two weeks ago', () => {
  // Its work begins in May, so nothing of it moves while the days go by.
  beforeAll(async () => {
    env.ALMODEER_TODAY = TODAY;
    await begin('still', SOON, '2027-05-03');
    expect(await read('layla', 'still')).toMatchObject({ shown: 'on_track', updated: { on: TODAY }, today: TODAY });
    env.ALMODEER_TODAY = COUNTS;
  });

  it('is read with the day it changed and the project’s own today, by everyone who reads it; the client is given neither', async () => {
    for (const who of ['layla', 'omar', 'yousef', 'faris'] as const) expect(await read(who, 'still'), who).toMatchObject({ shown: 'on_track', since: TODAY, updated: { on: TODAY }, today: COUNTS });
    expect(await api('omar').sponsor.home.query({ projectId: P.still.id })).toMatchObject({ today: COUNTS, status: { updated: { on: TODAY }, today: COUNTS } });
    await expect(read('salma', 'still')).rejects.toThrow();
  });

  it('has the day it changed in a report too, not the day of the report', async () => {
    const { id } = await api('layla').reports.create.mutate({ projectId: P.still.id, kind: 'weekly_status', language: 'en' });
    const page = await api('layla').reports.get.query({ projectId: P.still.id, id, locale: 'en' });
    const status = page.view === 'manager' ? page.laid[0]!.blocks.find(({ key }) => key === 'status') : null;
    expect(status?.fields?.['status.updated']).toMatch(/^Last changed 10 March 2027, \d\d:\d\d$/);
  });
});
