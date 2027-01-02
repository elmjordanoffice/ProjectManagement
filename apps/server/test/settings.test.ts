/**
 * Project settings and account settings (UX-59, migration 0018): the project's details are the
 * project manager's alone, enforced by the database; the working days stay with the manager and
 * co-manager; Deputy's authority is read, never set; a person changes the name on their own account.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { OTHER, prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, code, message, signIn } from './helpers';

type Who = 'layla' | 'hana' | 'yousef' | 'omar' | 'salma' | 'faris' | 'other';

let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
const cookies = {} as Record<Who, string>;
const P = DEMO.project;

const api = (who: Who) => clientFor(built.app, cookies[who], who === 'other' ? OTHER.org : DEMO.org);
const details = (who: Who) => api(who).projects.get.query({ projectId: P });

async function refusal(promise: Promise<unknown>): Promise<{ code: string | undefined; message: string | undefined }> {
  try {
    await promise;
  } catch (e) {
    return { code: code(e), message: message(e) };
  }
  throw new Error('expected a refusal');
}

/** The demo project's details as seeded, for a change to start from. */
const SEEDED = { name: 'Qamar patient portal', client: 'Qamar Health Cluster', startsOn: '2027-01-10', finishesOn: '2027-08-31', approach: 'hybrid' } as const;

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' }), pools);
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  for (const who of ['layla', 'hana', 'yousef', 'omar', 'salma', 'faris'] as const) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  cookies.other = await signIn(built.app, OTHER.pm.email);
}, 60_000);

