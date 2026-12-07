/**
 * The four spaces, Today, Plan, Run and Report, and the pages each project role is offered in them
 * (docs/design-system.md section 8; docs/spaces-and-registers.md sections 3.3 to 3.6). One ordered
 * list drives the desktop sidebar, the tablet rail, the phone tab bar, the sub-page rows, the
 * command palette's "Go to" and where the person lands, so they never disagree. Kept free of icons
 * and components so it can be checked on its own.
 */
import type { ProjectRole } from '@almodeer/domain';

export type Section = 'plan' | 'tasks' | 'overview' | 'documents' | 'plans' | 'commitments' | 'team' | 'stages';

export type SectionHref = `/${Section}`;

export type Space = 'today' | 'plan' | 'run' | 'report';

/** Who sees the plan and its tasks (the same rule the database enforces). */
export const PLAN_ROLES: readonly ProjectRole[] = ['manager', 'co_manager', 'team', 'sponsor'];

/** The spaces in their fixed order, in both languages: the order of the tabs, the rail and the sidebar. */
export const SPACES: readonly Space[] = ['today', 'plan', 'run', 'report'];

/**
 * The pages built so far in each space, in the order of its sub-pages (docs/design-system.md
 * section 8.1). Today is one page, the Overview, with no sub-pages. Step 3b adds the registers and
 * its other new sub-pages at their places in these lists.
 */
const IN_SPACE: Record<Space, readonly Section[]> = {
  today: ['overview'],
  plan: ['plan', 'team', 'plans', 'documents'],
  run: ['tasks', 'commitments'],
  report: ['stages'],
};

/** The people without a role on this project: organisation owners, administrators and portfolio leads. */
type NavRole = ProjectRole | 'none';

/**
 * The pages each role may use. A page the role cannot use is not offered in any space, so nobody
 * follows a link to an empty "not for you" page, and a space with none of the role's pages is not
 * shown at all.
 */
const ROLE_PAGES: Record<NavRole, readonly Section[]> = {
  manager: ['overview', 'plan', 'team', 'plans', 'documents', 'tasks', 'commitments', 'stages'],
  co_manager: ['overview', 'plan', 'team', 'plans', 'documents', 'tasks', 'commitments', 'stages'],
  team: ['overview', 'plan', 'team', 'plans', 'documents', 'tasks', 'commitments', 'stages'],
  // The sponsor is assigned no work and cannot edit, so Tasks is not offered.
  sponsor: ['overview', 'plan', 'team', 'plans', 'documents', 'commitments', 'stages'],
  // Clients and vendors see neither the plan nor the plan set; Stages shows them the track only.
  client_rep: ['overview', 'team', 'documents', 'commitments', 'stages'],
  vendor_rep: ['overview', 'team', 'documents', 'commitments', 'stages'],
  // An observer has no plan and no commitments, so no Run: they follow the project from the overview and stages.
  observer: ['overview', 'team', 'documents', 'stages'],
  none: ['overview', 'team', 'documents'],
};

/** The roles that always have Documents: they add the documents and read every one. */
const DOCUMENT_ROLES: readonly ProjectRole[] = ['manager', 'co_manager'];

/** Roles that normally read documents, so Documents is shown while the documents are still loading. */
const DOCUMENTS_EXPECTED: readonly NavRole[] = ['team', 'sponsor', 'client_rep', 'vendor_rep'];

export interface NavFacts {
  /**
   * Whether the person can read the text of at least one document; null while the documents load.
   * Documents is offered only then, because a page of locked cards or no cards is a dead end.
   */
  readsDocuments: boolean | null;
}

function offered(section: Section, role: ProjectRole | null, facts: NavFacts): boolean {
  if (!ROLE_PAGES[role ?? 'none'].includes(section)) return false;
  if (section !== 'documents' || (role && DOCUMENT_ROLES.includes(role))) return true;
  if (facts.readsDocuments === null) return DOCUMENTS_EXPECTED.includes(role ?? 'none');
  return facts.readsDocuments;
}

export interface SpaceNav {
  key: Space;
  /**
   * Where the space's tab and name lead. Today is its own page; until step 3b gives Plan, Run and
   * Report homes of their own, each opens on the first of its sub-pages the role is offered.
   */
  home: Section;
  /** The space's sub-pages the role is offered, in order. Today has none. */
  pages: Section[];
}

