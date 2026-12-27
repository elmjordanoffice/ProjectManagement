import { useState } from 'react';
import { lookedInBoth, type Looked, type Reading } from '../lib/looked';
import { useItem } from '../sprints/data';

/**
 * Work in no sprint has no day yet, so it isn't a row of the plan, though a message, a search or an address can name it. Where
 * the plan at hand doesn't hold what was asked for and its work runs in sprints (`asks`), the backlog is asked for it as well,
 * and it opens as an item of that. It stays one for as long as it is open, also once it is given a sprint there.
 */
export function useInBacklog(taskId: string, looked: Looked, plan: Reading, asks: boolean) {
  const item = useItem(asks ? taskId : null);
  const [as, setAs] = useState<string | null>(null);
  if (asks && item.data && as !== taskId) setAs(taskId);
  return {
    isItem: as === taskId,
    /** It is read as a task again, where the plan has it. */
    asTask: () => setAs(null),
    looked: asks ? lookedInBoth(looked, item) : looked,
    reading: asks && looked === 'gone' ? item : plan,
  };
}
