/** What several things have in common, or null. */
export const shared = <A, V>(of: readonly A[], by: (one: A) => V): V | null => (of.length && of.every((one) => by(one) === by(of[0]!)) ? by(of[0]!) : null);

/**
 * What Deputy did, by the day, and within a day by what it was: several of one kind stand together where the latest of them
 * was done. Days, kinds and jobs keep the order they come in, the newest first.
 */
export function logDays<A extends { on: string; task: string }>(actions: readonly A[]): { on: string; did: A[][] }[] {
  const days = new Map<string, Map<string, A[]>>();
  for (const action of actions) {
    const day = days.get(action.on) ?? new Map<string, A[]>();
    days.set(action.on, day.set(action.task, [...(day.get(action.task) ?? []), action]));
  }
  return [...days].map(([on, did]) => ({ on, did: [...did.values()] }));
}
