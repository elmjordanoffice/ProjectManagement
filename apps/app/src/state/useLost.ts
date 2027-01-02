import { useEffect, useLayoutEffect, useRef } from 'react';
import { useRouter, type Href } from 'expo-router';
import { interpolate, isolateName, partsWords, type Locale } from '@almodeer/i18n';
import { usePathname } from '../lib/here';
import { useLook } from '../kit/look';
import { tellLost, type Lost, type Standing } from '../lib/fromPanel';
import { queryClient } from '../lib/query';
import { faultOf, saveErrorText, whyRefused } from '../lib/readErrorText';
import { httpStatus } from '../lib/trpc';
import { useToast } from '../ui/Toast';
import { isWeb } from '../ui/web';
import type { Session } from './session';

/** What is said somewhere else than where it was pressed, by the name of what it is about. A panel that asks something is named without its question mark. */
export const saidOf = (locale: Locale, about: string, words: string): string => interpolate(partsWords(locale).lost.of, { name: isolateName(locale, about.replace(/[?؟…:.]+$/, '')), words });

/** What became of it and what to do, in a sentence of the app's own. */
export function lostWords({ m, locale }: Pick<ReturnType<typeof useLook>, 'm' | 'locale'>, { error, saved }: Pick<Lost, 'error' | 'saved'>): string {
  const w = partsWords(locale);
  if (saved === 'unknown') return m.common.saveUnanswered;
  if (httpStatus(error) === 409) return w.lost.changed;
  const fault = faultOf(error);
  if (fault === 'unreachable') return m.common.saveOffline;
  if (fault === 'notFound' || fault === 'notAllowed' || fault === 'busy') return saveErrorText({ m }, error);
  const why = whyRefused(m, error);
  return why ? `${w.notSaved} ${why}` : w.notSaved;
}

/**
 * Says what a panel can't say any more, because it was closed before the answer came: what wasn't saved, by the name of the
 * panel. It takes the keyboard from nobody. The messages belong to one person in one organisation and go with them, and
 * so does what they would send again.
 */
export function useLost({ me, org, project, setProject }: Pick<Session, 'me' | 'org' | 'project' | 'setProject'>): void {
  const { m, locale } = useLook();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const now = useRef({ m, locale, toast, router, pathname, project, setProject });
  useLayoutEffect(() => {
    now.current = { m, locale, toast, router, pathname, project, setProject };
  });
  const whose = `${me.user.id} ${org.id}`;
  useEffect(() => {
    const here = (): Standing => ({ address: isWeb ? window.location.pathname + window.location.search : now.current.pathname, project: now.current.project?.id ?? null });
    const named = (about: string, words: string) => saidOf(now.current.locale, about, words);
    const shown: (() => void)[] = [];
    /** To where it was pressed, as it stands on the server by now. */
    const look = (at: Standing) => () => {
      void queryClient.invalidateQueries();
      if (at.project && at.project !== now.current.project?.id) now.current.setProject(at.project, { stay: true });
      if (at.address) now.current.router.push(at.address as Href);
    };
    const stop = tellLost(
      {
        lost: (lost) => {
          const { address, project } = here();
          const away = lost.at.address !== address || lost.at.project !== project;
          // Whoever still stands there sees what the server has.
          if (lost.saved === 'unknown') void queryClient.invalidateQueries();
          const way = lost.again ? { label: now.current.m.common.retry, run: lost.again } : away ? { label: now.current.m.plan.open, run: look(lost.at) } : undefined;
          shown.push(now.current.toast.failed(named(lost.about, lostWords(now.current, lost)), way));
        },
        kept: (about) => shown.push(now.current.toast.success(named(about, partsWords(now.current.locale).lost.kept))),
      },
      here,
    );
    return () => {
      stop();
      shown.forEach((take) => take());
    };
  }, [whose]);
}
