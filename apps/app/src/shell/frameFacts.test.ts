import { describe, expect, it } from 'vitest';
import type { Finish } from '@almodeer/domain';
import { aroundOf, goLiveOf, hereOf, stateStone } from './frameFacts';
import { PAGE_HREF, type Section } from './navOrder';

const spaces = [
  { id: 'today', groups: [] },
  { id: 'plan', groups: [[{ id: 'contract' }, { id: 'documents' }], [{ id: 'schedule' }], [{ id: 'risks' }, { id: 'rehearsal' }]] },
  { id: 'run', groups: [[{ id: 'tasks' }]] },
  { id: 'report', groups: [[{ id: 'stages' }]] },
];
const here = (pathname: string) => hereOf(pathname, spaces);

describe('where the frame says a person is', () => {
  it('marks a space on its own page, and a page under it on that page', () => {
    expect(here('/today')).toEqual({ space: 'today' });
    expect(here('/plan')).toEqual({ space: 'plan' });
    expect(here('/plan/risks')).toEqual({ space: 'plan', page: 'risks' });
  });

  it('marks the page that holds what is open inside it', () => {
    expect(here('/plan/documents/0f3')).toEqual({ space: 'plan', page: 'documents', inside: true });
    expect(here('/today/brief/0f3')).toEqual({ space: 'today', inside: true });
  });

  it('marks Today, and nothing inside it, on every project’s Today and on the sponsor’s home', () => {
    expect(here('/today/all')).toEqual({ space: 'today' });
    expect(here('/sponsor')).toEqual({ space: 'today' });
  });

  it('marks the rehearsal room, which has an address but is none of the sections', () => {
    expect(here('/plan/rehearsal')).toEqual({ space: 'plan', page: 'rehearsal' });
    expect(here('/plan/rehearsal/0f3')).toEqual({ space: 'plan', page: 'rehearsal', inside: true });
  });

  it('marks the space of a page that has no row under it, so nobody is nowhere', () => {
    expect(here('/plan/budget')).toEqual({ space: 'plan', inside: true });
    expect(here('/run/commitments/0f3')).toEqual({ space: 'run', inside: true });
  });

  it('marks Knowledge, and no space in Settings', () => {
    expect(here('/knowledge')).toEqual({ space: 'knowledge' });
    expect(here('/knowledge/lessons/0f3')).toEqual({ space: 'knowledge', inside: true });
    expect(here('/settings')).toEqual({ space: null });
    expect(here('/settings/project')).toEqual({ space: null });
    expect(here('/projects/new')).toEqual({ space: null });
  });

  it('marks the organisation’s projects, one of them, and its other pages', () => {
    const area = [
      { id: 'projects', groups: [[{ id: 'qamar' }]] },
      { id: 'organisation', groups: [[{ id: 'members' }, { id: 'templates' }]] },
    ];
    expect(hereOf('/organisation/projects', area)).toEqual({ space: 'projects' });
    expect(hereOf('/organisation/projects/qamar', area)).toEqual({ space: 'projects', page: 'qamar' });
    expect(hereOf('/organisation/projects/other', area)).toEqual({ space: 'projects', inside: true });
    expect(hereOf('/organisation', area)).toEqual({ space: 'organisation' });
    expect(hereOf('/organisation/members', area)).toEqual({ space: 'organisation', page: 'members' });
  });

  it('knows a space for every page there is', () => {
    for (const section of Object.keys(PAGE_HREF) as Section[]) expect(here(PAGE_HREF[section]).space, section).not.toBeNull();
  });
});

describe('what the frame stands round', () => {
  const org = { name: 'Sarab Systems', projects: 3 };
  const project = { name: 'Qamar patient portal', initials: 'QP' };
  const at = { loading: false, inOrganisation: false, allShown: false, held: 2, project, goLive: null, org };

  it('is the project open, with its dates', () => {
    expect(aroundOf(at)).toEqual({ kind: 'project', ...project, goLive: null });
  });

  it('is every project of the person’s while Today is, and says which one the other spaces open', () => {
    expect(aroundOf({ ...at, allShown: true })).toEqual({ kind: 'projects', count: 2, open: 'Qamar patient portal' });
  });

  it('is the organisation in its own area, and while there is no project', () => {
    expect(aroundOf({ ...at, inOrganisation: true })).toEqual({ kind: 'organisation', name: 'Sarab Systems', count: 3 });
    expect(aroundOf({ ...at, project: null })).toEqual({ kind: 'organisation', name: 'Sarab Systems', count: null });
  });

  it('is nothing until the projects are read, so no other name is shown first', () => {
    expect(aroundOf({ ...at, loading: true, project: null })).toBeNull();
  });
});

describe('go-live in the frame', () => {
  const finish: Finish = {
    today: '2027-03-10',
    key: { taskId: 't', name: 'Go-live' },
    contract: { date: '2027-08-31', source: null },
    finished: null,
    restToPlan: { on: '2027-10-05', days: 35 },
    atPace: { on: '2027-12-08', days: 99 },
    oneDate: false,
    noDate: null,
  };
  const project = { today: '2027-03-10', startsOn: '2026-11-01', finishesOn: '2027-08-31' };

  it('is the contract’s date with what the rest of the plan and the pace so far give', () => {
    expect(goLiveOf(finish, project)).toEqual({ today: '2027-03-10', start: '2026-11-01', due: { on: '2027-08-31' }, lands: { plan: '2027-10-05', pace: '2027-12-08' }, metOn: null });
  });

  it('keeps the day it was reached, and forecasts nothing after it', () => {
    expect(goLiveOf({ ...finish, finished: { on: '2027-08-20', days: -11 }, restToPlan: null, atPace: null }, project)).toMatchObject({ lands: { plan: null, pace: null }, metOn: '2027-08-20' });
  });

  it('is the contract’s date alone for whoever reads no forecast, and where no milestone carries it', () => {
    const alone = { today: '2027-03-10', start: '2026-11-01', due: { on: '2027-08-31' }, lands: { plan: null, pace: null }, metOn: null };
    expect(goLiveOf(null, project)).toEqual(alone);
    expect(goLiveOf({ ...finish, key: null, contract: null }, project)).toEqual(alone);
  });

  it('is nothing without a contract date or a first day, rather than a date the project doesn’t hold', () => {
    expect(goLiveOf(null, { ...project, finishesOn: null })).toBeNull();
    expect(goLiveOf(finish, { ...project, startsOn: null })).toBeNull();
  });
});

it('gives each state of a project the stone that stands beside its word', () => {
  expect(stateStone('on_track')).toBe('done');
  expect(stateStone('finished')).toBe('done');
  expect(stateStone('at_risk')).toBe('risk');
  expect(stateStone('off_track')).toBe('late');
});