afterAll(async () => {
  await built?.events.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('the project’s details', () => {
  it('everyone on the project reads them; only the project manager may change them, and Deputy suggests only', async () => {
    const pm = await details('layla');
    expect(pm).toMatchObject({ name: SEEDED.name, clientName: SEEDED.client, startsOn: SEEDED.startsOn, finishesOn: SEEDED.finishesOn, approach: 'hybrid', deputyAuthority: 'suggest' });
    expect(pm.can).toMatchObject({ editDetails: true, manage: true });
    expect((await details('hana')).can).toMatchObject({ editDetails: false, manage: true });
    for (const who of ['yousef', 'omar', 'salma', 'faris'] as const) expect((await details(who)).can).toMatchObject({ editDetails: false, manage: false });
  });

  it('the project manager renames the project and its client, moves its dates and changes its approach, as one change that every open page hears about', async () => {
    const before = await details('layla');
    const heard: string[] = [];
    const hears = { projects: new Map([[P, 'all' as const]]), channels: new Set<string>(), member: false, leads: false };
    const stop = await built.events.open({ orgId: DEMO.org, viewer: { userId: 'watcher', name: 'Watcher' }, at: null, hears, read: () => Promise.resolve(hears), tell: (event) => void heard.push(event) });
    try {
      const result = await api('layla').projects.updateDetails.mutate({
        projectId: P, version: before.version, name: '  Qamar patient portal, phase 1  ', client: 'Qamar Health', startsOn: '2027-01-17', finishesOn: '2027-09-07', approach: 'predictive',
      });
      expect(result.version).toBe(before.version + 1);
      await expect.poll(() => heard.includes('changed')).toBe(true);
    } finally {
      stop();
    }
    expect(await details('layla')).toMatchObject({ name: 'Qamar patient portal, phase 1', clientName: 'Qamar Health', startsOn: '2027-01-17', finishesOn: '2027-09-07', approach: 'predictive' });
    // The client's party is renamed, not replaced: its people stay on it.
    const parties = (await api('layla').projects.people.query({ projectId: P })).parties.filter((p) => p.kind === 'client');
    expect(parties.map((p) => [p.id, p.name])).toEqual([[DEMO.partyClient, 'Qamar Health']]);
    // The plan starts on the new start, and its copy of the row version is the new one, so the working days save.
    const plan = await api('layla').plan.get.query({ projectId: P });
    expect(plan.projectStart).toBe('2027-01-17');
    expect(plan.calendar.version).toBe(before.version + 1);
    const audit = await owner.query("select actor_user_id, details from audit_event where action = 'project.details' and subject_id = $1 order by at desc, cmin::text::bigint desc limit 1", [P]);
    expect(audit.rows[0]).toEqual({ actor_user_id: DEMO.users.layla.id, details: { changed: ['name', 'startsOn', 'finishesOn', 'approach', 'client'] } });

    // Put back as seeded, for the tests after this one.
    await api('layla').projects.updateDetails.mutate({ projectId: P, version: before.version + 1, ...SEEDED });
    expect(await details('layla')).toMatchObject({ name: SEEDED.name, clientName: SEEDED.client, startsOn: SEEDED.startsOn });
  });

  it('a save that changes nothing keeps the version and records nothing', async () => {
    const before = await details('layla');
    const count = async () => (await owner.query("select count(*)::int as n from audit_event where action = 'project.details' and subject_id = $1", [P])).rows[0].n as number;
    const audits = await count();
    expect((await api('layla').projects.updateDetails.mutate({ projectId: P, version: before.version, ...SEEDED })).version).toBe(before.version);
    expect(await count()).toBe(audits);
  });

  it('the co-manager, the team, the sponsor, the client and the organisation owner are refused, and another organisation cannot find it', async () => {
    const { version } = await details('layla');
    for (const who of ['hana', 'yousef', 'omar', 'salma', 'faris'] as const) {
      expect(await refusal(api(who).projects.updateDetails.mutate({ projectId: P, version, ...SEEDED, name: 'Renamed' }))).toEqual({ code: 'FORBIDDEN', message: 'notAllowed' });
    }
    expect((await refusal(api('other').projects.updateDetails.mutate({ projectId: P, version, ...SEEDED, name: 'Renamed' }))).code).toBe('NOT_FOUND');
    expect((await details('layla')).name).toBe(SEEDED.name);
  });

  it('the database refuses the change to anyone but the project manager, even straight from the table', async () => {
    const app = new pg.Client({ connectionString: roleUrl('app', TEST_DB) });
    await app.connect();
    try {
      await app.query('begin');
      await app.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.hana.id, DEMO.org]);
      // The co-manager may change the working days on the project's row, and nothing else on it.
      await expect(app.query('update project set name = $2 where id = $1', [P, 'Renamed'])).rejects.toThrow(/permission denied/);
      await app.query('rollback');
      await app.query('begin');
      await app.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.hana.id, DEMO.org]);
      const { version } = (await app.query('select version from project where id = $1', [P])).rows[0];
      await expect(
        app.query("select app.update_project_details($1, 'Renamed', 'Qamar Health Cluster', '2027-01-10', '2027-08-31', 'hybrid', $2)", [P, version]),
      ).rejects.toMatchObject({ code: '42501' });
      await app.query('rollback');
      // Nor may anyone rename a party directly.
      await app.query('begin');
      await app.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
      await expect(app.query("update party set name = 'Renamed' where id = $1", [DEMO.partyClient])).rejects.toThrow(/permission denied/);
      await app.query('rollback');
    } finally {
      await app.end();
    }
  });

  it('refuses a change made against an older version, a finish before the start, an empty name and an emptied client', async () => {
    const { version } = await details('layla');
    expect(await refusal(api('layla').projects.updateDetails.mutate({ projectId: P, version: version - 1, ...SEEDED, name: 'Renamed' }))).toEqual({ code: 'CONFLICT', message: 'changedElsewhere' });
    expect((await refusal(api('layla').projects.updateDetails.mutate({ projectId: P, version, ...SEEDED, finishesOn: '2027-01-01' }))).message).toBe('invalid');
    expect((await refusal(api('layla').projects.updateDetails.mutate({ projectId: P, version, ...SEEDED, name: '   ' }))).code).toBe('BAD_REQUEST');
    expect((await refusal(api('layla').projects.updateDetails.mutate({ projectId: P, version, ...SEEDED, client: '' }))).message).toBe('invalid');
    expect(await details('layla')).toMatchObject({ name: SEEDED.name, clientName: SEEDED.client, version });
  });

  it('a project with no client yet gets one when the project manager names it', async () => {
    await owner.query('update party set kind = $2 where id = $1', [DEMO.partyClient, 'partner']);
    try {
      const before = await details('layla');
      expect(before.clientName).toBeNull();
      await api('layla').projects.updateDetails.mutate({ projectId: P, version: before.version, ...SEEDED, client: null });
      expect((await details('layla')).clientName).toBeNull();
      await api('layla').projects.updateDetails.mutate({ projectId: P, version: before.version, ...SEEDED, client: 'Qamar Health' });
      expect((await details('layla')).clientName).toBe('Qamar Health');
    } finally {
      await owner.query("delete from party where project_id = $1 and kind = 'client' and id <> $2", [P, DEMO.partyClient]);
      await owner.query('update party set kind = $2 where id = $1', [DEMO.partyClient, 'client']);
    }
    expect((await details('layla')).clientName).toBe(SEEDED.client);
  });

  it('the co-manager still saves the working days', async () => {
    const plan = await api('hana').plan.get.query({ projectId: P });
    const { version } = await api('hana').plan.setCalendar.mutate({ projectId: P, version: plan.calendar.version, workingWeekdays: plan.calendar.workingWeekdays, holidays: plan.calendar.holidays });
    expect(version).toBe(plan.calendar.version + 1);
  });
});

