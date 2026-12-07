import { useMemo } from 'react';
import { runsProject } from '@almodeer/domain';
import type { Messages } from '@almodeer/i18n';
import { useDocuments } from '../screens/hooks';
import { useSession } from '../state/session';
import type { IconComponent } from '../ui/Icon';
import {
  ChartBarHorizontalIcon,
  CheckSquareOffsetIcon,
  ClipboardTextIcon,
  FilesIcon,
  HandshakeIcon,
  PathIcon,
  SquaresFourIcon,
  UsersThreeIcon,
} from '../ui/icons';
import { pagesFor, phoneSplit, type NavFacts, type Section, type SectionHref } from './navOrder';

export { PLAN_ROLES, landingFor, sectionFor, tabsBeforeDeputy, type Section } from './navOrder';

export interface NavItem {
  key: Section;
  href: SectionHref;
  icon: IconComponent;
  label: (m: Messages) => string;
}

/**
 * Every page's link. Documents (a stack of files) and Charter and plans (a clipboard) have shapes
 * that stay apart at icon size, where a scroll beside a stack of files looked alike.
 */
export const PAGES: Record<Section, NavItem> = {
  plan: { key: 'plan', href: '/plan', icon: ChartBarHorizontalIcon, label: (m) => m.nav.plan },
  tasks: { key: 'tasks', href: '/tasks', icon: CheckSquareOffsetIcon, label: (m) => m.nav.tasks },
  overview: { key: 'overview', href: '/overview', icon: SquaresFourIcon, label: (m) => m.nav.overview },
  documents: { key: 'documents', href: '/documents', icon: FilesIcon, label: (m) => m.nav.documents },
  plans: { key: 'plans', href: '/plans', icon: ClipboardTextIcon, label: (m) => m.nav.plans },
  commitments: { key: 'commitments', href: '/commitments', icon: HandshakeIcon, label: (m) => m.nav.commitments },
  team: { key: 'team', href: '/team', icon: UsersThreeIcon, label: (m) => m.nav.team },
  stages: { key: 'stages', href: '/stages', icon: PathIcon, label: (m) => m.nav.stages },
};

/** What decides, from the project's contents, whether a page is offered right now. */
function useNavFacts(): NavFacts {
  const { projectRole } = useSession();
  const documents = useDocuments();
  if (runsProject(projectRole)) return { readsDocuments: true };
  return { readsDocuments: documents.data ? documents.data.some((d) => d.access === 'content') : null };
}

/**
 * The person's navigation for the current project: every page they are offered, in their order,
 * and on a phone the pages beside Deputy and those under More.
 */
export function useNav(): { pages: NavItem[]; tabs: NavItem[]; more: NavItem[] } {
  const { projectRole } = useSession();
  const { readsDocuments } = useNavFacts();
  return useMemo(() => {
    const facts = { readsDocuments };
    const split = phoneSplit(projectRole, facts);
    return {
      pages: pagesFor(projectRole, facts).map((s) => PAGES[s]),
      tabs: split.tabs.map((s) => PAGES[s]),
      more: split.more.map((s) => PAGES[s]),
    };
  }, [projectRole, readsDocuments]);
}
