/**
 * Go-live that no work leads to (docs/reports-and-sponsor.md sections 6.1 and 9.9), through the routes each page reads, on four
 * projects that differ only in how long the work is and whether it is linked to go-live, and on one with the contract's milestone
 * alone. The contract asks for 30 September 2027. While nothing leads to it, no reading gives it a day of its own, no status says it
 * is on track, and the day the work ends stands beside it. A status recorded before that rule keeps what it said, and nobody is told
 * that anything changed.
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
const WHO = ['layla', 'omar', 'salma', 'yousef', 'faris'] as const;
type Who = (typeof WHO)[number];
const PROJECTS = ['beforeAlone', 'beforeLinked', 'pastAlone', 'pastLinked', 'bare'] as const;
type Project = (typeof PROJECTS)[number];
const LONGS = { before: [10, 15, 20], past: [60, 70, 60] } as const;

let pools: { app: pg.Pool; auth: pg.Pool };
let owner: pg.Client;
let built: ReturnType<typeof createApp>;
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
const P = {} as Record<Project, { id: string; stone: string; last: string }>;

/** A project whose client asks for the service in use on 30 September, with three pieces of work one after the other. */
async function begin(key: Project, longs: readonly number[], linked: boolean) {
  const layla = api('layla');
  const { projectId: id } = await layla.newProject.create.mutate({
    name: `Refills ${key}`,
    code: `R${'ABCDE'[PROJECTS.indexOf(key)]}`,
    client: 'Wadi Ghaim Pharmacies',
    ourParty: null,
    startsOn: '2027-03-01',
    finishesOn: DUE,
    template: 'blank',
    approach: 'step_by_step',
    managerId: null,
    clientPart: 'our_side',
    people: [],
    language: 'en',
  });
  const { id: stone } = await layla.plan.addTask.mutate({ projectId: id, name: 'Service in use', milestone: true, deadline: DUE });
  let last = '';
  for (const [i, duration] of longs.entries()) {
    const task = await layla.plan.addTask.mutate({ projectId: id, name: ['Agree the design', 'Build the search', 'Train the staff'][i]!, duration });
    if (last) await layla.plan.addLink.mutate({ predecessorId: last, successorId: task.id, type: 'FS', lag: 0, lagUnit: 'd' });
    last = task.id;
  }
  if (linked) await layla.plan.addLink.mutate({ predecessorId: last, successorId: stone, type: 'FS', lag: 0, lagUnit: 'd' });
  const parties = (await owner.query<{ id: string; kind: string }>('select id, kind from party where project_id = $1', [id])).rows;
  const party = (kind: string) => parties.find((p) => p.kind === kind)!.id;
  await owner.query('update plan_task set owed_to_party_id = $2 where id = $1', [stone, party('client')]);
  for (const [who, role, side] of [
    ['omar', 'sponsor', 'internal'],
    ['yousef', 'team', 'internal'],
    ['salma', 'client_rep', 'client'],
  ] as const) {
    const user = DEMO.users[who];
    const person = (await owner.query<{ id: string }>('insert into person (id, org_id, project_id, party_id, name, user_id) values (app.uuidv7(), $1, $2, $3, $4, $5) returning id', [DEMO.org, id, party(side), user.name, user.id])).rows[0]!.id;
    await owner.query('insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, $4, $5, $6)', [DEMO.org, id, user.id, role, party(side), person]);
    // Its owner answers for it, so it is a commitment too.
    if (who === 'yousef') await owner.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, id, stone, person]);
  }
  P[key] = { id, stone, last };
}

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  await begin('beforeAlone', LONGS.before, false);
  await begin('beforeLinked', LONGS.before, true);
  await begin('pastAlone', LONGS.past, false);
  await begin('pastLinked', LONGS.past, true);
  await begin('bare', [], false);
}, 180_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

/** Every place in an answer that holds a value, by the names on the way to it. */
function places(value: unknown, wanted: (leaf: unknown) => boolean, at: string[] = []): string[] {
  if (value && typeof value === 'object' && !(value instanceof Date)) return Object.entries(value).flatMap(([key, inner]) => places(inner, wanted, [...at, /^\d+$/.test(key) ? '*' : key]));
  return wanted(value) ? [at.join('.')] : [];
}

