import { describe, expect, it } from 'vitest';
import type { Finish } from '@almodeer/domain';
import { aroundOf, countedOf, goLiveOf, hereOf, spacesOf, stateStone } from './frameFacts';
import { PAGE_HREF, type Section } from './navOrder';

const spaces = [
  { id: 'today', pages: [] },
  { id: 'plan', pages: [{ id: 'schedule' }, { id: 'contract' }, { id: 'team' }, { id: 'risks' }] },
  { id: 'run', pages: [{ id: 'tasks' }, { id: 'commitments' }, { id: 'decisions' }] },
  { id: 'report', pages: [{ id: 'reports' }, { id: 'stages' }] },
];
const here = (pathname: string) => hereOf(pathname, spaces);

describe('which spaces the frame offers', () => {
  const offered = (over: Partial<Parameters<typeof spacesOf<string>>[0]> = {}) => spacesOf({ inOrganisation: false, loading: false, none: false, organisation: ['projects', 'organisation'], own: ['today', 'plan'], ...over });

  it('takes the project’s, and the organisation’s in its own area', () => {
    expect(offered()).toEqual(['today', 'plan']);
    expect(offered({ inOrganisation: true })).toEqual(['projects', 'organisation']);
    expect(offered({ loading: true })).toEqual([]);
  });

  it('offers whoever has no project the organisation’s, where they have any of it', () => {
    expect(offered({ none: true })).toEqual(['projects', 'organisation']);
    expect(offered({ none: true, organisation: [] })).toEqual(['today', 'plan']);
    expect(offered({ none: true, loading: true })).toEqual([]);
  });
});