describe('a change of the contract’s date both sides agreed to', () => {
  const agree = (version: number, change: Partial<Parameters<ReturnType<typeof clientFor>['projects']['agreeFinish']['mutate']>[0]> = {}) => ({
    projectId: P, version, finishesOn: '2027-09-30', agreedBy: { personId: DEMO.people.salma }, said: 'Agreed at the steering committee.', language: 'en' as const, ...change,
  });
  const key = async (who: Who) => (await api(who).plan.get.query({ projectId: P })).tasks.filter((t) => t.milestone).map((t) => ({ name: t.name, deadline: t.deadline, source: t.deadlineSource }));

  it('only the project manager records it, with a day that differs, after the start, and someone who is on the project', async () => {
    const { version } = await details('layla');
    for (const who of ['hana', 'yousef', 'omar', 'salma', 'faris'] as const) expect((await refusal(api(who).projects.agreeFinish.mutate(agree(version)))).code).toBe('FORBIDDEN');
    expect((await refusal(api('layla').projects.agreeFinish.mutate(agree(version - 1)))).message).toBe('changedElsewhere');
    expect((await refusal(api('layla').projects.agreeFinish.mutate(agree(version, { finishesOn: SEEDED.finishesOn })))).message).toBe('sameDate');
    expect((await refusal(api('layla').projects.agreeFinish.mutate(agree(version, { finishesOn: '2027-01-01' })))).message).toBe('finishBeforeStart');
    // A year typed wrong is refused: every page that counts from the date would fail after it.
    for (const finishesOn of ['9999-12-31', '2270-08-31', '0000-01-01', '2027-02-30']) expect((await refusal(api('layla').projects.agreeFinish.mutate(agree(version, { finishesOn })))).code).toBe('BAD_REQUEST');
    expect((await refusal(api('layla').projects.agreeFinish.mutate(agree(version, { agreedBy: { personId: P } })))).message).toBe('personNotFound');
    expect((await refusal(api('layla').projects.agreeFinish.mutate(agree(version, { said: '  ' })))).code).toBe('BAD_REQUEST');
    expect(await details('layla')).toMatchObject({ finishesOn: SEEDED.finishesOn, agreedFinish: null, version });
  });

  it('moves the project and its key milestone to the date agreed, and keeps a decision with who agreed and the contract’s own date', async () => {
    const { version } = await details('layla');
    const was = (await key('layla')).find((t) => t.deadline === SEEDED.finishesOn)!;
    const made = await api('layla').projects.agreeFinish.mutate(agree(version));
    const now = await details('layla');
    expect(now).toMatchObject({ finishesOn: '2027-09-30', version: made.version });
    expect(now.agreedFinish).toEqual({ decisionId: made.decisionId, agreedOn: '2027-03-10', contract: { on: SEEDED.finishesOn, source: was.source } });
    expect((await key('layla')).find((t) => t.name === was.name)).toEqual({ name: was.name, deadline: '2027-09-30', source: 'Agreed on 10 Mar 2027' });

    const { decision } = await api('layla').decisions.get.query({ projectId: P, id: made.decisionId });
    expect(decision).toMatchObject({ question: `The agreed date for ${was.name}`, status: 'decided', reason: 'Agreed at the steering committee.' });
    expect(decision.agreed.map((p) => p.name)).toEqual([DEMO.users.salma.name]);
    // Someone who doesn't read the decision reads the date and not what was agreed.
    expect(await details('yousef')).toMatchObject({ finishesOn: '2027-09-30', agreedFinish: null });

    // Agreed again, with someone who isn't on the project: the contract's own date is still the one kept beside it.
    const again = await api('layla').projects.agreeFinish.mutate(agree(made.version, { finishesOn: '2027-10-14', agreedBy: { name: 'Dr Huda Salem' }, said: 'By letter, 9 March.' }));
    expect((await details('layla')).agreedFinish).toMatchObject({ decisionId: again.decisionId, contract: { on: SEEDED.finishesOn, source: was.source } });
    // The contract's date set back by the project manager's own edit: no agreed change is said to stand.
    await api('layla').projects.updateDetails.mutate({ projectId: P, version: again.version, ...SEEDED });
    expect((await details('layla')).agreedFinish).toBeNull();
    expect((await key('layla')).find((t) => t.name === was.name)).toMatchObject({ deadline: SEEDED.finishesOn });
  });

  it('on the milestone itself it asks what allows it, and a date copied wrongly is put right everywhere at once', async () => {
    const goLive = async (who: Who = 'layla') => {
      const plan = await api(who).plan.get.query({ projectId: P });
      return { ...plan.keyDate!, version: plan.tasks.find((t) => t.id === plan.keyDate!.taskId)!.version, contract: plan.contractFinish };
    };
    const was = await goLive();
    const to = (version: number, more: object = {}) => ({ taskId: was.taskId, version, deadline: '2027-09-21', ...more });
    expect((await refusal(api('layla').plan.updateTask.mutate(to(was.version)))).message).toBe('goLiveAsks');
    // The co-manager keeps the plan, and not what both sides signed.
    expect((await refusal(api('hana').plan.updateTask.mutate(to(was.version, { correction: true })))).code).toBe('FORBIDDEN');
    // Where the contract says it isn't the date, and is the manager's to fill in.
    const { version: sourced } = await api('hana').plan.updateTask.mutate({ taskId: was.taskId, version: was.version, deadlineSource: 'Clause 4.2' });

    const { version } = await api('layla').plan.updateTask.mutate(to(sourced, { correction: true }));
    expect(await goLive()).toMatchObject({ taskId: was.taskId, deadline: '2027-09-21', contract: '2027-09-21', source: 'Clause 4.2' });
    expect(await details('layla')).toMatchObject({ finishesOn: '2027-09-21', agreedFinish: null });

    // The contract gives two: the second is opened, and chosen, without being asked why.
    const two = await api('layla').plan.updateTask.mutate({ taskId: was.taskId, version, altDeadline: { date: '2027-09-07', source: 'Annex 2' } });
    const kept = await api('layla').plan.updateTask.mutate({ taskId: was.taskId, version: two.version, deadline: '2027-09-07', deadlineSource: 'Annex 2', altDeadline: null });
    expect(await goLive()).toMatchObject({ deadline: '2027-09-07', contract: '2027-09-07' });
    // And that choice is undone as it was made.
    const again = await api('layla').plan.updateTask.mutate({ taskId: was.taskId, version: kept.version, deadline: '2027-09-21', deadlineSource: 'Clause 4.2', altDeadline: { date: '2027-09-07', source: 'Annex 2' } });
    await api('layla').plan.updateTask.mutate({ taskId: was.taskId, version: again.version, deadline: was.deadline, deadlineSource: was.source, altDeadline: null, correction: true });
    expect(await details('layla')).toMatchObject({ finishesOn: SEEDED.finishesOn });
  });
});

