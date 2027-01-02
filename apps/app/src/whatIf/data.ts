/**
 * What if's reads (docs/foresight.md section 6), the managers' only: every kept change with its dates, the plan the app
 * works a change out on while a handle moves, one that was put in the plan as the record it is, and the server's answer
 * once the handle rests.
 */
import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import type { WhatIfChange } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { Messages, WhatIfPageWords } from '@almodeer/i18n';
import { whyRefused } from '../lib/readErrorText';
import { errorCode, useTRPC } from '../lib/trpc';
import { useManagesProject } from '../money/data';
import { useSession } from '../state/session';

export type WhatIfDates = AppRouterOutputs['whatIf']['dates'];
export type KeptChange = WhatIfDates['kept'][number];
export type MovedChange = WhatIfDates['applied'][number];

/** How long a handle rests before the server works the answer out. */
export const REST_MS = 180;

export function useWhatIfDates() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManagesProject();
  return useQuery(trpc.whatIf.dates.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

/** The plan changes are worked out on; with an id, the record of one that was put in it as well. */
export function useWhatIfPlan(id: string | null = null, enabled = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManagesProject();
  return useQuery(trpc.whatIf.get.queryOptions({ projectId: project?.id ?? '', id }, { enabled: enabled && !!project && manages }));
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

/** The server's result for the changes once they rest: `fresh` is that result for these very changes, and nothing until it is there. */
export function useServerResult(changes: readonly WhatIfChange[], enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  const key = JSON.stringify(changes);
  const rested = useRested([...changes], key);
  const query = useQuery(trpc.whatIf.workOut.queryOptions({ projectId: project?.id ?? '', changes: rested, base: 'plan' }, { enabled: enabled && !!project, placeholderData: keepPreviousData }));
  const same = JSON.stringify(rested) === key;
  return { fresh: same && !query.isPlaceholderData ? query.data : undefined, failed: same && query.isError };
}

/** After a change: what is kept, and the Schedule, which moving and undoing change. */
export function useRefreshWhatIf() {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: trpc.whatIf.pathKey() }), qc.invalidateQueries({ queryKey: trpc.plan.pathKey() })]);
  };
}

/** What went wrong in words: the server's refusal when it named one, else a plain "Something went wrong". */
export function whatIfErrorText(m: Messages, w: Pick<WhatIfPageWords, 'gone'>, error: unknown): string {
  const code = errorCode(error);
  const e = m.whatIf.errors;
  if (code === 'notFound') return w.gone;
  return code && code in e ? e[code as keyof typeof e] : (whyRefused(m, error) ?? e.generic);
}
