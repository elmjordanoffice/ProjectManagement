/**
 * A turn of Undo ends with the server's answer. What the step asks for again as it goes is read beside it, whichever page or
 * hook asks and however deep inside, so that no step holds up the next press by waiting for a page to be read.
 */

/** How many turns are on their way. */
let turns = 0;

/** Runs a turn: whatever asks for something again until it ends goes on without waiting for it. */
export async function readBeside<T>(does: () => Promise<T>): Promise<T> {
  turns += 1;
  try {
    return await does();
  } finally {
    turns -= 1;
  }
}

/** What the app's own query client answers whoever asks for something again: they wait until it is there, but not inside a turn. */
export const beside = (read: Promise<void>): Promise<void> => (turns ? Promise.resolve() : read);

/** Asks for something again and waits for it inside a turn too: for what is drawn over a page until the page has it. */
export function waitedFor<T>(asks: () => T): T {
  const was = turns;
  turns = 0;
  try {
    return asks();
  } finally {
    turns = was;
  }
}
