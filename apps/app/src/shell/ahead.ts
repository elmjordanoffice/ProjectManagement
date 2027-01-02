/**
 * Pages that are there before they are asked for. As a press on a link comes near (`kit/ways.ts`), the page's code and its
 * first answers are fetched; the code of the pages that are likely next comes once this one is still.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient, type FetchQueryOptions, type QueryKey } from '@tanstack/react-query';
import { useGlobalSearchParams, usePathname } from '../lib/here';
import { waitedBefore } from '../kit/longWait';
import { useLook } from '../kit/look';
import { ways } from '../kit/ways';
import { getPart, type PartLost } from '../lib/part';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { isWeb } from '../ui/web';
import { isBeside } from './beside';
import { Fetched, leadsOn } from './fetched';
import { pageAt, PAGES } from './pages';

const fetched = new Fetched((page) => getPart(PAGES[page]!.code));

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

/** Whether the code of the page that is open is here to be drawn, and what kept it if it couldn't be had. The router would only try once. */
export function usePageCode(pathname: string): { there: boolean; lost: PartLost | null; again: () => void } {
  const page = isWeb ? pageAt(pathname) : null;
  const is = () => page === null || (fetched.there(page) ? true : (fetched.lost(page) ?? false));
  const now = useSyncExternalStore(fetched.listen, is, is);
  return { there: now === true, lost: typeof now === 'object' ? now : null, again: () => void (page && fetched.fetch(page)) };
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
/** On a slow line the page itself is still coming by then. It is looked at again this often, and what is likely next gives way to it. */
const AGAIN = 250;

/**
 * Fetches pages as presses on their links come near, for the project that is open. When there is nothing else to do it
 * fetches the `likely` ones, and before and after them what opens `over` any page.
 */
export function usePagesAhead(likely: readonly string[], over: readonly { ahead: () => Promise<void> }[]): void {
  const trpc = useTRPC();
  const client = useQueryClient();
  const { held: all, project, projectRole: role, orgRole } = useSession();
  const projectId = project?.id;
  const archived = !!project?.archivedOn;
  const pathname = usePathname();
  const asked = useGlobalSearchParams();
  const phone = useLook().layout === 'phone';

  useEffect(() => {
    ways.beside = (href) => isBeside(href, pathname, asked);
  });

  useEffect(() => {
    const asksOf = (page: string) => (projectId ? (PAGES[page]!.asks?.(trpc, { projectId, role, orgRole, archived, held: all.projects.map(({ id }) => id) }) ?? []) : []) as (FetchQueryOptions & { queryKey: QueryKey })[];
    ways.near = (href, how) => {
      const page = pageAt(href);
      if (page === null || (how === 'rests' && sparing())) return;
      if (isWeb) void fetched.fetch(page);
      for (const ask of asksOf(page)) void client.prefetchQuery(ask);
    };
    ways.go = (href, leave) => {
      const page = isWeb ? pageAt(href) : null;
      const missing = page === null ? [] : asksOf(page).filter((ask) => client.getQueryData(ask.queryKey) === undefined);
      let came = !missing.length;
      const answers = came ? null : Promise.all(missing.map((ask) => client.prefetchQuery(ask))).then(() => void (came = true));
      fetched.go(
        page,
        (ready) => {
          if (!came) waitedBefore();
          leave(ready);
        },
        answers,
      );
    };
    ways.arrived = fetched.arrived;
  }, [trpc, client, projectId, role, orgRole, archived, all]);

  // There, or somewhere else, which may be the same page read another way.
  const read = Object.entries(asked).join('&');
  useEffect(() => fetched.arrive(pageAt(pathname), leadsOn(pathname, orgRole, phone)), [pathname, read]);

  const next = likely.join();
  useEffect(() => {
    if (!isWeb || sparing()) return;
    let on = true;
    const open = pageAt(pathname);
    const comes = () => (open !== null && fetched.coming(open)) || client.isFetching() > 0;
    const wait = setTimeout(async () => {
      const [first, ...rest] = over.map((part) => part.ahead);
      const pages = next.split(',').map((href) => async () => {
        const page = pageAt(href);
        // One that couldn't be had is asked for again by a press, not over what is being said of it.
        if (page && !fetched.there(page) && !fetched.lost(page)) await fetched.fetch(page);
      });
      for (const fetch of [...(first ? [first] : []), ...pages, ...rest]) {
        while (on && comes()) await new Promise((then) => setTimeout(then, AGAIN));
        if (on) await fetch();
      }
    }, STILL);
    return () => {
      on = false;
      clearTimeout(wait);
    };
  }, [next, pathname, over, client]);
}
