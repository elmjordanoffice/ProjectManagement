/**
 * The four spaces, Today, Plan, Run and Report, and the pages each project role is offered in them
 * (docs/design-system.md section 8; docs/spaces-and-registers.md sections 3.3 to 3.7). One ordered
 * list drives the desktop sidebar, the tablet rail, the phone tab bar, each
 * space's home, search's "Go to" and where the person lands, so they never disagree.
 * Kept free of icons and components so it can be checked on its own.
 */
import type { AgileNav, OrgRole, ProjectRole } from '@almodeer/domain';
import { GUEST_PROJECT_ROLES } from '@almodeer/domain/roles';
import { inKnowledge } from '../knowledge/place';
import { ORGANISATION_HOME, ORG_PAGE_HREF } from '../organisation/pages';
import { pageOffered, REGISTER_PAGES, type Reach, type RegisterPage } from '../registers/views';

export type Section =
  | 'today'
  | 'schedule'
  | 'whatIf'
  | 'backlog'
  | 'contract'
  | 'scope'
  | 'risks'
  | 'rehearsal'
  | 'team'
  | 'stakeholders'
  | 'budget'
  | 'plans'
  | 'documents'
  | 'sprint'
  | 'flow'
  | 'tasks'
  | 'commitments'
  | 'conversation'
  | 'decisions'
  | 'lessons'
  | 'notHeard'
  | 'stages'
  | 'reports'
  | 'health'
  | 'sponsorView'
  | 'sponsorHome';

export type Space = 'today' | 'plan' | 'run' | 'report';

/** Who sees the plan and its tasks (the same rule the database enforces). */
export const PLAN_ROLES: readonly ProjectRole[] = ['manager', 'co_manager', 'team', 'sponsor'];

/** The spaces in their fixed order, in both languages: the order of the tabs, the rail and the sidebar. */
export const SPACES: readonly Space[] = ['today', 'plan', 'run', 'report'];

/**
 * Each page's one home: its address inside its space (docs/spaces-and-registers.md sections 3.3 and
 * 3.4). Views are not pages: each is a `?view=` on its page's address.
 */
export const PAGE_HREF: Record<Section, string> = {
  today: '/today',
  schedule: '/plan/schedule',
  whatIf: '/plan/what-if',
  backlog: '/plan/backlog',
  contract: '/plan/contract',
  scope: '/plan/scope',
  risks: '/plan/risks',
  rehearsal: '/plan/rehearsal',
  team: '/plan/team',
  stakeholders: '/plan/stakeholders',
  budget: '/plan/budget',
  plans: '/plan/plans',
  documents: '/plan/documents',
  sprint: '/run/sprint',
  flow: '/run/flow',
  tasks: '/run/tasks',
  commitments: '/run/commitments',
  conversation: '/run/conversation',
  decisions: '/run/decisions',
  lessons: '/run/lessons',
  notHeard: '/run/not-heard',
  stages: '/report/stages',
  reports: '/report/reports',
  health: '/report/health',
  sponsorView: '/report/sponsor',
  sponsorHome: '/sponsor',
};

/** Where an agreed change of the contract's date is recorded, with the day that was asked for. */
export const agreedChangeHref = (on: string) => `/settings/project?agreed=${on}`;

/**
 * The pages of each space, in the one order every list of them has, from the menu to its home and search
 * (docs/spaces-and-registers.md section 3.3): in Plan the Schedule first, and each page that stands in another right after it.
 * Today is one page with no sub-pages. Work in sprints adds Backlog beside the Schedule, since both answer "how will we deliver
 * it?", and Sprint first in Run, or Flow in its place in continuous flow (docs/delivery-and-agile.md section 3.2).
 */
const IN_SPACE: Record<Space, readonly Section[]> = {
  today: ['today', 'sponsorHome'],
  plan: ['schedule', 'whatIf', 'backlog', 'contract', 'documents', 'scope', 'plans', 'budget', 'team', 'stakeholders', 'risks', 'rehearsal'],
  run: ['sprint', 'flow', 'tasks', 'commitments', 'notHeard', 'conversation', 'decisions', 'lessons'],
  report: ['reports', 'sponsorView', 'stages', 'health'],
};

