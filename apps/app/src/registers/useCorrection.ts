import { useState } from 'react';
import { beganAt, clashes, letGo, set, tell, toSend, versionFor, type News } from './correction';

/**
 * A panel that corrects a record while others may change it too: `now` is the record as it stands, as the panel holds it,
 * and `start` what the person had set before it opened. After the server has refused a change as an older one, and the
 * record has been read again, `news` is what they are told.
 */
export function useCorrection<D extends object>(version: number, now: D, start?: Partial<D>) {
  const [held, setHeld] = useState(() => (start ? set(beganAt(version, now), start, now) : beganAt(version, now)));
  const [news, setNews] = useState<News<keyof D> | 'to come' | null>(null);
  if (news === 'to come' && version > held.told.version) {
    const told = tell(held, version, now);
    setHeld(told.held);
    setNews(told.news);
  }
  return {
    draft: { ...now, ...held.mine } as D,
    /** The record as it stands. */
    stands: now,
    set: (part: Partial<D>) => setHeld((x) => set(x, part, now)),
    letGo: (key: keyof D) => setHeld((x) => letGo(x, key)),
    /** What of the person's own is to be sent, and the version to send it at. */
    changed: toSend(held, now),
    version: versionFor(held, version, now),
    /** What says something else now than when the person set theirs. */
    clashes: clashes(held, now),
    news: news === 'to come' ? null : news,
    refused: () => setNews('to come'),
  };
}
export type Correction<D extends object> = ReturnType<typeof useCorrection<D>>;
