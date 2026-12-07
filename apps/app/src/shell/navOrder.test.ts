import { describe, expect, it } from 'vitest';
import type { ProjectRole } from '@almodeer/domain';
import { LANDING, currentness, pagesFor, phoneHome, phoneParent, sectionFor, spaceHomeOf, spaceOf, spacesFor, type NavFacts, type Section, type Space } from './navOrder';

const reads = { readsDocuments: true };
const readsNone = { readsDocuments: false };
const loading = { readsDocuments: null };

const ROLES: (ProjectRole | null)[] = ['manager', 'co_manager', 'team', 'sponsor', 'client_rep', 'vendor_rep', 'observer', null];

/** Each space a role is offered, with its sub-pages: "today" alone, or "plan: plan, team, …". */
const outline = (role: ProjectRole | null, facts: NavFacts = reads) =>
  spacesFor(role, facts).map((s) => (s.pages.length ? `${s.key}: ${s.pages.join(', ')}` : s.key));

/** The pages each role was offered before the spaces, as sets: the spaces move pages, never add or take one away. */
const BEFORE: Record<string, Section[]> = {
  manager: ['plan', 'tasks', 'overview', 'documents', 'plans', 'commitments', 'team', 'stages'],
  co_manager: ['plan', 'tasks', 'overview', 'documents', 'plans', 'commitments', 'team', 'stages'],
  team: ['tasks', 'commitments', 'plan', 'plans', 'documents', 'team', 'overview', 'stages'],
  sponsor: ['overview', 'plan', 'plans', 'commitments', 'documents', 'team', 'stages'],
  client_rep: ['overview', 'commitments', 'documents', 'team', 'stages'],
  vendor_rep: ['overview', 'commitments', 'documents', 'team', 'stages'],
  observer: ['overview', 'team', 'documents', 'stages'],
  none: ['overview', 'team', 'documents'],
};

describe('the four spaces, for each role', () => {
  it('give the managers and the team every page, in the order of the spaces’ sub-pages', () => {
    for (const role of ['manager', 'co_manager', 'team'] as const) {
      expect(outline(role)).toEqual(['today', 'plan: plan, team, plans, documents', 'run: tasks, commitments', 'report: stages']);
    }
  });

  it('give the sponsor a Run without Tasks, since nothing is assigned to them', () => {
    expect(outline('sponsor')).toEqual(['today', 'plan: plan, team, plans, documents', 'run: commitments', 'report: stages']);
  });

  it('give clients and vendors the team and shared documents in Plan, their commitments in Run, and Stages', () => {
    for (const role of ['client_rep', 'vendor_rep'] as const) {
      expect(outline(role)).toEqual(['today', 'plan: team, documents', 'run: commitments', 'report: stages']);
    }
  });

  it('show no Run to an observer or to someone without a project role, and no Report to the latter', () => {
    expect(outline('observer')).toEqual(['today', 'plan: team, documents', 'report: stages']);
    expect(outline(null)).toEqual(['today', 'plan: team, documents']);
  });

  it('move every page a role was offered into a space, and add none', () => {
    for (const role of ROLES) {
      expect([...pagesFor(role, reads)].sort(), String(role)).toEqual([...BEFORE[role ?? 'none']!].sort());
      const inSpaces = spacesFor(role, reads).flatMap((s) => (s.pages.length ? s.pages : [s.home]));
      expect(inSpaces, String(role)).toEqual(pagesFor(role, reads));
    }
  });

  it('never offer a page the role cannot use', () => {
    expect(pagesFor('sponsor', reads)).not.toContain('tasks');
    expect(pagesFor(null, reads)).not.toContain('commitments');
    expect(pagesFor(null, reads)).not.toContain('stages');
    for (const role of ['client_rep', 'vendor_rep', 'observer'] as const) {
      expect(pagesFor(role, reads)).not.toContain('plan');
      expect(pagesFor(role, reads)).not.toContain('tasks');
      expect(pagesFor(role, reads)).not.toContain('plans');
    }
    expect(pagesFor('observer', reads)).not.toContain('commitments');
  });

  it('offer Documents only to someone who can read the text of a document', () => {
    expect(outline(null, readsNone)).toEqual(['today', 'plan: team']);
    expect(outline('client_rep', readsNone)).toEqual(['today', 'plan: team', 'run: commitments', 'report: stages']);
    expect(pagesFor('team', readsNone)).not.toContain('documents');
    // The managers add the documents and read every one, whatever has loaded.
    expect(pagesFor('manager', readsNone)).toContain('documents');
    // While the documents load, roles that normally read them keep the link, so the list does not jump.
    expect(pagesFor('client_rep', loading)).toContain('documents');
    expect(pagesFor(null, loading)).not.toContain('documents');
  });

  it('open each space on Today’s own page or on its first sub-page', () => {
    const homes = (role: ProjectRole | null) => Object.fromEntries(spacesFor(role, reads).map((s) => [s.key, s.home]));
    expect(homes('manager')).toEqual({ today: 'overview', plan: 'plan', run: 'tasks', report: 'stages' });
    expect(homes('sponsor')).toEqual({ today: 'overview', plan: 'plan', run: 'commitments', report: 'stages' });
    expect(homes('client_rep')).toEqual({ today: 'overview', plan: 'team', run: 'commitments', report: 'stages' });
    expect(homes(null)).toEqual({ today: 'overview', plan: 'team' });
  });

  it('keep the spaces in one order for everyone, with Today first', () => {
    const order: Space[] = ['today', 'plan', 'run', 'report'];
    for (const role of ROLES) {
      const keys = spacesFor(role, reads).map((s) => s.key);
      expect(keys[0]).toBe('today');
      expect(keys).toEqual(order.filter((k) => keys.includes(k)));
    }
  });

  it('land everyone on Today', () => {
    expect(LANDING).toBe('/overview');
  });
});

