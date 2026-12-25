import { Redirect, type Href } from 'expo-router';
import type { ProjectRole } from '@almodeer/domain/roles';
import { ORG_PAGE_HREF } from '../../../src/organisation/pages';
import { Between } from '../../../src/shell/between';
import { PAGE_HREF } from '../../../src/shell/navOrder';
import { useSession } from '../../../src/state/session';
import { ArchivedToday } from '../../../src/today/ArchivedToday';
import { ManagerToday } from '../../../src/today/manager/ManagerToday';
import { MineToday } from '../../../src/today/mine/MineToday';
import { NoProjects } from '../../../src/today/NoProjects';
import { ObserverToday } from '../../../src/today/observer/ObserverToday';
import { PartyToday } from '../../../src/today/party/PartyToday';

/**
 * Today (docs/ui/house-style.md section 8): what needs the person on this project, led by the one thing that matters most.
 * Each role reads its own page.
 */
export default function Today() {
  const { orgRole, project, projectRole, projectsLoading } = useSession();
  if (!project) {
    if (projectsLoading) return null;
    // An owner or admin with no project lands on Organisation → Projects, with "New project" as its main action (UX-42).
    if (orgRole === 'owner' || orgRole === 'admin') return <Redirect href={ORG_PAGE_HREF.projects as Href} />;
    return <NoProjects />;
  }
  // The sponsor's Today is their own home, archived project or not (docs/reports-and-sponsor.md section 3).
  if (projectRole === 'sponsor') return <Redirect href={PAGE_HREF.sponsorHome as Href} />;
  if (project.archivedOn) return <ArchivedToday projectId={project.id} on={project.archivedOn} />;
  return <Between side="today">{todayOf(projectRole, project.id)}</Between>;
}

function todayOf(role: ProjectRole | null, projectId: string) {
  switch (role) {
    case 'manager':
    case 'co_manager':
      return <ManagerToday projectId={projectId} />;
    case 'team':
      return <MineToday projectId={projectId} />;
    case 'client_rep':
    case 'vendor_rep':
      return <PartyToday projectId={projectId} />;
    default:
      return <ObserverToday projectId={projectId} />;
  }
}
