import { useState } from 'react';
import type { Matter, MatterTask } from '@almodeer/domain';
import type { DayPage } from '../day';

export type LateMatter = Extract<Matter, { kind: 'chain' | 'late' }>;

const ownersOf = (tasks: readonly MatterTask[]) => [...new Set(tasks.flatMap((t) => t.owners.slice(0, 1).map((o) => o.name)))];

/** Asking for a date: who is still to be asked, what was said of it, and who couldn't be reached. */
export function useAsk({ matter, acts, visit, say, today, me }: { matter: LateMatter } & Pick<DayPage, 'acts' | 'visit' | 'say' | 'today' | 'me'>) {
  const [away, setAway] = useState<{ taskIds: string[]; names: string[] } | null>(null);
  const { did, busy, error } = visit.of(matter.key);
  const { tasks } = matter;
  const mine = (t: MatterTask) => t.owners.some((o) => o.name === me);
  const toAsk = tasks.filter((t) => t.needsDay && !mine(t) && t.owners.length > 0);
  const asked = tasks.filter((t) => t.askedOn === today);

  const ask = () =>
    visit.act(matter.key, async () => {
      const sent = await acts.ask(toAsk.map((t) => t.taskId));
      setAway(sent.notReached.length ? { taskIds: sent.notReached.map((n) => n.taskId), names: [...new Set(sent.notReached.flatMap((n) => n.owners.map((o) => o.name)))] } : null);
      return sent.asked.length ? { words: say.asked(ownersOf(tasks.filter((t) => sent.asked.includes(t.taskId)))), undo: () => sent.undo().then(() => setAway(null)) } : null;
    });
  const inPerson = () => {
    const them = away!;
    return visit.act(matter.key, async () => {
      const { undo } = await acts.ask(them.taskIds, true);
      setAway(null);
      return { words: say.asked([...ownersOf(asked), ...them.names]), undo: () => undo().then(() => setAway(them)) };
    });
  };

  const yours = tasks.filter((t) => t.needsDay && mine(t));
  const unreached = away !== null && toAsk.some((t) => away.taskIds.includes(t.taskId)) ? away.names : null;
  // Work that became late since the others were asked can still be asked about.
  const allAsked = asked.length > 0 && (unreached !== null || toAsk.length + yours.length === 0);
  return {
    toAsk,
    /** The reader's own late work, which they say a day for themselves. */
    yours,
    names: ownersOf(toAsk),
    /** What was said of asking, with the way back where it was done on this visit. */
    said: did ?? (allAsked ? { words: say.asked(ownersOf(asked)), undo: visit.back(matter.key) } : null),
    /** Who has no account here to be asked through. */
    unreached,
    busy,
    error,
    ask,
    inPerson,
  };
}
