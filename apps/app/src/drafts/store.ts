/**
 * What is written and not yet sent, by its name (`names.ts`). It is there again when its place is, also after the app was
 * closed, until it is sent, cleared, or the person signs out. This device keeps it among what it keeps for them (`lib/kept.ts`).
 */
import { DRAFT, isKeptFor, kept as device } from '../lib/kept';
import type { KeptKey } from '../lib/local';
import { cacheOwner } from '../lib/owner';
import type { DraftKind, DraftName } from './names';

const kept = new Map<DraftName, unknown>();
/** Those that only this tab's memory holds: loading the app again would lose them. */
const alone = new Set<DraftName>();
const asks = (leaving: Event) => leaving.preventDefault();
/** While there are any, the browser asks before it closes the tab over them. */
const mind = () => {
  if (typeof addEventListener === 'undefined') return;
  if (alone.size) addEventListener('beforeunload', asks);
  else removeEventListener('beforeunload', asks);
};
const watching = new Set<() => void>();
const changed = () => watching.forEach((look) => look());

export const watchDrafts = (look: () => void) => {
  watching.add(look);
  return () => void watching.delete(look);
};

/** The device keeps what is named for whoever's pages it keeps. An answer that comes once they signed out writes nothing back. */
const onDevice = (name: DraftName): name is KeptKey => {
  const owner = cacheOwner();
  return owner !== null && isKeptFor(owner, name);
};

/** What stands under a name, the same object until it changes. */
export function draftAt(name: DraftName): unknown {
  if (!kept.has(name) && onDevice(name)) {
    try {
      const was = device.get(name);
      if (was !== null) kept.set(name, JSON.parse(was));
    } catch {
      // Written by nothing the app knows: as good as nothing.
    }
  }
  return kept.get(name);
}

/** Puts it down without telling whoever shows it, for a place that is only opening. `keeps` is false for what isn't worth keeping: a field that says again what it said before. */
export function settleDraft(name: DraftName, written: unknown, keeps: boolean): void {
  if (written === undefined) kept.delete(name);
  else kept.set(name, written);
  let stays = !keeps;
  try {
    if (onDevice(name)) {
      device.set(name, keeps ? JSON.stringify(written) : null);
      stays = true;
    }
  } catch {
    // The browser's store is full or shut: it stays in memory, and the app isn't loaded again over it by itself.
  }
  if (stays) alone.delete(name);
  else alone.add(name);
  mind();
}

export function writeDraft(name: DraftName, written: unknown, keeps = true): void {
  settleDraft(name, written, keeps);
  changed();
}

/** It was sent, or it isn't wanted. Where `sent` is given, what was written since then stays. */
export function dropDraft(name: DraftName, sent?: unknown): void {
  const stands = draftAt(name);
  if (sent === undefined || stands === undefined || JSON.stringify(stands) === JSON.stringify(sent)) writeDraft(name, undefined, false);
}

/** Lets go of those of one kind whose ground is gone. It looks in memory, where all of a kind that the device may not keep are. */
export function dropDrafts(kind: DraftKind, gone: (written: unknown) => boolean): void {
  const those = [...kept].filter(([name, written]) => name.includes(`.${DRAFT}.${kind}.`) && gone(written));
  those.forEach(([name]) => settleDraft(name, undefined, false));
  if (those.length) changed();
}

const holds = (it: unknown, words: string): boolean => it === words || (typeof it === 'object' && it !== null && Object.values(it).some((part) => holds(part, words)));

/** Whether these words are in a draft, by themselves or as a part of one. */
export const isDraft = (words: string): boolean => [...kept.values()].some((it) => holds(it, words));

/** Whether something written would be lost if the app were loaded again. */
export const draftsAlone = (): boolean => alone.size > 0;

/** Nobody is signed in here any more. What the device kept goes with all else that it kept for them. */
export function forgetDrafts(): void {
  kept.clear();
  alone.clear();
  mind();
  changed();
}

/** What another tab wrote, sent or cleared is read again from the device. */
if (typeof addEventListener !== 'undefined')
  addEventListener('storage', ({ key }) => {
    const theirs = [...kept.keys()].filter((name) => !alone.has(name) && (key === null || key === `almodeer.${name}`));
    theirs.forEach((name) => kept.delete(name));
    if (theirs.length || key?.includes(`.${DRAFT}.`)) changed();
  });