it('a question to the database that never ends is given up, and nothing of the change is kept', async () => {
  const quick = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' }), pools, { longestQuestionMs: 300 });
  const here = clientFor(quick.app, cookies.yousef, DEMO.org);
  // Somebody else's change holds the person's row and doesn't end.
  await owner.query('begin');
  await owner.query('select 1 from app_user where id = $1 for update', [DEMO.users.yousef.id]);
  const logged = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  try {
    expect(await refusal(here.me.updateProfile.mutate({ name: 'Somebody' }))).toEqual({ code: 'INTERNAL_SERVER_ERROR', message: 'internal' });
    expect(logged.mock.calls.map(([line]) => String(line)).find((line) => line.includes('api.error'))).toContain('57014');
  } finally {
    logged.mockRestore();
    await owner.query('rollback');
    await quick.events.stop();
  }
  expect((await here.me.get.query())!.user.name).toBe(DEMO.users.yousef.name);
});

describe('where else a person is signed in', () => {
  it('is how many other devices, never which, and they are all signed out at once, this one and everybody else’s left as they are', async () => {
    const auth = pools.auth;
    await auth.query('delete from auth.session where user_id = $1', [DEMO.users.omar.id]);
    const sessions = [];
    for (let i = 0; i < 3; i += 1) sessions.push(clientFor(built.app, await signIn(built.app, DEMO.users.omar.email)));
    const [here, phone, other] = sessions as [ReturnType<typeof clientFor>, ReturnType<typeof clientFor>, ReturnType<typeof clientFor>];
    expect(await here.me.otherDevices.query()).toEqual({ signedIn: 2 });
    // One that ran out by itself isn't signed in any more.
    await auth.query("insert into auth.session (id, user_id, token, expires_at, created_at, updated_at) values (gen_random_uuid(), $1, 'ran-out', now() - interval '1 minute', now(), now())", [DEMO.users.omar.id]);
    expect(await here.me.otherDevices.query()).toEqual({ signedIn: 2 });
    // A page open there asks what is newer under a name that the server remembers for a moment, and that is forgotten too.
    const newer = (of: typeof phone) => refusal(of.conversation.newer.query({ channelId: crypto.randomUUID(), after: 0, asOf: new Date().toISOString() }));
    expect((await newer(phone)).code).not.toBe('UNAUTHORIZED');
    expect(await here.me.signOutOthers.mutate()).toEqual({ signedIn: 0 });
    expect((await newer(phone)).code).toBe('UNAUTHORIZED');
    for (const gone of [phone, other]) expect((await refusal(gone.me.get.query())).code).toBe('UNAUTHORIZED');
    expect((await here.me.get.query())!.user.id).toBe(DEMO.users.omar.id);
    expect(await here.me.otherDevices.query()).toEqual({ signedIn: 0 });
    expect((await api('hana').me.get.query())!.user.id).toBe(DEMO.users.hana.id);
    cookies.omar = await signIn(built.app, DEMO.users.omar.email);
  });

  it('is nobody’s to ask without an account', async () => {
    const stranger = clientFor(built.app, null);
    for (const asked of [stranger.me.otherDevices.query(), stranger.me.signOutOthers.mutate()]) expect((await refusal(asked)).code).toBe('UNAUTHORIZED');
  });
});