/**
 * The pages that stand in another one, and so have no line of their own in the menu: a `view` of it, beside its other views, or
 * a page of its own that a button or a link in its head `opens`. Whoever isn't offered the page that holds it has the line
 * itself: Documents for everyone who reads no Contract, and the lessons for whoever reads them and no decision.
 */
const HELD: Partial<Record<Section, { in: Section; as: 'view' | 'opens' }>> = {
  whatIf: { in: 'schedule', as: 'opens' },
  documents: { in: 'contract', as: 'view' },
  stakeholders: { in: 'team', as: 'view' },
  rehearsal: { in: 'risks', as: 'opens' },
  notHeard: { in: 'commitments', as: 'view' },
  lessons: { in: 'decisions', as: 'view' },
  sponsorView: { in: 'reports', as: 'opens' },
};

/** The page a page stands in, of those there are for the person, and how; null for one with a line of its own. */
export function heldIn(page: Section, among: readonly string[]): { in: Section; as: 'view' | 'opens' } | null {
  const held = HELD[page];
  return held && among.includes(held.in) ? held : null;
}

/** The people without a role on this project: organisation owners, administrators and portfolio leads. */
export type NavRole = ProjectRole | 'none';

/**
 * The pages each role may use (docs/spaces-and-registers.md section 3.6). A page the role cannot use
 * is not offered in any space, so nobody follows a link to an empty "not for you" page, and a space
 * with none of the role's pages is not shown at all.
 */
const ROLE_PAGES: Record<NavRole, readonly Section[]> = {
  // Contract holds the contract's dates and About the contract, which are the managers' to keep (step 3a).
  // Scope and quality's change log and the Budget are the managers' (docs/spaces-and-registers.md section 16).
  // Report → Health and What the sponsor sees are the managers' (decision E30; docs/reports-and-sponsor.md section 3).
  // The time machine, What if…, and the Rehearsal room are the managers' alone (decision E95; docs/foresight.md sections 3.1 and 3.3).
  // Run → Conversation is the managers' and the team's (docs/conversation.md section 9), and a guest's never (below).
  // Run → Not heard yet is the managers' alone (decision E102; docs/foresight.md section 8.4).
  // Backlog, Sprint and Flow are offered only as the project's approach gives them to the person (below).
  manager: ['today', 'schedule', 'backlog', 'whatIf', 'contract', 'scope', 'risks', 'rehearsal', 'team', 'stakeholders', 'budget', 'plans', 'documents', 'sprint', 'flow', 'tasks', 'commitments', 'conversation', 'decisions', 'lessons', 'notHeard', 'stages', 'reports', 'health', 'sponsorView'],
  co_manager: ['today', 'schedule', 'backlog', 'whatIf', 'contract', 'scope', 'risks', 'rehearsal', 'team', 'stakeholders', 'budget', 'plans', 'documents', 'sprint', 'flow', 'tasks', 'commitments', 'conversation', 'decisions', 'lessons', 'notHeard', 'stages', 'reports', 'health', 'sponsorView'],
  // The register pages and the lessons are offered to a team member and the sponsor only while they hold an entry the person may
  // read, and Decisions while a decision involves them (below).
  // Everyone but the managers is offered Reports once a report has been sent or shared to them (below).
  team: ['today', 'schedule', 'backlog', 'scope', 'risks', 'team', 'stakeholders', 'plans', 'documents', 'sprint', 'flow', 'tasks', 'commitments', 'conversation', 'decisions', 'lessons', 'stages', 'reports'],
  // The sponsor is assigned no work and cannot edit, so Tasks is not offered, and reads the budget's totals on
  // their own home, which takes the place of their Today (docs/reports-and-sponsor.md section 3).
  sponsor: ['sponsorHome', 'schedule', 'backlog', 'scope', 'risks', 'team', 'stakeholders', 'plans', 'documents', 'sprint', 'flow', 'commitments', 'decisions', 'lessons', 'stages', 'reports'],
  // Clients and vendors see neither the Schedule nor the plan set. Of the project's stages they would read one word, so no line
  // leads to Stages, and Report is theirs once a report or a closure pack has been sent to their party. The backlog's items
  // shared with their party are theirs to read.
  client_rep: ['today', 'backlog', 'team', 'documents', 'commitments', 'reports'],
  vendor_rep: ['today', 'backlog', 'team', 'documents', 'commitments', 'reports'],
  // An observer has no plan and no commitments, so no Run: they follow the project from Today, Stages and the reports shared with them.
  observer: ['today', 'team', 'documents', 'stages', 'reports'],
  // Owners, admins and portfolio leads already see readiness (app.sees_readiness), so they have Stages too.
  none: ['today', 'team', 'documents', 'stages'],
};

