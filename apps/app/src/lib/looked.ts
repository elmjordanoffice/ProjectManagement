/**
 * A record that somebody asked for, by a press or by a link, and that isn't in the reading at hand. What was pressed and what
 * it is looked for in are read apart, and a page starts from what the device kept, so a record that was made a moment ago can
 * be named on one page before it is in the reading of the next. One that wasn't here yet is therefore looked for once more, in
 * an answer asked for from then on, and only that one says that it is gone. Whether it is gone or not this person's to read is
 * the same to them: neither is in the answer.
 */
import { useEffect, useState } from 'react';
import { faultOf } from './readErrorText';

/** What it is looked for in, as `useQuery` gives it. */
export interface Reading {
  /** When the answer at hand came. */
  dataUpdatedAt: number;
  isError: boolean;
  /** Being asked for now. One that waits for a line isn't. */
  isFetching: boolean;
  isPaused: boolean;
  error: unknown;
  /** Why the last try failed, also where the page keeps what it has and has no `error`. */
  failureReason: unknown;
  refetch: () => Promise<unknown>;
}

/** Several readings that it may be in, as one, which has come once the last of them has. Each is looked at only when this one is. */
export function together(...all: readonly Reading[]): Reading {
  const some = (of: 'isError' | 'isFetching' | 'isPaused') => all.some((one) => one[of]);
  const why = (of: 'error' | 'failureReason') => all.find((one) => one[of])?.[of] ?? null;
  return {
    get dataUpdatedAt() {
      return Math.min(...all.map((one) => one.dataUpdatedAt));
    },
    get isError() {
      return some('isError');
    },
    get isFetching() {
      return some('isFetching');
    },
    get isPaused() {
      return some('isPaused');
    },
    get error() {
      return why('error');
    },
    get failureReason() {
      return why('failureReason');
    },
    refetch: () => Promise.all(all.map((one) => one.refetch())),
  };
}

/** The look for one record, or for none. */
export interface Look {
  of: string | null;
  /** It was here since it was asked for. */
  seen: boolean;
  /** When an answer was last asked for because of it. */
  asked: number | null;
}

/** `coming`: an answer is on its way. `unread`: none is, for want of a line or because the reading failed, so nobody can say. */
export type Looked = 'here' | 'coming' | 'unread' | 'gone';

/** What is known of the look for `id` after the `last` one: another record is looked for from the start, and one that is here was seen. */
export function lookFor(id: string | null, has: boolean | null, last: Look | null): Look {
  const look = last?.of === id ? last : { of: id, seen: false, asked: null };
  return has && !look.seen ? { ...look, seen: true } : look;
}

/**
 * How it stands with the reading at hand, which `has` it or not, or can't say where there is none. `again`: an answer has to be
 * asked for. One that was on its way before that says nothing. `once`: one that was here isn't looked for any more.
 */
export function lookedFor({ of, seen, asked }: Look, has: boolean | null, reading: Pick<Reading, 'dataUpdatedAt' | 'isError' | 'isFetching' | 'isPaused'>, once = false): Looked | 'again' {
  if (of === null || has || (once && seen)) return 'here';
  if (has === false) {
    if (seen) return 'gone';
    if (asked === null) return 'again';
    if (reading.dataUpdatedAt > asked) return 'gone';
  }
  // A page that has an answer keeps it when the next one doesn't come, and isn't told of an error (`staysRead` in lib/reread.ts).
  return !reading.isFetching && (asked !== null || reading.isError || reading.isPaused) ? 'unread' : 'coming';
}

/** How it stands with a record that may be in a second place too, which is asked for it only once the first doesn't have it: `looked` in the first, and gone only where the server says that the second doesn't have it either. */
export function lookedInBoth(looked: Looked, second: Pick<Reading, 'error' | 'isFetching'>): Looked {
  if (looked !== 'gone' || faultOf(second.error) === 'notFound') return looked;
  return second.isFetching ? 'coming' : 'unread';
}

/**
 * Looks for the record `id`, or for nothing where that is null, once each time that it is asked for: whoever goes to another one
 * and comes back has it looked for again. `reading` is asked for in the same component, so that the two are never drawn apart.
 * How it goes is looked at only while the record isn't here: whatever shows it would be drawn again at every reading. `once` is for
 * an address that only opens it: what opens says itself what becomes of it from then on.
 */
export function useLooked(id: string | null, has: boolean | null, reading: Reading, once = false): Looked {
  const [last, setLast] = useState(() => lookFor(id, has, null));
  const look = lookFor(id, has, last);
  if (look !== last) setLast(look);
  const now = lookedFor(look, has, reading, once);
  const { refetch } = reading;
  useEffect(() => {
    if (now !== 'again') return;
    setLast({ of: id, seen: false, asked: Date.now() });
    void refetch();
  }, [now, id, refetch]);
  return now === 'again' ? 'coming' : now;
}
