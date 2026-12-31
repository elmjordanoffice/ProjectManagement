import { useState } from 'react';
import type { Asks } from '@/commitments/page/asks';
import { TODAY } from './p3Records';

/** Asking for a date as the pages do it: what is asked now is the reader's own, so it can be taken back. */
export function useAsksOf(manages: boolean, already: readonly string[], wrote: readonly string[] = []): Asks | null {
  const [asked, setAsked] = useState<Asks['asked']>(() => new Map([...already, ...wrote].map((id) => [id, { on: TODAY, mayTakeBack: true, wrote: wrote.includes(id) }])));
  if (!manages) return null;
  return {
    asked,
    waiting: [],
    failed: null,
    ask: (ids, how) => setAsked((now) => new Map([...now, ...ids.map((id) => [id, { on: TODAY, mayTakeBack: true, wrote: how === 'letter' }] as const)])),
    takeBack: (ids) => setAsked((now) => new Map([...now].filter(([id]) => !ids.includes(id)))),
  };
}
