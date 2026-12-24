import { ConnectionError } from '@almodeer/db';
import { fault, log } from './logger';

/**
 * An error whose message is the whole story, written for the person who runs this copy: what is wrong and
 * what to do. It is printed alone, with no stack trace, and never holds a secret.
 */
export class PlainError extends Error {}

/**
 * Ends the process on an error nobody foresaw. Left to itself, Node.js prints all of it, and it can hold what
 * people wrote. Its code and the places in the program it passed through say enough to find it.
 */
export function endOn(event: string, error: unknown): void {
  log('error', event, fault(error));
  const places = (error instanceof Error ? (error.stack ?? '') : '').slice(error instanceof Error ? `${error.name}: ${error.message}`.length : 0).match(/^ +at .+$/gm);
  if (places) process.stderr.write(`${places.join('\n')}\n`);
  process.exit(1);
}

/** Runs a step of the start. One that fails for a reason that person can mend says it, any other its code, and the process ends. */
export async function orSayWhy(step: () => Promise<void>): Promise<void> {
  try {
    await step();
  } catch (error) {
    if (!(error instanceof PlainError || error instanceof ConnectionError)) return endOn('start.failed', error);
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  }
}
