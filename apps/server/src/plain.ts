import { ConnectionError } from '@almodeer/db';

/**
 * An error whose message is the whole story, written for the person who runs this copy: what is wrong and
 * what to do. It is printed alone, with no stack trace, and never holds a secret.
 */
export class PlainError extends Error {}

/** Runs a step of the start. One that fails for a reason that person can mend says it and ends the process; any other error is thrown on. */
export async function orSayWhy(step: () => Promise<void>): Promise<void> {
  try {
    await step();
  } catch (error) {
    if (!(error instanceof PlainError || error instanceof ConnectionError)) throw error;
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  }
}
