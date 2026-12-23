/** Runs `fn` over the list a batch at a time, keeping the list's order in the answer: a few connections of the pool at once, however long the list. */
export async function inBatches<T, R>(list: readonly T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < list.length; i += size) out.push(...(await Promise.all(list.slice(i, i + size).map(fn))));
  return out;
}
