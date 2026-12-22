import { useMemo } from 'react';
import { useGlobalSearchParams, usePathname } from 'expo-router';
import { agileNav, PLAN_KINDS, runsProject, type AgileNav } from '@almodeer/domain';
import { pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { useRegisterReach } from '../registers/data';
import { useDocuments } from '../screens/hooks';
import { useDecisionLog } from '../money/data';
import { useReportsReach } from '../reports/data';
import { useProject } from '../screens/hooks';
import { ORGANISATION_HOME } from '../organisation/pages';
import { inKnowledge } from '../knowledge/place';
import { useSession } from '../state/session';
import type { IconComponent } from '../ui/Icon';
import {
  AddressBookIcon,
  ArrowsSplitIcon,
  HourglassIcon,
  ArrowsClockwiseIcon,
  ChartBarHorizontalIcon,
  CheckSquareOffsetIcon,
  ClipboardTextIcon,
  EyeIcon,
  FilesIcon,
  HandshakeIcon,
  KanbanIcon,
  LightbulbIcon,
  ListNumbersIcon,
  MapTrifoldIcon,
  NotepadIcon,
  PathIcon,
  PresentationChartIcon,
  RisksIcon,
  SealCheckIcon,
  SignatureIcon,
  SignpostIcon,
  SunHorizonIcon,
  TargetIcon,
  UsersThreeIcon,
  WalletIcon,
} from '../ui/icons';
import type { NavBadge } from './badges';
import { ALL_TODAY, PAGE_HREF, rowlessPlace, sectionFor, spaceHomeOf, spaceOf, spacesFor, type NavFacts, type Section, type Space } from './navOrder';

export { ALL_TODAY, isLanding, landingFor, LANDING, namesProjectOpen, PAGE_HREF, PLAN_ROLES, sectionFor, todayHref, type Section, type Space, type TodayScope } from './navOrder';

export interface PageItem {
  key: Section;
  href: string;
  label: (m: Messages) => string;
  /** On a phone, the page's row on its space's home and in the command palette; the sidebar and the sub-page row name pages by text alone. */
  icon: IconComponent;
  /** The page's line under its name on its space's home; Today is no space's sub-page, so it has none. */
  line?: (m: Messages, locale: Locale, facts: { approves: boolean }) => string;
}

/**
 * Every page's link. Documents (a stack of files) and Charter and plans (a clipboard) have shapes
 * that stay apart at icon size, where a scroll beside a stack of files looked alike.
 */
export const PAGES: Record<Section, PageItem> = {
  today: { key: 'today', href: PAGE_HREF.today, label: (m) => m.nav.overview, icon: SunHorizonIcon },
  schedule: { key: 'schedule', href: PAGE_HREF.schedule, label: (m) => m.nav.plan, icon: ChartBarHorizontalIcon, line: (m) => m.plan.tagline },
  whatIf: { key: 'whatIf', href: PAGE_HREF.whatIf, label: (m) => m.whatIf.title, icon: ArrowsSplitIcon, line: (m) => m.whatIf.line },
  // Work in sprints (docs/delivery-and-agile.md section 3): offered only where the project's approach gives them to the person.
  backlog: { key: 'backlog', href: PAGE_HREF.backlog, label: (m) => m.agile.pages.backlog, icon: ListNumbersIcon, line: (m) => m.agile.backlog.question },
  sprint: { key: 'sprint', href: PAGE_HREF.sprint, label: (m) => m.agile.pages.sprint, icon: ArrowsClockwiseIcon, line: (m) => m.agile.sprint.question },
  flow: { key: 'flow', href: PAGE_HREF.flow, label: (m) => m.agile.pages.flow, icon: KanbanIcon, line: (m) => m.flow.question },
  contract: { key: 'contract', href: PAGE_HREF.contract, label: (m) => m.nav.contract, icon: SignatureIcon, line: (m) => m.nav.pageLines.contract },
  scope: { key: 'scope', href: PAGE_HREF.scope, label: (m) => m.registerPages.pages.scope, icon: SealCheckIcon, line: (m) => m.registerPages.pageLines.scope },
  risks: { key: 'risks', href: PAGE_HREF.risks, label: (m) => m.registerPages.pages.risks, icon: RisksIcon, line: (m) => m.registerPages.pageLines.risks },
  stakeholders: {
    key: 'stakeholders',
    href: PAGE_HREF.stakeholders,
    label: (m) => m.registerPages.pages.stakeholders,
    icon: AddressBookIcon,
    line: (m) => m.registerPages.pageLines.stakeholders,
  },
  budget: { key: 'budget', href: PAGE_HREF.budget, label: (m) => m.money.nav.budget, icon: WalletIcon, line: (m) => m.money.nav.lines.budget },
  decisions: { key: 'decisions', href: PAGE_HREF.decisions, label: (m) => m.registerPages.pages.decisions, icon: LightbulbIcon, line: (m) => m.registerPages.pageLines.decisions },
  team: { key: 'team', href: PAGE_HREF.team, label: (m) => m.nav.team, icon: UsersThreeIcon, line: (m) => m.team.intro },
  plans: {
    key: 'plans',
    href: PAGE_HREF.plans,
    label: (m) => m.nav.plans,
    icon: ClipboardTextIcon,
    // The page's own line, which counts the plans after the charter.
    line: (m, locale, f) => pluralise(locale, f.approves ? m.plans.subtitle : m.plans.subtitleOther, PLAN_KINDS.length - 1),
  },
  documents: { key: 'documents', href: PAGE_HREF.documents, label: (m) => m.nav.documents, icon: FilesIcon, line: (m) => m.documents.intro },
  tasks: { key: 'tasks', href: PAGE_HREF.tasks, label: (m) => m.nav.tasks, icon: CheckSquareOffsetIcon, line: (m) => m.nav.pageLines.tasks },
  commitments: { key: 'commitments', href: PAGE_HREF.commitments, label: (m) => m.nav.commitments, icon: HandshakeIcon, line: (m) => m.nav.pageLines.commitments },
  runDecisions: { key: 'runDecisions', href: PAGE_HREF.runDecisions, label: (m) => m.money.nav.decisions, icon: SignpostIcon, line: (m) => m.money.nav.lines.decisions },
  notHeard: { key: 'notHeard', href: PAGE_HREF.notHeard, label: (m) => m.notHeard.title, icon: HourglassIcon, line: (m) => m.notHeard.question },
  stages: { key: 'stages', href: PAGE_HREF.stages, label: (m) => m.nav.stages, icon: PathIcon, line: (m) => m.stagesPage.intro },
  reports: { key: 'reports', href: PAGE_HREF.reports, label: (m) => m.reports.page.title, icon: NotepadIcon, line: (m) => m.reports.page.line },
  health: { key: 'health', href: PAGE_HREF.health, label: (m) => m.sponsor.report.pages.health, icon: TargetIcon, line: (m) => m.sponsor.report.pageLines.health },
  sponsorView: { key: 'sponsorView', href: PAGE_HREF.sponsorView, label: (m) => m.sponsor.report.pages.sponsorView, icon: EyeIcon, line: (m) => m.sponsor.report.pageLines.sponsorView },
  // The sponsor's own home takes the place of their Today, and keeps Today's name (docs/reports-and-sponsor.md section 3).
  sponsorHome: { key: 'sponsorHome', href: PAGE_HREF.sponsorHome, label: (m) => m.nav.spaces.today, icon: SunHorizonIcon },
};

/** Each space's icon (Phosphor, drawn filled where the space is the current one) and name. */
export const SPACE_LOOK: Record<Space, { icon: IconComponent; label: (m: Messages) => string }> = {
  today: { icon: SunHorizonIcon, label: (m) => m.nav.spaces.today },
  plan: { icon: MapTrifoldIcon, label: (m) => m.nav.spaces.plan },
  run: { icon: KanbanIcon, label: (m) => m.nav.spaces.run },
  report: { icon: PresentationChartIcon, label: (m) => m.nav.spaces.report },
};

export interface SpaceItem {
  key: Space;
  icon: IconComponent;
  label: (m: Messages) => string;
  /** Where the space's name and tab lead, on every screen size: its home, or its one page (navOrder's spacesFor). */
  href: string;
  /** Whether `href` is the space's own home, which lists its sub-pages. */
  home: boolean;
  /** Its sub-pages, in order; none for Today. */
  pages: PageItem[];
}

/**
 * What the project's approach offers the person (agileNav, docs/delivery-and-agile.md sections 3.3 and
 * 3.4), from the project's details, which say whether a phase runs in sprints, whether the person is
 * the team lead or the product owner, and whether an item is shared with their party: one source for
 * the navigation and every screen of work in sprints. Null while the details load, when nothing of
 * either is offered, so a project whose approach is not chosen, or is Step by step, never shows them.
 */
export function useAgileNav(): AgileNav | null {
  const { projectRole } = useSession();
  const p = useProject().data;
  return useMemo(() => (p ? agileNav(p.approachChoice.choice, { role: projectRole, ...p.agile }, { phaseInSprints: p.agile.phaseInSprints }) : null), [p, projectRole]);
}

/** What decides, from the project's contents, whether a page is offered right now. */
function useNavFacts(): NavFacts {
  const { projectRole } = useSession();
  const offers = useAgileNav();
  const agile = useMemo(() => (offers ? { backlog: offers.backlog, sprint: offers.sprint, flow: offers.flow } : null), [offers]);
  const documents = useDocuments();
  const reach = useRegisterReach();
  const decisions = useDecisionLog(projectRole === 'team' || projectRole === 'sponsor');
  const reports = useReportsReach();
  const readsDecisions = runsProject(projectRole) ? true : decisions.data ? decisions.data.decisions.length > 0 : null;
  const readsReports = reports.data ? reports.data.offered : null;
  // The decision log is a view of Decisions and lessons, held while a decision involves the person.
  const registers = reach.data ? { ...reach.data.views, log: readsDecisions === true } : null;
  if (runsProject(projectRole)) return { readsDocuments: true, registers, readsDecisions, readsReports, agile };
  return { readsDocuments: documents.data ? documents.data.some((d) => d.access === 'content') : null, registers, readsDecisions, readsReports, agile };
}

/**
 * The person's navigation for the current project: their spaces with their sub-pages, and every page
 * they are offered. Today's tab and its row in the sidebar and the rail open Today in the scope last
 * chosen, All my projects or the project open (docs/one-today.md section 4.1).
 */
export function useNav(): { spaces: SpaceItem[]; pages: PageItem[] } {
  const { projectRole, todayHref } = useSession();
  const { readsDocuments, registers, readsDecisions, readsReports, agile } = useNavFacts();
  return useMemo(() => {
    const offered = spacesFor(projectRole, { readsDocuments, registers, readsDecisions, readsReports, agile });
    const spaces = offered.map((s) => ({
      key: s.key,
      ...SPACE_LOOK[s.key],
      href: s.key === 'today' ? todayHref : s.href,
      home: s.home,
      pages: s.pages.map((p) => PAGES[p]),
    }));
    const pages = offered.flatMap((s) => (s.pages.length ? s.pages.map((p) => PAGES[p]) : [s.href === PAGE_HREF.sponsorHome ? PAGES.sponsorHome : PAGES.today]));
    return { spaces, pages };
  }, [projectRole, todayHref, readsDocuments, registers, readsDecisions, readsReports, agile]);
}

/**
 * Whether the Organisation area is open (docs/delivery-and-agile.md section 4.7). It is outside any
 * project, so while it is open the navigation shows Organisation as the current place and leaves out the
 * project's spaces and Deputy: an owner or admin without a project role is never offered the last
 * project's pages from it.
 */
export function useInOrganisation(): boolean {
  const pathname = usePathname();
  return pathname === ORGANISATION_HOME || pathname.startsWith(`${ORGANISATION_HOME}/`);
}

/**
 * Whether Today is showing All my projects (docs/one-today.md section 4.1): /today/all, or for a
 * sponsor of every project they hold, their short list at /sponsor with no project chosen. While it is,
 * the bars read "All my projects" and the switcher and the sidebar mark it rather than the project open.
 */
export function useAllProjectsShown(): boolean {
  const { held } = useSession();
  const pathname = usePathname();
  const { project } = useGlobalSearchParams<{ project?: string }>();
  if (!held.offered) return false;
  return pathname === ALL_TODAY || (held.sponsorOnly && pathname === PAGE_HREF.sponsorHome && !project);
}

/**
 * Whether Knowledge is open (docs/knowledge-and-archive.md section 3.4; decision E78). It is the
 * organisation's, outside any project, as the Organisation area is: while it is open the navigation
 * marks Knowledge as the current place and leaves out the project's spaces and Deputy.
 */
export function useInKnowledge(): boolean {
  return inKnowledge(usePathname());
}

/**
 * Whether the open page belongs to no project: the Organisation area, Knowledge, All my projects or the
 * person's own settings. The project last opened stays chosen there, so the search sheet looks in all of
 * them rather than in one the page does not name.
 */
export function useOutsideProjects(): boolean {
  const organisation = useInOrganisation();
  const knowledge = useInKnowledge();
  const all = useAllProjectsShown();
  return usePathname() === '/settings' || organisation || knowledge || all;
}

/**
 * Where the person is: the open path, the page it belongs to and that page's space, the space whose
 * home is open, or the space of a page with no row of its own (the rehearsal room is Plan's).
 */
export function useCurrentPlace(): { pathname: string; section: Section | null; space: Space | null } {
  const pathname = usePathname();
  const section = sectionFor(pathname);
  return { pathname, section, space: section ? spaceOf(section) : (spaceHomeOf(pathname) ?? rowlessPlace(pathname)?.space ?? null) };
}

/**
 * What a space shows for what waits in it: Today carries its page's count; Plan, Run and Report
 * carry a dot while one of their sub-pages has a count, which those sub-pages show themselves.
 */
export function spaceSignal(space: SpaceItem, badges: Partial<Record<Section, NavBadge>>): { badge?: NavBadge; dot: boolean } {
  if (space.pages.length === 0) return { badge: badges.today, dot: false };
  return { dot: space.pages.some((p) => !!badges[p.key]) };
}
