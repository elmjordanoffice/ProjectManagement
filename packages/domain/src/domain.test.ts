import { describe, expect, it } from 'vitest';
import {
  canInviteToProject,
  canTakeOffProject,
  invitationExpiry,
  invitationInput,
  isIsoDate,
  isUuid,
  monitoringActive,
  orgRoleForProjectInvite,
  stageState,
  uuidv7,
  uuidv7Time,
} from './index';

describe('a day of a project', () => {
  it('is one that a calendar has, in a year a project can lie in', () => {
    for (const day of ['2027-02-28', '2028-02-29', '1900-01-01', '2199-12-31']) expect(isIsoDate(day), day).toBe(true);
    for (const day of ['2027-02-30', '2027-2-3', '0000-01-01', '1448-06-15', '2200-01-01', '9999-12-31', '']) expect(isIsoDate(day), day).toBe(false);
  });
});

describe('uuidv7', () => {
  it('is a valid version 7 UUID carrying its creation time', () => {
    const t = Date.parse('2027-01-10T09:00:00Z');
    const id = uuidv7(t);
    expect(isUuid(id)).toBe(true);
    expect(id[14]).toBe('7');
    expect(['8', '9', 'a', 'b']).toContain(id[19]);
    expect(uuidv7Time(id)).toBe(t);
  });

  it('sorts by time', () => {
    const a = uuidv7(1_000);
    const b = uuidv7(2_000);
    expect(a < b).toBe(true);
  });
});

describe('who may invite', () => {
  it('lets the PM invite anyone, a co-manager anyone but a PM, and nobody else on the project', () => {
    expect(canInviteToProject({ orgRole: 'member', projectRole: 'manager' }, 'manager')).toBe(true);
    expect(canInviteToProject({ orgRole: 'member', projectRole: 'co_manager' }, 'manager')).toBe(false);
    expect(canInviteToProject({ orgRole: 'member', projectRole: 'co_manager' }, 'client_rep')).toBe(true);
    expect(canInviteToProject({ orgRole: 'member', projectRole: 'team' }, 'team')).toBe(false);
    expect(canInviteToProject({ orgRole: 'guest', projectRole: 'client_rep' }, 'client_rep')).toBe(false);
    expect(canInviteToProject({ orgRole: 'admin', projectRole: null }, 'manager')).toBe(true);
    expect(canInviteToProject({ orgRole: 'portfolio_lead', projectRole: null }, 'team')).toBe(false);
  });

  it('lets whoever manages the project take somebody off it, and only a PM take off a PM', () => {
    const may = (taker: Parameters<typeof canTakeOffProject>[0]) => (['manager', 'co_manager', 'team', 'sponsor', null] as const).map((role) => canTakeOffProject(taker, role));
    expect([may('manager'), may('co_manager'), may('team'), may(null)]).toEqual([[true, true, true, true, true], [false, true, true, true, true], Array(5).fill(false), Array(5).fill(false)]);
  });

  it('makes client and vendor representatives guests', () => {
    expect(orgRoleForProjectInvite('client_rep', false)).toBe('guest');
    expect(orgRoleForProjectInvite('team', false)).toBe('member');
    expect(orgRoleForProjectInvite('observer', true)).toBe('guest');
  });
});

describe('invitation input', () => {
  const project = '01a2309e-27e8-727b-948b-9670cde03c71';
  const party = '01a2309e-2fb8-726a-9fa9-80a6771b47b7';

  it('normalises the email', () => {
    const v = invitationInput.parse({ email: '  Salma@Qamar-Health.example ', orgRole: 'member' });
    expect(v.email).toBe('salma@qamar-health.example');
  });

  it('requires a project, a guest-open role and a party for a guest', () => {
    const issues = (input: object) => invitationInput.safeParse(input).error?.issues.map((i) => i.message) ?? [];
    expect(issues({ email: 'a@b.example', orgRole: 'guest' })).toContain('guestNeedsProject');
    expect(issues({ email: 'a@b.example', orgRole: 'guest', projectId: project, projectRole: 'team' })).toContain('roleNotOpenToGuests');
    expect(issues({ email: 'a@b.example', orgRole: 'guest', projectId: project, projectRole: 'client_rep' })).toContain('guestNeedsParty');
    expect(issues({ email: 'a@b.example', orgRole: 'guest', projectId: project, projectRole: 'observer' })).toEqual(['guestNeedsParty']);
    expect(issues({ email: 'a@b.example', orgRole: 'member', projectId: project, projectRole: 'client_rep', partyId: party })).toContain('guestRoleNeedsGuest');
    expect(issues({ email: 'a@b.example', orgRole: 'owner' })).toContain('ownerNotInvitable');
    expect(issues({ email: 'a@b.example', orgRole: 'member', projectId: project })).toContain('projectAndRoleTogether');
    expect(issues({ email: 'a@b.example', orgRole: 'guest', projectId: project, projectRole: 'client_rep', partyId: party })).toEqual([]);
  });

  it('expires after fourteen days', () => {
    const from = new Date('2027-01-01T00:00:00Z');
    expect(invitationExpiry(from).toISOString()).toBe('2027-01-15T00:00:00.000Z');
  });
});

describe('path', () => {
  it('knows done, current and upcoming stages', () => {
    expect(stageState('initiating', 'planning')).toBe('done');
    expect(stageState('planning', 'planning')).toBe('current');
    expect(stageState('closing', 'planning')).toBe('upcoming');
  });

  it('runs monitoring alongside planning and executing only', () => {
    expect(monitoringActive('initiating')).toBe(false);
    expect(monitoringActive('planning')).toBe(true);
    expect(monitoringActive('executing')).toBe(true);
    expect(monitoringActive('closing')).toBe(false);
  });
});