/** What each reader's pages ask of a project. */
const readings = (projectId: string): Record<string, () => Promise<unknown>> => {
  const [layla, omar, yousef, faris] = [api('layla'), api('omar'), api('yousef'), api('faris')];
  const of = { projectId };
  return {
    'the Schedule': () => layla.plan.get.query(of),
    'the status, for the manager': () => layla.status.read.query(of),
    'the status, for the sponsor': () => omar.status.read.query(of),
    'the status, for the team': () => yousef.status.read.query(of),
    'the status, for a leader': () => faris.status.read.query(of),
    'the project switcher': () => layla.status.finishes.query(),
    'the warning': () => layla.status.warning.query(of),
    'Project health': () => layla.status.health.query(of),
    'the sponsor’s page': () => omar.sponsor.home.query(of),
    'the sponsor’s projects': () => omar.sponsor.projects.query(),
    'the portfolio': () => faris.portfolio.list.query(),
    'the contract’s dates': () => layla.dates.view.query(of),
    'the commitments': () => layla.commitments.list.query(of),
    'Matters today': () => layla.matters.questions.query(of),
    'the chances': () => layla.forecast.replay.query(of),
    'What if’s dates': () => layla.whatIf.dates.query(of),
    'What if…': () => layla.whatIf.get.query({ ...of, id: null }),
    'What if, with a change': () => layla.whatIf.workOut.query({ ...of, base: 'plan', changes: P.pastAlone.id === projectId ? [{ kind: 'duration', taskId: P.pastAlone.last, days: 80 }] : [] }),
  };
};

describe('while no work leads to go-live', () => {
  it('there is no status, for whoever reads it, and the day the work ends stands beside the contract’s', async () => {
    for (const [key, workEnds, work] of [
      ['beforeAlone', '2027-05-11', true],
      ['pastAlone', '2027-11-30', true],
      ['bare', null, false],
    ] as const)
      for (const who of ['layla', 'omar', 'yousef'] as const) {
        const { shown, noStatus, forecast, reasons } = await api(who).status.read.query({ projectId: P[key].id });
        expect([shown, noStatus, reasons], `${key} ${who}`).toEqual([null, 'unlinked', []]);
        expect(forecast, `${key} ${who}`).toMatchObject({ case: 'unlinked', contract: { date: DUE }, earliest: null, likely: null, latest: null, against: null, unlinked: { workEnds, work } });
      }
  });

  it('no reading gives go-live a day but the contract’s own, though each project’s client asks for one', async () => {
    // Where the contract's date is said to be the contract's, and the day a row of the Schedule was given, which stands in its cells alone.
    const contract = /(^|\.)(contract|contract\.date|deadline|deadlines\.\*\.date|due|contractFinish|finishesOn|occurrence\.on)$/;
    const cells = /^(commitments\.\*\.(start|finish)|tasks\.\*\.(start|finish|left\.start|left\.finish|lateStart|lateFinish)|keyDate\.planned|projectFinish)$/;
    const compared = /^(result\.)?tasks\.\*\.(start|finish|asIsStart|asIsFinish)$/;
    for (const key of ['beforeAlone', 'pastAlone', 'bare'] as const) {
      for (const [name, read] of Object.entries(readings(P[key].id))) {
        // A plan of milestones alone has nothing to change, and What if… says only that.
        if (key === 'bare' && name.startsWith('What if')) continue;
        const other = places(await read(), (leaf) => leaf === DUE).filter((at) => !contract.test(at) && !((name === 'the Schedule' || name === 'the commitments') && (cells.test(at) || (key === 'bare' && at === 'planEnd.finish'))) && !(name.startsWith('What if') && compared.test(at)));
        expect(other, `${key}: ${name}`).toEqual([]);
      }
      const { keyDate, tasks } = await api('layla').plan.get.query({ projectId: P[key].id });
      expect([keyDate!.expected, tasks.find(({ id }) => id === P[key].stone)!.expected, keyDate!.unlinked?.work], key).toEqual([null, null, key !== 'bare']);
      const { result } = await api('layla').whatIf.get.query({ projectId: P[key].id, id: null });
      expect(result.key, key).toMatchObject({ taskId: null, name: null, contract: null, unlinked: { taskId: P[key].stone, contract: DUE } });
      const row = (await api('faris').portfolio.list.query()).rows.find(({ id }) => id === P[key].id)!;
      expect(row, key).toMatchObject({ status: null, unlinked: true, likely: null, contract: DUE });
    }
  });

  it('work brought in from a file says when the work would end, and no day of go-live’s', async () => {
    const preview = async (key: Project) => {
      const read = await api('layla').transfer.readPaste.mutate({ projectId: P[key].id, text: 'Hand over\nClose the project', afterTaskId: null });
      return read.ok ? read.preview.finish : read.error;
    };
    expect(await preview('bare')).toMatchObject({ before: null });
    expect(await preview('beforeAlone')).toMatchObject({ before: '2027-05-02', after: '2027-05-02' });
  });

  it('a move of the unfinished work says nothing of go-live', async () => {
    expect(await api('layla').plan.moveUnfinishedPreview.query({ projectId: P.pastAlone.id })).toMatchObject({ keyDate: null, unlinked: true });
  });

  it('a client is given their date, and never told that our plan isn’t linked', async () => {
    const of = { projectId: P.pastAlone.id };
    const salma = api('salma');
    const answers = { party: await salma.commitments.party.query(of), project: await salma.projects.get.query(of), finishes: (await salma.status.finishes.query()).filter(({ projectId }) => projectId === of.projectId), home: await salma.status.reportHome.query(of) };
    expect(answers.party.commitments.map(({ due }) => due)).toEqual([DUE]);
    expect(answers.finishes).toEqual([expect.objectContaining({ contract: DUE, status: null, finish: null })]);
    expect(JSON.stringify(answers)).not.toMatch(/unlinked|2027-11-30/);
  });
});

