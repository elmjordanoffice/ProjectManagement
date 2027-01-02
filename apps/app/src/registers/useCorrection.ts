import { useCallback, useEffect, useState } from 'react';
import type { DraftKind } from '../drafts/names';
import { useDraft } from '../drafts/useDraft';
import { again, beganAt, clashes, judged, letGo, sends, set, settled, tell, toSend, versionFor, type Held, type Judged, type News } from './correction';

const holds = <D extends object>(held: Held<D>) => Object.keys(toSend(held, held.told.now)).length > 0;

/** A record as it stands, and what a person does with it. */
function correctionOf<D extends object>(held: Held<D>, version: number, now: D, news: News<keyof D> | null, change: (to: (held: Held<D>) => Held<D>) => void, refused: () => void) {
  return {
    draft: { ...now, ...held.mine } as D,
    /** The record as it stands. */
    stands: now,
    /** A function is given what stands in the panel by then: a file that comes late doesn't put older words back. */
    set: (part: Partial<D> | ((draft: D) => Partial<D>)) => change((x) => set(x, typeof part === 'function' ? part({ ...now, ...x.mine }) : part, now)),
    letGo: (key: keyof D) => change((x) => letGo(x, key)),
    /** What of the person's own is to be sent, and the version to send it at. */
    changed: toSend(held, now),
    version: versionFor(held, version, now),
    /** What says something else now than when the person set theirs. A new record has nobody else's words in it. */
    clashes: version ? clashes(held, now) : [],
    news,
    /** For a change that the server refused as an older one. */
    refused,
  };
}
export type Correction<D extends object> = ReturnType<typeof correctionOf<D>>;

/**
 * A panel that corrects a record while others may change it too, or writes a new one (`record` null, at version 0): `now` is
 * the record as it stands, as the panel holds it. What the person set is a draft: it is there again when the panel is, with
 * the version it began from. After the server has refused a change as an older one, and the record has been read again,
 * `news` is what they are told.
 */
export function useCorrection<D extends object>(kind: DraftKind, record: string | null, version: number, now: D) {
  const held = useDraft<Held<D>>(kind, record, beganAt(version, now), { holds, brings: (was) => again(was, version, now) });
  // What was said of one record isn't said of another that the same panel shows after it.
  const [said, setSaid] = useState<{ of: string | null; news: News<keyof D> | 'to come' | null }>({ of: record, news: null });
  if (said.of !== record) setSaid({ of: record, news: null });
  const news = said.of === record ? said.news : null;
  const setNews = useCallback((next: typeof said.news) => setSaid((x) => (x.of === record ? { of: record, news: next } : x)), [record]);
  const { written, write, change, letGo: drop, back } = held;
  useEffect(() => {
    if (news !== 'to come' || version <= written.told.version) return;
    const told = tell(written, version, now);
    write(told.held);
    setNews(told.news);
  }, [news, setNews, version, written, write, now]);
  useEffect(() => {
    const next = settled(written, version, now);
    if (next === written) return;
    write(next);
    setNews(null);
  }, [setNews, version, written, write, now]);
  return {
    ...correctionOf(settled(written, version, now), version, now, news === 'to come' ? null : news, change, () => setNews('to come')),
    /** `part` is saved over this version: for a panel or a line that stays open after it. It lets go once the record has been read again. */
    saved: (part: Partial<D>) => change((x) => sends(x, part, version)),
    /** What stood here at the press was saved, for a panel that closes: nothing is kept of it, and until the record has been read again it stands here as it was written. */
    done: () => held.doneAs(sends(written, written.mine, version), (since) => sends(since, written.mine, version)),
    /** What the person wrote isn't wanted: the record stands here as it is. */
    drop,
    back,
  };
}
export type Correcting<D extends object> = ReturnType<typeof useCorrection<D>>;

/** What a person judges by, in a panel that takes one decision: the record as it was when the panel opened for it, until they are told that it has changed. */
export function useTold<T extends { id: string; version: number }>(now: T) {
  const [was, setWas] = useState<Judged<T>>({ of: now, refused: false });
  const held = judged(was, now);
  if (held !== was) setWas(held);
  // An answer that comes once another record is shown says nothing of that one.
  return { of: held.of, refused: () => setWas((x) => (x.of.id === now.id ? { ...x, refused: true } : x)) };
}

/** `useCorrection` for several records in one panel, each by its id; `record` is what they belong to. What was changed in one is counted from when the person first set something in it. */
export function useCorrections<D extends object>(kind: DraftKind, record: string, records: readonly { id: string; version: number; now: D }[]) {
  type Helds = Readonly<Record<string, Held<D>>>;
  const own = (id: string) => records.find((one) => one.id === id)!;
  const drafts = useDraft<Helds>(
    kind,
    record,
    {},
    {
      holds: (helds) => Object.values(helds).some(holds),
      // One that is taken away by now is nothing to correct.
      brings: (was) => Object.fromEntries(records.flatMap(({ id, version, now }) => (was[id] ? [[id, again(was[id], version, now)]] : []))),
    },
  );
  const { written, change, back } = drafts;
  const [refused, setRefused] = useState<string | null>(null);
  const [news, setNews] = useState<{ id: string; of: News<keyof D> } | null>(null);
  const changeOne = (id: string, to: (held: Held<D>) => Held<D>) => change((all) => ({ ...all, [id]: to(all[id] ?? beganAt(own(id).version, own(id).now)) }));
  useEffect(() => {
    const late = records.find(({ id }) => id === refused);
    const held = late && written[late.id];
    if (!held || late.version <= held.told.version) return;
    const told = tell(held, late.version, late.now);
    changeOne(late.id, () => told.held);
    setNews({ id: late.id, of: told.news });
    setRefused(null);
  });
  return {
    of: (id: string): Correction<D> => {
      const { version, now } = own(id);
      return correctionOf(settled(written[id] ?? beganAt(version, now), version, now), version, now, news?.id === id ? news.of : null, (to) => changeOne(id, to), () => setRefused(id));
    },
    /** As `useCorrection`'s, for all of them. */
    done: () => {
      const sent = (all: Helds) => Object.fromEntries(records.flatMap(({ id, version }) => (written[id] && all[id] ? [[id, sends(all[id], written[id].mine, version)]] : [])));
      drafts.doneAs(sent(written), (since) => ({ ...since, ...sent(since) }));
    },
    back,
  };
}
