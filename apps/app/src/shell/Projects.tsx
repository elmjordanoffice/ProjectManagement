/**
 * The project menu (docs/ui/pages/sheets-states.md section 9): the person's projects, each with its state in words and its dates
 * from the one place that works them out, and what else they are offered from here.
 */
import { useQuery } from '@tanstack/react-query';
import { archivedOnLine, frameWords } from '@almodeer/i18n';
import { ProjectMenu, useLook, type ProjectChoice } from '../kit';
import { KNOWLEDGE_HOME } from '../knowledge/place';
import { useTRPC } from '../lib/trpc';
import { useCreateAccess } from '../newProject/data';
import { ORGANISATION_HOME, organisationPages } from '../organisation/pages';
import { useProject } from '../screens/hooks';
import { offersProjectSettings } from '../settings/projectDetails';
import { useSession } from '../state/session';
import { BookOpenTextIcon, BuildingsIcon, GearSixIcon, PlusIcon, SquaresFourIcon, StackIcon } from '../ui/icons';
import { goLiveOf, stateStone } from './frameFacts';
import { NEW_PROJECT, PORTFOLIO } from './navOrder';
import { useAllProjectsShown, useInOrganisation } from './nav';
import { orgName } from './useFrameFacts';

/**
 * Each project with what the person reads of it: its state and where it lands, or for a client or a vendor the contract's date and
 * the day it went live. One that went live is finished, whether or not it has been archived since. One that was archived says when,
 * and nothing of its go-live: `status.finishes` leaves it out, and the contract's date alone would read as the day it went live.
 */
function useProjectChoices(): ProjectChoice[] {
  const { locale, m } = useLook();
  const { projects } = useSession();
  const day = useProject().data?.today;
  const { data, isLoading } = useQuery(useTRPC().status.finishes.queryOptions());
  return projects.map((p) => {
    const { status = null, finish = null, live = null, inContract = false } = data?.find((f) => f.projectId === p.id) ?? {};
    const today = finish?.today ?? day;
    return {
      id: p.id,
      name: p.name,
      state: p.archivedOn ? { stone: 'done', words: archivedOnLine(locale, { on: p.archivedOn, by: null }) } : status ? { stone: stateStone(status), words: m.reporting.status.words[status] } : null,
      goLive: today && !isLoading && !p.archivedOn ? goLiveOf(finish, live, { today, startsOn: p.startsOn, finishesOn: p.finishesOn }, inContract) : null,
      finished: !!p.archivedOn || status === 'finished' || !!live?.done,
    };
  });
}

export function Projects({ onClose }: { onClose: () => void }) {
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
        start: creates ? { href: NEW_PROJECT, words: m.projects.newProject.title, icon: PlusIcon } : null,
        settings: named && offersProjectSettings(projectRole) ? { href: '/settings/project', words: w.settings, icon: GearSixIcon } : null,
        organisation: pages.length ? { href: ORGANISATION_HOME, words: orgName(m, org), icon: BuildingsIcon } : null,
        // A phone has no sidebar to hold it (docs/knowledge-and-archive.md section 3.4).
        knowledge: layout === 'phone' && orgRole !== 'guest' ? { href: KNOWLEDGE_HOME, words: m.knowledge.nav.knowledge, icon: BookOpenTextIcon } : null,
      }}
      onClose={onClose}
    />
  );
}
