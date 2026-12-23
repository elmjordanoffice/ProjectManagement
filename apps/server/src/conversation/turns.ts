/**
 * Work taken in turns: at most `limit` at once, the rest first come, first served.
 *
 * Every open browser asks what is newer in a channel at the moment something changes there. Left to
 * themselves, two hundred of them would stand in line for the server's ten database connections ahead of
 * whoever saves a message, opens a page or does anything else in the product.
 */
export function inTurns(limit: number): <T>(work: () => Promise<T>) => Promise<T> {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async (work) => {
    if (running < limit) running++;
    else await new Promise<void>((begin) => waiting.push(begin));
    try {
      return await work();
    } finally {
      // Whoever is next takes this place; it is given up only when nobody waits.
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  };
}
