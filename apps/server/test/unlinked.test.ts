/**
 * A milestone of the contract that no work leads to (docs/reports-and-sponsor.md sections 6.1, 6.3 and 9.9), through the routes each
 * page reads: go-live on four projects that differ only in how long the work is and whether it is linked to go-live, and on one with
 * the contract's milestone alone; and another milestone, on a project whose go-live the work leads to. The contract asks for 30 September 2027. While nothing leads to it, no reading gives it a day of its own, no status says it
 * is on track, and the day the work ends stands beside it. A status recorded before that rule keeps what it said, and nobody is told
 * that anything changed.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { datedCommitments, STATUS_RULE, type ReportPapers } from '@almodeer/domain';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, signIn } from './helpers';

const TODAY = '2027-03-10';
const DUE = '2027-09-30';
const WHO = ['layla', 'omar', 'salma', 'yousef', 'faris'] as const;
type Who = (typeof WHO)[number];
const PROJECTS = ['beforeAlone', 'beforeLinked', 'pastAlone', 'pastLinked', 'bare', 'another'] as const;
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
    code: `R${'ABCDEF'[PROJECTS.indexOf(key)]}`,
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
  await begin('another', LONGS.before, true);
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

type Health = Awaited<ReturnType<ReturnType<typeof api>['status']['health']['query']>>;
/** Project health, with the date of each milestone that no work leads to under the name of what it is there: the contract's. */
const askedFor = ({ rings, ...health }: Health) => ({
  ...health,
  rings: rings.map((ring) => ({ ...ring, checks: ring.checks.map((check) => (check.key === 'dates_unlinked' ? { ...check, items: check.items.map(({ date, ...item }) => ({ ...item, due: date })) } : check)) })),
});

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
        const other = places(name === 'Project health' ? askedFor((await read()) as Health) : await read(), (leaf) => leaf === DUE).filter((at) => !contract.test(at) && !((name === 'the Schedule' || name === 'the commitments') && (cells.test(at) || (key === 'bare' && at === 'planEnd.finish'))) && !(name.startsWith('What if') && compared.test(at)));
        expect(other, `${key}: ${name}`).toEqual([]);
      }
      const { keyDate, tasks } = await api('layla').plan.get.query({ projectId: P[key].id });
      expect([keyDate!.expected, tasks.find(({ id }) => id === P[key].stone)!.expected, keyDate!.unlinked?.work], key).toEqual([null, null, key !== 'bare']);
      const { rings } = await api('layla').status.health.query({ projectId: P[key].id });
      expect(rings.flatMap(({ checks }) => checks).find((check) => check.key === 'dates_unlinked'), key).toMatchObject({ count: 1, items: [{ id: P[key].stone, date: DUE, expected: null }] });
      const { result } = await api('layla').whatIf.get.query({ projectId: P[key].id, id: null });
      expect(result.key, key).toMatchObject({ taskId: null, name: null, contract: null, unlinked: { taskId: P[key].stone, contract: DUE } });
      const row = (await api('faris').portfolio.list.query()).rows.find(({ id }) => id === P[key].id)!;
      expect(row, key).toMatchObject({ status: null, unlinked: true, likely: null, contract: DUE });
    }
  });

  it('the organisation’s leaders read it apart from the commitments that are on time, and with them once work leads to it', async () => {
    for (const key of ['beforeAlone', 'pastAlone', 'bare'] as const) {
      const { row } = await api('faris').portfolio.project.query({ projectId: P[key].id });
      expect(datedCommitments(row.counts!), key).toMatchObject({ onTime: 0, late: 0, atRisk: 0, unlinked: 1, open: 1 });
    }
    const { row } = await api('faris').portfolio.project.query({ projectId: P.beforeLinked.id });
    expect(datedCommitments(row.counts!)).toMatchObject({ onTime: 1, unlinked: 0, open: 1 });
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

describe('another milestone of the contract that no work leads to, on a project whose go-live it does', () => {
  const ASKED = '2027-05-20';
  const NAME = 'Design accepted';
  const plain = (text: string) => text.replace(/\u00a0/g, ' ').replace(/[\u2060\u2066-\u2069]/g, '');
  const textOf = (value: unknown) => plain(JSON.stringify(value));
  const of = () => ({ projectId: P.another.id });
  /** A report as its manager reads the draft, and the paper it is given on once it is approved. */
  const approved = async (audience: 'client' | 'sponsor' | 'team') => {
    const { id } = await api('layla').reports.create.mutate({ ...of(), kind: audience === 'client' ? 'client_progress' : 'weekly_status', audience, language: 'both' });
    const draft = await api('layla').reports.get.query({ ...of(), id, locale: 'en' });
    if (draft.view !== 'manager') throw new Error('a manager reads the draft');
    await api('layla').reports.approve.mutate({ id, version: draft.version, includeOnPurpose: true });
    const { content } = (await owner.query<{ content: { paper: ReportPapers } }>('select content from outgoing where id = $1', [id])).rows[0]!;
    return { draft, paper: content.paper };
  };
  let stone = '';

  beforeAll(async () => {
    stone = (await api('layla').plan.addTask.mutate({ ...of(), name: NAME, milestone: true, deadline: ASKED })).id;
    // A date is the contract's once it names where the contract sets it.
    await owner.query("update plan_task t set owed_to_party_id = g.owed_to_party_id, deadline_source = 'Annex B, M2' from plan_task g where t.id = $1 and g.id = $2", [stone, P.another.stone]);
  });

  it('is expected on no day and counted, while go-live keeps its own and the status is what it was', async () => {
    const plan = await api('layla').plan.get.query(of());
    expect(plan.tasks.find(({ id }) => id === stone)).toMatchObject({ unlinked: true, expected: null, atPace: null, deadlines: [{ date: ASKED }] });
    expect(plan.counts.datesUnlinked).toBe(1);
    expect(plan.keyDate).toMatchObject({ taskId: P.another.stone, expected: '2027-05-11' });
    // It is no reason for the status.
    for (const who of ['layla', 'omar'] as const) expect(await api(who).status.read.query(of()), who).toMatchObject({ shown: 'on_track', noStatus: null, reasons: [] });
    const { milestones } = await api('omar').sponsor.home.query(of());
    expect(milestones.find(({ id }) => id === stone)).toMatchObject({ due: ASKED, unlinked: true, restToPlan: null, atPace: null, after: false });
  });

  it('is one matter of the manager’s Today, and of nobody else’s', async () => {
    const matters = async (who: Who) => (await api(who).matters.list.query(of())).matters;
    expect((await matters('layla')).filter(({ kind }) => kind === 'unlinked')).toEqual([
      { kind: 'unlinked', key: 'unlinked', state: 'open', on: null, parts: [`unlinked:${stone}`], milestones: [{ taskId: stone, name: NAME, due: ASKED, otherDue: null, source: 'Annex B, M2', goLive: false }] },
    ]);
    for (const who of ['omar', 'yousef', 'salma'] as const) expect((await matters(who)).map(({ kind }) => kind), who).not.toContain('unlinked');
  });

  it('stays there once its date has passed, while nobody has it: then its owner is asked about it, and it is counted once', async () => {
    const PASSED = '2027-03-04';
    const mine = async () => (await api('layla').matters.list.query(of())).matters;
    const past = (await api('layla').plan.addTask.mutate({ ...of(), name: 'Kick-off held', milestone: true, deadline: PASSED })).id;
    await owner.query("update plan_task set deadline_source = 'Annex B, M1' where id = $1", [past]);
    expect((await mine()).filter(({ kind }) => kind === 'unlinked')).toMatchObject([
      { state: 'late', on: PASSED, parts: [`unlinked:${past}:late`, `unlinked:${stone}`], milestones: [{ taskId: past, name: 'Kick-off held', due: PASSED }, { taskId: stone }] },
    ]);
    const { id } = (await owner.query<{ id: string }>('select person_id as id from project_member where project_id = $1 and user_id = $2', [P.another.id, DEMO.users.yousef.id])).rows[0]!;
    await api('layla').plan.assign.mutate({ taskId: past, assignees: [{ personId: id, allocation: 100 }], expected: [] });
    const said = (await mine()).flatMap((m) => (m.kind === 'unlinked' ? m.milestones : 'tasks' in m ? m.tasks : []).map(({ taskId }) => [m.kind, taskId]));
    expect(said).toEqual([['late', past], ['unlinked', stone]]);
    await api('layla').plan.deleteTasks.mutate({ ...of(), tasks: (await api('layla').plan.get.query(of())).tasks.flatMap((t) => (t.id === past ? [{ taskId: past, version: t.version }] : [])) });
  });

  it('a client is given the contract’s date alone, on their page and in their report, and the manager reads why beside the draft', async () => {
    const salma = api('salma');
    const answers = { party: await salma.commitments.party.query(of()), project: await salma.projects.get.query(of()), home: await salma.status.reportHome.query(of()) };
    expect(answers.party.commitments.map(({ due }) => due).sort()).toEqual([ASKED, DUE]);
    expect(textOf(answers)).not.toMatch(/unlinked/);
    const { draft, paper } = await approved('client');
    expect(textOf(draft.laid)).toContain(`${NAME}: due 20 May 2027`);
    expect(textOf(paper)).toContain(NAME);
    expect(textOf([draft.laid, paper])).not.toMatch(/leads? to|لا عمل|unlinked/);
    expect(textOf(draft.notes)).toContain(`No work leads to ${NAME} in the plan yet`);
  });

  it('the sponsor’s report and the team’s say it beside the contract’s date, in both languages, and give it no other', async () => {
    for (const audience of ['sponsor', 'team'] as const) {
      const { draft, paper } = await approved(audience);
      expect(textOf(draft.laid), audience).toContain(`${NAME}: due 20 May 2027 (Annex B, M2). No work leads to it yet.`);
      const rows = (['en', 'ar'] as const).map((language) => paper[language]!.parts.flatMap((part) => (part.kind === 'dates' ? part.rows : [])).find((row) => row.name.includes(NAME))!);
      expect(rows.map(({ day, note, end }) => [day, note, end].map((words) => plain(words?.text ?? ''))), audience).toEqual([
        ['20 May', 'No work leads to it yet.', ''],
        ['20 مايو', 'لا عمل يوصل إليه بعد.', ''],
      ]);
    }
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
