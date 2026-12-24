import { useState } from 'react';
import { useKeptDraft } from '../task/drafts';
import { beganAt, clashes, letGo, saved, set, tell, toSend, versionFor, type Held, type News } from './correction';

/** A record as it stands, and what a person does with it. */
function correctionOf<D extends object>(held: Held<D>, version: number, now: D, news: News<keyof D> | null, change: (to: (held: Held<D>) => Held<D>) => void, refused: () => void) {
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
    news,
    refused,
  };
}
export type Correction<D extends object> = ReturnType<typeof correctionOf<D>>;

/**
 * A panel that corrects a record while others may change it too: `now` is the record as it stands, as the panel holds it,
 * and `start` what the person had set before it opened. After the server has refused a change as an older one, and the
 * record has been read again, `news` is what they are told.
 */
export function useCorrection<D extends object>(version: number, now: D, start?: Partial<D>) {
  return useHeld(useState(() => (start ? set(beganAt(version, now), start, now) : beganAt(version, now))), version, now);
}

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
  const [sent, setSent] = useState<{ part: Partial<D>; over: number } | null>(null);
  if (sent && version > sent.over) {
    setSent(null);
    change(() => saved(held, sent.part, version, now));
    setNews(null);
  }
  return {
    ...correctionOf(held, version, now, news === 'to come' ? null : news, change, () => setNews('to come')),
    /** `part` is saved over this version: for a panel or a line that stays open after it. It lets go once the record has been read again. */
    saved: (part: Partial<D>) => setSent({ part, over: version }),
  };
}

/** The same for several records in one panel, each by its id. What was changed in one is counted from when the person first set something in it. */
export function useCorrections<D extends object>(records: readonly { id: string; version: number; now: D }[]): (id: string) => Correction<D> {
  const [helds, setHelds] = useState<Readonly<Record<string, Held<D>>>>({});
  const [refused, setRefused] = useState<string | null>(null);
  const [news, setNews] = useState<{ id: string; of: News<keyof D> } | null>(null);
  const one = (id: string) => {
    const { version, now } = records.find((record) => record.id === id)!;
    return { version, now, held: helds[id] ?? beganAt(version, now) };
  };
  const late = refused !== null && records.some(({ id }) => id === refused) ? one(refused) : null;
  if (late && late.version > late.held.told.version) {
    const told = tell(late.held, late.version, late.now);
    setHelds({ ...helds, [refused!]: told.held });
    setNews({ id: refused!, of: told.news });
    setRefused(null);
  }
  return (id) => {
    const { version, now, held } = one(id);
    return correctionOf(held, version, now, news?.id === id ? news.of : null, (to) => setHelds((all) => ({ ...all, [id]: to(all[id] ?? beganAt(version, now)) })), () => setRefused(id));
  };
}
