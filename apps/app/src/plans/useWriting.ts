/** What is typed on a paper, kept by its writer while the page is open and sent on the way out, whichever way that is. */
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { isWeb } from '../ui/web';
import type { PlanAt, PlanWriter, Written } from './writer';

export interface Writing {
  written: Written;
  /** Whether everything typed is with the server now. */
  flush: () => Promise<boolean>;
}

export function useWriting(writer: PlanWriter, given: PlanAt | null): Writing {
  const written = useSyncExternalStore(writer.subscribe, writer.now, writer.now);
  useEffect(() => {
    if (given) writer.read(given);
  }, [writer, given]);
  // Words still on their way are sent when the page is left, whichever way it is left.
  useEffect(() => {
    if (!isWeb) return () => void writer.flush();
    const hidden = () => document.visibilityState === 'hidden' && void writer.flush();
    const leaves = (e: BeforeUnloadEvent) => writer.waits() && e.preventDefault();
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('beforeunload', leaves);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('beforeunload', leaves);
      void writer.flush();
    };
  }, [writer]);
  const flush = useCallback(async () => {
    await writer.flush();
    const { failed, meanwhile } = writer.now();
    return !failed && !meanwhile;
  }, [writer]);
  return { written, flush };
}
