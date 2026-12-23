/**
 * The time machine's reads (docs/foresight.md section 6), the managers' only: the list, a scenario
 * with the plan the app works it out on, the server's result for a control at rest, and comparing.
 */
import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import type { WhatIfBase, WhatIfChange } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { errorCode, useTRPC } from '../lib/trpc';
import { useManagesProject } from '../money/data';
import { useSession } from '../state/session';
import type { useTheme } from '../theme/ThemeProvider';

export type ScenarioPage = AppRouterOutputs['whatIf']['get'];
export type ScenarioList = AppRouterOutputs['whatIf']['list'];
export type Comparison = AppRouterOutputs['whatIf']['compare'];

/** How long a control rests before the server works the result out (section 6.5). */
export const REST_MS = 400;

export function useWhatIfList() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManagesProject();
  return useQuery(trpc.whatIf.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

export function useScenario(id: string | null) {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManagesProject();
  return useQuery(trpc.whatIf.get.queryOptions({ projectId: project?.id ?? '', id }, { enabled: !!project && manages }));
}

/** A value once it has stopped changing for REST_MS. */
function useRested<T>(value: T, key: string): T {
  const [rested, setRested] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setRested(value), REST_MS);
    return () => clearTimeout(timer);
    // The key stands for the value, so an equal value made again does not start the wait again.
  }, [key]);
  return rested;
}

/**
 * The server's result for the changes once they rest; while a control moves, or before the server
 * answers, `data` is the last answer and `fresh` is false, so the app's own result shows.
 */
export function useServerResult(changes: readonly WhatIfChange[], base: WhatIfBase, enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  const key = JSON.stringify([changes, base]);
  const rested = useRested({ changes: [...changes], base }, key);
  const restedKey = JSON.stringify([rested.changes, rested.base]);
  const query = useQuery(
    trpc.whatIf.workOut.queryOptions({ projectId: project?.id ?? '', changes: rested.changes, base: rested.base }, { enabled: enabled && !!project, placeholderData: keepPreviousData }),
  );
  return { data: query.data, fresh: restedKey === key && !query.isPlaceholderData && !query.isFetching && !!query.data };
}

export function useCompare(ids: readonly string[]) {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManagesProject();
  return useQuery(trpc.whatIf.compare.queryOptions({ projectId: project?.id ?? '', ids: [...ids] }, { enabled: !!project && manages && ids.length > 0, retry: false }));
}

/** After a change: the list, every scenario, and the Schedule, which applying and undoing change. */
export function useRefreshWhatIf() {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: trpc.whatIf.pathKey() }), qc.invalidateQueries({ queryKey: trpc.plan.pathKey() })]);
  };
}

/**
 * What went wrong, in words: the server's refusal when it named one ("Compare up to three at a time."),
 * else what the page could not do (`fallback`, such as "This scenario could not be loaded."), else a
 * plain "Something went wrong".
 */
export function whatIfErrorText(t: ReturnType<typeof useTheme>, error: unknown, fallback?: string): string {
  const code = errorCode(error);
  const e = t.m.whatIf.errors;
  if (code === 'notFound') return t.m.whatIf.page.notFound;
  return code && code in e ? e[code as keyof typeof e] : (fallback ?? e.generic);
}
