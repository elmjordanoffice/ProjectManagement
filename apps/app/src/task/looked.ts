/**
 * Whether a task that the plan doesn't have is gone. What a person pressed and the plan are read apart, so a task that was
 * made a moment ago can stand in a list before it is in the plan this device holds. One that wasn't here yet is therefore
 * looked for once more, in a plan asked for from then on, and only that one says that it is gone.
 */
import { useEffect, useState } from 'react';

/** The plan, as far as it has been read. */
interface Reading {
  /** When the plan at hand came. */
  dataUpdatedAt: number;
  isError: boolean;
  isPaused: boolean;
  isFetching: boolean;
  refetch: () => Promise<unknown>;
}

interface Look {
  /** Whether the plan has it, or null while there is none. */
  has: boolean | null;
  /** It was here since the panel opened. */
  seen: boolean;
  /** When a plan was last asked for because of it. */
  asked: number | null;
}

/** `look`: the plan has to be read once more. `coming`: that is on its way. One that came before it was asked for says nothing. */
export function lookedFor({ has, seen, asked }: Look, plan: Pick<Reading, 'dataUpdatedAt'>): 'here' | 'look' | 'coming' | 'gone' {
  if (has === null) return 'coming';
  if (has) return 'here';
  if (seen) return 'gone';
  if (asked === null) return 'look';
  return plan.dataUpdatedAt > asked ? 'gone' : 'coming';
}

/**
 * `unread`: no answer is on its way, for want of a line or because the reading failed. A page that has a plan keeps it then and
 * isn't told of an error (`staysRead` in lib/reread.ts), so a plan that was asked for, didn't come and isn't being read is one.
 * How the reading goes is looked at only while the task isn't here: the panel would be drawn again for it at every reading.
 */
export function useLooked(taskId: string, has: boolean | null, plan: Reading): { gone: boolean; unread: boolean } {
  const [seen, setSeen] = useState<string | null>(null);
  const [last, setLast] = useState<{ of: string; at: number } | null>(null);
  if (has && seen !== taskId) setSeen(taskId);
  const asked = last?.of === taskId ? last.at : null;
  const now = lookedFor({ has, seen: seen === taskId, asked }, plan);
  const { refetch } = plan;
  useEffect(() => {
    if (now !== 'look') return;
    setLast({ of: taskId, at: Date.now() });
    void refetch();
  }, [now, taskId, refetch]);
  return { gone: now === 'gone', unread: now === 'coming' && !plan.isFetching && (asked !== null || plan.isError || plan.isPaused) };
}
