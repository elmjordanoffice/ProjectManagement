/**
 * The project menu (docs/ui/pages/sheets-states.md section 9): the person's projects, each with its state in words and its dates
 * from the one place that works them out, and what else they are offered from here.
 */
import { useQueries } from '@tanstack/react-query';
import { finishOf } from '@almodeer/domain';
import { frameWords } from '@almodeer/i18n';
import { ProjectMenu, useLook, type ProjectChoice } from '../kit';
import { KNOWLEDGE_HOME } from '../knowledge/place';
import { useTRPC } from '../lib/trpc';
import { useCreateAccess } from '../newProject/data';
import { ORGANISATION_HOME, organisationPages } from '../organisation/pages';
import { useProject } from '../screens/hooks';
import { offersProjectSettings } from '../settings/projectDetails';
import { useSession } from '../state/session';
import { readsStatus } from '../status/data';
import { BookOpenTextIcon, BuildingsIcon, GearSixIcon, PlusIcon, SquaresFourIcon, StackIcon } from '../ui/icons';
import { goLiveOf, stateStone } from './frameFacts';
import { PORTFOLIO } from './navOrder';
import { useAllProjectsShown, useInOrganisation } from './nav';
import { orgName } from './useFrameFacts';

/** Each project with what the person reads of it: its state and forecast, or for a client or a vendor the contract's date. */
function useProjectChoices(): ProjectChoice[] {
  const { m } = useLook();
  const trpc = useTRPC();
  const { projects, orgRole } = useSession();
  const day = useProject().data?.today;
  const reads = projects.map((p) => !p.archivedOn && readsStatus(p.myRole, orgRole));
  const read = useQueries({ queries: projects.map((p, i) => trpc.status.read.queryOptions({ projectId: p.id }, { enabled: reads[i] })) });
  return projects.map((p, i) => {
    const { data, isLoading } = read[i]!;
    const finish = data?.forecast ? finishOf(data.forecast) : null;
    const today = finish?.today ?? day;
    return {
      id: p.id,
      name: p.name,
      state: data ? { stone: stateStone(data.status), words: m.reporting.status.words[data.status] } : null,
      goLive: today && !isLoading ? goLiveOf(finish, { today, startsOn: p.startsOn, finishesOn: p.finishesOn }) : null,
      finished: !!p.archivedOn,
    };
  });
}

export function Projects({ onNewProject, onClose }: { onNewProject: () => void; onClose: () => void }) {
  const { layout, locale, m } = useLook();
  const { project, projectRole, setProject, chooseAllProjects, held, me, org, orgRole, setOrg } = useSession();
  const inOrganisation = useInOrganisation();
  const allShown = useAllProjectsShown();
  const creates = useCreateAccess().data?.canCreate === true;
  const w = frameWords(locale).menu;
  const pages = organisationPages(orgRole);
  // No one project is named while Today is every project's, nor in the organisation's own area, so none is ticked and none is set up.
  const named = allShown || inOrganisation ? null : project;
  return (
    <ProjectMenu
      open={named?.id ?? null}
      projects={useProjectChoices()}
      onProject={setProject}
      organisations={me.organisations.filter((o) => o.id !== org.id).map((o) => ({ id: o.id, name: orgName(m, o) }))}
      onOrganisation={setOrg}
      ways={{
        together: held.offered ? { onPress: chooseAllProjects, words: m.todayAll.allProjects, icon: StackIcon, chosen: allShown } : null,
        all: pages.includes('projects') ? { href: PORTFOLIO, words: w.all, icon: SquaresFourIcon } : null,
        start: creates ? { onPress: onNewProject, words: m.projects.newProject.title, icon: PlusIcon } : null,
        settings: named && offersProjectSettings(projectRole) ? { href: '/settings/project', words: w.settings, icon: GearSixIcon } : null,
        organisation: pages.length ? { href: ORGANISATION_HOME, words: orgName(m, org), icon: BuildingsIcon } : null,
        // A phone has no sidebar to hold it (docs/knowledge-and-archive.md section 3.4).
        knowledge: layout === 'phone' && orgRole !== 'guest' ? { href: KNOWLEDGE_HOME, words: m.knowledge.nav.knowledge, icon: BookOpenTextIcon } : null,
      }}
      onClose={onClose}
    />
  );
}
