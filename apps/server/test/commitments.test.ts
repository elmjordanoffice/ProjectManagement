/**
 * Phase 2 on the server: commitments, check-ins, progress drafts, owed-to, meeting briefs and people
 * prompts, over the demo project on its pinned date. Deputy is replaced by hand-written test fixtures
 * (daily-fixtures.ts), never shown as its work.
 */
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { isAtRisk, mattersOf, placeOf, PLACES } from '@almodeer/domain';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { addTerms } from '../../../packages/db/test/terms-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { FixtureProvider } from './fixture-provider';
import { DAILY_ANSWERS, dailyMode, PROGRESS_NOTE, TOPIC_OPENING, TOPIC_WHY } from './daily-fixtures';
import { baseEnv, client as clientFor, code, message, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
const provider = new FixtureProvider(DAILY_ANSWERS);
let ai: AiSetup = { available: true, provider, effort: 'high' };
const deputyOff = () => (ai = { available: false, reason: 'off', effort: 'high' });
const deputyOn = () => (ai = { available: true, provider, effort: 'high' });

const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'faris'] as const;
type Who = (typeof WHO)[number];
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
/** What a representative's own side owes, by the name of the piece. */
const theirs = async (who: 'salma' | 'rami', name: string) => {
  const { commitments } = await api(who).commitments.party.query({ projectId: P });
  return commitments.flatMap((c) => (c.relation === 'owes' && c.name === name ? [c] : []))[0]!;
};
/** The check-ins on a task, newest first, as its activity lists them. */
const checkinsOn = async (who: Who, taskId: string) =>
  (await api(who).tasks.activity.query({ taskId })).items.flatMap((i) => (i.kind === 'checkin' ? [i] : [])).reverse();

