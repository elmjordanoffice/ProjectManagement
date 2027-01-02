import type { Matter } from '@almodeer/domain';
import { pastDue, pushing } from '../manager/leading';

/**
 * What needs whoever runs a project, in the order it comes into hand: what can't wait, and then the rest in the list's own order.
 * What its owner says will miss its date comes right after what has: there is still time to do something about it, so it stands
 * beside whatever leads the page.
 */
export const inOrder = (matters: readonly Matter[], today: string): Matter[] => [...new Set([...pastDue(matters), ...matters.filter((m) => m.kind === 'will_miss'), ...pushing(matters, today), ...matters])];

/** What waits for whoever doesn't run it, by its kind: what only they can answer, then work of their own, then all that can be done any day. */
const TURN: Partial<Record<Matter['kind'], number>> = { answer: 0, pack: 0, sign: 0, decide: 0, own: 1, asked: 1 };

/** The same for the sponsor, the client and a vendor: kind by kind, and within each in the list's own order. */
export const inTurn = (matters: readonly Matter[]): Matter[] => [...matters].sort((a, b) => (TURN[a.kind] ?? 2) - (TURN[b.kind] ?? 2));

/** What waits, as far as its place in the queue goes. */
interface Queued {
  key: string;
  /** All that can be done about it today is done, though it isn't settled: "Not yet". It lets the others go before it. */
  rests: boolean;
}
export interface Held {
  key: string;
  rests: boolean;
}

/**
 * Which of them is in hand: the one that was asked for, or else the one that is there, until it is settled or there is nothing more
 * to do about it today. So nothing changes under the hand of whoever is reading it, whatever the server puts before it meanwhile.
 */
export function inHand<T extends Queued>(waits: readonly T[], held: Held | null, asked: string | null): T | null {
  const wanted = waits.find((one) => one.key === asked);
  if (wanted) return wanted;
  const there = waits.find((one) => one.key === held?.key);
  if (there && (!there.rests || held!.rests)) return there;
  return waits.find((one) => !one.rests) ?? waits[0] ?? null;
}

/** What is in hand, and the last thing the reader asked to have there that has come. */
export interface Hand<A extends { key: string }> {
  was: Held | null;
  met: A | null;
}

/**
 * What is in hand now. What was asked for may still be on its way: taken back, it needs the reader again only once the list that
 * has it was read. Until then the one that is there stays, and it comes into hand as it arrives.
 */
export function handOf<A extends { key: string }>(waits: readonly Queued[], { was, met }: Hand<A>, asked: A | null): Hand<A> {
  const now = inHand(waits, was, asked === met ? null : (asked?.key ?? null));
  return { was: now && { key: now.key, rests: now.rests }, met: now?.key === asked?.key ? asked : met };
}

/**
 * Which of the next ones stand beside it, and which under both, in their order. Tiles in a row share a height, so beside it is the
 * first that is as high as it is: what takes little room would be nearly empty beside anything higher, and would itself be stretched
 * by that. Where the first two take little room, they stand there one over the other.
 */
export function placesOf<T extends { short?: boolean }>(inHand: { short?: boolean } | null, next: readonly T[]): { beside: T[]; under: T[] } {
  const low = !!inHand?.short;
  const beside = !low && next.length > 1 && next.slice(0, 2).every((one) => one.short) ? next.slice(0, 2) : [next.find((one) => !!one.short === low) ?? next[0]].filter((one) => one !== undefined);
  return { beside, under: next.filter((one) => !beside.includes(one)) };
}