describe('where a path belongs', () => {
  it('matches a page and the pages under it, and nothing else', () => {
    expect(sectionFor('/plan')).toBe('plan');
    expect(sectionFor('/documents/abc/facts')).toBe('documents');
    expect(sectionFor('/plans/charter')).toBe('plans');
    expect(sectionFor('/planner')).toBeNull();
    expect(sectionFor('/invite/123')).toBeNull();
  });

  it('puts every page in one space', () => {
    expect(spaceOf('overview')).toBe('today');
    expect(spaceOf('plan')).toBe('plan');
    expect(spaceOf('documents')).toBe('plan');
    expect(spaceOf('plans')).toBe('plan');
    expect(spaceOf('team')).toBe('plan');
    expect(spaceOf('tasks')).toBe('run');
    expect(spaceOf('commitments')).toBe('run');
    expect(spaceOf('stages')).toBe('report');
  });

  it('marks the link to the open page as the page, and a link that holds it as current', () => {
    expect(currentness('/documents', '/documents', true)).toBe('page');
    expect(currentness('/documents/abc', '/documents', true)).toBe('true');
    expect(currentness('/team', '/plan', true)).toBe('true');
    expect(currentness('/tasks', '/plan', false)).toBeUndefined();
  });
});

describe('on a phone', () => {
  const homes = (role: ProjectRole | null) => Object.fromEntries(spacesFor(role, reads).map((s) => [s.key, phoneHome(s)]));

  it('opens a space with several pages on its home, which lists them, and a space with one page on that page', () => {
    expect(homes('manager')).toEqual({ today: '/overview', plan: '/space/plan', run: '/space/run', report: '/stages' });
    expect(homes('sponsor')).toEqual({ today: '/overview', plan: '/space/plan', run: '/commitments', report: '/stages' });
    expect(homes('client_rep')).toEqual({ today: '/overview', plan: '/space/plan', run: '/commitments', report: '/stages' });
    expect(homes(null)).toEqual({ today: '/overview', plan: '/space/plan' });
    expect(homes(null)).not.toEqual(expect.objectContaining({ run: expect.anything() }));
    // Without a document shared with them, an owner's Plan holds the Team alone, so it opens there.
    expect(Object.fromEntries(spacesFor(null, readsNone).map((s) => [s.key, phoneHome(s)]))).toEqual({ today: '/overview', plan: '/team' });
  });

  it('knows a space’s home from its path', () => {
    expect(spaceHomeOf('/space/plan')).toBe('plan');
    expect(spaceHomeOf('/space/run')).toBe('run');
    expect(spaceHomeOf('/space/elsewhere')).toBeNull();
    expect(spaceHomeOf('/plan')).toBeNull();
  });

  it('gives every pushed screen a back button to the screen it came from, and a tab’s own screen none', () => {
    const manager = spacesFor('manager', reads);
    expect(phoneParent('/overview', manager)).toBeNull();
    expect(phoneParent('/space/plan', manager)).toBeNull();
    expect(phoneParent('/stages', manager)).toBeNull();
    expect(phoneParent('/plan', manager)).toEqual({ kind: 'space', space: 'plan', href: '/space/plan' });
    expect(phoneParent('/commitments', manager)).toEqual({ kind: 'space', space: 'run', href: '/space/run' });
    expect(phoneParent('/documents/abc', manager)).toEqual({ kind: 'page', section: 'documents', href: '/documents' });
    // An outgoing document goes back to the view that lists it, not to the sources.
    expect(phoneParent('/documents/outgoing/abc', manager, true)).toEqual({ kind: 'page', section: 'documents', href: '/documents?view=outgoing' });
    expect(phoneParent('/documents/outgoing/abc', spacesFor('client_rep', reads), false)).toEqual({ kind: 'page', section: 'documents', href: '/documents?view=sent' });
    expect(phoneParent('/documents/review', manager, true)).toEqual({ kind: 'page', section: 'documents', href: '/documents' });
    expect(phoneParent('/plans/charter', manager)).toEqual({ kind: 'page', section: 'plans', href: '/plans' });
    expect(phoneParent('/team/party', manager)).toEqual({ kind: 'page', section: 'team', href: '/team' });
    expect(phoneParent('/overview/brief/1', manager)).toEqual({ kind: 'space', space: 'today', href: '/overview' });
    expect(phoneParent('/settings', manager)).toEqual({ kind: 'space', space: 'today', href: '/overview' });
    expect(phoneParent('/settings/project', manager)).toEqual({ kind: 'space', space: 'today', href: '/overview' });
    // The sponsor's Run holds Commitments alone, so Commitments is the tab's own screen.
    expect(phoneParent('/commitments', spacesFor('sponsor', reads))).toBeNull();
    expect(phoneParent('/invite/1', manager)).toBeNull();
  });
});