/** Ids of the demo's tasks and people, by name. */
let task: (name: string) => string;
let person: (name: string) => string;
let clientParty: string;
let internalParty: string;

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ai });
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  const list = await api('layla').commitments.list.query({ projectId: P });
  task = (name) => list.commitments.find((c) => c.name.startsWith(name))!.taskId;
  person = (name) => list.people.find((p) => p.name.startsWith(name))!.id;
  clientParty = list.parties.find((p) => p.kind === 'client')!.id;
  internalParty = list.parties.find((p) => p.kind === 'internal')!.id;
}, 90_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('the commitments on the project', () => {
  it('builds every commitment from the plan, with its owners, who waits on it and why it is at risk', async () => {
    const list = await api('layla').commitments.list.query({ projectId: P });
    expect(list.today).toBe(TODAY);
    const sdd = list.commitments.find((c) => c.taskId === task('Write the solution design'))!;
    expect(sdd).toMatchObject({ owners: [{ personId: person('Yousef'), confidence: 'likely', checkedOn: '2027-03-02' }], overdue: true, reasons: ['overdue'], waitingSource: 'linked' });
    expect(sdd.waiting.sort()).toEqual([person('Salma'), person('Tariq')].sort());
    const review = list.commitments.find((c) => c.taskId === task('Client review'))!;
    expect(review).toMatchObject({ owners: [{ personId: person('Salma'), confidence: 'sure' }], blockedBy: sdd.taskId });
    // The design acceptance is owed to the client.
    expect(list.commitments.find((c) => c.taskId === task('Solution design accepted'))!.owedToPartyId).toBe(clientParty);
    // Two chains, each from a commitment at risk that nothing earlier explains.
    expect(list.chains.map((c) => c.steps[0])).toEqual([sdd.taskId, task('UX design')]);
    expect(list.chains[0]!.steps.slice(0, 3)).toEqual([sdd.taskId, review.taskId, task('Solution design accepted')]);
    expect(list.canRecordFor).toBe(true);
    // Layla's own: the design acceptance comes first, being overdue and owed to the client.
    expect(list.mine?.next).toBe(task('Solution design accepted'));
  });

  it('says whose estimate a confidence is and when it was given, and that it is out of date once the due date has passed', async () => {
    const list = await api('layla').commitments.list.query({ projectId: P });
    const review = list.commitments.find((c) => c.taskId === task('Client review'))!;
    const sdd = list.commitments.find((c) => c.taskId === task('Write the solution design'))!;
    // Yousef said "Likely" on 2 March; his design was due on 14 February and he has not said when it will land.
    expect(sdd).toMatchObject({ confidence: 'likely', confidenceOn: '2027-03-02', overdue: true, heldUp: false, expectedOn: null, stale: true });
    // Salma said "Sure" on 17 February; the review was due on 28 February and cannot start. Hers is not out of date: nothing is asked of her until it can.
    expect(review).toMatchObject({ confidence: 'sure', confidenceOn: '2027-02-17', overdue: true, waitsToStart: true, heldUp: true, expectedOn: null, stale: false });
    expect(review.owners.map((o) => o.stale)).toEqual([false]);
    // What holds it up is named, both late pieces in the plan's order, each with its owners and how late it is in calendar days.
    expect(review.heldUpBy).toEqual([
      { taskId: task('Write the solution design'), name: 'Write the solution design document', owners: [person('Yousef')], daysLate: 24 },
      { taskId: task('UX design'), name: 'UX design and clickable prototype', owners: [person('Dana')], daysLate: 28 },
    ]);
    expect(review.reasons).toContain('held_up');
    expect(review.reasons).not.toContain('behind');
    // The root of the chain is held up by nothing earlier.
    expect(sdd.heldUpBy).toEqual([]);
  });

  it('counts the demo once each: 24 open, 5 late and 3 at risk, and the Schedule counts the same 5 as late', async () => {
    const list = await api('layla').commitments.list.query({ projectId: P });
    const open = list.commitments.filter((c) => !c.kept);
    const late = open.filter((c) => c.overdue);
    const atRisk = open.filter(isAtRisk);
    expect([open.length, late.length, atRisk.length]).toEqual([24, 5, 3]);
    expect(late.filter(isAtRisk)).toEqual([]);
    expect(late.map((c) => c.name).sort()).toEqual([
      'Client review of the design',
      'Set up development and test environments',
      'Solution design accepted',
      'UX design and clickable prototype',
      'Write the solution design document',
    ]);
    const plan = await api('layla').plan.get.query({ projectId: P });
    expect(plan.counts.late).toBe(5);
    expect(plan.tasks.filter((t) => t.late && !t.summary).map((t) => t.id).sort()).toEqual(late.map((c) => c.taskId).sort());
    // Each task carries the due date its commitment has, and whether it can start.
    for (const c of open) expect(plan.tasks.find((t) => t.id === c.taskId), c.name).toMatchObject({ due: c.due, dueSource: c.dueSource, late: c.overdue, waiting: c.waitsToStart });
    // Every commitment has one place, and they add up.
    const places = list.commitments.map((c) => placeOf(c, list.today));
    expect(PLACES.map((p) => places.filter((x) => x === p).length)).toEqual([4, 5, 3, 0, 16]);
  });

  it('tells a client that their work waits, and for how much of ours, and never that it is late', async () => {
    const review = await theirs('salma', 'Client review of the design');
    expect(review).toMatchObject({ waitsToStart: true, overdue: false, needs: 2, heldUpBy: [] });
    expect(review.owners.map((o) => o.stale)).toEqual([false]);
    // It is not one of the things that need Salma.
    const digest = await api('salma').today.project.query({ projectId: P });
    expect(digest.guest!.owes.find((c) => c.taskId === review.taskId)).toMatchObject({ overdue: false, heldUp: true, reasons: [], heldUpBy: [], forProjectTeam: true });
    expect(mattersOf(digest).filter((m) => m.kind === 'own')).toEqual([]);
    // Nor on the search their palette runs.
    const hits = await api('salma').search.find.query({ projectId: P, query: 'Client review', browse: [] });
    expect(hits.hits.find((h) => h.kind === 'commitment')).toMatchObject({ overdue: false });
  });

  it('counts what comes straight before a client’s own work, and names none of it, whoever has it and whatever stands behind it', async () => {
    // A step of ours between the prototype and the review, which nobody owns.
    const step = 'fffffff0-0000-4000-8000-000000000118';
    const copied = (await owner.query("select string_agg(quote_ident(column_name), ', ' order by ordinal_position) as c from information_schema.columns where table_name = 'plan_task' and column_name <> 'id' and is_generated = 'NEVER'")).rows[0].c as string;
    const link = (await owner.query('select id from task_link where predecessor_id = $1 and successor_id = $2', [task('UX design'), task('Client review')])).rows[0].id as string;
    try {
      await owner.query(`insert into plan_task (id, ${copied}) select $1, ${copied} from plan_task where id = $2`, [step, task('Client review')]);
      await owner.query("update plan_task set name = 'Walk through the prototype', deadline = null, deadline_source = null where id = $1", [step]);
      await owner.query('update task_link set successor_id = $1 where id = $2', [step, link]);
      await owner.query("insert into task_link (id, org_id, project_id, predecessor_id, successor_id, type, lag, lag_unit) select app.uuidv7(), org_id, project_id, $1, $2, 'FS', 0, lag_unit from task_link where id = $3", [step, task('Client review'), link]);
      expect(await theirs('salma', 'Client review of the design')).toMatchObject({ waitsToStart: true, overdue: false, needs: 2, heldUpBy: [] });
      const told = JSON.stringify([await api('salma').commitments.party.query({ projectId: P }), await api('salma').today.project.query({ projectId: P })]);
      expect(['UX design', 'Walk through the prototype', 'Write the solution design'].filter((name) => told.includes(name))).toEqual([]);
    } finally {
      await owner.query('delete from task_link where predecessor_id = $1', [step]);
      await owner.query('update task_link set successor_id = $1 where id = $2', [task('Client review'), link]);
      await owner.query('delete from plan_task where id = $1', [step]);
    }
  });

  it('a team member sees What matters now for themselves', async () => {
    const list = await api('yousef').commitments.list.query({ projectId: P });
    expect(list.canRecordFor).toBe(false);
    expect(list.mine!.next).toBe(task('Write the solution design'));
    expect(list.mine!.waitingOnMe.map((w) => w.personId)).toContain(person('Salma'));
  });

  it('the sponsor sees the commitments; client and vendor representatives see only what is between their party and ours', async () => {
    await expect(api('omar').commitments.list.query({ projectId: P })).resolves.toMatchObject({ canRecordFor: false });
    await expect(api('salma').commitments.list.query({ projectId: P })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    const party = await api('salma').commitments.party.query({ projectId: P });
    expect(party.myPersonId).toBe(person('Salma'));
    const review = party.commitments.find((c) => c.name === 'Client review of the design')!;
    // It waits for late work before it, so it is not late to them.
    expect(review).toMatchObject({ relation: 'owes', overdue: false, waitsToStart: true, owners: [{ name: 'Salma Rahman', confidence: 'sure' }] });
    // What we owe them comes with its date and nobody's name; the design work it waits for isn't theirs to read of.
    const accepted = party.commitments.find((c) => c.name === 'Solution design accepted')!;
    expect(accepted).toMatchObject({ relation: 'owed', due: '2027-03-07' });
    expect(Object.keys(accepted)).not.toEqual(expect.arrayContaining(['owners']));
    expect(party.commitments.some((c) => c.name.startsWith('UX design'))).toBe(false);
    // Nothing between ours alone.
    expect(party.commitments.some((c) => c.name.startsWith('Build appointment booking'))).toBe(false);
    const vendor = await api('rami').commitments.party.query({ projectId: P });
    expect(vendor.commitments.map((c) => [c.name, c.relation])).toContainEqual(['Production environment ready', 'owes']);
    expect(vendor.commitments.some((c) => c.name === 'Client review of the design')).toBe(false);
  });

  it('tells a client’s and a vendor’s representative that the project team waits on their work, and sends no name of who (E165)', async () => {
    // Everyone on the project who is not of the reader's own party.
    const others = async (party: string) =>
      (await owner.query<{ name: string }>('select pe.name from person pe join party pa on pa.id = pe.party_id where pe.project_id = $1 and pa.name <> $2', [P, party])).rows.map((r) => r.name);
    for (const [who, partyName, name] of [
      ['salma', 'Qamar Health Cluster', 'Client review of the design'],
      ['rami', 'Bayan Hosting', 'Production environment ready'],
    ] as const) {
      const party = await api(who).commitments.party.query({ projectId: P });
      expect(party.partyName).toBe(partyName);
      const waiting = JSON.stringify(party.commitments.map((c) => c.waiting));
      expect([who, (await others(partyName)).filter((n) => waiting.includes(n))]).toEqual([who, []]);
      expect(party.commitments.find((c) => c.name === name)).toMatchObject({ waiting: [], teamWaits: true });
      // Nor on their own Today, which says the same.
      const digest = await api(who).today.project.query({ projectId: P });
      expect(digest.guest!.owes.find((c) => c.name === name)).toMatchObject({ waiting: 0, teamWaits: true });
      expect([who, (await others(partyName)).filter((n) => JSON.stringify(digest.guest!.owes).includes(n))]).toEqual([who, []]);
    }
  });

  it('tells a client or vendor representative their party’s name and how the commitments on their page wait on one another', async () => {
    const party = await api('salma').commitments.party.query({ projectId: P });
    expect(party.partyName).toBe('Qamar Health Cluster');
    const named = (id: string) => party.commitments.find((c) => c.taskId === id)!.name;
    const links = party.links.map((l) => `${named(l.predecessorId)} > ${named(l.successorId)}`);
    expect(links.sort()).toEqual(['Client review of the design > Solution design accepted', 'Train forty client staff as trainers > Go-live']);
    // Both ends of every link are rows already on their page.
    const ids = new Set(party.commitments.map((c) => c.taskId));
    expect(party.links.every((l) => ids.has(l.predecessorId) && ids.has(l.successorId))).toBe(true);
    const vendor = await api('rami').commitments.party.query({ projectId: P });
    expect(vendor.partyName).toBe('Bayan Hosting');
    // What theirs waits for is work of ours, so no link is theirs to read.
    expect(vendor.links).toEqual([]);
    expect([party.teamName, vendor.teamName]).toEqual(['Sarab Systems', 'Sarab Systems']);
  });
});

describe('what is owed between two sides, on a representative’s own Today', () => {
  let takeOut: () => Promise<void>;
  beforeAll(async () => {
    takeOut = await addTerms(owner);
  });
  afterAll(async () => takeOut?.());

  it('tells each side what they owe and what they are owed, naming none of our work, whose it is or how late', async () => {
    const salma = await api('salma').commitments.between.query({ projectId: P });
    expect(salma).toMatchObject({ today: TODAY, myPersonId: person('Salma'), partyName: 'Qamar Health Cluster', managerName: 'Layla Haddad', calendar: { workingWeekdays: [0, 1, 2, 3, 4] } });
    // They owe two, and we owe seven that are not done.
    expect(salma.youOwe.map((r) => [r.name, r.due, r.needs, r.waitsToStart, r.overdue, r.owners.map((o) => [o.name, o.confidence])])).toEqual([
      ['Client review of the design', '2027-02-28', 2, true, false, [['Salma Rahman', 'sure']]],
      ['Anonymised test data from the client', '2027-05-23', 0, false, false, [['Salma Rahman', null]]],
    ]);
    expect(salma.youAreOwed.filter((r) => !r.kept).map((r) => [r.name, r.agreed, r.needsYou])).toEqual([
      ['Solution design accepted', false, true],
      ['Integration complete', false, false],
      ['Release for user acceptance testing', false, false],
      ['Train forty client staff as trainers', true, false],
      ['User acceptance testing complete', false, false],
      ['Go-live', false, false],
      ['Hand over and close the project', true, false],
    ]);
    // What the contract gives them, in its own words.
    expect(salma.terms.map((t) => [t.term, t.days, t.clause, t.text])).toEqual([
      ['answer', 10, '7.1', 'The Client shall review each deliverable and either accept it or list its defects in writing within ten (10) working days of receipt.'],
      ['accepted_when', null, '7.3', 'If the Client does not respond within the period in clause 7.1, the deliverable is deemed accepted.'],
    ]);
    const told = JSON.stringify(salma);
    for (const ours of ['UX design', 'solution design document', 'Dana Yassin', 'Yousef Karim', 'daysLate', 'late_behind']) expect(told).not.toContain(ours);

    const rami = await api('rami').commitments.between.query({ projectId: P });
    expect(rami.youOwe.map((r) => [r.name, r.needs])).toEqual([['Production environment ready', 1]]);
    expect(rami).toMatchObject({ partyName: 'Bayan Hosting', youAreOwed: [], terms: [] });
    expect(JSON.stringify(rami)).not.toContain('hospital information system');
    // Our side has the list; this is the other side's page.
    for (const who of ['layla', 'hana', 'yousef', 'omar'] as const) {
      expect([who, await api(who).commitments.between.query({ projectId: P })]).toEqual([who, expect.objectContaining({ partyName: null, youOwe: [], youAreOwed: [], terms: [] })]);
    }
  });

  it('gives a client no term of a contract that is not shared with their side', async () => {
    const shared = (await owner.query('select id, shared_with_parties from source_document where project_id = $1', [P])).rows;
    try {
      await owner.query("update source_document set shared_with_parties = '{}' where project_id = $1", [P]);
      expect((await api('salma').commitments.between.query({ projectId: P })).terms).toEqual([]);
    } finally {
      for (const d of shared) await owner.query('update source_document set shared_with_parties = $2 where id = $1', [d.id, d.shared_with_parties]);
    }
  });
});

describe('progress drafted from evidence', () => {
  it('without Deputy, nothing is drafted and the check-in still works', async () => {
    deputyOff();
    await expect(api('yousef').commitments.prepareDrafts.mutate({ projectId: P })).resolves.toEqual({ deputy: false, queued: 0 });
    deputyOn();
  });

  it('drafts once from the owner’s comments since their last check-in, and the owner confirms it with one tap', async () => {
    await expect(api('yousef').commitments.prepareDrafts.mutate({ projectId: P })).resolves.toEqual({ deputy: true, queued: 1 });
    // The same evidence is drafted once.
    await expect(api('yousef').commitments.prepareDrafts.mutate({ projectId: P })).resolves.toEqual({ deputy: true, queued: 0 });
    expect(await api('yousef').commitments.drafts.query({ projectId: P })).toMatchObject([{ taskId: task('Write the solution design'), state: 'working' }]);
    await built.worker.drain();
    const [draft] = await api('yousef').commitments.drafts.query({ projectId: P });
    expect(draft).toMatchObject({ state: 'ready', note: PROGRESS_NOTE, percent: null, cited: 2 });
    // Drafts are the owner's to act on: the manager's own list has none.
    expect(await api('layla').commitments.drafts.query({ projectId: P })).toEqual([]);

    await api('yousef').commitments.checkIn.mutate({ projectId: P, taskId: draft!.taskId, personId: person('Yousef'), confidence: 'likely', note: PROGRESS_NOTE, draftId: draft!.id });
    const history = await checkinsOn('layla', draft!.taskId);
    expect(history[0]).toMatchObject({ confidence: 'likely', note: PROGRESS_NOTE, noteSource: 'draft', checkedOn: TODAY, recordedBy: null });
    expect(await api('yousef').commitments.drafts.query({ projectId: P })).toEqual([]);
  });

  it('a draft with a number nobody wrote is never shown', async () => {
    await api('yousef').tasks.addComment.mutate({ taskId: task('Write the solution design'), body: 'Section 5 is written and out for review.' });
    dailyMode.progress = 'invented';
    await api('yousef').commitments.prepareDrafts.mutate({ projectId: P });
    await built.worker.drain();
    dailyMode.progress = 'good';
    expect(await api('yousef').commitments.drafts.query({ projectId: P })).toEqual([]);
    const row = (await owner.query(`select status, error_code, note from progress_draft where task_id = $1 order by created_at desc limit 1`, [task('Write the solution design')])).rows[0];
    expect(row).toEqual({ status: 'failed', error_code: 'unsupported_value', note: null });
  });

  it('a draft set aside does not return for the same comments', async () => {
    await api('yousef').tasks.addComment.mutate({ taskId: task('Write the solution design'), body: 'Section 5 has a first full draft.' });
    await api('yousef').commitments.prepareDrafts.mutate({ projectId: P });
    await built.worker.drain();
    const [draft] = await api('yousef').commitments.drafts.query({ projectId: P });
    expect(draft).toMatchObject({ state: 'ready' });
    await api('yousef').commitments.setAsideDraft.mutate({ draftId: draft!.id, version: draft!.version });
    expect(await api('yousef').commitments.drafts.query({ projectId: P })).toEqual([]);
    await expect(api('yousef').commitments.prepareDrafts.mutate({ projectId: P })).resolves.toEqual({ deputy: true, queued: 0 });
  });
});

describe('check-ins', () => {
  it('one tap records the owner’s confidence, dated with the project’s today', async () => {
    const m4 = task('Release for user acceptance testing');
    await api('yousef').commitments.checkIn.mutate({ projectId: P, taskId: m4, personId: person('Yousef'), confidence: 'at_risk' });
    const c = (await api('layla').commitments.list.query({ projectId: P })).commitments.find((x) => x.taskId === m4)!;
    expect(c).toMatchObject({ confidence: 'at_risk', owners: [{ confidence: 'at_risk', checkedOn: TODAY, raisedOn: TODAY }] });
    expect(c.reasons).toContain('at_risk');
  });

  it('only the owner checks in; the managers record for someone without an account, and it says who recorded it', async () => {
    const envs = task('Set up development');
    await expect(api('yousef').commitments.checkIn.mutate({ projectId: P, taskId: envs, personId: person('Tariq'), confidence: 'sure' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('omar').commitments.checkIn.mutate({ projectId: P, taskId: task('Write the solution design'), personId: person('Yousef'), confidence: 'sure' })).rejects.toSatisfy(
      (e) => code(e) === 'FORBIDDEN',
    );
    const result = await api('hana').commitments.checkIn.mutate({ projectId: P, taskId: envs, personId: person('Tariq'), confidence: 'likely', percent: 70 });
    expect(result.taskVersion).toBeGreaterThan(1);
    expect((await checkinsOn('layla', envs))[0]).toMatchObject({ confidence: 'likely', percent: 70, recordedBy: 'Hana Aziz' });
    expect((await api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.id === envs)).toMatchObject({ percentComplete: 70, status: 'in_progress' });
    // The commitment itself says it was told to Hana, so it is never read as Tariq's own tap.
    const told = (await api('layla').commitments.list.query({ projectId: P })).commitments.find((c) => c.taskId === envs)!;
    expect(told.owners[0]).toMatchObject({ personId: person('Tariq'), confidence: 'likely', recordedBy: 'Hana Aziz' });
  });

  it('a client representative checks in on what their party owes, says what would help, and the project manager reads it beside the check-in', async () => {
    const help = 'Two reviewers are away until next week.';
    await api('salma').commitments.checkIn.mutate({ projectId: P, taskId: task('Client review'), personId: person('Salma'), confidence: 'at_risk', note: help });
    const party = await api('salma').commitments.party.query({ projectId: P });
    // The thank-you names the project manager, who reads the check-in.
    expect(party.managerName).toBe('Layla Haddad');
    const review = await theirs('salma', 'Client review of the design');
    expect(review.owners[0]).toMatchObject({ confidence: 'at_risk', checkedOn: TODAY, note: help });
    const pm = (await api('layla').commitments.list.query({ projectId: P })).commitments.find((c) => c.taskId === task('Client review'))!;
    expect(pm.owners[0]).toMatchObject({ personId: person('Salma'), confidence: 'at_risk', raisedOn: TODAY, note: help, recordedBy: null });
    // Another party never reads it.
    const vendor = await api('rami').commitments.party.query({ projectId: P });
    expect(JSON.stringify(vendor)).not.toContain(help);
  });
});

describe('who a task is owed to', () => {
  it('the managers set it; only a party outside the team, only on a task that is not a summary', async () => {
    const booking = task('Build appointment booking');
    const plan = await api('layla').plan.get.query({ projectId: P });
    const t = plan.tasks.find((x) => x.id === booking)!;
    expect(plan.parties.map((p) => p.kind)).toContain('client');
    await expect(api('yousef').plan.updateTask.mutate({ taskId: booking, version: t.version, owedToPartyId: clientParty })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('layla').plan.updateTask.mutate({ taskId: booking, version: t.version, owedToPartyId: internalParty })).rejects.toSatisfy((e) => message(e) === 'invalid');
    const summary = plan.tasks.find((x) => x.summary)!;
    await expect(api('layla').plan.updateTask.mutate({ taskId: summary.id, version: summary.version, owedToPartyId: clientParty })).rejects.toSatisfy((e) => message(e) === 'summaryRollsUp');
    await api('layla').plan.updateTask.mutate({ taskId: booking, version: t.version, owedToPartyId: clientParty });
    expect((await api('layla').plan.get.query({ projectId: P })).tasks.find((x) => x.id === booking)!.owedToPartyId).toBe(clientParty);
    expect((await api('layla').tasks.activity.query({ taskId: booking })).items.filter((i) => i.kind === 'change').at(-1)).toMatchObject({ changes: ['owedTo'] });
    const after = (await api('layla').plan.get.query({ projectId: P })).tasks.find((x) => x.id === booking)!;
    await api('layla').plan.updateTask.mutate({ taskId: booking, version: after.version, owedToPartyId: null });
  });
});

describe('meeting briefs', () => {
  let briefId = '';

  it('are for the manager and co-manager only', async () => {
    await expect(api('yousef').briefs.list.query({ projectId: P })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('omar').briefs.create.mutate({ projectId: P, with: 'sponsor', meetsOn: '2027-03-12', language: 'en' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('layla').briefs.create.mutate({ projectId: P, with: 'client', meetsOn: '2027-03-12', language: 'en' })).rejects.toSatisfy((e) => message(e) === 'invalid');
    await expect(api('layla').briefs.create.mutate({ projectId: P, with: 'vendor', partyId: clientParty, meetsOn: '2027-03-12', language: 'en' })).rejects.toSatisfy((e) => message(e) === 'invalid');
  });

  it('composes the brief from current data and Deputy chooses the one difficult topic', async () => {
    const created = await api('layla').briefs.create.mutate({ projectId: P, with: 'client', partyId: clientParty, meetsOn: '2027-03-12', language: 'en' });
    expect(created.deputy).toBe(true);
    briefId = created.id;
    expect((await api('layla').briefs.get.query({ briefId })).topic).toEqual({ by: 'deputy', state: 'working' });
    // The list says what Deputy is doing for each brief, for the Deputy panel.
    expect((await api('layla').briefs.list.query({ projectId: P })).find((b) => b.id === briefId)?.topic).toBe('working');
    await built.worker.drain();
    expect((await api('layla').briefs.list.query({ projectId: P })).find((b) => b.id === briefId)?.topic).toBe('chosen');
    const brief = await api('hana').briefs.get.query({ briefId });
    expect(brief).toMatchObject({ with: 'client', who: ['Qamar Health Cluster'], meetsOn: '2027-03-12', today: TODAY });
    const names = (section: keyof typeof brief.sections) => brief.sections[section].map((i) => (i.source === 'commitment' ? i.name : i.ref));
    // They wait for the design work; Layla owes them the design acceptance; they owe the review and the test data.
    expect(names('waiting')).toEqual(expect.arrayContaining(['Write the solution design document', 'UX design and clickable prototype']));
    expect(names('owe')).toContain('Solution design accepted');
    expect(names('theyOwe')).toEqual(['Client review of the design', 'Anonymised test data from the client']);
    const review = brief.sections.theyOwe[0]!;
    expect(brief.topic).toEqual({ by: 'deputy', state: 'chosen', ref: review.ref, why: TOPIC_WHY, opening: TOPIC_OPENING, outOfDate: false, handWritten: false });
    expect(brief.canChoose).toBe(true);
    // What lies on the table is what the brief for a call says of the same two sides: no colleague, no lateness, nothing said by an owner.
    const { weOwe, theyOwe } = await api('layla').briefs.forCall.query({ projectId: P });
    const own = (owed: typeof weOwe) => owed.map((o) => ({ ...o, owners: [] }));
    expect(brief.sheet).toEqual({ weOwe: own(weOwe), theyOwe: own(theyOwe), asks: { ours: [], theirs: [] }, until: null });
    expect(brief.sheet.weOwe.map((o) => o.name)).toContain('Solution design accepted');
    expect(brief.sheet.theyOwe.map((o) => o.name)).not.toContain('Client review of the design');
    for (const words of ['Yousef', 'Dana', 'Salma', 'overdue', 'confidence', 'percent']) expect(JSON.stringify(brief.sheet)).not.toContain(words);
  });

  it('says when the brief changed after Deputy chose, and Deputy chooses again', async () => {
    const t = (await api('layla').plan.get.query({ projectId: P })).tasks.find((x) => x.id === task('Anonymised test data'))!;
    await api('layla').plan.updateTask.mutate({ taskId: t.id, version: t.version, deadline: '2027-05-01' });
    const changed = await api('layla').briefs.get.query({ briefId });
    expect(changed.topic).toMatchObject({ by: 'deputy', state: 'chosen', outOfDate: true });
    await api('layla').briefs.chooseTopic.mutate({ briefId, version: changed.version, language: 'ar' });
    await built.worker.drain();
    expect((await api('layla').briefs.get.query({ briefId })).topic).toMatchObject({ by: 'deputy', state: 'chosen', outOfDate: false });
    const language = (await owner.query('select topic_language from meeting_brief where id = $1', [briefId])).rows[0].topic_language;
    expect(language).toBe('ar');
  });

  it('keeps Deputy’s topic on the item it chose, by what it is, and on no item once it has left the brief', async () => {
    const review = task('Client review');
    const refOf = (b: { sections: { theyOwe: { ref: string; source: string; name?: string }[] } }) =>
      b.sections.theyOwe.find((i) => i.source === 'commitment' && i.name === 'Client review of the design')?.ref ?? null;
    const before = await api('layla').briefs.get.query({ briefId });
    expect(before.topic).toMatchObject({ by: 'deputy', state: 'chosen', ref: refOf(before) });
    const stored = (await owner.query('select topic from meeting_brief where id = $1', [briefId])).rows[0].topic;
    expect(stored.item).toEqual({ section: 'theyOwe', source: 'commitment', taskId: review });

    // The review is finished: it leaves the brief, and the item now first in its section is not Deputy's.
    const t = (await api('layla').plan.get.query({ projectId: P })).tasks.find((x) => x.id === review)!;
    const { version } = await api('layla').tasks.updateProgress.mutate({ taskId: review, version: t.version, status: 'done' });
    try {
      const after = await api('layla').briefs.get.query({ briefId });
      expect(refOf(after)).toBeNull();
      expect(after.sections.theyOwe[0]?.ref).toBe(before.topic && 'ref' in before.topic ? before.topic.ref : undefined);
      expect(after.topic).toMatchObject({ by: 'deputy', state: 'chosen', ref: null, outOfDate: true });
    } finally {
      await api('layla').tasks.updateProgress.mutate({ taskId: review, version, status: 'not_started' });
    }
    const back = await api('layla').briefs.get.query({ briefId });
    expect(back.topic).toMatchObject({ ref: refOf(back), outOfDate: false });
  });

  it('without Deputy, the topic is chosen by rule and the page can say so', async () => {
    deputyOff();
    const { id, deputy } = await api('hana').briefs.create.mutate({ projectId: P, with: 'team', meetsOn: '2027-03-11', language: 'en' });
    expect(deputy).toBe(false);
    const brief = await api('layla').briefs.get.query({ briefId: id });
    expect(brief.who).toEqual([]);
    // The team's own meeting names whose each piece is; two weeks of its work are on the table.
    expect(brief.sheet.until).toBe('2027-03-24');
    expect(brief.sheet.theyOwe.find((o) => o.name === 'Write the solution design document')?.owners).toEqual(['Yousef Karim']);
    expect(brief.sheet.theyOwe.every((o) => o.on !== null && o.on <= '2027-03-24')).toBe(true);
    expect(brief.topic).toMatchObject({ by: 'rule', deputyFailed: false });
    expect(brief.canChoose).toBe(false);
    await expect(api('layla').briefs.chooseTopic.mutate({ briefId: id, version: brief.version, language: 'en' })).rejects.toSatisfy((e) => message(e) === 'deputyOff');
    deputyOn();
    // The coming meetings first, the soonest first. A topic chosen by rule is not Deputy's work.
    expect((await api('layla').briefs.list.query({ projectId: P })).map((b) => [b.meetsOn, b.topic])).toEqual([
      ['2027-03-11', null],
      ['2027-03-12', 'chosen'],
    ]);
    await api('hana').briefs.delete.mutate({ briefId: id });
    expect((await api('layla').briefs.list.query({ projectId: P })).map((b) => b.id)).toEqual([briefId]);
  });

  it('for the sponsor: what is owed to the sponsor’s own party, with the sponsors by name for the app to word', async () => {
    deputyOff();
    // A sponsor party with nobody of its own on the project, which a task is owed to.
    const sponsorParty = (await owner.query(`insert into party (id, org_id, project_id, name, kind) values (gen_random_uuid(), $1, $2, 'Steering board', 'sponsor') returning id`, [DEMO.org, P]))
      .rows[0].id as string;
    const booking = task('Build appointment booking');
    const owed = async (partyId: string | null) => {
      const t = (await api('layla').plan.get.query({ projectId: P })).tasks.find((x) => x.id === booking)!;
      await api('layla').plan.updateTask.mutate({ taskId: booking, version: t.version, owedToPartyId: partyId });
    };
    await owed(sponsorParty);
    const { id } = await api('layla').briefs.create.mutate({ projectId: P, with: 'sponsor', meetsOn: '2027-03-13', language: 'en' });
    try {
      const brief = await api('layla').briefs.get.query({ briefId: id });
      expect(brief.sections.waiting.map((i) => i.source === 'commitment' && i.taskId)).toContain(booking);
      // On the table it stands with what is owed to the client, which the sponsor answers for, and names nobody.
      expect(brief.sheet.weOwe.map((o) => o.name)).toEqual(expect.arrayContaining(['Build appointment booking', 'Go-live']));
      expect([...brief.sheet.weOwe, ...brief.sheet.theyOwe].flatMap((o) => o.owners)).toEqual([]);
      // Names only: the app joins them and words "the sponsor" in the reader's language.
      expect(brief.who).toEqual(['Omar Saleh']);
      await owner.query(`update project_member set role = 'team' where project_id = $1 and person_id = $2`, [P, DEMO.people.omar]);
      try {
        expect((await api('layla').briefs.get.query({ briefId: id })).who).toEqual([]);
      } finally {
        await owner.query(`update project_member set role = 'sponsor' where project_id = $1 and person_id = $2`, [P, DEMO.people.omar]);
      }
    } finally {
      await api('layla').briefs.delete.mutate({ briefId: id });
      await owed(null);
      await owner.query('delete from party where id = $1', [sponsorParty]);
      deputyOn();
    }
  });

  it('records only usage and outcome: the topic’s words are not in the audit log', async () => {
    const audit = (await owner.query(`select action, details::text from audit_event where subject_id = $1`, [briefId])).rows;
    expect(audit.map((a) => a.action)).toEqual(expect.arrayContaining(['meeting_brief.prepare', 'meeting_brief.topic']));
    expect(audit.some((a) => a.details.includes('design review'))).toBe(false);
  });
});

describe('people prompts', () => {
  it('are made and read by the project manager alone', async () => {
    for (const who of ['hana', 'yousef', 'omar', 'salma', 'faris'] as const) {
      await expect(api(who).people.refresh.mutate({ projectId: P })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
      await expect(api(who).people.prompts.query({ projectId: P })).resolves.toEqual({ visible: false, prompts: [] });
    }
  });

  it('hold the facts that raised them, never a score, once per signal', async () => {
    const { created } = await api('layla').people.refresh.mutate({ projectId: P });
    expect(created).toBeGreaterThanOrEqual(4);
    await expect(api('layla').people.refresh.mutate({ projectId: P })).resolves.toEqual({ created: 0 });
    const { prompts } = await api('layla').people.prompts.query({ projectId: P });
    const byPerson = (name: string) => prompts.filter((p) => p.personId === person(name)).map((p) => p.kind);
    expect(byPerson('Tariq')).toContain('overloaded');
    // Salma checked in today, lowering their confidence: no longer quiet, but worth a conversation.
    expect(prompts.find((p) => p.personId === person('Salma'))!.facts).toMatchObject({ kind: 'conversation', reason: 'lowered', previous: 'sure', checkedOn: TODAY });
    expect(byPerson('Dana')).toEqual(['conversation']);
    const tariq = prompts.find((p) => p.personId === person('Tariq') && p.kind === 'overloaded')!;
    // Their environments are 70% done and three weeks past their date, and a link holds the rest until 11 March. The three days they
    // still need count on 11, 14 and 15 March, over what the plan gives Tariq in those weeks, which waits for earlier work.
    expect((await api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.id === task('Set up development'))).toMatchObject({ percentComplete: 70, finish: '2027-02-21', left: { start: '2027-03-11', finish: '2027-03-15' } });
    expect(tariq.facts.kind === 'overloaded' && tariq.facts.weeks.slice(0, 2)).toEqual([
      { start: '2027-03-07', assignedDays: 6, capacityDays: 5, waitingDays: 5 },
      { start: '2027-03-14', assignedDays: 11, capacityDays: 5, waitingDays: 9 },
    ]);
    expect(JSON.stringify(prompts)).not.toMatch(/score|percent/i);
  });

  it('show the facts as they are now, while the stored ones stay as the record of what raised them', async () => {
    const tariq = () => api('layla').people.prompts.query({ projectId: P }).then((r) => r.prompts.find((p) => p.personId === person('Tariq') && p.kind === 'overloaded')!);
    const now = await tariq();
    // The plan has changed since the prompt was raised: the record says twelve days that week.
    await owner.query(`update people_prompt set facts = jsonb_set(facts, '{weeks,0,assignedDays}', '12') where id = $1`, [now.id]);
    const shown = await tariq();
    expect(shown.id).toBe(now.id);
    expect(shown.facts).toEqual(now.facts);
    expect(shown.facts.kind === 'overloaded' && shown.facts.weeks[0]!.assignedDays).toBe(6);
    expect((await owner.query('select facts from people_prompt where id = $1', [now.id])).rows[0].facts.weeks[0].assignedDays).toBe(12);
  });

  it('"Not now" puts a prompt away, and the same signal does not return; nobody else can answer it', async () => {
    const { prompts } = await api('layla').people.prompts.query({ projectId: P });
    const dana = prompts.find((p) => p.personId === person('Dana'))!;
    await expect(api('hana').people.answer.mutate({ promptId: dana.id, answer: 'talked' })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await api('layla').people.answer.mutate({ promptId: dana.id, answer: 'not_now' });
    await expect(api('layla').people.refresh.mutate({ projectId: P })).resolves.toEqual({ created: 0 });
    expect((await api('layla').people.prompts.query({ projectId: P })).prompts.some((p) => p.id === dana.id)).toBe(false);
  });
});

// Last, so the check-in it records does not change what the people prompts above are raised from.
describe('when overdue work will land', () => {
  it('the owner of overdue work says when it will land: a date of their own, today or later, kept apart from the plan', async () => {
    const review = task('Client review');
    const salma = person('Salma');
    const planBefore = (await api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.id === review)!;
    await expect(api('salma').commitments.expectLanding.mutate({ projectId: P, taskId: review, personId: salma, expectedOn: '2027-03-09' })).rejects.toSatisfy(
      (e) => message(e) === 'expectedInPast',
    );
    // Only the owner says it, as for a check-in.
    for (const who of ['yousef', 'omar'] as const) {
      await expect(api(who).commitments.expectLanding.mutate({ projectId: P, taskId: review, personId: salma, expectedOn: '2027-03-24' })).rejects.toSatisfy(
        (e) => code(e) === 'FORBIDDEN',
      );
    }
    await api('salma').commitments.expectLanding.mutate({ projectId: P, taskId: review, personId: salma, expectedOn: '2027-03-24', note: 'Two reviewers are back on the 15th.' });
    const hers = await theirs('salma', 'Client review of the design');
    expect(hers.owners[0]).toMatchObject({ confidence: 'will_miss', checkedOn: TODAY, expectedOn: '2027-03-24', stale: false });
    const ours = (await api('layla').commitments.list.query({ projectId: P })).commitments.find((c) => c.taskId === review)!;
    expect(ours).toMatchObject({ expectedOn: '2027-03-24', stale: false });
    expect((await checkinsOn('layla', review))[0]).toMatchObject({ confidence: 'will_miss', expectedOn: '2027-03-24' });
    // The plan keeps its own dates until the project manager chooses to use the owner's.
    const planAfter = (await api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.id === review)!;
    expect([planAfter.start, planAfter.finish, planAfter.duration]).toEqual([planBefore.start, planBefore.finish, planBefore.duration]);
  });
});

describe('an answer taken back', () => {
  it('is as if it had not been given: the day, the share of the work and the question it answered are as they were', async () => {
    const doc = task('Write the solution design');
    const yousef = person('Yousef');
    await api('layla').notHeard.askForDate.mutate({ projectId: P, taskIds: [doc] });
    const read = async () => {
      const row = (await api('layla').commitments.list.query({ projectId: P })).commitments.find((c) => c.taskId === doc)!;
      const asks = await api('yousef').notHeard.mine.query({ projectId: P });
      return { owners: row.owners, percent: row.percentComplete, expectedOn: row.expectedOn, asked: asks.some((a) => a.taskId === doc) };
    };
    const before = await read();
    expect(before.asked).toBe(true);
    const { checkinId } = await api('yousef').commitments.expectLanding.mutate({ projectId: P, taskId: doc, personId: yousef, expectedOn: '2027-03-17', percent: 90 });
    expect(await read()).toMatchObject({ percent: 90, expectedOn: '2027-03-17', asked: false });
    // Only its author takes it back, not even the project manager.
    for (const who of ['layla', 'omar'] as const) {
      await expect(api(who).commitments.takeBack.mutate({ projectId: P, checkinId })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND');
    }
    await api('yousef').commitments.takeBack.mutate({ projectId: P, checkinId });
    expect(await read()).toEqual(before);
    await expect(api('yousef').commitments.takeBack.mutate({ projectId: P, checkinId })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
  });
});

describe('a day given to whoever waits for the work', () => {
  const DAY = '2027-03-17';
  const told = async (who: Who) => (await api(who).commitments.list.query({ projectId: P })).told;

  it('is read by those the panel named who wait for it and work on our side, and taken back with the answer', async () => {
    const accepted = task('Solution design accepted');
    const layla = person('Layla');
    // Tariq has no account, Salma is the client's, Omar is the sponsor, and Hana waits for something else.
    const tell = ['Yousef', 'Tariq', 'Salma', 'Omar', 'Hana'].map(person);
    const { checkinId } = await api('layla').commitments.expectLanding.mutate({ projectId: P, taskId: accepted, personId: layla, expectedOn: DAY, note: 'Only for the managers.', tell });
    expect(await told('yousef')).toEqual([{ taskId: accepted, expectedOn: DAY }]);
    for (const who of ['hana', 'omar', 'layla'] as const) expect([who, await told(who)]).toEqual([who, []]);
    expect(JSON.stringify(await api('salma').commitments.party.query({ projectId: P }))).not.toContain(DAY);
    await api('layla').commitments.takeBack.mutate({ projectId: P, checkinId });
    expect(await told('yousef')).toEqual([]);
  });

  it('is told to nobody where the panel named nobody, and names nobody else than who waits', async () => {
    const accepted = task('Solution design accepted');
    const give = async (tell?: string[]) => {
      const { checkinId } = await api('layla').commitments.expectLanding.mutate({ projectId: P, taskId: accepted, personId: person('Layla'), expectedOn: DAY, ...(tell ? { tell } : {}) });
      const read = await told('yousef');
      await api('layla').commitments.takeBack.mutate({ projectId: P, checkinId });
      return read;
    };
    expect(await give()).toEqual([]);
    expect(await give([person('Hana')])).toEqual([]);
  });

  it('says who can be told here: whoever has an account on our side, and never the sponsor', async () => {
    const people = async (who: Who) => (await api(who).commitments.list.query({ projectId: P })).people.filter((p) => p.told).map((p) => p.name).sort();
    for (const who of ['layla', 'yousef', 'omar'] as const) expect(await people(who)).toEqual(['Hana Aziz', 'Layla Haddad', 'Yousef Karim']);
    // Whoever runs the project reads every day that is given, and the panel names them too.
    for (const who of ['layla', 'yousef'] as const) expect((await api(who).commitments.list.query({ projectId: P })).managers).toEqual([person('Layla'), person('Hana')]);
  });
});

describe('an answer given without a connection, which comes once the device has one again', () => {
  const HOUR = 3_600_000;
  const on = (name: string) => ({ projectId: P, taskId: task(name) });
  /** What is recorded of a piece for one person, oldest first, with the day each was given. */
  const recorded = async (name: string, who: string) =>
    (await owner.query('select confidence, note, checked_on::text as day, expected_on::text as lands from commitment_checkin where task_id = $1 and person_id = $2 order by created_at', [task(name), person(who)])).rows as {
      confidence: string;
      note: string | null;
      day: string;
      lands: string | null;
    }[];
  const refusedAs = (why: string) => (e: unknown) => message(e) === why;

  it('is recorded once, however often the device sends it for want of an answer, also twice at the same moment', async () => {
    const [piece, yousef] = [on('Hypercare support'), person('Yousef')];
    const before = (await recorded('Hypercare support', 'Yousef')).length;
    const answer = { ...piece, personId: yousef, confidence: 'at_risk' as const, note: 'The test server is full.', waited: { by: DEMO.users.yousef.id, ms: HOUR, percent: 0 } };
    const both = await Promise.all([api('yousef').commitments.checkIn.mutate(answer), api('yousef').commitments.checkIn.mutate(answer)]);
    const third = await api('yousef').commitments.checkIn.mutate({ ...answer, waited: { ...answer.waited, ms: HOUR + 5000 } });
    expect(new Set([...both, third].map((said) => said.checkinId)).size).toBe(1);
    expect(await recorded('Hypercare support', 'Yousef')).toHaveLength(before + 1);
    // The day it lands is another answer to the same question, and is sent the same way.
    const lands = { ...piece, personId: yousef, expectedOn: '2027-12-01', waited: { by: DEMO.users.yousef.id, ms: 0, percent: 0, seen: [third.checkinId] } };
    const first = await api('yousef').commitments.expectLanding.mutate(lands);
    expect(await api('yousef').commitments.expectLanding.mutate({ ...lands, waited: { ...lands.waited, ms: 2000 } })).toEqual(first);
    expect((await recorded('Hypercare support', 'Yousef')).slice(before + 1)).toMatchObject([{ confidence: 'will_miss', lands: '2027-12-01' }]);
    // One by which the work isn't late says that it keeps its date, and is known again just the same.
    const kept = { ...lands, expectedOn: '2027-09-01', waited: { ...lands.waited, seen: [third.checkinId, first.checkinId] } };
    const second = await api('yousef').commitments.expectLanding.mutate(kept);
    expect(await api('yousef').commitments.expectLanding.mutate({ ...kept, waited: { ...kept.waited, ms: 2000 } })).toEqual(second);
    expect((await recorded('Hypercare support', 'Yousef')).slice(before + 2)).toMatchObject([{ confidence: 'likely', lands: '2027-09-01' }]);
  });

  it('never goes over something newer: another answer, work that is done, or a share somebody has changed', async () => {
    const [piece, yousef] = [on('Hypercare support'), person('Yousef')];
    const waited = { by: DEMO.users.yousef.id, ms: HOUR, percent: 0 };
    const before = await recorded('Hypercare support', 'Yousef');
    // The last answer was recorded a moment ago, and this one is an hour old.
    await expect(api('yousef').commitments.checkIn.mutate({ ...piece, personId: yousef, confidence: 'sure', waited })).rejects.toSatisfy(refusedAs('answeredSince'));
    expect(await recorded('Hypercare support', 'Yousef')).toEqual(before);

    const envs = { ...on('Set up development'), personId: person('Tariq') };
    const { percentComplete, version } = (await api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.id === envs.taskId)!;
    const told = { ...envs, confidence: 'likely' as const, percent: 90, waited: { by: DEMO.users.layla.id, ms: 0, percent: percentComplete } };
    await expect(api('layla').commitments.checkIn.mutate({ ...told, waited: { ...told.waited, percent: percentComplete + 1 } })).rejects.toSatisfy(refusedAs('answeredSince'));
    await api('layla').tasks.updateProgress.mutate({ taskId: envs.taskId, version, status: 'done' });
    await expect(api('layla').commitments.checkIn.mutate({ ...told, percent: null })).rejects.toSatisfy(refusedAs('answeredSince'));
  });

  it('is its author’s alone: whoever signed in on the device since doesn’t send it as their own', async () => {
    const envs = { ...on('Set up development'), personId: person('Tariq') };
    // Hana may write down what Tariq said, and this was written down by Layla.
    await expect(api('hana').commitments.checkIn.mutate({ ...envs, confidence: 'sure', waited: { by: DEMO.users.layla.id, ms: HOUR, percent: 0 } })).rejects.toSatisfy(refusedAs('otherAccount'));
  });

  it('is refused with the reason where the day it names has passed by now', async () => {
    const waited = { by: DEMO.users.yousef.id, ms: 0, percent: 0 };
    await owner.query('delete from commitment_checkin where task_id = $1', [task('Release for user acceptance testing')]);
    await expect(api('yousef').commitments.expectLanding.mutate({ ...on('Release for user acceptance testing'), personId: person('Yousef'), expectedOn: '2027-03-09', waited })).rejects.toSatisfy(refusedAs('expectedInPast'));
  });

  it('is refused in words where it is more than 30 days old, however large the number', async () => {
    const answer = { ...on('Release for user acceptance testing'), personId: person('Yousef'), confidence: 'sure' as const };
    const before = await recorded('Release for user acceptance testing', 'Yousef');
    for (const ms of [30 * 24 * HOUR + 1, Number.MAX_SAFE_INTEGER]) {
      await expect(api('yousef').commitments.checkIn.mutate({ ...answer, waited: { by: DEMO.users.yousef.id, ms, percent: 0 } })).rejects.toSatisfy(refusedAs('answerTooOld'));
    }
    expect(await recorded('Release for user acceptance testing', 'Yousef')).toEqual(before);
  });

  it('gives way only to what was given after it, whatever order the two came in', async () => {
    const answer = { ...on('Release for user acceptance testing'), personId: person('Yousef') };
    await owner.query("update plan_task set created_at = now() - interval '1 day' where id = $1", [answer.taskId]);
    const waited = (ms: number) => ({ by: DEMO.users.yousef.id, ms, percent: 0 });
    await owner.query('delete from commitment_checkin where task_id = $1', [answer.taskId]);
    // Two devices: the first one to have a connection again held the older answer.
    const old = { ...answer, confidence: 'at_risk' as const, waited: waited(3 * HOUR) };
    const first = await api('yousef').commitments.checkIn.mutate(old);
    await api('yousef').commitments.checkIn.mutate({ ...answer, confidence: 'likely', waited: waited(HOUR) });
    await expect(api('yousef').commitments.checkIn.mutate({ ...answer, confidence: 'sure', waited: waited(2 * HOUR) })).rejects.toSatisfy(refusedAs('answeredSince'));
    // One whose own word was lost on the way back is known again, also under a newer one.
    expect((await api('yousef').commitments.checkIn.mutate(old)).checkinId).toBe(first.checkinId);
    expect((await recorded('Release for user acceptance testing', 'Yousef')).map((c) => c.confidence)).toEqual(['at_risk', 'likely']);
  });

  it('gives way to an answer the person hadn’t seen, however long its own way here took, and to none that they had', async () => {
    const answer = { ...on('Release for user acceptance testing'), personId: person('Yousef') };
    await owner.query('delete from commitment_checkin where task_id = $1', [answer.taskId]);
    // The way takes a moment that no device can count: this one says that it was given just now, and was given before the other.
    const waited = { by: DEMO.users.yousef.id, ms: 0, percent: 0 };
    const other = await api('yousef').commitments.checkIn.mutate({ ...answer, confidence: 'sure' });
    const late = { ...answer, confidence: 'at_risk' as const, waited };
    await expect(api('yousef').commitments.checkIn.mutate(late)).rejects.toSatisfy(refusedAs('answeredSince'));
    const said = async () => (await recorded('Release for user acceptance testing', 'Yousef')).map((c) => c.confidence);
    expect(await said()).toEqual(['sure']);
    // Whoever had the other before them has changed their mind.
    await api('yousef').commitments.checkIn.mutate({ ...late, waited: { ...waited, seen: [other.checkinId] } });
    expect(await said()).toEqual(['sure', 'at_risk']);
    // One that was recorded a while before is older, seen or not.
    await owner.query("update commitment_checkin set created_at = created_at - interval '5 minutes', given_at = given_at - interval '5 minutes' where task_id = $1", [answer.taskId]);
    await api('yousef').commitments.checkIn.mutate({ ...answer, confidence: 'likely', waited });
    expect(await said()).toEqual(['sure', 'at_risk', 'likely']);
  });

  it('is another one where the person says the same again, and not the first one sent twice', async () => {
    const answer = { ...on('Release for user acceptance testing'), personId: person('Yousef'), confidence: 'at_risk' as const };
    await owner.query('delete from commitment_checkin where task_id = $1', [answer.taskId]);
    const waited = { by: DEMO.users.yousef.id, ms: 0, percent: 0 };
    const first = await api('yousef').commitments.checkIn.mutate({ ...answer, waited });
    const again = { ...answer, waited: { ...waited, seen: [first.checkinId] } };
    // Meanwhile something else was said: it can't be passed off as recorded.
    await api('yousef').commitments.checkIn.mutate({ ...answer, confidence: 'sure' });
    await expect(api('yousef').commitments.checkIn.mutate(again)).rejects.toSatisfy(refusedAs('answeredSince'));
    expect((await recorded('Release for user acceptance testing', 'Yousef')).map((c) => c.confidence)).toEqual(['at_risk', 'sure']);
  });

  describe('on the project’s own calendar', () => {
    const piece = 'Release for user acceptance testing';
    const day = (at: number, zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
    let running: ReturnType<typeof createApp>;
    let zone: string;
    const giveAgo = (ms: number) =>
      clientFor(running.app, cookies.yousef).commitments.checkIn.mutate({ ...on(piece), personId: person('Yousef'), confidence: 'sure', waited: { by: DEMO.users.yousef.id, ms, percent: 0 } });
    const madeAgo = (days: number) => owner.query('update plan_task set created_at = now() - make_interval(days => $2) where id = $1', [task(piece), days]);
    beforeAll(async () => {
      running = createApp(loadEnv({ ...baseEnv }), pools, { ai: () => ai });
      zone = ((await owner.query('select time_zone from project where id = $1', [P])).rows[0] as { time_zone: string }).time_zone;
    });
    afterAll(() => running.pdf.stop());
    beforeEach(() => owner.query('delete from commitment_checkin where task_id = $1', [task(piece)]));

    it('is recorded for the day it was given, and the history says when it came', async () => {
      await madeAgo(20);
      const now = Date.now();
      await giveAgo(50 * HOUR);
      expect((await recorded(piece, 'Yousef')).map((c) => c.day)).toEqual([day(now - 50 * HOUR, zone)]);
      const said = (await clientFor(running.app, cookies.yousef).tasks.activity.query({ taskId: task(piece) })).items.filter((i) => i.kind === 'checkin');
      expect(said).toMatchObject([{ checkedOn: day(now - 50 * HOUR, zone), recordedOn: day(now, zone) }]);
      // One that is given with a connection says nothing of the kind.
      await clientFor(running.app, cookies.yousef).commitments.checkIn.mutate({ ...on(piece), personId: person('Yousef'), confidence: 'likely' });
      expect((await clientFor(running.app, cookies.yousef).tasks.activity.query({ taskId: task(piece) })).items.findLast((i) => i.kind === 'checkin')).toMatchObject({ confidence: 'likely', recordedOn: null });
    });

    it('is never dated before the task was made', async () => {
      await madeAgo(3);
      const now = Date.now();
      await giveAgo(10 * 24 * HOUR);
      expect((await recorded(piece, 'Yousef')).map((c) => c.day)).toEqual([day(now - 3 * 24 * HOUR, zone)]);
    });

    it('is never dated before the answer it follows', async () => {
      await madeAgo(20);
      const now = Date.now();
      // Said six days ago, and dated a day later by the project's calendar as it was then.
      await giveAgo(6 * 24 * HOUR);
      await owner.query('update commitment_checkin set checked_on = $2 where task_id = $1', [task(piece), day(now - 4 * 24 * HOUR, zone)]);
      await giveAgo(5 * 24 * HOUR);
      expect((await recorded(piece, 'Yousef')).map((c) => c.day)).toEqual([day(now - 4 * 24 * HOUR, zone), day(now - 4 * 24 * HOUR, zone)]);
    });
  });
});
