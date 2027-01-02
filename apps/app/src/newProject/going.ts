/**
 * A project that has been asked for (docs/delivery-and-agile.md section 4.2). It goes on when its page is left: it is kept here, so
 * whoever comes back finds it as it stands, and a page that is open shows what came of it. Kept while the app is open.
 */
import { useEffect, useSyncExternalStore } from 'react';
import type { Draft } from './draft';
import type { KeptContract } from './kept';
import type { Made } from './project';
import type { SoFarFacts } from './SoFar';

/** What was started for somebody else to manage, as it was sent. */
export interface Started extends Pick<SoFarFacts, 'form' | 'way' | 'manager'> {
  made: Made;
  /** Its contract went with it. */
  contract: boolean;
}

/** What was sent: once the project exists there is no draft of it any more, and its contract is no longer the person's own. */
export interface Sent {
  draft: Draft;
  kept: KeptContract | null;
}

export type Going =
  | ({ state: 'going' } & Sent)
  /** The project is there, and its own page opens. */
  | ({ state: 'opens' } & Sent)
  | { state: 'refused'; error: unknown }
  | { state: 'theirs'; started: Started };

const all = new Map<string, Going>();
const pages = new Map<string, number>();
const heard = new Set<() => void>();

const listen = (changed: () => void) => {
  heard.add(changed);
  return () => heard.delete(changed);
};

export const goingOf = (key: string): Going | undefined => all.get(key);

/** What was sent for the draft of this key, while its page still shows it. */
export const sentOf = (key: string): Sent | null => {
  const going = goingOf(key);
  return going && 'draft' in going ? going : null;
};

/**
 * The contract that its page shows. `held` is the one the server keeps for the person, which is none from the moment the project
 * has it: what was sent stands then, also while the draft is still there, so that no step says "No contract yet" on the way out.
 */
export const shownContract = (key: string, held: KeptContract | null, drafting: boolean): KeptContract | null => {
  const sent = sentOf(key);
  return sent && !drafting ? sent.kept : (held ?? sent?.kept ?? null);
};

/** Keeps how it stands, by the key of its draft; with null forgets it. */
export function keepGoing(key: string, going: Going | null): void {
  if (going) all.set(key, going);
  else all.delete(key);
  for (const changed of heard) changed();
}

/** Whether its page is open, to say there what came of it. */
export const isWatched = (key: string): boolean => (pages.get(key) ?? 0) > 0;

/** Its page is open until what this returns is called. What came of it has then been seen, and the next one begins anew. */
export function watch(key: string): () => void {
  pages.set(key, (pages.get(key) ?? 0) + 1);
  return () => {
    pages.set(key, (pages.get(key) ?? 1) - 1);
    if (!isWatched(key) && goingOf(key)?.state !== 'going') all.delete(key);
  };
}

/** How it stands, for its page. */
export function useGoing(key: string): Going | undefined {
  useEffect(() => watch(key), [key]);
  return useSyncExternalStore(listen, () => goingOf(key), () => undefined);
}
