/** What is typed on a paper, kept by its writer while the page is open and sent on the way out, whichever way that is. */
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { isWeb } from '../ui/web';
import type { DraftName } from '../drafts/names';
import { draftAt, dropDraft, writeDraft } from '../drafts/store';
import type { PlanAt, PlanWriter, Unsaved, Written } from './writer';

export interface Writing {
  written: Written;
  /** Whether everything typed is with the server now. */
  flush: () => Promise<boolean>;
}

/** Keeps what isn't saved for the next visit, which may find the connection back. */
export const keepUnsaved = (place: DraftName) => (unsaved: Unsaved) => (Object.keys(unsaved).length ? writeDraft(place, unsaved) : dropDraft(place));

/** `place` is where the paper's unsaved words are kept, and `may` says whether this person can write on it as it stands. */
export function useWriting(writer: PlanWriter, given: PlanAt | null, { place, may }: { place: DraftName; may: boolean }): Writing {
  const written = useSyncExternalStore(writer.subscribe, writer.now, writer.now);
  useEffect(() => {
    if (given) writer.read(given);
  }, [writer, given]);
  const ready = may && given !== null;
  useEffect(() => {
    const unsaved = ready ? (draftAt(place) as Unsaved | undefined) : undefined;
    if (unsaved) writer.restore(unsaved);
  }, [writer, place, ready]);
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
