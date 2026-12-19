import { describe, expect, it } from 'vitest';
import { filterFrom, filtersOffered, pageOffered, viewFrom, viewHref, viewsOffered } from './views';

describe('the register pages’ views (docs/spaces-and-registers.md section 3.3)', () => {
  it('offer the managers every view of a page in order, empty or not', () => {
    expect(viewsOffered('risks', 'manager', null)).toEqual(['risks', 'raid']);
    expect(viewsOffered('stakeholders', 'co_manager', {})).toEqual(['register', 'communication']);
    // The change log and the decision log joined Scope and quality and Decisions and lessons at the places section 3.3 gives them.
    expect(viewsOffered('scope', 'manager', {})).toEqual(['deliverables', 'changes', 'benefits']);
    // Step 3h-b adds lessons from other projects, the managers' alone (docs/knowledge-and-archive.md section 14.2).
    expect(viewsOffered('decisions', 'manager', {})).toEqual(['log', 'lessons', 'from-others']);
    expect(filtersOffered('manager', null)).toEqual(['issues', 'assumptions', 'dependencies']);
  });

  it('offer anyone else only the views that hold an entry they may read, and a page only while one view is left', () => {
    const reach = { raid: true, dependencies: true, communication: true };
    expect(viewsOffered('risks', 'team', reach)).toEqual(['raid']);
    expect(filtersOffered('team', reach)).toEqual(['dependencies']);
    expect(viewsOffered('stakeholders', 'team', { ...reach, register: true })).toEqual(['communication']);
    expect(viewsOffered('stakeholders', 'sponsor', { register: true })).toEqual(['register']);
    expect(pageOffered('scope', 'team', reach)).toBe(false);
    // The change log is never theirs; the decision log is while a decision involves them.
    expect(viewsOffered('scope', 'sponsor', { deliverables: true, changes: true })).toEqual(['deliverables']);
    expect(viewsOffered('decisions', 'team', { log: true })).toEqual(['log']);
    expect(viewsOffered('decisions', 'sponsor', { log: false, lessons: true })).toEqual(['lessons']);
    expect(viewsOffered('decisions', 'team', { log: true, 'from-others': true })).toEqual(['log']);
    expect(pageOffered('risks', 'client_rep', { risks: true })).toBe(false);
    expect(pageOffered('risks', 'observer', { risks: true })).toBe(false);
    expect(pageOffered('risks', null, { risks: true })).toBe(false);
  });

  it('open the view the address names when it is offered, and the first offered view otherwise', () => {
    expect(viewFrom('risks', 'raid', ['risks', 'raid'])).toBe('raid');
    expect(viewFrom('risks', 'lessons', ['risks', 'raid'])).toBe('risks');
    expect(viewFrom('risks', undefined, ['raid'])).toBe('raid');
    expect(viewFrom('risks', 'risks', [])).toBeNull();
    expect(filterFrom('assumptions', ['issues', 'assumptions'])).toBe('assumptions');
    expect(filterFrom('dependencies', ['issues'])).toBeNull();
  });

  it('give each view and filter its own address, the default view needing none', () => {
    expect(viewHref('risks', 'risks', ['risks', 'raid'])).toBe('/plan/risks');
    expect(viewHref('risks', 'raid', ['risks', 'raid'], 'issues')).toBe('/plan/risks?view=raid&filter=issues');
    expect(viewHref('stakeholders', 'communication', ['register', 'communication'])).toBe('/plan/stakeholders?view=communication');
    expect(viewHref('decisions', 'lessons', ['log', 'lessons'])).toBe('/plan/decisions?view=lessons');
    expect(viewHref('scope', 'changes', ['deliverables', 'changes', 'benefits'])).toBe('/plan/scope?view=changes');
  });
});