describe('where the frame says a person is', () => {
  it('marks a space on its own page, and a page under it on that page', () => {
    expect(here('/today')).toEqual({ space: 'today' });
    expect(here('/plan')).toEqual({ space: 'plan' });
    expect(here('/plan/risks')).toEqual({ space: 'plan', page: 'risks' });
  });

  it('marks the page that holds what is open inside it', () => {
    expect(here('/plan/contract/0f3')).toEqual({ space: 'plan', page: 'contract', inside: true });
    expect(here('/today/brief/0f3')).toEqual({ space: 'today', inside: true });
  });

  it('marks Today, and nothing inside it, on every project’s Today and on the sponsor’s home', () => {
    expect(here('/today/all')).toEqual({ space: 'today' });
    expect(here('/sponsor')).toEqual({ space: 'today' });
  });

  it('is inside the page that another one stands in, a view of it as much as what its head opens, since each has an address of its own', () => {
    expect(here('/plan/documents')).toEqual({ space: 'plan', page: 'contract', inside: true });
    expect(here('/plan/documents/0f3')).toEqual({ space: 'plan', page: 'contract', inside: true });
    expect(here('/plan/stakeholders')).toEqual({ space: 'plan', page: 'team', inside: true });
    expect(here('/run/lessons')).toEqual({ space: 'run', page: 'decisions', inside: true });
    expect(here('/run/not-heard')).toEqual({ space: 'run', page: 'commitments', inside: true });
    expect(here('/plan/rehearsal')).toEqual({ space: 'plan', page: 'risks', inside: true });
    expect(here('/plan/rehearsal/0f3')).toEqual({ space: 'plan', page: 'risks', inside: true });
    expect(here('/plan/what-if')).toEqual({ space: 'plan', page: 'schedule', inside: true });
    expect(here('/report/sponsor')).toEqual({ space: 'report', page: 'reports', inside: true });
    // Whoever is offered no Contract has Documents itself.
    expect(hereOf('/plan/documents', [{ id: 'plan', pages: [{ id: 'documents' }] }])).toEqual({ space: 'plan', page: 'documents' });
  });

  it('marks the space of a page that has no row under it, so nobody is nowhere', () => {
    expect(here('/plan/budget')).toEqual({ space: 'plan', inside: true });
    expect(here('/run/conversation/0f3')).toEqual({ space: 'run', inside: true });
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
      { id: 'projects', pages: [{ id: 'qamar' }] },
      { id: 'organisation', pages: [{ id: 'members' }, { id: 'templates' }] },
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
  const at = { loading: false, inOrganisation: false, allShown: false, held: 2, project, goLive: null, coming: false, org };

  it('is the project open, with its dates', () => {
    expect(aroundOf(at)).toEqual({ kind: 'project', ...project, goLive: null, coming: false });
    // While its dates are on their way, the frame is told, and keeps their room.
    expect(aroundOf({ ...at, coming: true })).toEqual({ kind: 'project', ...project, goLive: null, coming: true });
  });

  it('is every project of the person’s while Today is, and says which one the other spaces open', () => {
    expect(aroundOf({ ...at, allShown: true })).toEqual({ kind: 'projects', count: 2, open: 'Qamar patient portal' });
  });

  it('is the organisation in its own area, and while there is no project', () => {
    expect(aroundOf({ ...at, inOrganisation: true })).toEqual({ kind: 'organisation', name: 'Sarab Systems', count: 3 });
    expect(aroundOf({ ...at, project: null })).toEqual({ kind: 'organisation', name: 'Sarab Systems', count: null });
  });

  it('says no number of projects when they couldn’t be read', () => {
    expect(aroundOf({ ...at, inOrganisation: true, project: null, org: { ...org, projects: null } })).toEqual({ kind: 'organisation', name: 'Sarab Systems', count: null });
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

  const running = { done: false, on: null };

  it('is the contract’s date with what the rest of the plan and the pace so far give', () => {
    expect(goLiveOf(finish, null, project, { inContract: true })).toEqual({ today: '2027-03-10', start: '2026-11-01', due: { on: '2027-08-31' }, lands: { plan: '2027-10-05', pace: '2027-12-08' }, metOn: null });
  });

  it('keeps the contract’s own day beside it where that is a day off', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const contract = { date: '2027-05-13', source: 'Annex B, B.5', off };
    expect(goLiveOf({ ...finish, contract }, null, project, { inContract: true })!.due).toEqual({ on: '2027-05-13', off });
    expect(goLiveOf(null, running, { ...project, finishesOn: '2027-05-13' }, { inContract: false })!.due).toEqual({ on: '2027-05-13' });
    // Whoever reads no forecast is told of it beside the date, where they may be.
    expect(goLiveOf(null, running, { ...project, finishesOn: '2027-05-13' }, { inContract: true, off })!.due).toEqual({ on: '2027-05-13', off });
  });

  it('ends on the day it went live, and forecasts nothing after it', () => {
    const live = { today: '2027-03-10', start: '2026-11-01', due: { on: '2027-08-31' }, lands: null, metOn: '2027-08-20' };
    expect(goLiveOf({ ...finish, finished: { on: '2027-08-20', days: -11 }, restToPlan: null, atPace: null }, null, project, { inContract: true })).toEqual(live);
    // The same day for whoever reads no forecast: the project is over for them too.
    expect(goLiveOf(null, { done: true, on: '2027-08-20' }, project, { inContract: true })).toEqual(live);
  });

  it('is the contract’s date alone for whoever reads no forecast, and where no milestone carries it', () => {
    const alone = { today: '2027-03-10', start: '2026-11-01', due: { on: '2027-08-31' }, lands: null, metOn: null };
    expect(goLiveOf(null, running, project, { inContract: true })).toEqual(alone);
    expect(goLiveOf({ ...finish, key: null, contract: null }, null, project, { inContract: true })).toEqual(alone);
  });

  it('is go-live’s day, and not the contract’s, to a client or a vendor who can’t read the clause that gives it', () => {
    const alone = { today: '2027-03-10', start: '2026-11-01', due: { on: '2027-08-31' }, lands: null, metOn: null, unread: true };
    expect(goLiveOf(null, running, project, { inContract: false })).toEqual(alone);
    expect(goLiveOf(null, null, project, { inContract: false })).toEqual({ ...alone, untold: true });
    expect(goLiveOf(null, { done: true, on: '2027-08-20' }, project, { inContract: false })).toEqual({ ...alone, metOn: '2027-08-20' });
    // Whoever reads the forecast reads in it that the date is the contract's.
    expect(goLiveOf(finish, null, project, { inContract: false })).toEqual(goLiveOf(finish, null, project, { inContract: true }));
  });

  it('says nothing past the contract’s date to a reader who isn’t told whether it is live, or where nobody gave the day', () => {
    const untold = { today: '2027-03-10', start: '2026-11-01', due: { on: '2027-08-31' }, lands: null, metOn: null, untold: true };
    expect(goLiveOf(null, null, project, { inContract: true })).toEqual(untold);
    expect(goLiveOf(null, { done: true, on: null }, project, { inContract: true })).toEqual(untold);
    expect(goLiveOf({ ...finish, finished: { on: null, days: null }, restToPlan: null, atPace: null }, null, project, { inContract: true })).toEqual(untold);
  });

  it('counts no days past the contract’s date while its milestone is delivered and waits for its party, and lands it nowhere', () => {
    const waits = { today: '2027-09-10', start: '2026-11-01', due: { on: '2027-08-31' }, lands: null, metOn: null, untold: true };
    expect(goLiveOf({ ...finish, today: '2027-09-10', delivered: { on: '2027-08-30', daysAfter: 0, to: 'client' }, restToPlan: null, atPace: null }, null, project, { inContract: true })).toEqual(waits);
    expect(goLiveOf(null, { done: false, on: null, deliveredOn: '2027-08-30' }, { ...project, today: '2027-09-10' }, { inContract: true })).toEqual(waits);
  });

  it('is nothing without a contract date, and keeps the date where only the first day is missing', () => {
    expect(goLiveOf(null, running, { ...project, finishesOn: null }, { inContract: true })).toBeNull();
    expect(goLiveOf(finish, null, { ...project, startsOn: null }, { inContract: true })).toMatchObject({ start: null, due: { on: '2027-08-31' }, lands: { plan: '2027-10-05', pace: '2027-12-08' } });
  });
});

describe('the number beside Today', () => {
  const portal = { id: 'qpp', archivedOn: null, myRole: 'manager' };
  const held = [portal, { id: 'wgr', archivedOn: null, myRole: 'manager' }];

  it('counts what the frame’s head names: every project of the person’s, or the one that is open', () => {
    expect(countedOf(true, held, portal)).toEqual({ matters: ['qpp', 'wgr'], values: null });
    // Today opened by its address on one project counts that one, whatever was chosen the last time.
    expect(countedOf(false, held, portal)).toEqual({ matters: ['qpp'], values: null });
  });

  it('counts the values still due on an archived project, which has no matters', () => {
    expect(countedOf(false, held, { ...portal, archivedOn: '2026-12-01' })).toEqual({ matters: [], values: 'qpp' });
  });

  it('counts nothing without a project, or on one the person has no part in', () => {
    expect(countedOf(false, [], null)).toEqual({ matters: [], values: null });
    expect(countedOf(false, held, { ...portal, myRole: null })).toEqual({ matters: [], values: null });
  });
});

it('gives each state of a project the stone that stands beside its word', () => {
  expect(stateStone('on_track')).toBe('done');
  expect(stateStone('finished')).toBe('done');
  expect(stateStone('at_risk')).toBe('risk');
  expect(stateStone('off_track')).toBe('late');
});
