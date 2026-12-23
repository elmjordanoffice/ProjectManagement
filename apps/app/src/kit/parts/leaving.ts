import { useEffect, useState } from 'react';
import { movement } from '@almodeer/tokens';

export interface Held<T> {
  item: T;
  /** It has been settled, and is on its way out. */
  leaving: boolean;
}

/** What is drawn: everything there is, and what has just gone, still in its place. */
export function hold<T extends { id: string }>(held: readonly Held<T>[], items: readonly T[]): Held<T>[] {
  const now: Held<T>[] = items.map((item) => ({ item, leaving: false }));
  held.forEach(({ item }, i) => {
    if (items.some(({ id }) => id === item.id)) return;
    const before = i ? now.findIndex((one) => one.item.id === held[i - 1]!.item.id) : -1;
    now.splice(before + 1, 0, { item, leaving: true });
  });
  return now;
}

/** Keeps what a press settled on the page for as long as it takes to leave. */
export function useLeaving<T extends { id: string }>(items: readonly T[]): Held<T>[] {
  const [seen, setSeen] = useState(items);
  const [held, setHeld] = useState<Held<T>[]>(() => hold([], items));
  if (seen !== items) {
    setSeen(items);
    setHeld(hold(held, items));
  }
  const going = held.filter((one) => one.leaving).map((one) => one.item.id).join(' ');
  useEffect(() => {
    if (!going) return;
    const gone = setTimeout(() => setHeld((was) => was.filter((one) => !one.leaving)), movement.standard);
    return () => clearTimeout(gone);
  }, [going]);
  return held;
}