/** The roles that always have Documents: they add the documents and read every one. */
const DOCUMENT_ROLES: readonly ProjectRole[] = ['manager', 'co_manager'];

/** Roles that normally read documents, so Documents is shown while the documents are still loading. */
const DOCUMENTS_EXPECTED: readonly NavRole[] = ['team', 'sponsor', 'client_rep', 'vendor_rep'];

export interface NavFacts {
  /**
   * Whether the person can open at least one thing Documents holds: a source, a plan, a paper or a file; null while they load.
   * Documents is offered only then, because a page of locked cards or no cards is a dead end.
   */
  readsDocuments: boolean | null;
  /**
   * What each register view holds for the person (registerPages.reach), with the decision log's view
   * held while a decision involves them; null or absent while it loads, when a register page is offered
   * to the managers alone, who see every view, empty or not.
   */
  registers?: Reach | null;
  /**
   * Whether the person reads at least one decision; null while the decisions load. A team member or
   * the sponsor is offered Run → Decisions only then (docs/spaces-and-registers.md section 3.3); the
   * managers always are.
   */
  readsDecisions?: boolean | null;
  /**
   * Whether a report has been sent or shared to the person; null or absent while it loads. Everyone
   * but the managers is offered Report → Reports once one has, and keeps it from then
   * (docs/reports-and-sponsor.md section 3); the managers always are.
   */
  readsReports?: boolean | null;
  /**
   * What the project's approach offers the person (agileNav, docs/delivery-and-agile.md sections 3.3
   * and 3.4); null or absent while it loads, when no Backlog or Sprint is offered, so a step-by-step
   * project never shows a sprint page or word.
   */
  agile?: Pick<AgileNav, 'backlog' | 'sprint' | 'flow'> | null;
  /** False for a guest of the organisation, who doesn't read the team channel whatever their role on the project is (docs/conversation.md section 9). */
  readsChannel?: boolean;
}

const isRegisterPage = (section: Section): section is RegisterPage => (REGISTER_PAGES as readonly string[]).includes(section);

function offered(section: Section, role: ProjectRole | null, facts: NavFacts): boolean {
  if (!ROLE_PAGES[role ?? 'none'].includes(section)) return false;
  if (section === 'conversation') return facts.readsChannel !== false;
  if (section === 'backlog') return !!facts.agile?.backlog;
  if (section === 'sprint') return !!facts.agile?.sprint;
  if (section === 'flow') return !!facts.agile?.flow;
  if ((section === 'decisions' || section === 'lessons') && role && DOCUMENT_ROLES.includes(role)) return true;
  if (section === 'decisions') return facts.readsDecisions === true;
  if (section === 'lessons') return !!facts.registers?.lessons;
  if (isRegisterPage(section)) return pageOffered(section, role, facts.registers ?? null);
  if (section === 'reports' && !(role && DOCUMENT_ROLES.includes(role))) return facts.readsReports === true;
  if (section !== 'documents' || (role && DOCUMENT_ROLES.includes(role))) return true;
  if (facts.readsDocuments === null) return DOCUMENTS_EXPECTED.includes(role ?? 'none');
  return facts.readsDocuments;
}