describe('once work leads to go-live', () => {
  it('it lands where that work ends, before the contract’s date or 61 days after it', async () => {
    const read = async (key: Project) => (await api('omar').status.read.query({ projectId: P[key].id }));
    expect(await read('beforeLinked')).toMatchObject({ shown: 'on_track', noStatus: null, forecast: { earliest: '2027-05-11', against: { days: 142, side: 'before' } } });
    // Its first status waits for the ten working days that lateness must hold (apps/server/test/first-status.test.ts).
    expect(await read('pastLinked')).toMatchObject({ shown: null, noStatus: 'building', forecast: { earliest: '2027-11-30', against: { days: 61, side: 'after' } } });
    const move = await api('layla').plan.moveUnfinishedPreview.query({ projectId: P.pastLinked.id });
    expect(move.keyDate).toMatchObject({ deadline: DUE });
    expect(move).not.toHaveProperty('unlinked');
  });
});

describe('a report written while no work leads to go-live', () => {
  const textOf = (laid: unknown) => JSON.stringify(laid).replace(/\u00a0/g, ' ').replace(/[\u2060\u2066-\u2069]/g, '');
  const create = async (audience: 'client' | 'sponsor') => {
    const { id } = await api('layla').reports.create.mutate({ projectId: P.pastAlone.id, kind: audience === 'client' ? 'client_progress' : 'weekly_status', audience, language: 'both' });
    return id;
  };
  const get = async (who: Who, id: string) => api(who).reports.get.query({ projectId: P.pastAlone.id, id, locale: 'en' });

  it('gives a client the contract’s date alone, and tells the manager on the draft why no likely day is there', async () => {
    const id = await create('client');
    const draft = await get('layla', id);
    if (draft.view !== 'manager') throw new Error('a manager reads the draft');
    const text = textOf(draft.laid);
    expect(text).toContain('30 September 2027');
    expect(text).not.toMatch(/leads? to|لا عمل|30 November|30 نوفمبر|unlinked/);
    expect(textOf(draft.notes)).toMatch(/No work leads to .*Service in use/);
    await api('layla').reports.approve.mutate({ id, version: draft.version, includeOnPurpose: true });
    const { version } = (await get('layla', id)) as { version: number };
    const salma = (await api('layla').reportDelivery.sendOptions.query({ id })).recipients.find((r) => r.name === DEMO.users.salma.name)!.pick;
    await api('layla').reportDelivery.markSent.mutate({ id, version, sentOn: TODAY, share: [], recipients: [salma] });
    const sent = await get('salma', id);
    expect(textOf(sent)).not.toMatch(/leads? to|لا عمل|30 November|30 نوفمبر|unlinked|Service in use has/);
  });

  it('says it to the sponsor, with the day the work ends, and keeps its words once approved', async () => {
    const id = await create('sponsor');
    const draft = await get('layla', id);
    if (draft.view !== 'manager') throw new Error('a manager reads the draft');
    const text = textOf(draft.laid);
    expect(text).toContain('No work leads to go-live yet');
    expect(text).toContain('30 November 2027');
    expect(text).toContain('لا عمل يوصل إلى التشغيل بعد');
    expect(text).not.toMatch(/On track|على المسار/);
    await api('layla').reports.approve.mutate({ id, version: draft.version, includeOnPurpose: true });
    const before = (await get('layla', id)).laid;
    const linked = await api('layla').plan.addLink.mutate({ predecessorId: P.pastAlone.last, successorId: P.pastAlone.stone, type: 'FS', lag: 0, lagUnit: 'd' });
    expect((await api('omar').status.read.query({ projectId: P.pastAlone.id })).noStatus).toBe('building');
    expect((await get('layla', id)).laid).toEqual(before);
    await api('layla').plan.removeLink.mutate({ linkId: linked.id, version: linked.version });
  });
});

