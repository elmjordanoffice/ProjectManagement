/**
 * Pages that are there before they are asked for. As a press on a link comes near (`kit/ways.ts`), the page's code and its
 * first answers are fetched; the code of the pages that are likely next comes once this one is still.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { useGlobalSearchParams, usePathname } from 'expo-router';
import { useQueryClient, type FetchQueryOptions } from '@tanstack/react-query';
import { ways } from '../kit/ways';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { isWeb } from '../ui/web';
import { isBeside } from './beside';
import { Fetched } from './fetched';
import { pageAt, PAGES } from './pages';

const fetched = new Fetched((page) => PAGES[page]!.code());

/** The browser was told to be sparing: only what is pressed is fetched. */
export const sparing = () => isWeb && (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * Whether what is to be read has still to come: `press`, the page of a press, while the one before it is open; or `page`, the
 * one that is open itself, as when the browser opens it at its address. The apps have every page from the start.
 */
export function useComing(pathname: string): 'press' | 'page' | null {
  const page = isWeb ? pageAt(pathname) : null;
  useEffect(() => {
    if (page !== null) void fetched.fetch(page);
  }, [page]);
  return useSyncExternalStore(
    fetched.listen,
    () => (fetched.waits() ? 'press' : page !== null && fetched.coming(page) ? 'page' : null),
    () => null,
  );
}

/** The person stays on the page a press was made on. */
export const stayHere = fetched.stay;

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
export const STILL = 1000;

/** Fetches pages as presses on their links come near, for the project that is open, and `likely` ones when there is nothing else to do. */
export function usePagesAhead(likely: readonly string[]): void {
  const trpc = useTRPC();
  const client = useQueryClient();
  const { project, projectRole: role, orgRole } = useSession();
  const projectId = project?.id;
  const pathname = usePathname();
  const asked = useGlobalSearchParams();

  useEffect(() => {
    ways.beside = (href) => isBeside(href, pathname, asked);
  });

  useEffect(() => {
    ways.near = (href, how) => {
      const page = pageAt(href);
      if (page === null || (how === 'rests' && sparing())) return;
      if (isWeb) void fetched.fetch(page);
      if (!projectId) return;
      for (const ask of PAGES[page]!.asks?.(trpc, { projectId, role, orgRole }) ?? []) void client.prefetchQuery(ask as FetchQueryOptions);
    };
    ways.go = (href, leave) => fetched.go(isWeb ? pageAt(href) : null, leave);
  }, [trpc, client, projectId, role, orgRole]);

  // There, or somewhere else, which may be the same page read another way.
  const read = Object.entries(asked).join('&');
  useEffect(() => fetched.arrive(pageAt(pathname)), [pathname, read]);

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
