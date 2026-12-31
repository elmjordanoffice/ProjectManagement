import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useGlobalSearchParams, usePathname } from '../lib/here';
import { Awaited, BackTo, Brief, NotShared, useInFrame, useLook } from '../kit';
import { useLooked, type Reading } from '../lib/looked';
import { useOnline } from '../lib/query';
import { useTRPC } from '../lib/trpc';
import { Launch } from '../shell/Launch';
import { NoPageOfItsOwn } from '../shell/Pages';
import { projectIn, recordIn } from './address';
import { asksWhere, stillNamed, told, wayTo } from './itsProject';
import { useSession } from './session';

/** A tab that loads the page it had open is already in that page's project. */
const loadedAgain = (): boolean => typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function' && (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';

/**
 * Opens an address in the project it is about, where that isn't the one open and is one of the person's. A link the app copied
 * names its project (`address.ts`), and `children` gets the page only once it is the one open. One copied from the browser names
 * a record alone, so the first address of a tab is asked about before anything is shown; a page that opened in the wrong project
 * would say that the record is gone. The projects this device kept may be from before the one it is about was shared, so one
 * that isn't among them is looked for in a list read since (lib/looked.ts).
 */
export function InItsProject({ page, children }: { page: ReactNode; children: (page: ReactNode) => ReactNode }) {
  const trpc = useTRPC();
  const online = useOnline();
  const router = useRouter();
  const pathname = usePathname();
  const asked = useGlobalSearchParams();
  const { project, setProject } = useSession();
  const [opened] = useState(Date.now);
  const name = projectIn(asked);
  const [done, setDone] = useState<string | null>(null);
  if (name === null && done !== null) setDone(null);
  const named = stillNamed(name, done);
  const here = recordIn(pathname, asked);
  const [first, setFirst] = useState(() => (named || loadedAgain() ? null : here));
  // Whoever goes elsewhere meanwhile doesn't look for it any more.
  const record = named === null && first === here ? first : null;

  const list = useQuery(trpc.projects.list.queryOptions());
  const asks = asksWhere(record, online, () => list, opened);
  // Asked for at every opening, also where the answer kept is a moment old.
  const where = useQuery(trpc.projects.whereIs.queryOptions({ id: record ?? '' }, { enabled: asks, staleTime: 0, meta: { saysWhy: true } }));
  const said = asks ? told(where, opened) : 'here';
  const target = named ?? (said === 'here' ? (where.data?.projectId ?? null) : null);
  const looked = useLooked(target, list.data ? list.data.some((p) => p.id === target) : null, list);
  const open = project?.id ?? null;
  const way = wayTo({ named, target, open, said, looked });
  if (named !== null && way === 'page') setDone(named);

  useEffect(() => {
    if (first !== null && (record === null || way === 'page')) setFirst(null);
  }, [first, record, way]);
  useEffect(() => {
    if (way === 'opens') setProject(target!, { stay: true });
  }, [way, target, setProject]);
  // The navigator round this listens only once its children's first effects have run. What is asked of the router before that
  // reaches the frame outside alone, and is lost for the page.
  const [heard, setHeard] = useState(false);
  useEffect(() => setHeard(true), []);
  // The page is there. The name leaves its address, so that whoever loads it again or comes back to it stays where they are.
  useEffect(() => {
    if (heard && done !== null) router.setParams({ in: undefined });
  }, [heard, done, pathname, router]);

  // Before the first page there is only the mark the app starts with. Once something was said in the frame, the frame stays.
  const [framed, setFramed] = useState(false);
  if (way === 'unread' && !framed) setFramed(true);

  // A page may ask something of the router as it is first drawn, such as to take the task it opened out of the address.
  if (name !== null && !heard) return <Launch />;
  if (way === 'page') return children(page);
  if (named === null && !framed) return <Launch />;
  if (way === 'opens') return children(null);
  return children(<NoPageOfItsOwn>{way === 'notTheirs' ? <NotTheirs /> : <OnItsWay looked={way} reading={said === 'unread' ? where : list} />}</NoPageOfItsOwn>);
}

const useAtItsPlace = () => {
  const { m } = useLook();
  const back = { words: m.nav.spaces.today, href: '/today' as const };
  useInFrame({ name: m.common.appName, back });
  return { name: m.common.appName, back };
};

/** The project a link names isn't among theirs. */
function NotTheirs() {
  const { name, back } = useAtItsPlace();
  return <Brief name={name} waiting top={<NotShared back={back} />} />;
}

/** Nobody knows yet which project it is about, or whether that is one of theirs: it is on its way, or no answer came. */
function OnItsWay({ looked, reading }: { looked: 'coming' | 'unread'; reading: Pick<Reading, 'error' | 'failureReason' | 'refetch'> }) {
  const { name, back } = useAtItsPlace();
  return <Brief name={name} back={<BackTo {...back} />} waiting top={<Awaited looked={looked} reading={reading} blocks={[{ kind: 'large' }, { kind: 'rows', count: 4 }]} />} />;
}
