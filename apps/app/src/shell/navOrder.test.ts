import { describe, expect, it } from 'vitest';
import type { ProjectRole } from '@almodeer/domain';
import { landingFor, pagesFor, phoneSplit, sectionFor, tabsBeforeDeputy } from './navOrder';

const reads = { readsDocuments: true };
const readsNone = { readsDocuments: false };
const loading = { readsDocuments: null };

describe('each role’s navigation', () => {
  it('keeps the managers’ sidebar order exactly, and lands them on the plan', () => {
    for (const role of ['manager', 'co_manager'] as const) {
      expect(pagesFor(role, reads)).toEqual(['plan', 'tasks', 'overview', 'documents', 'plans', 'commitments', 'team', 'stages']);
      expect(landingFor(role)).toBe('/plan');
    }
  });

  it('puts every other role’s landing page first, then their pages in order of use', () => {
    expect(pagesFor('team', reads)).toEqual(['tasks', 'commitments', 'plan', 'plans', 'documents', 'team', 'overview', 'stages']);
    expect(pagesFor('sponsor', reads)).toEqual(['overview', 'plan', 'plans', 'commitments', 'documents', 'team', 'stages']);
    for (const role of ['client_rep', 'vendor_rep'] as const) expect(pagesFor(role, reads)).toEqual(['overview', 'commitments', 'documents', 'team', 'stages']);
    expect(pagesFor(null, reads)).toEqual(['overview', 'team', 'documents']);
    expect(landingFor('team')).toBe('/tasks');
    expect(landingFor('sponsor')).toBe('/overview');
    expect(landingFor('client_rep')).toBe('/overview');
    expect(landingFor(null)).toBe('/overview');
  });

  it('never offers a page the role cannot use', () => {
    // Nothing assigned to a sponsor, and no commitments or plan for those without a project role.
    expect(pagesFor('sponsor', reads)).not.toContain('tasks');
    expect(pagesFor(null, reads)).not.toContain('commitments');
    // Clients and vendors do not see the plan, the plan set or the readiness work behind it.
    for (const role of ['client_rep', 'vendor_rep', 'observer'] as const) {
      expect(pagesFor(role, reads)).not.toContain('plan');
      expect(pagesFor(role, reads)).not.toContain('tasks');
      expect(pagesFor(role, reads)).not.toContain('plans');
    }
  });

  it('offers Documents only to someone who can read the text of a document', () => {
    expect(pagesFor(null, readsNone)).toEqual(['overview', 'team']);
    expect(pagesFor('client_rep', readsNone)).not.toContain('documents');
    expect(pagesFor('team', readsNone)).not.toContain('documents');
    // The managers add the documents and read every one, whatever has loaded.
    expect(pagesFor('manager', readsNone)).toContain('documents');
    // While the documents load, roles that normally read them keep the link, so the list does not jump.
    expect(pagesFor('client_rep', loading)).toContain('documents');
    expect(pagesFor(null, loading)).not.toContain('documents');
  });
});

describe('the phone tabs', () => {
  const split = (role: ProjectRole | null, facts = reads) => phoneSplit(role, facts);

  it('give each role its landing page, its next page, then one after Deputy, and the rest under More in sidebar order', () => {
    expect(split('manager')).toEqual({ tabs: ['plan', 'overview', 'commitments'], more: ['tasks', 'documents', 'plans', 'team', 'stages'] });
    expect(split('co_manager').tabs).toEqual(['plan', 'overview', 'commitments']);
    expect(split('team')).toEqual({ tabs: ['tasks', 'commitments', 'plan'], more: ['plans', 'documents', 'team', 'overview', 'stages'] });
    expect(split('sponsor')).toEqual({ tabs: ['overview', 'plan', 'commitments'], more: ['plans', 'documents', 'team', 'stages'] });
    expect(split('client_rep')).toEqual({ tabs: ['overview', 'commitments', 'documents'], more: ['team', 'stages'] });
    expect(split('vendor_rep')).toEqual({ tabs: ['overview', 'commitments', 'documents'], more: ['team', 'stages'] });
  });

  it('give someone without a project role no More when nothing is left for it', () => {
    expect(split(null)).toEqual({ tabs: ['overview', 'team', 'documents'], more: [] });
    expect(split(null, readsNone)).toEqual({ tabs: ['overview', 'team'], more: [] });
  });

  it('keep Deputy in the middle of the bar', () => {
    expect(tabsBeforeDeputy(3)).toBe(2);
    expect(tabsBeforeDeputy(2)).toBe(1);
    expect(tabsBeforeDeputy(1)).toBe(1);
  });

  it('agree with the sidebar: every page is a tab or under More, once', () => {
    const roles: (ProjectRole | null)[] = ['manager', 'co_manager', 'team', 'sponsor', 'client_rep', 'vendor_rep', 'observer', null];
    for (const role of roles) {
      const { tabs, more } = split(role);
      expect([...tabs, ...more].sort()).toEqual([...pagesFor(role, reads)].sort());
    }
  });
});

describe('which page a path belongs to', () => {
  it('matches a page and the pages under it, and nothing else', () => {
    expect(sectionFor('/plan')).toBe('plan');
    expect(sectionFor('/documents/abc/facts')).toBe('documents');
    expect(sectionFor('/plans/charter')).toBe('plans');
    expect(sectionFor('/planner')).toBeNull();
    expect(sectionFor('/invite/123')).toBeNull();
  });
});
