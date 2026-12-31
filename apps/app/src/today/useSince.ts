import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFollow, useLanding, useLook } from '../kit';
import { useTRPC } from '../lib/trpc';
import { sinceOpen, type SinceLineView } from '../since/lines';
import { PAGE_HREF } from '../shell/navOrder';
import { useSession } from '../state/session';
import { isWeb } from '../ui/web';
import type { DayPage } from './day';

/** Where a question stands on the page it is answered on, for what names it elsewhere on the page. */
export const askPlace = (decisionId: string) => `ask-${decisionId}`;

/** What changed since the reader last cleared this page's list, and the two ways a line leaves it: it is opened, or all of them are marked as seen. */
export function useSince({ away, bring, go, open, openTask, projectId, shut, space, visit }: Pick<DayPage, 'away' | 'go' | 'open' | 'openTask' | 'projectId' | 'shut' | 'space'> & Partial<Pick<DayPage, 'bring' | 'visit'>>) {
  const { projectRole, setProject } = useSession();
  const { still } = useLook();
  const land = useLanding();
  const press = useFollow();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const input = { projectId, space };
  const list = useQuery(trpc.since.list.queryOptions(input));
  const refresh = () => void qc.invalidateQueries({ queryKey: trpc.since.list.queryKey(input) });
  const openLine = useMutation(trpc.since.open.mutationOptions({ onSettled: refresh }));
  const markAll = useMutation(trpc.since.markAll.mutationOptions({ onSettled: refresh, meta: { saysWhy: true } }));
  // The first visit stays said while its list is shown, though reading it again finds the visit made. Once a line has stood there, there has been something.
  const [first, setFirst] = useState(false);
  if (list.data?.firstVisit && !first) setFirst(true);
  if (list.data?.lines.length && first) setFirst(false);
  const newest = list.data?.newest ?? null;
  const follow = (line: SinceLineView) => {
    openLine.mutate({ ...input, lineId: line.id, newest: newest ?? line.at });
    // A question that waits for the reader is answered on this page: the list closes, and the page asks it.
    const { opens } = line;
    const decision = 'decision' in opens ? opens.decision : null;
    const asked = visit?.open.find((matter) => matter.kind === 'decide' && matter.ask.id === decision);
    if (asked && decision) {
      const place = askPlace(decision);
      bring?.(asked.key);
      shut();
      land(place);
      if (isWeb) setTimeout(() => document.getElementById(place)?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }), 0);
      return;
    }
    const to = sinceOpen(opens, projectRole);
    // The sponsor reads the status and the money on this page: what is behind them is its own panel.
    if ('href' in to && to.href === PAGE_HREF.sponsorHome) return away ? setProject(projectId) : open('know');
    shut();
    press('task' in to ? openTask(to.task) : go({ href: to.href }));
  };
  return { list, first, follow, markAll: { run: () => (newest ? markAll.mutate({ ...input, newest }) : undefined), waiting: markAll.isPending, error: markAll.error, offered: newest !== null } };
}
