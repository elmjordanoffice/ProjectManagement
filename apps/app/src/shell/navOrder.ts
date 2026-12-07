/**
 * Which pages each project role is offered, in the order that role uses them (docs/design-system.md,
 * "Navigation"). One ordered list per role drives the desktop sidebar, the tablet strip, the phone
 * tabs, the More sheet, the command palette's "Go to" and where the person lands, so they never
 * disagree. Kept free of icons and components so it can be checked on its own.
 */
import type { ProjectRole } from '@almodeer/domain';

export type Section = 'plan' | 'tasks' | 'overview' | 'documents' | 'plans' | 'commitments' | 'team' | 'stages';

export type SectionHref = `/${Section}`;

/** Who sees the plan and its tasks (the same rule the database enforces). */
export const PLAN_ROLES: readonly ProjectRole[] = ['manager', 'co_manager', 'team', 'sponsor'];

interface RoleNav {
  /** Every page the role is offered, in order. The first is where they land. */
  pages: readonly Section[];
  /** The pages beside Deputy on a phone, in order: two before it and one after. The rest go under More. */
  tabs: readonly Section[];
}

/** The people without a role on this project: organisation owners, administrators and portfolio leads. */
type NavRole = ProjectRole | 'none';

/**
 * Each role's list. To add a page (Phase 3 adds Decisions after Commitments), add it to Section and
 * put it in each list that should offer it; on a phone it falls under More unless it is a tab.
 */
const ROLE_NAV: Record<NavRole, RoleNav> = {
  // The order a project manager works in, as chosen with the owner; they land on the plan.
  manager: {
    pages: ['plan', 'tasks', 'overview', 'documents', 'plans', 'commitments', 'team', 'stages'],
    tabs: ['plan', 'overview', 'commitments'],
  },
  co_manager: {
    pages: ['plan', 'tasks', 'overview', 'documents', 'plans', 'commitments', 'team', 'stages'],
    tabs: ['plan', 'overview', 'commitments'],
  },
  team: {
    pages: ['tasks', 'commitments', 'plan', 'plans', 'documents', 'team', 'overview', 'stages'],
    tabs: ['tasks', 'commitments', 'plan'],
  },
  // The sponsor is assigned no work and cannot edit, so Tasks is not offered.
  sponsor: {
    pages: ['overview', 'plan', 'plans', 'commitments', 'documents', 'team', 'stages'],
    tabs: ['overview', 'plan', 'commitments'],
  },
  client_rep: {
    pages: ['overview', 'commitments', 'documents', 'team', 'stages'],
    tabs: ['overview', 'commitments', 'documents'],
  },
  vendor_rep: {
    pages: ['overview', 'commitments', 'documents', 'team', 'stages'],
    tabs: ['overview', 'commitments', 'documents'],
  },
  // An observer has no plan and no commitments; they follow the project from the overview and stages.
  observer: {
    pages: ['overview', 'team', 'documents', 'stages'],
    tabs: ['overview', 'team', 'documents'],
  },
  none: {
    pages: ['overview', 'team', 'documents'],
    tabs: ['overview', 'team', 'documents'],
  },
};

/** The roles that always have Documents: they add the documents and read every one. */
const DOCUMENT_ROLES: readonly ProjectRole[] = ['manager', 'co_manager'];

/** Roles whose list names Documents outright, so it is shown while the documents are still loading. */
const DOCUMENTS_EXPECTED: readonly NavRole[] = ['team', 'sponsor', 'client_rep', 'vendor_rep'];

export interface NavFacts {
  /**
   * Whether the person can read the text of at least one document; null while the documents load.
   * Documents is offered only then, because a page of locked cards or no cards is a dead end.
   */
  readsDocuments: boolean | null;
}

function offered(section: Section, role: ProjectRole | null, facts: NavFacts): boolean {
  if (section !== 'documents' || (role && DOCUMENT_ROLES.includes(role))) return true;
  if (facts.readsDocuments === null) return DOCUMENTS_EXPECTED.includes(role ?? 'none');
  return facts.readsDocuments;
}

/** The pages a role is offered, in its order. */
export function pagesFor(role: ProjectRole | null, facts: NavFacts): Section[] {
  return ROLE_NAV[role ?? 'none'].pages.filter((s) => offered(s, role, facts));
}

/** On a phone: the pages beside Deputy, and the rest under More in the same order as the sidebar. */
export function phoneSplit(role: ProjectRole | null, facts: NavFacts): { tabs: Section[]; more: Section[] } {
  const pages = pagesFor(role, facts);
  const tabs = ROLE_NAV[role ?? 'none'].tabs.filter((s) => pages.includes(s));
  return { tabs, more: pages.filter((s) => !tabs.includes(s)) };
}

/**
 * How many tabs sit before Deputy: two, so Deputy is the centre button, or one when only two pages
 * are tabs (someone without a project role whose documents are not shared with them), so Deputy
 * stays in the middle rather than at the bar's end.
 */
export function tabsBeforeDeputy(tabCount: number): number {
  return Math.min(2, Math.ceil(tabCount / 2));
}

/** Where someone lands: the first page of their list. */
export function landingFor(role: ProjectRole | null): SectionHref {
  return `/${ROLE_NAV[role ?? 'none'].pages[0]!}`;
}

const SECTIONS: readonly Section[] = ['plan', 'tasks', 'overview', 'documents', 'plans', 'commitments', 'team', 'stages'];

/** The page a path belongs to, whether or not the person's list offers it. */
export function sectionFor(pathname: string): Section | null {
  return SECTIONS.find((s) => pathname === `/${s}` || pathname.startsWith(`/${s}/`)) ?? null;
}
