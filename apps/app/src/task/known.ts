/** What a task is called before the plan it is in has come: whatever brought somebody to it has named it already. */
import { useQueryClient } from '@tanstack/react-query';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';

/** The name of a task in an answer of the app, however deep it is named there: a line of the plan, a commitment, what needs the reader. */
export function nameIn(answer: unknown, taskId: string): string | null {
  if (typeof answer !== 'object' || answer === null) return null;
  if (!Array.isArray(answer)) {
    const { id, taskId: of, name, taskName } = answer as Record<'id' | 'taskId' | 'name' | 'taskName', unknown>;
    const named = taskName ?? name;
    if ((of === taskId || id === taskId) && typeof named === 'string') return named;
  }
  for (const part of Object.values(answer)) {
    const found = nameIn(part, taskId);
    if (found !== null) return found;
  }
  return null;
}

/** The same from the answers that are here, the newest to say it first. Null where none of them knows the task. */
export function useKnownAs(taskId: string): string | null {
  const t = useTRPC();
  const client = useQueryClient();
  const of = { projectId: useSession().project?.id ?? '' };
  for (const { queryKey } of [t.plan.get.queryOptions(of), t.commitments.list.queryOptions(of), t.commitments.party.queryOptions(of), t.matters.list.queryOptions(of)]) {
    const found = nameIn(client.getQueryData(queryKey), taskId);
    if (found !== null) return found;
  }
  return null;
}
