/**
 * Saves the parts of one record one after the other, each with what the others left, and shows them at once. One that is refused
 * goes back to what the server has, but only where it still stands on the page: what was written there since goes by itself.
 */
export function inTurn<T extends object, More>({ now, put, save }: { now: () => T | undefined; put: (values: Partial<T>) => void; save: (all: Partial<T>, more: More) => Promise<unknown> }) {
  let turn: Promise<unknown> = Promise.resolve();
  let going = 0;
  /** What the server had of each part before the first of those that are on their way, or has since one of them. */
  let stood: Partial<T> = {};
  return async (change: Partial<T>, more: More): Promise<void> => {
    const parts = Object.keys(change) as (keyof T)[];
    const those = (of: Partial<T>, which: readonly (keyof T)[]) => Object.fromEntries(which.map((k) => [k, of[k]])) as Partial<T>;
    const was = now();
    if (was) stood = { ...those(was, parts), ...stood };
    going += 1;
    put(change);
    const saved = turn.then(() => save({ ...now(), ...change }, more));
    turn = saved.catch(() => undefined);
    try {
      await saved;
      stood = { ...stood, ...change };
    } catch (error) {
      const stands = now();
      if (stands)
        put(
          those(
            stood,
            parts.filter((k) => stands[k] === change[k]),
          ),
        );
      throw error;
    } finally {
      going -= 1;
      if (!going) stood = {};
    }
  };
}
