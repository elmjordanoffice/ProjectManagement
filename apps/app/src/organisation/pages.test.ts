import { describe, expect, it } from 'vitest';
import { ORG_PAGE_HREF, organisationPages, orgPageOf, REPORT_TEMPLATES_HREF } from './pages';

describe('the Organisation area’s pages (docs/delivery-and-agile.md section 4.7)', () => {
  it('offers owners and admins every page, a portfolio lead Projects alone, and members and guests none', () => {
    expect(organisationPages('owner')).toEqual(['members', 'projects', 'templates', 'settings']);
    expect(organisationPages('admin')).toEqual(['members', 'projects', 'templates', 'settings']);
    expect(organisationPages('portfolio_lead')).toEqual(['projects']);
    expect(organisationPages('member')).toEqual([]);
    expect(organisationPages('guest')).toEqual([]);
  });

  it('names each page by its address, and step 3c’s report templates are the Reports view of Templates', () => {
    expect(orgPageOf('/organisation/members')).toBe('members');
    expect(orgPageOf('/organisation')).toBeNull();
    expect(Object.values(ORG_PAGE_HREF)).toEqual(['/organisation/members', '/organisation/projects', '/organisation/templates', '/organisation/settings']);
    expect(REPORT_TEMPLATES_HREF).toBe('/organisation/templates?view=reports');
  });
});
