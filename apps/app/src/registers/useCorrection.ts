import { useState } from 'react';
import { useKeptDraft } from '../task/drafts';
import { beganAt, clashes, letGo, set, tell, toSend, versionFor, type Held, type News } from './correction';

/**
 * A panel that corrects a record while others may change it too: `now` is the record as it stands, as the panel holds it,
 * and `start` what the person had set before it opened. After the server has refused a change as an older one, and the
 * record has been read again, `news` is what they are told.
 */
export function useCorrection<D extends object>(version: number, now: D, start?: Partial<D>) {
  return useHeld(useState(() => (start ? set(beganAt(version, now), start, now) : beganAt(version, now))), version, now);
}
export type Correction<D extends object> = ReturnType<typeof useHeld<D>>;

const holds = <D extends object>(held: Held<D>) => Object.keys(held.mine).length > 0;

/** The same, with what the person sets kept as a draft of its `place`: it is there again, with what it was written over, when the panel is. */
export function useKeptCorrection<D extends object>(place: string, version: number, now: D) {
  const began = beganAt(version, now);
  const [held, change] = useKeptDraft<Held<D>>(place, began, holds);
  return { ...useHeld<D>([held, change], version, now), done: () => change(() => began) };
}

/** What a person judges by, in a panel that takes one decision: the record as it was when the panel opened, until they are told that it has changed. */
export function useTold<T extends { version: number }>(now: T) {
  const [of, setOf] = useState(now);
  const [waits, setWaits] = useState(false);
  if (waits && now.version > of.version) {
    setOf(now);
    setWaits(false);
  }
  return { of, refused: () => setWaits(true) };
}

function useHeld<D extends object>([held, change]: readonly [Held<D>, (to: (was: Held<D>) => Held<D>) => void], version: number, now: D) {
  const [news, setNews] = useState<News<keyof D> | 'to come' | null>(null);
  if (news === 'to come' && version > held.told.version) {
    const told = tell(held, version, now);
    change(() => told.held);
    setNews(told.news);
  }
  return {
    draft: { ...now, ...held.mine } as D,
    /** The record as it stands. */
    stands: now,
    set: (part: Partial<D>) => change((x) => set(x, part, now)),
    letGo: (key: keyof D) => change((x) => letGo(x, key)),
    /** What of the person's own is to be sent, and the version to send it at. */
    changed: toSend(held, now),
    version: versionFor(held, version, now),
    /** What says something else now than when the person set theirs. */
    clashes: clashes(held, now),
    news: news === 'to come' ? null : news,
    refused: () => setNews('to come'),
  };
}
