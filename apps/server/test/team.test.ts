/**
 * Who is on a project that is running, over the API (migration 0193): a manager adds somebody, from a company that comes with
 * them or one that is there, invited or not, corrects them, takes them back while nothing has been given to them, and takes
 * somebody off it (migration 0224). Adding
 * opens no way round who may invite whom, and a guest is refused on our side wherever they would be put there.
 */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { Conn, prepareTestDatabase } from '../../../packages/db/test/harness';
import { planId } from '../../../packages/db/seed/plan';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, code, message, signIn as signInTo } from './helpers';

let pools: { app: pg.Pool; auth: pg.Pool };
let app: ReturnType<typeof createApp>['app'];
let owner: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  app = createApp(loadEnv(baseEnv), pools).app;
  owner = await Conn.open('owner');
}, 60_000);

afterAll(async () => {
  await owner?.close();
  await pools?.app.end();
  await pools?.auth.end();
});

const projectId = DEMO.project;
const as = async (email: string, orgId: string | null = DEMO.org) => clientFor(app, await signInTo(app, email), orgId);
type Api = Awaited<ReturnType<typeof as>>;

const taskId = planId('results');
const people = async (api: Api) => (await api.projects.people.query({ projectId })).parties.flatMap((p) => p.people.map((person) => ({ ...person, party: p.id })));
const companies = async (api: Api) => (await api.projects.people.query({ projectId })).parties.map((p) => p.name);
/** The task goes to them alone. */
const give = async (api: Api, personId: string) => {
  const seen = (await api.plan.get.query({ projectId })).tasks.find((t) => t.id === taskId)!.assignees.map((a) => ({ personId: a.personId, allocation: a.allocation }));
  await api.plan.assign.mutate({ taskId, assignees: [{ personId, allocation: 100 }], expected: seen });
};
const refuses = (what: Promise<unknown>, as: string, why: string) => expect(what).rejects.toSatisfy((e) => code(e) === as && message(e) === why);
const ours = { partyId: DEMO.partyUs };

