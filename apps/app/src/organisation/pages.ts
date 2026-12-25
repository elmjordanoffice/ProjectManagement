/**
 * The Organisation area's pages (docs/delivery-and-agile.md section 4.7; UX-42), and who is offered
 * each: owners and admins every page, a portfolio lead Projects alone, members and guests none. Kept
 * free of components so it can be checked on its own; the server refuses everyone else in any case.
 */
import type { OrgRole } from '@almodeer/domain';

export type OrgPage = 'members' | 'projects' | 'templates' | 'settings';

/** The pages in their order. */
export const ORG_PAGES: readonly OrgPage[] = ['members', 'projects', 'templates', 'settings'];

/** The area's own address: the list of its pages on a phone, its first page on a wider screen. */
export const ORGANISATION_HOME = '/organisation';

export const ORG_PAGE_HREF: Record<OrgPage, string> = {
  members: '/organisation/members',
  projects: '/organisation/projects',
  templates: '/organisation/templates',
  settings: '/organisation/settings',
};

/** Step 3c's report templates, which moved into Templates: its Reports view. */
export const REPORT_TEMPLATES_HREF = `${ORG_PAGE_HREF.templates}?view=reports`;

/** The pages an organisation role is offered. */
export function organisationPages(role: OrgRole): OrgPage[] {
  if (role === 'owner' || role === 'admin') return [...ORG_PAGES];
  if (role === 'portfolio_lead') return ['projects'];
  return [];
}

/** The page an address of the area names, if any. */
export function orgPageOf(pathname: string): OrgPage | null {
  return ORG_PAGES.find((p) => pathname === ORG_PAGE_HREF[p]) ?? null;
}

/** The page the area's own address leads on to at once: the first, where the sidebar has them. A phone shows the list there, unless Projects is all there is. */
export function organisationLeadsTo(role: OrgRole, phone: boolean): OrgPage | null {
  const pages = organisationPages(role);
  return phone && pages.some((page) => page !== 'projects') ? null : (pages[0] ?? null);
}
