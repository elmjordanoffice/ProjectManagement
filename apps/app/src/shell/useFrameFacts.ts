/**
 * The facts of the frame round every page (frameFacts.ts), read for the person and the project that is open. Who is offered which
 * space and page is navOrder's to say, and the number on Today is how many matters the server counts (matters/data.ts).
 */
import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { runsProject } from '@almodeer/domain';
import { pluralise, type Messages } from '@almodeer/i18n';
import { usePathname } from '../lib/here';
import type { FrameFacts, PageLink, Space } from '../kit';
import { useBenefitsDue } from '../benefits/data';
import { KNOWLEDGE_HOME } from '../knowledge/place';
import { useTRPC } from '../lib/trpc';
import { useMatters } from '../matters/data';
import { useCreateAccess } from '../newProject/data';
import { ORGANISATION_HOME, ORG_PAGE_HREF, organisationPages } from '../organisation/pages';
import { useFinish } from '../plan/finish';
import { useProject } from '../screens/hooks';
import { useSession, type Organisation } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { initialsOf } from '../ui';
import { BookOpenTextIcon, BuildingsIcon, SquaresFourIcon } from '../ui/icons';
import { sparing, STILL, useHeading } from './ahead';
import { aroundOf, countedOf, goLiveOf, hereOf, spacesOf, type WentLive } from './frameFacts';
import { PAGES, useAllProjectsShown, useInOrganisation, useNav } from './nav';
import { groupsOf, REHEARSAL } from './navOrder';
import { useSpaces } from './usePlaces';

/** A client's or a vendor's representative, who has no Deputy and reads no forecast. */
export function useGuest(): boolean {
  const { projectRole } = useSession();
  return projectRole === 'client_rep' || projectRole === 'vendor_rep';
}

/** An organisation by its name; a person's own space has none. */
export function orgName(m: Messages, org: Pick<Organisation, 'kind' | 'name'>): string {
  return org.kind === 'personal' ? m.account.personal : org.name;
}

/** The words of the invitations to other organisations that wait for the person. */
export function useInvited(): string | null {
  const { locale, m } = useTheme();
  const { me } = useSession();
  return me.pending.length ? pluralise(locale, m.overview.pendingInvitations, me.pending.length) : null;
}

/** The organisation's own area, whose two spaces are its projects and its other pages. */
function useOrganisationSpaces(): Space[] {
  const { m } = useTheme();
  const { orgRole, projects } = useSession();
  return useMemo(() => {
    const running = projects.filter((p) => !p.archivedOn);
    const offered = organisationPages(orgRole);
    const pages = offered.filter((page) => page !== 'projects');
    const w = m.projects.organisation;
    return [
      ...(offered.includes('projects')
        ? [{ id: 'projects', words: w.pages.projects, href: ORG_PAGE_HREF.projects, icon: SquaresFourIcon, groups: running.length ? [running.map((p) => ({ id: p.id, words: p.name, href: `${ORG_PAGE_HREF.projects}/${p.id}`, record: true }))] : [] }]
        : []),
      ...(pages.length ? [{ id: 'organisation', words: w.title, href: ORGANISATION_HOME, icon: BuildingsIcon, groups: [pages.map((id) => ({ id, words: w.pages[id], href: ORG_PAGE_HREF[id] }))] }] : []),
    ];
  }, [m, orgRole, projects]);
}

/** The project's spaces and their pages; under Today, while it is every project's, those projects. */
function useProjectSpaces(allShown: boolean): Space[] {
  const { m } = useTheme();
  const { projectRole, held, setProject } = useSession();
  const { spaces } = useNav();
  const manages = runsProject(projectRole);
  return useMemo(() => {
    const projects: PageLink[] = held.projects.map((p) => ({ id: p.id, words: p.name, onPress: () => setProject(p.id), record: true }));
    return spaces.map(({ key, icon, label, href, pages }): Space => {
      const own = groupsOf(key, pages.map((p) => p.key), manages).map((group) =>
        group.map((page): PageLink => (page === 'rehearsal' ? { id: page, words: m.rehearsal.title, href: REHEARSAL } : { id: page, words: PAGES[page].label(m), href: PAGES[page].href })),
      );
      return { id: key, words: label(m), href, icon, groups: key !== 'today' ? own : allShown ? [projects] : [] };
    });
  }, [m, spaces, manages, allShown, held.projects, setProject]);
}

