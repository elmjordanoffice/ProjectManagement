/**
 * At most four of one person's digests composed at once in one server process (docs/one-today.md
 * section 8.1; decision E139), as the portfolio works out four projects at a time
 * (apps/server/src/portfolio/read.ts). A digest's calls run one after another, so one person's All my
 * projects holds at most four of the pool's connections (packages/db/src/client.ts) and never starves
 * other requests; a fifth digest waits for one of the four to finish.
 */

/** How many of one person's digests are composed at once. */
export const DIGESTS_AT_ONCE = 4;

interface Slots {
  running: number;
  waiting: (() => void)[];
}

const byPerson = new Map<string, Slots>();

/** Runs `fn` once one of the person's four places is free, and frees it when `fn` settles. */
export async function oneOfFour<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const slots = byPerson.get(userId) ?? { running: 0, waiting: [] };
  byPerson.set(userId, slots);
  if (slots.running >= DIGESTS_AT_ONCE) await new Promise<void>((go) => slots.waiting.push(go));
  else slots.running += 1;
  try {
    return await fn();
  } finally {
    const next = slots.waiting.shift();
    // The place passes straight to the next digest waiting; with none, it is freed.
    if (next) next();
    else {
      slots.running -= 1;
      if (slots.running === 0) byPerson.delete(userId);
    }
  }
}

/** How many of the person's digests are being composed now, for the tests and the bench. */
export function composing(userId: string): number {
  return byPerson.get(userId)?.running ?? 0;
}
