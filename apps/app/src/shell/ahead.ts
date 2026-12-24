/**
 * Pages that are there before they are asked for. As a press on a link comes near (`kit/ways.ts`), the page's code and its
 * first answers are fetched; the code of the pages that are likely next comes once this one is still.
 */
import { startTransition, useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'expo-router';
import { useQueryClient, type FetchQueryOptions } from '@tanstack/react-query';
import { ways } from '../kit/ways';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { isWeb } from '../ui/web';
import { Fetched } from './fetched';
import { pageAt, PAGES } from './pages';

const fetched = new Fetched((page) => PAGES[page]!.code());

/** The browser was told to be sparing: only what is pressed is fetched. */
const sparing = () => isWeb && (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * Whether the code of the page that is open is there. The apps have all of it from the start. Once it comes, the page is drawn
 * in a transition: drawn at once, it would be left out for 300 ms more, as React does with what comes after a wait.
 */
export function useCodeOf(pathname: string): boolean {
  const page = isWeb ? pageAt(pathname) : null;
  const read = () => ({ page, there: page === null || !fetched.coming(page) });
  const [now, setNow] = useState(read);
  if (now.page !== page) setNow(read());
  useEffect(() => {
    if (page === null) return;
    let on = true;
    void fetched.fetch(page).then(() => startTransition(() => (on ? setNow({ page, there: true }) : undefined)));
    return () => {
      on = false;
    };
  }, [page]);
  return now.page === page ? now.there : read().there;
}

/** The page the person is on or, from the moment of the press, on their way to. */
export function useHeading(): string {
  const pathname = usePathname();
  const next = useSyncExternalStore(
    fetched.listen,
    () => fetched.onTheWay(),
    () => null,
  );
  return next ?? pathname;
}

/** This long after a page has opened, the ones likely next are fetched, one at a time. */
const STILL = 1000;

/** Fetches pages as presses on their links come near, for the project that is open, and `likely` ones when there is nothing else to do. */
export function usePagesAhead(likely: readonly string[]): void {
  const trpc = useTRPC();
  const client = useQueryClient();
  const { project, projectRole: role } = useSession();
  const projectId = project?.id;
  const pathname = usePathname();

  useEffect(() => {
    ways.near = (href, how) => {
      const page = pageAt(href);
      if (page === null || (how === 'rests' && sparing())) return;
      if (isWeb) void fetched.fetch(page);
      if (!projectId) return;
      for (const ask of PAGES[page]!.asks?.(trpc, { projectId, role }) ?? []) void client.prefetchQuery(ask as FetchQueryOptions);
    };
    ways.go = (href, leave) => fetched.go(isWeb ? pageAt(href) : null, leave);
  }, [trpc, client, projectId, role]);

  // There, or somewhere else.
  useEffect(() => fetched.stay(), [pathname]);
  useEffect(() => {
    if (!isWeb) return;
    const stay = () => fetched.stay();
    window.addEventListener('popstate', stay);
    return () => window.removeEventListener('popstate', stay);
  }, []);

  const next = likely.join();
  useEffect(() => {
    if (!isWeb || sparing()) return;
    let on = true;
    const wait = setTimeout(async () => {
      for (const href of next.split(',')) {
        const page = pageAt(href);
        if (on && page && !fetched.there(page)) await fetched.fetch(page);
      }
    }, STILL);
    return () => {
      on = false;
      clearTimeout(wait);
    };
  }, [next, pathname]);
}
