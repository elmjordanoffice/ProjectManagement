/** What became of each change the app sends, whichever way its page sent it. */
import { loggerLink } from '@trpc/client';
import type { AppRouter } from '@almodeer/server/router';

/** `path` is the change's name, such as `benefits.recordValue`. `error` is what it was refused with, and null where it is kept. */
type Hears = (path: string, error: unknown) => void;
const hearers = new Set<Hears>();

export function onChangeEnded(hears: Hears): () => void {
  hearers.add(hears);
  return () => void hearers.delete(hears);
}

/** Hears every answer to a change on its way back. One that goes once more by itself hasn't ended yet. */
export const heard = () =>
  loggerLink<AppRouter>({
    enabled: ({ direction }) => direction === 'down',
    logger: (op) => {
      if (op.direction !== 'down' || op.type !== 'mutation') return;
      const error = op.result instanceof Error ? op.result : null;
      if (error && op.context.goesAgain) return;
      hearers.forEach((hears) => hears(op.path, error));
    },
  });
