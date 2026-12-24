import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { partsWords } from '@almodeer/i18n';
import { Brief, NotShared, useInFrame, useLook } from '../kit';
import { useOnline } from '../lib/query';
import { useTRPC } from '../lib/trpc';
import { Launch } from '../shell/Launch';
import { projectIn, recordIn } from './address';
import { useSession } from './session';

/** A tab that loads the page it had open is already in that page's project. */
const loadedAgain = (): boolean => typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function' && (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';

/**
 * Opens an address in the project it is about, where that isn't the one open and is one of the person's. A link the app copied
 * names its project (`address.ts`), and `children` gets the page only once it is the one open. One copied from the browser names
 * a record alone, so the first address of a tab is asked about before anything is shown; a page that opened in the wrong project
 * would say that the record is gone.
 */
export function InItsProject({ page, children }: { page: ReactNode; children: (page: ReactNode) => ReactNode }) {
  const trpc = useTRPC();
  const online = useOnline();
  const router = useRouter();
  const pathname = usePathname();
  const asked = useGlobalSearchParams();
  const { project, projects, projectsLoading, projectsFailed, setProject } = useSession();
  const named = projectIn(asked);
  const [record, setRecord] = useState(() => (named || loadedAgain() ? null : recordIn(pathname, asked)));
  // With one project there is nowhere else to go, and without a connection nobody to ask.
  const asks = record !== null && online && (projectsLoading || projects.length > 1);
  const where = useQuery(trpc.projects.whereIs.queryOptions({ id: record ?? '' }, { enabled: asks && !projectsLoading, retry: false, meta: { saysWhy: true } }));
  const is = (id: string) => projects.some((p) => p.id === id);

  const found = where.data?.projectId ?? null;
  // An answer kept from another day may be from before the record was shared with them.
  const answered = !asks || found !== null || where.isFetchedAfterMount;
  useEffect(() => {
    if (record === null || !answered) return;
    if (found && found !== project?.id && projects.some((p) => p.id === found)) setProject(found, { stay: true });
    setRecord(null);
  }, [record, answered, found, project?.id, projects, setProject]);

  const mine = named !== null && is(named);
  const open = named !== null && project?.id === named;
  useEffect(() => {
    if (!mine) return;
    // The name leaves the address once it has done its work: choosing another project then stays chosen.
    if (open) router.setParams({ in: undefined });
    else setProject(named!, { stay: true });
  }, [mine, open, named, router, setProject]);

  if (asks) return <Launch />;
  if (named === null || projectsFailed) return children(page);
  return children(mine || projectsLoading ? null : <NotTheirs />);
}

/** The project a link names isn't among theirs. */
function NotTheirs() {
  const { m } = useLook();
  const back = { words: m.nav.spaces.today, href: '/today' as const };
  useInFrame({ name: m.common.appName, back });
  return <Brief name={m.common.appName} top={<NotShared back={back} />} />;
}