/**
 * Whether a space opens on a home of its own, which says its sentence, shows its visual and lists
 * its sub-pages (docs/spaces-and-registers.md sections 3.1 and 3.2). Plan always does: every role has
 * a Plan sentence it may read. Run does for those who read the Schedule and the commitments, whose
 * work bar and sentence are its answer; a client's or vendor's Run holds their Commitments alone and
 * opens there, as their party's list carries no start dates to count what has started. Today is a
 * page itself. Report does for our own side, whether or not a report was given to them yet: the
 * managers, the sponsor, team members and observers read the status there (docs/reports-and-sponsor.md
 * section 4). A client's or vendor's holds Reports alone, so it opens there; the organisation's leaders
 * without a project role read no report, so theirs opens on Stages.
 */
function opensOnHome(space: Space, role: ProjectRole | null): boolean {
  if (space === 'plan') return true;
  if (space === 'run') return !!role && PLAN_ROLES.includes(role);
  if (space === 'report') return role !== null && !GUEST_PROJECT_ROLES.includes(role);
  return false;
}

/** A space's home, where it has one: /plan, /run and /report. */
export const SPACE_HOME: Partial<Record<Space, string>> = { plan: '/plan', run: '/run', report: '/report' };

export interface SpaceNav {
  key: Space;
  /** Where the space's tab and name lead: its home, or, for a space without one, its first page. */
  href: string;
  /** Whether `href` is the space's own home, which lists its sub-pages. */
  home: boolean;
  /** The space's sub-pages the role is offered, in order. Today has none. */
  pages: Section[];
  /** Those with a line of their own in the menu and a place on the space's home: the rest stand in one of them (`heldIn`). */
  lines: Section[];
}

/** The spaces a role is offered, each with its sub-pages, in order. */
export function spacesFor(role: ProjectRole | null, facts: NavFacts): SpaceNav[] {
  return SPACES.flatMap((key) => {
    const pages = IN_SPACE[key].filter((s) => offered(s, role, facts));
    if (pages.length === 0) return [];
    const home = opensOnHome(key, role);
    const under = key === 'today' ? [] : pages;
    return [{ key, href: home ? SPACE_HOME[key]! : PAGE_HREF[pages[0]!], home, pages: under, lines: under.filter((page) => !heldIn(page, under)) }];
  });
}

/** The space a page belongs to. */
export function spaceOf(section: Section): Space {
  return SPACES.find((key) => IN_SPACE[key].includes(section))!;
}

/** Where everyone lands: Today (decisions E1 and E10). */
export const LANDING = PAGE_HREF.today;

/** Today scoped to All my projects, every project the person holds a role on (docs/one-today.md section 4.1; decision E133). */
export const ALL_TODAY = '/today/all';

/** The portfolio, Organisation → Projects (docs/closure-and-portfolio.md section 6.1). */
export const PORTFOLIO = ORG_PAGE_HREF.projects;

/** Where a project is started. It belongs to no project, and none of the bars stand round it. */
export const NEW_PROJECT = '/projects/new';
/** The page that says what the archive will hold, and archives the project. */
export const ARCHIVE = `${PAGE_HREF.stages}/archive`;

/** Today's scope: All my projects, or the project open (docs/one-today.md section 4.1). Only Today reads it. */
export type TodayScope = 'all' | 'project';

/**
 * What decides where Today opens for a person (docs/one-today.md sections 3 and 4.2): whether All my
 * projects is offered to them, with a role on two or more projects not archived (decision E132); the
 * scope they last chose on this device; and whether they are sponsor on every project they hold, whose
 * short list worst first is their All my projects (decision E134).
 */
export interface TodayFacts {
  offered: boolean;
  scope: TodayScope;
  sponsorOnly: boolean;
}

/**
 * Where Today opens, for the Today tab and the sidebar's and the rail's Today (docs/one-today.md section
 * 4.1): All my projects while it is offered and chosen, which for a sponsor of every project they hold
 * is their short list; otherwise the project open's Today, which for a sponsor is their home, named by
 * the project when they have others to choose from, since /sponsor alone is then the short list.
 */
