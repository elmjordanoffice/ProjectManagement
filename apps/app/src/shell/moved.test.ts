import { describe, expect, it } from 'vitest';
import type { ProjectRole } from '@almodeer/domain';
import { movedTo, queryString } from './moved';
import { PAGE_HREF, sectionFor, spaceHomeOf } from './navOrder';

/**
 * Every old route of docs/spaces-and-registers.md section 3.5, with each parameter it takes
 * (`passage`, `tab`, `version`, `focus`, `add`, `invite`, `view`, `filter`), and its new home.
 */
const CASES: [old: string, query: Record<string, string>, role: ProjectRole | null, home: string][] = [
  ['/', {}, 'manager', '/today'],
  ['/overview', {}, 'manager', '/today'],
  ['/overview', { brief: 'new' }, 'manager', '/today?brief=new'],
  ['/overview/brief/b1', {}, 'manager', '/today/brief/b1'],
  ['/plan', { filter: 'late' }, 'manager', '/plan/schedule?filter=late'],
  ['/plan', { add: 'task' }, 'manager', '/plan/schedule?add=task'],
  ['/plan', { at: 'today' }, 'team', '/plan/schedule?at=today'],
  // Without a parameter /plan changes meaning: it is Plan's home, one tap from the Schedule.
  ['/plan', {}, 'manager', '/plan'],
  ['/tasks', {}, 'team', '/run/tasks'],
  ['/tasks', { view: 'list' }, 'manager', '/run/tasks?view=list'],
  ['/tasks', { view: 'board', group: 'person' }, 'team', '/run/tasks?view=board&group=person'],
  ['/tasks', { view: 'workload' }, 'co_manager', '/run/tasks?view=workload'],
  ['/tasks', { view: 'list', filter: 'late,risk' }, 'manager', '/run/tasks?view=list&filter=late%2Crisk'],
  // My tasks: the managers' own tasks are Run → Tasks' My tasks view; a team member's are their Today, and so are anyone else's.
  ['/tasks', { view: 'mine' }, 'manager', '/run/tasks?view=mine'],
  ['/tasks', { view: 'mine' }, 'co_manager', '/run/tasks?view=mine'],
  ['/tasks', { view: 'mine' }, 'team', '/today'],
  ['/tasks', { view: 'mine' }, 'sponsor', '/today'],
  ['/tasks', { view: 'mine' }, null, '/today'],
  ['/commitments', {}, 'manager', '/run/commitments'],
  ['/commitments', { view: 'chains' }, 'sponsor', '/run/commitments?view=chains'],
  ['/commitments', { view: 'list', filter: 'risk' }, 'manager', '/run/commitments?view=list&filter=risk'],
  ['/commitments', { view: 'people' }, 'team', '/run/commitments?view=people'],
  ['/commitments', { view: 'dates' }, 'manager', '/plan/contract?view=dates'],
  ['/documents', {}, 'manager', '/plan/documents'],
  ['/documents', { view: 'outgoing' }, 'manager', '/plan/documents?view=outgoing'],
  ['/documents', { view: 'sent' }, 'client_rep', '/plan/documents?view=sent'],
  ['/documents', { add: '1' }, 'manager', '/plan/documents?add=1'],
  ['/documents/review', {}, 'manager', '/plan/documents/review'],
  ['/documents/review', { tab: 'issues' }, 'co_manager', '/plan/documents/review?tab=issues'],
  ['/documents/d1', {}, 'team', '/plan/documents/d1'],
  ['/documents/d1', { passage: 'p1' }, 'team', '/plan/documents/d1?passage=p1'],
  ['/documents/outgoing/o1', {}, 'manager', '/plan/documents/outgoing/o1'],
  ['/plans', {}, 'sponsor', '/plan/plans'],
  ['/plans/charter', {}, 'manager', '/plan/plans/charter'],
  ['/plans/charter', { focus: 'second-opinion' }, 'manager', '/plan/plans/charter?focus=second-opinion'],
  ['/plans/risks', { focus: 'entry-r1' }, 'manager', '/plan/plans/risks?focus=entry-r1'],
  ['/plans/schedule', { version: 'v2' }, 'team', '/plan/plans/schedule?version=v2'],
  ['/plans/kickoff', {}, 'manager', '/plan/plans/kickoff'],
  ['/team', {}, 'observer', '/plan/team'],
  ['/team', { invite: '1' }, 'manager', '/plan/team?invite=1'],
  ['/team/party1', {}, 'manager', '/plan/team/party1'],
  ['/stages', {}, null, '/report/stages'],
  // Plan's Decisions and lessons is Run's Decisions; the lessons beside it have an address of their own, and Run's filter was always `view`.
  ['/plan/decisions', {}, 'manager', '/run/decisions'],
  ['/plan/decisions', { filter: 'lookback' }, 'team', '/run/decisions?view=lookback'],
  ['/plan/decisions', { view: 'lessons' }, 'manager', '/run/lessons'],
  ['/plan/decisions', { view: 'lessons', entry: 'e1' }, 'team', '/run/lessons?entry=e1'],
  ['/plan/decisions', { view: 'from-others' }, 'manager', '/run/lessons?view=from-others'],
  ['/plan/decisions/table', {}, 'manager', '/run/decisions/table'],
  ['/plan/decisions/table', { view: 'lessons' }, 'sponsor', '/run/lessons/table'],
  ['/plan/decisions/d1', {}, 'sponsor', '/run/decisions/d1'],
  // The redesign's phone homes moved to each space's own address.
  ['/space/plan', {}, 'manager', '/plan'],
  ['/space/run', {}, 'team', '/run'],
  ['/space/report', {}, 'manager', '/report'],
  ['/space/unknown', {}, 'manager', '/today'],
];

describe('every old route (docs/spaces-and-registers.md section 3.5)', () => {
  it.each(CASES)('%s %o for %s opens %s', (old, query, role, home) => {
    expect(movedTo(old, query, role)).toBe(home);
  });

  it('opens a page that exists, or a space’s home, every time', () => {
    for (const [old, query, role] of CASES) {
      const path = movedTo(old, query, role).split('?')[0]!;
      expect(sectionFor(path) !== null || spaceHomeOf(path) !== null, `${old} → ${path}`).toBe(true);
    }
  });

  it('keeps every parameter the old address carried, a repeated one included', () => {
    expect(movedTo('/documents/d1', { passage: 'p1', version: '3' }, 'manager')).toBe('/plan/documents/d1?passage=p1&version=3');
    expect(queryString({ people: ['a', 'b'], party: undefined })).toBe('?people=a&people=b');
    expect(queryString({})).toBe('');
  });

  it('is Plan’s home once the project that a link names was taken out of the address', () => {
    expect(movedTo('/plan', { in: undefined }, 'manager')).toBe('/plan');
    expect(movedTo('/plan', { in: undefined, filter: 'late' }, 'manager')).toBe('/plan/schedule?filter=late');
    expect(movedTo('/plan', { in: 'a-project' }, 'manager')).toBe('/plan');
    expect(movedTo('/plan', { in: 'a-project', filter: 'late' }, 'manager')).toBe('/plan/schedule?filter=late');
  });

  it('leaves the new addresses as they are', () => {
    for (const href of Object.values(PAGE_HREF)) expect(movedTo(href, {}, 'manager')).toBe(href);
    expect(movedTo('/run/tasks', { view: 'mine' }, 'team')).toBe('/run/tasks?view=mine');
  });
});
