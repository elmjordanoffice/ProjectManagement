/**
 * Hears every refusal of the server's, whichever way it was asked: a question, a change, a file. What is refused says why on its own
 * page. But a refusal can be about the person, who isn't signed in any more or was taken off the project, and that no page can say
 * (`lib/query.ts` then asks again who they are and where they belong).
 */
import { loggerLink } from '@trpc/client';
import type { AppRouter } from '@almodeer/server/router';

type Hears = (status: number) => void;
const hearers = new Set<Hears>();

export function onRefused(hears: Hears): () => void {
  hearers.add(hears);
  return () => void hearers.delete(hears);
}

/** `status`: what the server answered with. One that took it, and a fault of its own, refuse nobody. */
export function refusedWith(status: number): void {
  if (status >= 400 && status < 500) hearers.forEach((hears) => hears(status));
}

/** A file that the server didn't take, with its word for why as its changes give theirs: `not_allowed` is `notAllowed`. */
export class FileRefused extends Error {
  constructor(
    word: string,
    readonly status: number,
  ) {
    super(word.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase()));
  }
}

/** Who is signed in is what is asked after a refusal, so its own says nothing new. */
const ASKS_WHO = 'me.get';

/** Hears what is asked of the server by its own names. */
export const refusals = () =>
  loggerLink<AppRouter>({
    enabled: ({ direction }) => direction === 'down',
    logger: (op) => {
      if (op.direction !== 'down' || op.path === ASKS_WHO || !(op.result instanceof Error)) return;
      refusedWith((op.result.data as { httpStatus?: number } | undefined)?.httpStatus ?? 0);
    },
  });
