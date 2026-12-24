import { useState } from 'react';
import type { Asks } from '@/commitments/page/asks';
import { TODAY } from './p3Records';

/** Asking for a date as the pages do it: what is asked now is the reader's own, so it can be taken back. */
export function useAsksOf(manages: boolean, already: readonly string[]): Asks | null {
  const [ids, setIds] = useState(already);
  if (!manages) return null;
  return {
    asked: new Map(ids.map((id) => [id, { on: TODAY, mayTakeBack: true }])),
    waiting: [],
    failed: null,
    ask: (more) => setIds([...ids, ...more]),
    takeBack: (gone) => setIds(ids.filter((id) => !gone.includes(id))),
  };
}
