/**
 * The Organisation area (docs/delivery-and-agile.md section 4.7; gate 3f-a item 4), route by route and
 * role by role: owners and admins read and change all of it; a portfolio lead reads Projects only;
 * members and guests none. An owner's role is changed only by another owner, the organisation keeps
 * an owner, and removing someone ends their project roles. Projects shows each project's status word
 * and nothing of its content.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { refusal, startHarness, type Harness, type Who } from './new-project-setup';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
}, 60_000);

afterAll(async () => {
  await h?.close();
});

const ADMINS: Who[] = ['faris', 'maha'];
const NOT_ADMINS: Who[] = ['noura', 'layla', 'yousef', 'omar', 'salma', 'rami'];

describe('who reads each page', () => {
  it('Members, Templates and Settings: owners and admins only', async () => {
    for (const who of ADMINS) {
      const members = await h.api(who).organisation.members.query();
      expect(members.members.map((m) => m.name)).toContain('Layla Haddad');
      expect(members.guests.map((m) => m.name).sort()).toEqual(['Reem Khatib', 'Rami Aoun', 'Salma Rahman'].sort());
      expect((await h.api(who).organisation.projectTemplates.query()).projects.map((p) => p.code)).toContain('QPP');
      expect((await h.api(who).organisation.general.query()).name).toBe('Sarab Systems');
      expect((await h.api(who).organisation.settings.query()).organisation).toBe('Sarab Systems');
    }
    for (const who of NOT_ADMINS) {
      for (const call of [() => h.api(who).organisation.members.query(), () => h.api(who).organisation.projectTemplates.query(), () => h.api(who).organisation.general.query()]) {
        expect((await refusal(call())).code, who).toBe('FORBIDDEN');
      }
    }
  });

  it('Members lists each member’s projects and role on each, and nobody’s activity or work', async () => {
    const members = await h.api('maha').organisation.members.query();
    const layla = members.members.find((m) => m.name === 'Layla Haddad')!;
    expect(layla).toMatchObject({ role: 'member', mayCreate: true, projects: [{ name: 'Qamar patient portal', code: 'QPP', role: 'manager' }] });
    expect(Object.keys(layla).sort()).toEqual(['email', 'listed', 'mayCreate', 'me', 'name', 'projects', 'role', 'userId', 'version']);
    expect(members.members.find((m) => m.name === 'Maha Qasim')?.me).toBe(true);
  });

  it('Projects: owners, admins and portfolio leads read each project’s status word, worst first; members and guests are refused', async () => {
    for (const who of [...ADMINS, 'noura'] as Who[]) {
      const projects = await h.api(who).organisation.projects.query();
      expect(projects.map((p) => [p.code, p.approach.choice, p.needsManager])).toEqual([['QPP', 'step_by_step', false]]);
      expect(Object.keys(projects[0]!).sort()).toEqual(['approach', 'client', 'code', 'contractDate', 'id', 'name', 'needsManager', 'stage', 'status']);
      expect(projects[0]).toMatchObject({ client: 'Qamar Health Cluster', contractDate: '2027-08-31', stage: 'initiating' });
    }
    for (const who of ['layla', 'yousef', 'omar', 'salma'] as Who[]) expect((await refusal(h.api(who).organisation.projects.query())).code, who).toBe('FORBIDDEN');
  });
});

describe('changing the organisation', () => {
  it('Settings: its name and who may create projects, against the version read; nobody else changes them', async () => {
    const before = await h.api('faris').organisation.general.query();
    for (const who of ['noura', 'layla'] as Who[]) {
      expect((await refusal(h.api(who).organisation.updateGeneral.mutate({ name: 'Renamed', projectCreation: 'listed', version: before.version }))).code).toBe('FORBIDDEN');
    }
    const { version } = await h.api('faris').organisation.updateGeneral.mutate({ name: 'Sarab Systems Ltd', projectCreation: 'listed', version: before.version });
    expect(await refusal(h.api('maha').organisation.updateGeneral.mutate({ name: 'Sarab', projectCreation: 'members', version: before.version }))).toEqual({ code: 'CONFLICT', message: 'changedElsewhere' });
    expect(await h.api('maha').organisation.general.query()).toEqual({ name: 'Sarab Systems Ltd', projectCreation: 'listed', version });
    const audit = await h.owner.query("select details from audit_event where action = 'organisation.settings' order by at desc limit 1");
    expect(audit.rows[0].details).toEqual({ changed: ['name', 'projectCreation'], project_creation: 'listed' });
    await h.api('faris').organisation.updateGeneral.mutate({ name: 'Sarab Systems', projectCreation: 'members', version });
  });

  it('"May create projects" is set for members and portfolio leads only, by owners and admins', async () => {
    expect((await refusal(h.api('layla').organisation.setMayCreate.mutate({ userId: DEMO.users.yousef.id, on: true }))).code).toBe('FORBIDDEN');
    await h.api('maha').organisation.setMayCreate.mutate({ userId: DEMO.users.noura.id, on: true });
    expect(await refusal(h.api('maha').organisation.setMayCreate.mutate({ userId: DEMO.users.faris.id, on: true }))).toEqual({ code: 'FORBIDDEN', message: 'notAllowed' });
    expect(await refusal(h.api('faris').organisation.setMayCreate.mutate({ userId: DEMO.users.maha.id, on: true }))).toEqual({ code: 'BAD_REQUEST', message: 'notListable' });
  });

  it('roles: an admin never touches an owner or makes one; an owner does; the organisation keeps an owner; a guest stays a guest', async () => {
    expect(await refusal(h.api('maha').organisation.setRole.mutate({ userId: DEMO.users.faris.id, role: 'member' }))).toEqual({ code: 'FORBIDDEN', message: 'notAllowed' });
    expect((await refusal(h.api('maha').organisation.setRole.mutate({ userId: DEMO.users.yousef.id, role: 'owner' }))).code).toBe('FORBIDDEN');
    expect((await refusal(h.api('layla').organisation.setRole.mutate({ userId: DEMO.users.yousef.id, role: 'admin' }))).code).toBe('FORBIDDEN');
    expect(await refusal(h.api('faris').organisation.setRole.mutate({ userId: DEMO.users.faris.id, role: 'admin' }))).toEqual({ code: 'BAD_REQUEST', message: 'lastOwner' });
    expect(await refusal(h.api('maha').organisation.setRole.mutate({ userId: DEMO.users.salma.id, role: 'member' }))).toEqual({ code: 'BAD_REQUEST', message: 'guestRole' });
    await h.api('maha').organisation.setRole.mutate({ userId: DEMO.users.yousef.id, role: 'portfolio_lead' });
    expect((await h.api('maha').organisation.members.query()).members.find((m) => m.name === 'Yousef Karim')?.role).toBe('portfolio_lead');
    await h.api('maha').organisation.setRole.mutate({ userId: DEMO.users.yousef.id, role: 'member' });
  });

  it('invites a member with a role and no project, once; nobody but owners and admins invites', async () => {
    const invite = await h.api('maha').organisation.invite.mutate({ email: 'Nadia@Sarab.example', role: 'member' });
    expect(invite.link).toContain(`/invite/${invite.id}`);
    expect((await h.api('maha').organisation.members.query()).invitations.map((i) => [i.email, i.role])).toEqual([['nadia@sarab.example', 'member']]);
    expect(await refusal(h.api('maha').organisation.invite.mutate({ email: 'nadia@sarab.example', role: 'admin' }))).toEqual({ code: 'CONFLICT', message: 'alreadyInvited' });
    expect(await refusal(h.api('maha').organisation.invite.mutate({ email: 'layla@sarab.example', role: 'member' }))).toEqual({ code: 'CONFLICT', message: 'alreadyMember' });
    expect((await refusal(h.api('noura').organisation.invite.mutate({ email: 'someone@sarab.example', role: 'member' }))).code).toBe('FORBIDDEN');
  });

  it('removing a member ends their project roles and keeps what they wrote; Projects then says the project needs a project manager', async () => {
    expect(await refusal(h.api('maha').organisation.removeMember.mutate({ userId: DEMO.users.maha.id }))).toEqual({ code: 'BAD_REQUEST', message: 'notYourself' });
    const before = (await h.owner.query<{ n: number }>('select count(*)::int as n from plan_task where created_by = $1', [DEMO.users.layla.id])).rows[0]!.n;
    await h.api('maha').organisation.removeMember.mutate({ userId: DEMO.users.layla.id });
    expect((await h.owner.query('select count(*)::int as n from project_member where user_id = $1', [DEMO.users.layla.id])).rows[0].n).toBe(0);
    expect((await h.owner.query<{ n: number }>('select count(*)::int as n from plan_task where created_by = $1', [DEMO.users.layla.id])).rows[0]!.n).toBe(before);
    const projects = await h.api('faris').organisation.projects.query();
    expect(projects.map((p) => [p.code, p.needsManager, p.status])).toEqual([['QPP', true, null]]);
  });
});
