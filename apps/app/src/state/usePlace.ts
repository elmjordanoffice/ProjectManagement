import { useEffect, useLayoutEffect, useRef } from 'react';
import { useRouter, type Href } from 'expo-router';
import { frameWords, interpolate, isolateName } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { onChangeEnded } from '../lib/heard';
import { usePathname } from '../lib/here';
import { actNowhere, forgetProject, queryClient } from '../lib/query';
import { openOrg } from '../lib/trpc';
import { landingFor, mayOpen, outsideProjects, type TodayFacts } from '../shell/navOrder';
import { useToast } from '../ui/Toast';
import { didItThemselves, leftOrganisation, movedFrom, onProjectGone, placeChanged, placeOf, projectGone, type Place } from './place';
import type { Me, ProjectSummary, Session } from './session';

onChangeEnded(placeChanged);

/** Says it until it is read: nobody asked for it, and another page stands there now. */
function useSays() {
  const { locale } = useLook();
  const toast = useToast();
  const { place } = frameWords(locale);
  return { place, says: (words: string, name: string, role = '') => void toast.stays(interpolate(words, { name: isolateName(locale, name), role }), place.read) };
}

interface Standing extends Pick<Session, 'org' | 'project'> {
  /** Null until they are known. */
  projects: readonly ProjectSummary[] | null;
  facts: TodayFacts;
  /** Opens what is left of their projects, and gives its address. */
  openNext: () => string;
}

/**
 * Says what somebody else did to the person's place on the project that is open, and takes them where they may be: to their other
 * projects where it isn't theirs any more, and off a page that their new role doesn't have. What they did themselves its own page says.
 */
export function usePlace({ org, project, projects, facts, openNext }: Standing): void {
  const { m } = useLook();
  const { place, says } = useSays();
  const router = useRouter();
  const pathname = usePathname();
  const was = useRef<Place | null>(null);
  useLayoutEffect(() => {
    if (!projects) return;
    const moved = movedFrom(was.current, org.id, projects);
    was.current = placeOf(org.id, project);
    if (!moved) return;
    forgetProject(moved.id, { open: moved.kind === 'gone' });
    if (moved.kind === 'gone') {
      projectGone();
      const next = openNext();
      if (!outsideProjects(pathname)) router.replace(next as Href);
      if (!didItThemselves()) says(place.gone, moved.name);
      return;
    }
    void queryClient.invalidateQueries();
    if (!mayOpen(pathname, moved.role)) router.replace(landingFor(moved.role, org.role, facts, moved.id) as Href);
    if (!didItThemselves()) says(moved.role ? place.role : place.noRole, moved.name, moved.role ? m.projectRoles[moved.role] : '');
  });
}

/** Closes what stands over the pages of the open project once that isn't theirs any more. `close` stays the same one. */
export function useGoesWithProject(close: () => void): void {
  useEffect(() => onProjectGone(close), [close]);
}

/**
 * The same for what was opened from All my projects, of a project that may not be the open one: it closes, and the sentence is said
 * here. Where it was the open one too, the same words said twice are one message (`ui/standing.ts`).
 */
export function useGoesWith(project: Pick<ProjectSummary, 'name'> | null, close: () => void): void {
  const { place, says } = useSays();
  const name = useRef<string | null>(null);
  useEffect(() => {
    if (project) name.current = project.name;
    else if (name.current !== null) {
      says(place.gone, name.current);
      name.current = null;
      close();
    }
  });
}

/** Says that the organisation which was open isn't theirs any more. Another of theirs is opened in its place (`session.tsx`), or none. */
export function useOrganisationLeft(me: Me | undefined): void {
  const { place, says } = useSays();
  const router = useRouter();
  const was = useRef<Me | null>(null);
  // The one that stands open as this is drawn: by the time the effect runs, another is.
  const open = openOrg();
  useLayoutEffect(() => {
    if (!me) return;
    const left = leftOrganisation(was.current, me, open);
    was.current = me;
    if (left === null) return;
    if (!me.organisations.length) actNowhere();
    router.replace('/');
    says(place.left, left);
  });
}