describe('the person’s own name', () => {
  it('a person renames their account, and nobody else’s; the projects they are on call them by it too', async () => {
    expect(await api('yousef').me.updateProfile.mutate({ name: '  Yousef K. Karim ' })).toEqual({ name: 'Yousef K. Karim' });
    expect((await api('yousef').me.get.query())!.user.name).toBe('Yousef K. Karim');
    expect((await api('layla').me.get.query())!.user.name).toBe(DEMO.users.layla.name);
    const names = async () => new Map((await api('layla').projects.people.query({ projectId: P })).parties.flatMap((p) => p.people.map((one) => [one.id, one.name])));
    const team = await names();
    expect(team.get(DEMO.people.yousef)).toBe('Yousef K. Karim');
    expect((await refusal(api('yousef').me.updateProfile.mutate({ name: '   ' }))).code).toBe('BAD_REQUEST');
    await api('yousef').me.updateProfile.mutate({ name: DEMO.users.yousef.name });
    expect(await names()).toEqual(new Map(team).set(DEMO.people.yousef, DEMO.users.yousef.name));
  });

  it('the database lets a person change only their own name', async () => {
    const app = new pg.Client({ connectionString: roleUrl('app', TEST_DB) });
    await app.connect();
    try {
      await app.query('begin');
      await app.query("select set_config('app.user_id', $1, true), set_config('app.org_id', '', true)", [DEMO.users.yousef.id]);
      expect((await app.query("update app_user set name = 'Someone else' where id = $1 returning id", [DEMO.users.layla.id])).rowCount).toBe(0);
      await expect(app.query("update app_user set name = ' ' where id = $1", [DEMO.users.yousef.id])).rejects.toThrow(/app_user_name_length/);
      await app.query('rollback');
      await app.query('begin');
      await app.query("select set_config('app.user_id', $1, true), set_config('app.org_id', '', true)", [DEMO.users.yousef.id]);
      await expect(app.query("update app_user set email = 'new@sarab.example' where id = $1", [DEMO.users.yousef.id])).rejects.toThrow(/permission denied/);
      await app.query('rollback');
    } finally {
      await app.end();
    }
  });
});