export function todayHref(role: ProjectRole | null, facts: TodayFacts | null, projectId: string | null = null): string {
  if (facts?.offered && facts.scope === 'all') return facts.sponsorOnly ? PAGE_HREF.sponsorHome : ALL_TODAY;
  if (role === 'sponsor') return facts?.offered && projectId ? `${PAGE_HREF.sponsorHome}?project=${projectId}` : PAGE_HREF.sponsorHome;
  return LANDING;
}

/**
 * Where someone lands: Today, in the scope they last chose on this device, All my projects the first
 * time (docs/one-today.md section 4.2); the sponsor's own home, which takes its place
 * (docs/reports-and-sponsor.md section 3); and for the organisation's owners, admins and portfolio leads
 * who hold no role on the project open, the portfolio, where a project's Today would hold little for
 * them (decision E125), unless they hold roles on two or more projects and chose All my projects.
 */
export function landingFor(role: ProjectRole | null, orgRole?: OrgRole | null, today: TodayFacts | null = null, projectId: string | null = null): string {
  if (today?.offered && today.scope === 'all') return todayHref(role, today, projectId);
  if (role === null && (orgRole === 'owner' || orgRole === 'admin' || orgRole === 'portfolio_lead')) return PORTFOLIO;
  return todayHref(role, today, projectId);
}

/**
 * Whether an address is in the Organisation area (docs/delivery-and-agile.md section 4.7), which is outside any project: while it
 * is open the frame stands round the organisation, with its pages in the place of a project's spaces, and without Deputy.
 */
export function inOrganisation(pathname: string): boolean {
  return pathname === ORGANISATION_HOME || pathname.startsWith(`${ORGANISATION_HOME}/`);
}

/**
 * Whether the frame stands round the organisation: in its own area, and for whoever holds no role on the project open also on the
 * pages that are of no project, since the one open there was never chosen by them.
 */
export const namesOrganisation = (pathname: string, follows: boolean): boolean => inOrganisation(pathname) || (follows && (inKnowledge(pathname) || pathname === '/settings'));

/** Whether a path is where somebody opens the app: a Today, or the organisation's projects for its leaders. What waits for them alone, such as an invitation, is said there. */
export const isFirstPage = (pathname: string): boolean => isLanding(pathname) || pathname === PORTFOLIO;

/** Whether a path is a Today: the one everyone lands on, All my projects, or the sponsor's home in its place. */
export function isLanding(pathname: string): boolean {
  return pathname === LANDING || pathname === ALL_TODAY || pathname === PAGE_HREF.sponsorHome;
}

const SECTIONS = Object.keys(PAGE_HREF) as Section[];

/** The page a path belongs to, whether or not the person is offered it. */
export function sectionFor(pathname: string): Section | null {
  return SECTIONS.find((s) => pathname === PAGE_HREF[s] || pathname.startsWith(`${PAGE_HREF[s]}/`)) ?? null;
}

/** The space whose home a path is: /plan is Plan's, /run Run's. */
export function spaceHomeOf(pathname: string): Space | null {
  return SPACES.find((s) => SPACE_HOME[s] === pathname) ?? null;
}

/** Whether a path is a page of the open project, which holds nothing while the person has no project. Today says how the first one starts. */
export function needsProject(pathname: string): boolean {
  if (pathname === LANDING || pathname === ALL_TODAY) return false;
  return sectionFor(pathname) !== null || Object.values(SPACE_HOME).some((home) => pathname === home || pathname.startsWith(`${home}/`));
}

/** Whether a page is the same whatever projects the person has: the Organisation area, Knowledge, their own settings, and starting a project. */
export function outsideProjects(pathname: string): boolean {
  return inOrganisation(pathname) || inKnowledge(pathname) || pathname === '/settings' || pathname === NEW_PROJECT;
}

/** Whether a role has a page, where it is a page of the project at all. What it holds for them the page says itself. */
export function mayOpen(pathname: string, role: ProjectRole | null): boolean {
  if (pathname === ALL_TODAY) return true;
  const theirs = ROLE_PAGES[role ?? 'none'];
  const section = sectionFor(pathname);
  if (section) return theirs.includes(section);
  const space = spaceHomeOf(pathname);
  return !space || IN_SPACE[space].some((page) => theirs.includes(page));
}

