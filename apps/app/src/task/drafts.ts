import { useCallback, useState } from 'react';

/** What is written and not yet sent, by the place it was written in. It is there again when the place is, until the app is closed. */
const kept = new Map<string, unknown>();

/** Lets go of what was written in a place, once it is sent. */
export const letGo = (place: string): void => void kept.delete(place);

/** What is being written in a place, which is kept when the panel or the page closes. `holds` says whether there is anything to keep. */
export function useKeptDraft<T>(place: string, none: T, holds: (written: T) => boolean): [T, (change: (now: T) => T) => void] {
  const here = () => (kept.has(place) ? (kept.get(place) as T) : none);
  const [state, setState] = useState(() => ({ place, written: here() }));
  if (state.place !== place) setState({ place, written: here() });
  const write = useCallback(
    (change: (now: T) => T) => {
      const next = change(kept.has(place) ? (kept.get(place) as T) : none);
      if (holds(next)) kept.set(place, next);
      else kept.delete(place);
      setState({ place, written: next });
    },
    [place, none, holds],
  );
  return [state.place === place ? state.written : here(), write];
}

const some = (words: string): boolean => words !== '';

/** Words being written in a place. */
export function useDraft(place: string): [string, (words: string) => void] {
  const [words, change] = useKeptDraft<string>(place, '', some);
  return [words, useCallback((next: string) => change(() => next), [change])];
}
