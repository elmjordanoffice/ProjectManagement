/**
 * Deputy's work for the person, gathered for the Deputy panel and the count on the Deputy button
 * (UX-16). Each source is asked only of the roles the server lets read it: the plan set, the next
 * meeting's brief, the first client email and the registers' drafts and proposed changes for the
 * manager and co-manager, and the person's own progress drafts for everyone who sees the Project plan.
 * While Deputy is still working on one of them, the list asks again so the panel moves the item to
 * "ready" without a reload.
 */
import { useMemo } from 'react';
import { usePathname } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { runsProject } from '@almodeer/domain';
import { useTRPC } from '../lib/trpc';
import { useCommitments, useDrafts, WORKING_POLL_MS } from '../commitments/data';
import { useSeesPlan } from '../plan/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { useKickoff, usePlanList } from '../plans/data';
import { useDraftingState } from '../registers/data';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { deputyItems, entryDrafts, narrowTo, planOnPage, waitingCount, type DeputyItem } from './deputyWork';

export interface DeputyWork {
  /** Whether some of them are about the page that is open. */
  onPage: boolean;
  /** Those, or all of them where none is. */
  here: DeputyItem[];
  /** The rest, after them. */
  elsewhere: DeputyItem[];
  /** How many drafts of entries wait: the panel reads and lists them one by one. */
  entries: number;
  /** How many things wait for the person, those drafts among them; the Deputy button shows it when it is above zero. */
  waiting: number;
}

export function useDeputyWork(): DeputyWork {
  const t = useTheme();
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const manages = runsProject(projectRole);
  const seesPlan = useSeesPlan();
  const pathname = usePathname();
  const sheet = useTaskSheet();

  const plans = usePlanList();
  const kickoff = useKickoff();
  const briefs = useQuery(
    trpc.briefs.list.queryOptions(
      { projectId: project?.id ?? '' },
      { enabled: !!project && manages, refetchInterval: (q) => (q.state.data?.some((b) => b.topic === 'working') ? WORKING_POLL_MS : false) },
    ),
  );
  const drafts = useDrafts(seesPlan);
  const commitments = useCommitments();
  const drafting = useDraftingState();
  const registers = drafting.data?.visible ? drafting.data : undefined;

  return useMemo(() => {
    const names = new Map((commitments.data?.commitments ?? []).map((c) => [c.taskId, c.name]));
    const items = deputyItems(t.m, t.locale, {
      plans: manages ? plans.data : undefined,
      kickoff: manages ? kickoff.data : undefined,
      briefs: manages ? briefs.data : undefined,
      drafts: seesPlan ? drafts.data : undefined,
      registers: manages && registers ? { drafts: registers.drafts, proposals: registers.proposals, running: registers.deputy.running } : undefined,
      taskName: (id) => names.get(id),
    });
    const focus = { plan: planOnPage(pathname), task: sheet.openId ?? undefined };
    const entries = manages ? entryDrafts(registers?.drafts) : 0;
    return { ...narrowTo(items, focus), entries, waiting: waitingCount(items, entries) };
  }, [t.m, t.locale, manages, seesPlan, plans.data, kickoff.data, briefs.data, drafts.data, registers, commitments.data, pathname, sheet.openId]);
}
