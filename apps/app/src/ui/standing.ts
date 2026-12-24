/** How many messages stand at once: over a page, and in the part of a task's panel that says what was done in it. */
export const AT_ONCE = 3;

/**
 * Those that go on standing as one more comes. Where there is no room for it, one that a person loses nothing with goes first,
 * the oldest of them; where each has something to lose, such as a way back or why a thing wasn't saved, the oldest goes.
 */
export function withRoom<T>(list: readonly T[], matters: (one: T) => boolean): T[] {
  const rest = [...list];
  while (rest.length >= AT_ONCE) rest.splice(Math.max(0, rest.findIndex((one) => !matters(one))), 1);
  return rest;
}

interface Message {
  tone: 'success' | 'error' | 'asked';
  message: string;
  action?: unknown;
}

/**
 * The messages over a page once one more is said. The same words said again take the place of the first, but never of one that
 * carries a way back: "It was removed" said twice is of two things, each with its own Undo. A question asked again is one question.
 */
export function standing<T extends Message>(list: readonly T[], next: T): T[] {
  const others = list.filter((one) => one.message !== next.message || (!!one.action && one.tone !== 'asked'));
  return [...withRoom(others, (one) => !!one.action || one.tone === 'error'), next];
}
