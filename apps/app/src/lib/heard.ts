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

/** Sent, and not answered yet. */
let going = 0;
let quiet: (() => void)[] = [];

/** Whether a change is on its way. */
export const changesGoing = (): boolean => going > 0;

/** Once every change has its answer, those that waited for another among them, or once `most` has passed. */
export async function changesAnswered(most: number): Promise<void> {
  const until = Date.now() + most;
  while (changesGoing() && Date.now() < until) {
    await new Promise<void>((resolve) => {
      quiet.push(resolve);
      setTimeout(resolve, until - Date.now());
    });
    // One that waited for the last to land leaves now.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** Hears every answer to a change on its way back. One that goes once more by itself hasn't ended yet. */
export const heard = () =>
  loggerLink<AppRouter>({
    logger: (op) => {
      if (op.type !== 'mutation') return;
      if (op.direction === 'up') return void (going += 1);
      going -= 1;
      if (!going) {
        quiet.forEach((tell) => tell());
        quiet = [];
      }
      const error = op.result instanceof Error ? op.result : null;
      if (error && op.context.goesAgain) return;
      hearers.forEach((hears) => hears(op.path, error));
    },
  });