describe('a status recorded before this rule', () => {
  const of = () => ({ projectId: P.beforeAlone.id });
  const rows = async () => (await owner.query('select id, status, since_on::text, computed_on::text, computed_at, likely_on::text, earliest_on::text, latest_on::text, reasons, rule_version from status_snapshot where project_id = $1 order by computed_at, id', [of().projectId])).rows;

  it('keeps what it said, and nobody is told that it changed: no line, no notice, no word of it', async () => {
    // As it was recorded: on track, with go-live on the contract's own date.
    await owner.query('begin');
    await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
    const { fingerprint } = (await owner.query<{ fingerprint: string }>('select fingerprint from app.status_evidence($1, $2)', [of().projectId, TODAY])).rows[0]!;
    await owner.query("select * from app.record_status($1, $2, $3, 'on_track', $4, $5, $5, $5, '[]', 1)", [of().projectId, TODAY, fingerprint, '2027-03-09', DUE]);
    await owner.query('commit');
    const before = await rows();
    const was = before.at(-1)!;
    expect(was).toMatchObject({ status: 'on_track', likely_on: DUE });
    // Everyone last looked just after it.
    const readers = ['layla', 'omar', 'yousef', 'faris'] as const;
    for (const who of readers)
      await owner.query("insert into last_seen (org_id, project_id, user_id, space, seen_at) values ($1, $2, $3, 'today', clock_timestamp()) on conflict (user_id, project_id, space) do update set seen_at = clock_timestamp(), opened = '{}'", [DEMO.org, of().projectId, DEMO.users[who].id]);
    const jobs = async () => (await owner.query('select kind, count(*)::int as n from job group by kind order by kind')).rows;
    const queued = await jobs();

    for (const who of readers) {
      const { lines, firstVisit } = await api(who).since.list.query({ ...of(), space: 'today' });
      expect([firstVisit, lines.filter(({ kind }) => kind === 'status')], who).toEqual([false, []]);
    }
    expect(await api('omar').status.read.query(of())).toMatchObject({ shown: null, noStatus: 'unlinked' });
    expect(await jobs()).toEqual(queued);
    // The first reading wrote one row of its own, and left those that stood as they were.
    const after = await rows();
    expect(after.slice(0, -1)).toEqual(before);
    expect(after.at(-1)).toMatchObject({ status: 'on_track', likely_on: null, earliest_on: null, rule_version: STATUS_RULE.version });
  });

  it('is on track once the work leads to go-live, which is no news either: it is what everyone last read', async () => {
    await api('layla').plan.addLink.mutate({ predecessorId: P.beforeAlone.last, successorId: P.beforeAlone.stone, type: 'FS', lag: 0, lagUnit: 'd' });
    // Its first status is there from the day it is shown: the one before it had stood for no ten working days.
    expect(await api('omar').status.read.query(of())).toMatchObject({ shown: 'on_track', since: TODAY, forecast: { earliest: '2027-05-11' } });
    expect((await api('omar').since.list.query({ ...of(), space: 'today' })).lines.filter(({ kind }) => kind === 'status')).toEqual([]);
  });
});