/** The spaces a role is offered, each with its sub-pages, in order. */
export function spacesFor(role: ProjectRole | null, facts: NavFacts): SpaceNav[] {
  return SPACES.flatMap((key) => {
    const pages = IN_SPACE[key].filter((s) => offered(s, role, facts));
    if (pages.length === 0) return [];
    return [{ key, home: pages[0]!, pages: key === 'today' ? [] : pages }];
  });
}

/** Every page a role is offered, in the order of the spaces and their sub-pages. */
export function pagesFor(role: ProjectRole | null, facts: NavFacts): Section[] {
  return SPACES.flatMap((key) => IN_SPACE[key].filter((s) => offered(s, role, facts)));
}

/** The space a page belongs to. */
export function spaceOf(section: Section): Space {
  return SPACES.find((key) => IN_SPACE[key].includes(section))!;
}

/** Where everyone lands: Today (decisions E1 and E10). */
export const LANDING: SectionHref = `/${IN_SPACE.today[0]!}`;

const SECTIONS: readonly Section[] = ['plan', 'tasks', 'overview', 'documents', 'plans', 'commitments', 'team', 'stages'];

/** The page a path belongs to, whether or not the person is offered it. */
export function sectionFor(pathname: string): Section | null {
  return SECTIONS.find((s) => pathname === `/${s}` || pathname.startsWith(`/${s}/`)) ?? null;
}

/** The home of a space on a phone, where a space with several pages lists them. */
export const SPACE_HOME_PREFIX = '/space/';

/**
 * Where a space's tab leads on a phone: Today's own page; the space's home, which lists its pages,
 * when it holds several; or its one page.
 */
export function phoneHome(space: SpaceNav): string {
  if (space.key === 'today') return `/${space.home}`;
  return space.pages.length > 1 ? `${SPACE_HOME_PREFIX}${space.key}` : `/${space.home}`;
}

/** The space whose home a path is, on a phone: /space/plan is Plan's. */
export function spaceHomeOf(pathname: string): Space | null {
  if (!pathname.startsWith(SPACE_HOME_PREFIX)) return null;
  const key = pathname.slice(SPACE_HOME_PREFIX.length);
  return SPACES.includes(key as Space) ? (key as Space) : null;
}

/** What a phone screen's back button returns to: a space, by its name, or a page, by its own. */
export type Parent = { kind: 'space'; space: Space; href: string } | { kind: 'page'; section: Section; href: string };

/** Where an outgoing document sits among the Documents views: Outgoing for the managers, Sent for everyone else. */
const OUTGOING_PREFIX = '/documents/outgoing/';

/**
 * The screen a phone screen was pushed from, as its back button names it, or null for a tab's own
 * screen. A space's page goes back to the space's home when the space lists several; a page inside
 * a page (a document, a plan, a party) to that page, and an outgoing document to the view it is
 * listed in, Outgoing for the managers (`manages`) and Sent for everyone else; a meeting brief and
 * the settings to Today.
 */
export function phoneParent(pathname: string, spaces: SpaceNav[], manages = false): Parent | null {
  if (spaceHomeOf(pathname)) return null;
  if (pathname === '/settings' || pathname.startsWith('/settings/')) return { kind: 'space', space: 'today', href: LANDING };
  const section = sectionFor(pathname);
  if (!section) return null;
  const space = spaceOf(section);
  if (space === 'today') return pathname === LANDING ? null : { kind: 'space', space, href: LANDING };
  if (pathname.startsWith(OUTGOING_PREFIX)) return { kind: 'page', section, href: `/documents?view=${manages ? 'outgoing' : 'sent'}` };
  if (pathname !== `/${section}`) return { kind: 'page', section, href: `/${section}` };
  const offered = spaces.find((s) => s.key === space);
  return offered && offered.pages.length > 1 ? { kind: 'space', space, href: `${SPACE_HOME_PREFIX}${space}` } : null;
}

/**
 * How a link is marked for screen readers while `pathname` is open: "page" when it leads to the open
 * page itself, "true" when it holds the open page (a space, or Documents while a document is open),
 * and nothing otherwise.
 */
export function currentness(pathname: string, href: string, holds: boolean): 'page' | 'true' | undefined {
  if (pathname === href) return 'page';
  return holds ? 'true' : undefined;
}
