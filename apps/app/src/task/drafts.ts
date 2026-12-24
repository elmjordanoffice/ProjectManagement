import { useCallback, useState } from 'react';

/** What is written and not yet sent, by the place it was written in. It is there again when the place is, until the app is closed. */
const kept = new Map<string, unknown>();

/** Holds them while a browser loads the app again (`lib/renew.ts`): in this tab alone, and only from one page to the next. */
const HELD = 'almodeer.drafts';
const tab = typeof sessionStorage === 'undefined' ? null : sessionStorage;

/** What the page before this one held. It is out of the tab's own store before anyone is known to be signed in. */
let held = ((): { user: string; words: [string, unknown][] } | null => {
  try {
    const was = tab?.getItem(HELD) ?? null;
    tab?.removeItem(HELD);
    return was === null ? null : (JSON.parse(was) as { user: string; words: [string, unknown][] });
  } catch {
    return null;
  }
})();

/** Keeps what is written in a place, where there is anything to keep. */
export function writeDraft<T>(place: string, written: T, holds: (written: T) => boolean = Boolean): void {
  if (holds(written)) kept.set(place, written);
  else kept.delete(place);
}

/** What is kept of a place, the same object until it changes. */
export const draftAt = <T>(place: string): T | undefined => kept.get(place) as T | undefined;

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
      writeDraft(place, next, holds);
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

/** Whether these words are kept as a draft, by themselves or as part of one. */
export const isDraft = (words: string): boolean => [...kept.values()].some((it) => it === words || (typeof it === 'object' && it !== null && Object.values(it).includes(words)));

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

/** Their session ran out: what is written waits in this tab, for them alone to sign in again. Whose tab it was is held where nothing is. */
export function setAside(user: string): void {
  held = { user, words: [...kept] };
  kept.clear();
  passOn();
}

/** What is set aside goes along as the browser loads another page: ours, or a sign-in of another company's. */
export function passOn(): void {
  try {
    if (held) tab?.setItem(HELD, JSON.stringify(held));
  } catch {
    // Without a store it ends with this page.
  }
}

/** The account is confirmed: what was held is theirs again, or nobody's. Says whether it was somebody else's. */
export function takeDrafts(user: string): boolean {
  const others = held !== null && held.user !== user;
  if (held?.user === user) for (const [place, words] of held.words) if (!kept.has(place)) kept.set(place, words);
  held = null;
  return others;
}

/** Nobody is signed in here any more. */
export function forgetDrafts(): void {
  kept.clear();
  held = null;
}