describe('somebody added to a project that is running', () => {
  it('comes with their company, is given a task, and has what they said written down for them', async () => {
    const layla = await as(DEMO.users.layla.email);
    const { personId, companyId, invitationId } = await layla.team.add.mutate({ projectId, name: 'Zain Haddad', roleTitle: 'Network engineer', from: { company: 'Nakheel Networks', kind: 'vendor' }, invited: null });
    expect(invitationId).toBeNull();
    expect((await people(layla)).find((p) => p.id === personId)).toMatchObject({ party: companyId, name: 'Zain Haddad', roleTitle: 'Network engineer', email: null, hasAccount: false, onProject: true, guestOnOurs: false });
    await give(layla, personId);
    await layla.commitments.checkIn.mutate({ projectId, taskId, personId, confidence: 'likely', percent: null, note: 'Said so on the phone.', draftId: null });
    const { commitments } = await layla.commitments.list.query({ projectId });
    expect(commitments.find((c) => c.taskId === taskId)!.owners).toEqual([expect.objectContaining({ personId, confidence: 'likely' })]);
    // By now they stay, and so does the company.
    await refuses(layla.team.takeBack.mutate({ personId, companyId }), 'BAD_REQUEST', 'givenSomething');
    expect(await companies(layla)).toContain('Nakheel Networks');
  });

  it('is invited with it, has work before they accept, and finds it once they have', async () => {
    const [layla, email] = [await as(DEMO.users.layla.email), 'nada.aziz@example.test'];
    const { personId, invitationId } = await layla.team.add.mutate({ projectId, name: 'Nada Aziz', roleTitle: null, from: ours, invited: { email, role: 'team' } });
    expect((await layla.invitations.list.query({ projectId })).find((i) => i.id === invitationId)).toMatchObject({ email, projectRole: 'team' });
    await give(layla, personId);
    await (await as(email, null)).invitations.accept.mutate({ id: invitationId! });
    const plan = await (await as(email)).plan.get.query({ projectId });
    expect(plan.myPersonId).toBe(personId);
    expect(plan.tasks.find((t) => t.id === taskId)!.assignees).toEqual([expect.objectContaining({ personId })]);
    expect((await people(layla)).filter((p) => p.email === email)).toEqual([expect.objectContaining({ id: personId, hasAccount: true, projectRole: 'team' })]);
  });

  it('is taken back with the company and the invitation, and all of it can be made again', async () => {
    const [layla, email] = [await as(DEMO.users.layla.email), 'huda@nahr.example'];
    const huda = { projectId, name: 'Huda Salem', roleTitle: null, from: { company: 'Nahr Studio', kind: 'partner' as const }, invited: { email, role: 'vendor_rep' as const } };
    for (let turn = 0; turn < 2; turn += 1) {
      const { personId, companyId } = await layla.team.add.mutate(huda);
      expect(await companies(layla)).toContain('Nahr Studio');
      await layla.team.takeBack.mutate({ personId, companyId });
      expect([(await companies(layla)).includes('Nahr Studio'), (await people(layla)).some((p) => p.email === email), (await layla.invitations.list.query({ projectId })).some((i) => i.email === email)]).toEqual([false, false, false]);
    }
  });

  it('is added whole or not at all, and by the managers alone', async () => {
    const layla = await as(DEMO.users.layla.email);
    const before = await companies(layla);
    const with_ = (email: string) => ({ projectId, name: 'Somebody', roleTitle: null, from: { company: 'Third Company', kind: 'vendor' as const }, invited: { email, role: 'vendor_rep' as const } });
    await refuses(layla.team.add.mutate(with_('tariq@sarab.example')), 'CONFLICT', 'duplicate');
    await refuses(layla.team.add.mutate(with_(DEMO.users.rami.email)), 'CONFLICT', 'duplicate');
    await refuses(layla.team.add.mutate({ ...with_('a@third.example'), from: { company: 'bayan HOSTING', kind: 'vendor' } }), 'BAD_REQUEST', 'companyHere');
    // A part that nobody from there can have.
    await refuses(layla.team.add.mutate({ ...with_('a@third.example'), invited: { email: 'a@third.example', role: 'team' } }), 'BAD_REQUEST', 'invalid');
    for (const who of ['yousef', 'omar', 'salma', 'faris'] as const) {
      const api = await as(DEMO.users[who].email);
      await expect(api.team.add.mutate({ projectId, name: 'Somebody', roleTitle: null, from: ours, invited: null })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND');
    }
    expect(await companies(layla)).toEqual(before);
    expect((await people(layla)).some((p) => p.name === 'Somebody')).toBe(false);
  });

  it('is found by the address they are given later, where the project named them without one', async () => {
    const [layla, email] = [await as(DEMO.users.layla.email), 'majd.saleh@example.test'];
    const { personId } = await layla.team.add.mutate({ projectId, name: 'Majd Saleh', roleTitle: null, from: ours, invited: null });
    const { id } = await layla.invitations.create.mutate({ email, orgRole: 'member', projectId, projectRole: 'team', partyId: DEMO.partyUs, personId });
    await (await as(email, null)).invitations.accept.mutate({ id });
    expect((await people(layla)).filter((p) => p.email === email || p.name === 'Majd Saleh')).toEqual([expect.objectContaining({ id: personId, email, hasAccount: true })]);
  });
});

describe('what was written of them', () => {
  it('is corrected on the version that was read, and an invitation to the old address stops working', async () => {
    const [layla, hana] = [await as(DEMO.users.layla.email), await as(DEMO.users.hana.email)];
    const { personId, invitationId } = await layla.team.add.mutate({ projectId, name: 'Lama Hadad', roleTitle: null, from: ours, invited: { email: 'lama@old.example', role: 'team' } });
    const { version } = (await people(layla)).find((p) => p.id === personId)!;
    expect(await hana.team.correct.mutate({ personId, version, name: 'Lama Haddad', roleTitle: 'Tester', email: 'lama@old.example' })).toEqual({ version: version + 1, withdrew: false });
    await refuses(layla.team.correct.mutate({ personId, version, name: 'Lama', roleTitle: null, email: null }), 'CONFLICT', 'changedElsewhere');
    expect(await layla.team.correct.mutate({ personId, version: version + 1, name: 'Lama Haddad', roleTitle: 'Tester', email: 'lama@new.example' })).toEqual({ version: version + 2, withdrew: true });
    expect((await layla.invitations.list.query({ projectId })).some((i) => i.id === invitationId)).toBe(false);
    await refuses(layla.team.correct.mutate({ personId: DEMO.people.yousef, version: 1, name: 'Yusuf Karim', roleTitle: null, email: DEMO.users.yousef.email }), 'BAD_REQUEST', 'theirOwn');
  });
});

describe('a guest of the organisation', () => {
  it('is refused on our side by a manager’s invitation and as somebody the manager adds, and told apart from who can never be a member', async () => {
    const [layla, maha] = [await as(DEMO.users.layla.email), await as(DEMO.users.maha.email)];
    // An auditor who observes another project of the organisation, from its client's side.
    const email = 'auditor@outside.example';
    await signInTo(app, email);
    await owner.commitAs(null, null, (q) => q("insert into membership (id, org_id, user_id, role) select app.uuidv7(), $1, id, 'guest' from app_user where email = $2", [DEMO.org, email]));
    const invite = (api: Api, address: string, partyId?: string) => api.invitations.create.mutate({ email: address, orgRole: 'member', projectId, projectRole: 'team', ...(partyId ? { partyId } : {}) });
    await refuses(invite(layla, email), 'BAD_REQUEST', 'guestNeedsParty');
    await refuses(invite(layla, email, DEMO.partyUs), 'BAD_REQUEST', 'guestNeedsParty');
    await refuses(layla.team.add.mutate({ projectId, name: 'An Auditor', roleTitle: null, from: ours, invited: { email, role: 'observer' } }), 'BAD_REQUEST', 'guestNeedsParty');
    expect((await people(layla)).some((p) => p.email === email)).toBe(false);
    // Whoever speaks for the client stays a guest, whoever invites them: they have left this project, and still are one.
    await owner.commitAs(null, null, (q) => q('update project_member set access_ended_at = now() where project_id = $1 and user_id = $2', [projectId, DEMO.users.salma.id]));
    await refuses(invite(maha, DEMO.users.salma.email), 'BAD_REQUEST', 'representsThem');
    // An administrator's makes the auditor a member, and so brings them onto our side.
    const { id } = await invite(maha, email, DEMO.partyUs);
    await (await as(email, null)).invitations.accept.mutate({ id });
    expect((await (await as(email)).me.get.query())?.organisations).toEqual([expect.objectContaining({ id: DEMO.org, role: 'member' })]);
  });

  it('who stands there all the same is told to whoever can put it right, and to nobody else', async () => {
    await owner.commitAs(null, null, (q) => q("update membership set role = 'guest' where org_id = $1 and user_id = (select id from app_user where email = 'auditor@outside.example')", [DEMO.org]));
    const flagged = async (who: keyof typeof DEMO.users) => (await people(await as(DEMO.users[who].email))).filter((p) => p.guestOnOurs).map((p) => p.email);
    expect([await flagged('layla'), await flagged('hana'), await flagged('maha')]).toEqual(Array(3).fill(['auditor@outside.example']));
    expect([await flagged('yousef'), await flagged('omar'), await flagged('rami')]).toEqual([[], [], []]);
  });
});

describe('somebody who is taken off the project', () => {
  it('reads nothing of it from then on, keeps their name on what they did, and is who they were once they are invited again', async () => {
    const [layla, yousef] = [await as(DEMO.users.layla.email), await as(DEMO.users.yousef.email)];
    const mine = async () => (await layla.plan.get.query({ projectId })).tasks.filter((t) => t.assignees.some((a) => a.personId === DEMO.people.yousef)).map((t) => t.id);
    const [had, before] = [await mine(), await yousef.projects.list.query()];
    expect([had.length > 0, before.some((p) => p.id === projectId)]).toEqual([true, true]);
    await refuses(yousef.team.takeOff.mutate({ personId: DEMO.people.yousef }), 'FORBIDDEN', 'notAllowed');
    await layla.team.takeOff.mutate({ personId: DEMO.people.yousef });
    expect((await yousef.projects.list.query()).map((p) => p.id)).toEqual(before.map((p) => p.id).filter((id) => id !== projectId));
    await expect(yousef.plan.get.query({ projectId })).rejects.toSatisfy((e) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e) ?? ''));
    expect((await people(layla)).find((p) => p.id === DEMO.people.yousef)).toMatchObject({ name: DEMO.users.yousef.name, hasAccount: false, onProject: false, projectRole: null });
    expect(await mine()).toEqual(had);
    const { id } = await layla.invitations.create.mutate({ email: DEMO.users.yousef.email, orgRole: 'member', projectId, projectRole: 'team', partyId: DEMO.partyUs, personId: DEMO.people.yousef });
    await yousef.invitations.accept.mutate({ id });
    expect((await yousef.plan.get.query({ projectId })).myPersonId).toBe(DEMO.people.yousef);
  });

  it('is never the one who presses, and never the last project manager', async () => {
    const [layla, hana] = [await as(DEMO.users.layla.email), await as(DEMO.users.hana.email)];
    await refuses(layla.team.takeOff.mutate({ personId: DEMO.people.layla }), 'BAD_REQUEST', 'notYourself');
    await refuses(hana.team.takeOff.mutate({ personId: DEMO.people.layla }), 'FORBIDDEN', 'notAllowed');
  });
});
