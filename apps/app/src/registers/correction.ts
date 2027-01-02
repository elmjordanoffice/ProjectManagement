/**
 * What a person sets in a panel that corrects a record, kept apart from what the record says. Somebody else may change it
 * meanwhile: what the person didn't touch follows the record, only what they set is sent, and where both changed one thing
 * the person sees what stands before theirs takes its place.
 */

export interface News<K> {
  /** What the person set and somebody else changed too, to something else. */
  both: readonly K[];
  /** What somebody else changed and the person didn't touch. */
  theirs: readonly K[];
}

export interface Held<D extends object> {
  mine: Partial<D>;
  /** What stood when the person set each of theirs. */
  from: Partial<D>;
  /** The same, or what they have been told of since. */
  seen: Partial<D>;
  /** The record as it was when the panel opened, or when the person was last told. */
  told: { version: number; now: D };
  /** What was saved over that version, until the record has been read again. */
  sent?: { part: Partial<D>; over: number };
}

const plain = (v: unknown) => JSON.stringify(typeof v === 'string' ? v.trim() : (v ?? null));
const same = (a: unknown, b: unknown) => plain(a) === plain(b);
const keysOf = <D extends object>(of: Partial<D>) => Object.keys(of) as (keyof D)[];
const pick = <D extends object>(of: Partial<D>, keep: (k: keyof D) => boolean) => Object.fromEntries(keysOf(of).flatMap((k) => (keep(k) ? [[k, of[k]]] : []))) as Partial<D>;
const changedSince = <D extends object>({ mine }: Held<D>, before: Partial<D>, now: D) => keysOf(mine).filter((k) => !same(before[k], now[k]) && !same(mine[k], now[k]));

export const beganAt = <D extends object>(version: number, now: D): Held<D> => ({ mine: {}, from: {}, seen: {}, told: { version, now } });

export function set<D extends object>(held: Held<D>, part: Partial<D>, now: D): Held<D> {
  const first = pick(now, (k) => k in part && !(k in held.mine));
  return { ...held, mine: { ...held.mine, ...part }, from: { ...first, ...held.from }, seen: { ...first, ...held.seen } };
}

export function letGo<D extends object>(held: Held<D>, key: keyof D): Held<D> {
  const others = (of: Partial<D>) => pick(of, (k) => k !== key);
  return { ...held, mine: others(held.mine), from: others(held.from), seen: others(held.seen) };
}

/** `part` is saved over this version. Until the record has been read again it stands as the person wrote it. */
export const sends = <D extends object>(held: Held<D>, part: Partial<D>, version: number): Held<D> => ({ ...held, sent: { part, over: version } });

/** `part` is saved, and the record read again: what still says so is let go, and what was typed since stands over the record as it is now. */
export function saved<D extends object>({ mine }: Held<D>, part: Partial<D>, version: number, now: D): Held<D> {
  const rest = pick(mine, (k) => !(k in part) || !same(mine[k], part[k]));
  const stood = pick(now, (k) => k in rest);
  return { mine: rest, from: stood, seen: stood, told: { version, now } };
}

/** The same once the record is newer than what was saved over; until then it waits. */
export const settled = <D extends object>(held: Held<D>, version: number, now: D): Held<D> => (held.sent && version > held.sent.over ? saved(held, held.sent.part, version, now) : held);

/** What of the person's own differs from what stands. */
export const toSend = <D extends object>({ mine }: Held<D>, now: D): Partial<D> => pick(mine, (k) => !same(mine[k], now[k]));

/** What stands otherwise than when the person set theirs. */
export const clashes = <D extends object>(held: Held<D>, now: D): (keyof D)[] => changedSince(held, held.from, now);

/** The version to change it at: the newest, unless that would write over something the person hasn't been told of. The server refuses an older one. */
export const versionFor = <D extends object>(held: Held<D>, version: number, now: D): number => (changedSince(held, held.seen, now).length ? held.told.version : version);

/** The person is told what has changed since they last were. */
export function tell<D extends object>(held: Held<D>, version: number, now: D): { held: Held<D>; news: News<keyof D> } {
  const theirs = keysOf<D>(now).filter((k) => !(k in held.mine) && !same(held.told.now[k], now[k]));
  return { held: { ...held, seen: pick(now, (k) => k in held.mine), told: { version, now } }, news: { both: changedSince(held, held.seen, now), theirs } };
}

/**
 * What a person set earlier, opened once more: they are told now of what has changed since, as it stands under theirs. A new
 * record has nobody else's words in it, so it only goes on from what the panel starts with today.
 */
export const again = <D extends object>(held: Held<D>, version: number, now: D): Held<D> => (version ? tell(settled(held, version, now), version, now).held : set(beganAt(version, now), held.mine, now));

/** What a person judges a record by in a panel that takes one decision, and whether the server has refused that as an older one. */
export interface Judged<T> {
  of: T;
  refused: boolean;
}

/**
 * The record as it was when the panel opened for it, until it was refused as an older one and has been read again. Another
 * record in the same panel begins as it stands: what is sent is always of the one that is shown.
 */
export const judged = <T extends { id: string; version: number }>(was: Judged<T>, now: T): Judged<T> => (was.of.id !== now.id || (was.refused && now.version > was.of.version) ? { of: now, refused: false } : was);
