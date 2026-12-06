import type { ProjectRole } from '@almodeer/domain';
import type { Messages } from '@almodeer/i18n';
import type { IconComponent } from '../ui/Icon';
import {
  ChartBarHorizontalIcon,
  CheckSquareOffsetIcon,
  FilesIcon,
  HandshakeIcon,
  PathIcon,
  ScrollIcon,
  SquaresFourIcon,
  UsersThreeIcon,
} from '../ui/icons';

export type Section = 'plan' | 'tasks' | 'overview' | 'documents' | 'plans' | 'commitments' | 'team' | 'stages';

export interface NavItem {
  key: Section;
  href: '/plan' | '/tasks' | '/overview' | '/documents' | '/plans' | '/commitments' | '/team' | '/stages';
  icon: IconComponent;
  label: (m: Messages) => string;
  /** Pages only some project roles can open; the rest are open to everyone on the project. */
  roles?: readonly ProjectRole[];
}

/** Who sees the plan and its tasks (the same rule the database enforces). */
export const PLAN_ROLES: readonly ProjectRole[] = ['manager', 'co_manager', 'team', 'sponsor'];

/** In the order a project manager works: the plan first, then who does what. */
export const NAV: NavItem[] = [
  { key: 'plan', href: '/plan', icon: ChartBarHorizontalIcon, label: (m) => m.nav.plan, roles: PLAN_ROLES },
  { key: 'tasks', href: '/tasks', icon: CheckSquareOffsetIcon, label: (m) => m.nav.tasks, roles: PLAN_ROLES },
  { key: 'overview', href: '/overview', icon: SquaresFourIcon, label: (m) => m.nav.overview },
  { key: 'documents', href: '/documents', icon: FilesIcon, label: (m) => m.nav.documents },
  // After Documents: the plans are drafted from what the documents say (docs/plan-set.md).
  { key: 'plans', href: '/plans', icon: ScrollIcon, label: (m) => m.nav.plans, roles: PLAN_ROLES },
  { key: 'commitments', href: '/commitments', icon: HandshakeIcon, label: (m) => m.nav.commitments },
  { key: 'team', href: '/team', icon: UsersThreeIcon, label: (m) => m.nav.team },
  { key: 'stages', href: '/stages', icon: PathIcon, label: (m) => m.nav.stages },
];

export function navFor(role: ProjectRole | null): NavItem[] {
  return NAV.filter((n) => !n.roles || (role !== null && n.roles.includes(role)));
}

/** On a phone, three pages sit beside Deputy; the rest are under More. */
const PHONE_ORDER: readonly Section[] = ['plan', 'tasks', 'documents', 'overview', 'plans', 'team', 'commitments', 'stages'];

export function phoneTabs(role: ProjectRole | null): { tabs: NavItem[]; more: NavItem[] } {
  const items = navFor(role).sort((a, b) => PHONE_ORDER.indexOf(a.key) - PHONE_ORDER.indexOf(b.key));
  return { tabs: items.slice(0, 3), more: items.slice(3) };
}

/** Where someone lands: managers on the plan, the team on their tasks, everyone else on the overview. */
export function landingFor(role: ProjectRole | null): NavItem['href'] {
  if (role === 'manager' || role === 'co_manager') return '/plan';
  if (role === 'team') return '/tasks';
  return '/overview';
}

export function sectionFor(pathname: string): Section | null {
  const item = NAV.find((n) => pathname === n.href || pathname.startsWith(`${n.href}/`));
  return item?.key ?? null;
}
