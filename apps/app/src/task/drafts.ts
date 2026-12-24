import { useCallback, useState } from 'react';

/** Words written and not yet sent, by the place they were written in. They are there again when the place is, until the app is closed. */
const kept = new Map<string, string>();

/** Holds them while a browser loads the app again (`lib/renew.ts`): in this tab alone, and only from one page to the next. */
const HELD = 'almodeer.drafts';
const tab = typeof sessionStorage === 'undefined' ? null : sessionStorage;

/** What the page before this one held. It is out of the tab's own store before anyone is known to be signed in. */
let held = ((): { user: string; words: [string, string][] } | null => {
  try {
    const was = tab?.getItem(HELD) ?? null;
    tab?.removeItem(HELD);
    return was === null ? null : (JSON.parse(was) as { user: string; words: [string, string][] });
  } catch {
    return null;
  }
})();

export function writeDraft(place: string, words: string): void {
  if (words) kept.set(place, words);
  else kept.delete(place);
}

/** What is being written in a place, which is kept when the panel closes. */
export function useDraft(place: string): [string, (words: string) => void] {
  const [state, setState] = useState({ place, words: kept.get(place) ?? '' });
  if (state.place !== place) setState({ place, words: kept.get(place) ?? '' });
  const write = useCallback(
    (words: string) => {
      writeDraft(place, words);
      setState({ place, words });
    },
    [place],
  );
  return [state.place === place ? state.words : (kept.get(place) ?? ''), write];
}

/** Whether these words are kept as a draft. */
export const isDraft = (words: string): boolean => [...kept.values()].includes(words);

/** Before the app is loaded again: whose drafts these are, and what they say. Says whether they are safe. */
export function holdDrafts(user: string | null): boolean {
  if (!kept.size) return true;
  try {
    if (user === null || !tab) return false;
    tab.setItem(HELD, JSON.stringify({ user, words: [...kept] }));
    return true;
  } catch {
    return false;
  }
}

/** The account is confirmed: what the page before held is theirs again, or nobody's. */
export function takeDrafts(user: string): void {
  if (held?.user === user) for (const [place, words] of held.words) if (!kept.has(place)) kept.set(place, words);
  held = null;
}

/** Nobody is signed in here any more. */
export function forgetDrafts(): void {
  kept.clear();
  held = null;
}
