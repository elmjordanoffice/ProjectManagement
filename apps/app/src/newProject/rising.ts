/**
 * The files of a project being started while they are on their way to the server. They go up as soon as they are chosen, whichever
 * page is open, one after the other with the contract first, and one that the line lost goes up again by itself. Once a file is
 * there the server has it (`newProject/kept.ts`), so nothing of it stays here.
 */
import { useSyncExternalStore } from 'react';
import { onlineManager } from '@tanstack/react-query';
import type { PickedFile } from '../lib/files';
import { onLeft } from '../lib/query';
import { holds } from '../lib/renew';
import type { Unreadable } from './data';
import type { KeptContract } from './kept';

export interface Rising {
  key: string;
  file: PickedFile;
  kind: 'contract' | 'annex';
  /** How much of it has left, of a hundred. Null where the device can't say. */
  sent: number | null;
  /** `waiting` for the one before it. `reading`: all of it is there, and its words are read. `failed`: the server had it and couldn't keep it. */
  state: 'waiting' | 'sending' | 'reading' | 'lost' | 'refused' | 'failed';
  why?: Unreadable;
}

/** What the server holds now, and whether this file is part of it: another window may have been first. */
export interface Came {
  kept: KeptContract | null;
  added: boolean;
}
/** What came of a file that was sent. */
export type Arrived = Came | { refused: Unreadable } | { failed: true };
/** Sends one file. Throws where the line broke. */
export type Sends = (file: Rising, onSent: (part: number) => void, signal: AbortSignal) => Promise<Arrived>;

/** What a file on its way needs besides itself. */
interface Going {
  stop: AbortController;
  by: Sends;
  onCame: (came: Came) => void;
  /** How long it waits before it is tried again, once the line broke. */
  wait: number;
  timer?: ReturnType<typeof setTimeout>;
}

const all = new Map<string, readonly Rising[]>();
const going = new Map<string, Going>();
const heard = new Set<() => void>();
const NONE: readonly Rising[] = [];
/** How long after the line broke it is tried again, where nobody says that it is back. It waits longer each time. */
const WAIT = { first: 3_000, most: 30_000 };

const listen = (changed: () => void) => {
  heard.add(changed);
  return () => heard.delete(changed);
};
const put = (at: string, files: readonly Rising[]) => {
  if (files.length) all.set(at, files);
  else all.delete(at);
  heard.forEach((look) => look());
};
const change = (at: string, key: string, patch: Partial<Rising>) => put(at, risingOf(at).map((f) => (f.key === key ? { ...f, ...patch } : f)));

/** The files on their way for one draft. */
export const risingOf = (at: string): readonly Rising[] => all.get(at) ?? NONE;
export const useRising = (at: string): readonly Rising[] => useSyncExternalStore(listen, () => risingOf(at), () => NONE);

function drop(key: string): void {
  const one = going.get(key);
  one?.stop.abort();
  clearTimeout(one?.timer);
  going.delete(key);
}

/** The next one goes once none is on its way. An annex waits for its contract, however long that takes. */
function next(at: string): void {
  const files = risingOf(at);
  if (files.some((f) => f.state === 'sending' || f.state === 'reading')) return;
  const contract = files.some((f) => f.kind === 'contract');
  const first = files.find((f) => f.state === 'waiting' && (f.kind === 'contract' || !contract));
  if (first) void go(at, first);
}

async function go(at: string, file: Rising): Promise<void> {
  const one = going.get(file.key)!;
  const { signal } = one.stop;
  clearTimeout(one.timer);
  change(at, file.key, { state: 'sending', sent: null });
  try {
    const came = await one.by(file, (part) => signal.aborted || change(at, file.key, part < 1 ? { sent: part * 100 } : { state: 'reading', sent: 100 }), signal);
    if (signal.aborted) return;
    if ('kept' in came) {
      one.onCame(came);
      drop(file.key);
      put(at, risingOf(at).filter((f) => f.key !== file.key));
    } else change(at, file.key, 'refused' in came ? { state: 'refused', why: came.refused } : { state: 'failed' });
  } catch {
    if (signal.aborted) return;
    change(at, file.key, { state: 'lost', sent: null });
    one.timer = setTimeout(() => sendAgain(file.key), one.wait);
    one.wait = Math.min(one.wait * 2, WAIT.most);
  }
  next(at);
}

/** Sends a file, in the place of another where that is given, until the server has said what became of it. `onCame` is told of what it holds then. */
export function send(at: string, file: Pick<Rising, 'key' | 'file' | 'kind'>, by: Sends, onCame: (came: Came) => void, instead?: string): void {
  going.set(file.key, { stop: new AbortController(), by, onCame, wait: WAIT.first });
  const one: Rising = { ...file, sent: null, state: 'waiting' };
  const files = risingOf(at);
  if (instead) drop(instead);
  put(at, files.some((f) => f.key === instead) ? files.map((f) => (f.key === instead ? one : f)) : [...files, one]);
  next(at);
}

/** Lets go of a file on its way, or of one that wasn't taken. Where that was the contract, the first that waited for it takes its place. */
export function letGo(at: string, key: string): void {
  const files = risingOf(at);
  const gone = files.find((f) => f.key === key);
  drop(key);
  const rest = files.filter((f) => f !== gone);
  const heir = gone?.kind === 'contract' ? rest.find((f) => f.state === 'waiting') : undefined;
  put(at, rest.map((f) => (f === heir ? { ...f, kind: 'contract' } : f)));
  next(at);
}

/** Lets go of all of them. */
export function letGoAll(at: string): void {
  risingOf(at).forEach((f) => drop(f.key));
  put(at, NONE);
}

/** Sends one now that the line lost, or that the server couldn't keep. */
export function sendAgain(key: string): void {
  for (const [at, files] of all) if (files.some((f) => f.key === key && (f.state === 'lost' || f.state === 'failed'))) void go(at, files.find((f) => f.key === key)!);
}

onlineManager.subscribe((online) => {
  if (!online) return;
  for (const files of [...all.values()]) files.forEach((f) => f.state === 'lost' && sendAgain(f.key));
});
onLeft(() => [...all.keys()].forEach(letGoAll));
// Until it has arrived a file is here alone, so the app doesn't load itself again over it.
holds(() => [...all.values()].some((files) => files.some((f) => f.state !== 'refused')));