/** What a phone screen's back button returns to: a space, by its name, a page, by its own, the Organisation area's list of pages or one of them, or Knowledge. */
export type Parent =
  | { kind: 'space'; space: Space; href: string }
  | { kind: 'page'; section: Section; href: string }
  | { kind: 'organisation'; href: string; page?: 'projects' }
  | { kind: 'knowledge'; href: string };

/** Where an outgoing document sits among the Documents views: Outgoing for the managers, Sent for everyone else. */
const OUTGOING_PREFIX = `${PAGE_HREF.documents}/outgoing/`;

/** A client request's page sits in Scope and quality's Changes view. */
const CHANGE_PREFIX = `${PAGE_HREF.scope}/changes/`;

/**
 * A closure pack's page sits under Closing on Report → Stages for its managers; everyone else who reads a sent pack
 * (its party, the sponsor, a role it was shared with) finds it in Reports' Sent view (docs/closure-and-portfolio.md section 4.7).
 */
const PACK_PREFIX = `${PAGE_HREF.stages}/closure/`;

/**
 * The screen a phone screen was pushed from, as its back button names it, or null for a tab's own
 * screen. A space's page goes back to the space's home where the space has one, and one that another
 * page opens (What if…, the Rehearsal room) to that page; a page inside a page
 * (a document, a plan, a party) to that page, and an outgoing document to the view it is listed in,
 * Outgoing for the managers (`manages`) and Sent for everyone else, as a closure pack's page goes back to Reports' Sent
 * view for everyone but its managers; a meeting brief, the settings and
 * the Organisation area and Knowledge to Today, the area's pages to its list, and Knowledge's pages to it.
 */
export function phoneParent(pathname: string, spaces: SpaceNav[], manages = false): Parent | null {
  if (spaceHomeOf(pathname)) return null;
  if (pathname === '/settings' || pathname.startsWith('/settings/')) return { kind: 'space', space: 'today', href: LANDING };
  // The Organisation area is reached from the project’s menu on Today; each of its pages from its list of pages.
  if (pathname === '/organisation') return { kind: 'space', space: 'today', href: LANDING };
  // A project in the portfolio goes back to the portfolio (docs/closure-and-portfolio.md section 6.3).
  if (pathname.startsWith(`${PORTFOLIO}/`)) return { kind: 'organisation', href: PORTFOLIO, page: 'projects' };
  if (pathname.startsWith('/organisation/')) return { kind: 'organisation', href: '/organisation' };
  // Knowledge is reached from the project’s menu on Today; a lesson or a Library item goes back to it (docs/knowledge-and-archive.md section 3.4).
  if (pathname === '/knowledge') return { kind: 'space', space: 'today', href: LANDING };
  if (pathname.startsWith('/knowledge/')) return { kind: 'knowledge', href: '/knowledge' };
  const section = sectionFor(pathname);
  if (!section) return null;
  const space = spaceOf(section);
  if (space === 'today') return isLanding(pathname) ? null : { kind: 'space', space, href: LANDING };
  if (pathname.startsWith(OUTGOING_PREFIX)) return { kind: 'page', section, href: `${PAGE_HREF.documents}?view=${manages ? 'outgoing' : 'sent'}` };
  if (pathname.startsWith(CHANGE_PREFIX)) return { kind: 'page', section, href: `${PAGE_HREF.scope}?view=changes` };
  if (pathname.startsWith(PACK_PREFIX) && !manages) return { kind: 'page', section: 'reports', href: `${PAGE_HREF.reports}?view=sent` };
  if (pathname !== PAGE_HREF[section]) return { kind: 'page', section, href: PAGE_HREF[section] };
  const own = spaces.find((s) => s.key === space);
  const held = heldIn(section, own?.pages ?? []);
  if (held?.as === 'opens') return { kind: 'page', section: held.in, href: PAGE_HREF[held.in] };
  return own?.home ? { kind: 'space', space, href: own.href } : null;
}
