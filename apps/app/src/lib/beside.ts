/**
 * A turn of Undo ends with the server's answer. What the step asks for again as it goes is read beside it, whichever page or
 * hook asks and however deep inside, so that no step holds up the next press by waiting for a page to be read.
 */

/** What each turn that is on its way has asked for again. */
const turns = new Set<Promise<unknown>[]>();

/** Runs a turn. `read` comes once all that it asked for again is there, or has failed. */
export async function readBeside<T>(does: () => Promise<T>): Promise<{ given: T; read: Promise<unknown> }> {
  const asked: Promise<unknown>[] = [];
  turns.add(asked);
  try {
    const given = await does();
    return { given, read: Promise.allSettled(asked) };
  } finally {
    turns.delete(asked);
  }
}

/** What the app's own query client answers whoever asks for something again: they wait for it, but not inside a turn. */
export function beside(read: Promise<void>): Promise<void> {
  if (!turns.size) return read;
  for (const asked of turns) asked.push(read);
  return Promise.resolve();
}
