import type { Matter } from '@almodeer/domain';
import { pushing } from '../manager/leading';

/** What needs whoever runs a project, in the order it comes into hand: what can't wait, and then the rest in the list's own order. */
export const inOrder = (matters: readonly Matter[], today: string): Matter[] => [...new Set([...pushing(matters, today), ...matters])];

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
