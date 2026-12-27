/**
 * A project that has been asked for (docs/delivery-and-agile.md section 4.2). Its invitations and its files follow it one by one,
 * which can take a while, and it goes on when its page is left: it is kept here, so whoever comes back finds it as it stands, and
 * a page that is open shows what came of it. Kept while the app is open, as the files of its draft are.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { holds } from '../lib/renew';
import type { Draft, Form } from './draft';
import type { Made } from './project';
import type { SoFarFacts } from './SoFar';

/** What was started, as it was sent. */
export interface Started {
  made: Made;
  form: Form;
  way: SoFarFacts['way'];
  sprints: boolean;
  manager: SoFarFacts['manager'];
}

export type Going =
  /** On its way, with the draft as it was sent: once the project exists there is no draft of it any more. */
  | { state: 'going'; draft: Draft }
  | { state: 'refused'; error: unknown }
  | { state: 'started'; started: Started };

const all = new Map<string, Going>();
const pages = new Map<string, number>();
const heard = new Set<() => void>();

const listen = (changed: () => void) => {
  heard.add(changed);
  return () => heard.delete(changed);
};

export const goingOf = (key: string): Going | undefined => all.get(key);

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

/** What did not follow the project: files by their names, and people whose invitation wasn't made. */
export const leftOf = ({ notUploaded, notInvited }: Made): { files: string[]; people: string[] } => ({
  files: notUploaded.map(({ name }) => name),
  people: notInvited.map(({ name }) => name),
});

// What was left out is known here alone until it is tried again.
holds(() => [...all.values()].some((going) => going.state === 'started' && Object.values(leftOf(going.started.made)).some((names) => names.length > 0)));