/** How many things need the person on what the frame's head names; 0 until every project has answered, so that no smaller number is shown first. One that couldn't be read isn't counted, here or on the page, which says so. */
function useNeeds(): number {
  const { project, held } = useSession();
  const { matters, values } = countedOf(useAllProjectsShown(), held.projects, project);
  const due = useBenefitsDue(values).data?.lines.length ?? 0;
  const reads = useMatters(matters).map((p) => p.read);
  return reads.some((read) => read.isPending) ? 0 : reads.reduce((n, read) => n + (read.data?.matters.length ?? 0), due);
}

/** Go-live's dates for the project open, and whether they are on their way. Whoever reads no forecast asks whether it is live. */
function useGoLive(): { goLive: ReturnType<typeof goLiveOf>; coming: boolean } {
  const { project } = useSession();
  const { data: details, isLoading: opening } = useProject();
  const { finish, loading } = useFinish(project?.id);
  const asks = !!project && !loading && !finish;
  const { data, isLoading } = useQuery(useTRPC().status.finishes.queryOptions(undefined, { enabled: asks }));
  const live: WentLive = data?.find((p) => p.projectId === project?.id)?.live ?? null;
  const coming = opening || loading || (asks && isLoading);
  return useMemo(() => ({ goLive: details && !coming ? goLiveOf(finish, live, details) : null, coming }), [details, coming, finish, live]);
}

/**
 * What the project's menu says is there before it opens, so that no row comes into it, or grows, under a finger or an arrow key:
 * whether it offers a new project with the frame, and its projects' dates, which take the server longer, once the page is still.
 */
function useMenuAhead(): void {
  useCreateAccess();
  const { org } = useSession();
  const trpc = useTRPC();
  const client = useQueryClient();
  useEffect(() => {
    if (sparing()) return;
    const wait = setTimeout(() => void client.prefetchQuery(trpc.status.finishes.queryOptions(undefined, { staleTime: Infinity })), STILL);
    return () => clearTimeout(wait);
  }, [client, trpc, org.id]);
}

export function useFrameFacts(waiting: number): FrameFacts {
  useMenuAhead();
  const { m } = useTheme();
  // A link that is pressed is the current one at once, also while its page is on its way.
  const heading = useHeading();
  const pathname = usePathname();
  const { me, org, orgRole, project, projects, projectsFailed, projectsLoading: loading, held } = useSession();
  const inOrganisation = useInOrganisation();
  const allShown = useAllProjectsShown();
  const guest = useGuest();
  const invited = useInvited();
  const needs = useNeeds();
  const { goLive, coming } = useGoLive();
  const running = projectsFailed ? null : projects.filter((p) => !p.archivedOn).length;
  const organisation = useOrganisationSpaces();
  const own = useProjectSpaces(allShown);
  const spaces = useMemo(() => spacesOf({ inOrganisation, loading, none: !project && !projectsFailed, organisation, own }), [inOrganisation, loading, project, projectsFailed, organisation, own]);
  const here = useMemo(() => hereOf(heading, spaces), [heading, spaces]);
  const lastIn = useSpaces(useMemo(() => hereOf(pathname, spaces).space, [pathname, spaces]));
  return useMemo(() => {
    return {
      around: aroundOf({
        loading,
        inOrganisation,
        allShown,
        held: held.projects.length,
        project: project ? { name: project.name, initials: initialsOf(project.name) } : null,
        goLive,
        coming,
        org: { name: orgName(m, org), projects: running },
      }),
      spaces: spaces.map((space) => ({ ...space, last: lastIn(space.id) ?? undefined })),
      // Knowledge is the organisation's, for its members (docs/knowledge-and-archive.md section 3.4).
      others: orgRole === 'guest' ? [] : [{ id: 'knowledge', words: m.knowledge.nav.knowledge, href: KNOWLEDGE_HOME, icon: BookOpenTextIcon }],
      here,
      needs,
      deputy: project && !inOrganisation && !guest ? { waiting } : null,
      me: { name: me.user.name, initials: initialsOf(me.user.name), side: 'you' },
      invited,
    };
  }, [m, me.user.name, org, orgRole, project, running, loading, held.projects.length, inOrganisation, allShown, guest, invited, needs, goLive, coming, spaces, here, lastIn, waiting]);
}
