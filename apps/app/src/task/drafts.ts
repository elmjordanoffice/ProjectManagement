import { useCallback, useState } from 'react';

/** Words written and not yet sent, by the place they were written in. They are there again when the place is, until the app is closed. */
const kept = new Map<string, string>();

/** Lets go of what was written in a place, once it is sent. */
export const letGo = (place: string): void => void kept.delete(place);

/** What is being written in a place, which is kept when the panel closes. */
export function useDraft(place: string): [string, (words: string) => void] {
  const [state, setState] = useState({ place, words: kept.get(place) ?? '' });
  if (state.place !== place) setState({ place, words: kept.get(place) ?? '' });
  const write = useCallback(
    (words: string) => {
      if (words) kept.set(place, words);
      else kept.delete(place);
      setState({ place, words });
    },
    [place],
  );
  return [state.place === place ? state.words : (kept.get(place) ?? ''), write];
}
