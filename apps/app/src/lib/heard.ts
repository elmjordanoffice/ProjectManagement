/** What became of each change the app sends, whichever way its page sent it. */
import { useSyncExternalStore } from 'react';
import { loggerLink } from '@trpc/client';
import type { AppRouter } from '@almodeer/server/router';

/** `path` is the change's name, such as `benefits.recordValue`. `error` is what it was refused with, and null where it is kept. */
type Hears = (path: string, error: unknown) => void;
const hearers = new Set<Hears>();

export function onChangeEnded(hears: Hears): () => void {
  hearers.add(hears);
  return () => void hearers.delete(hears);
}

/** Made, and not answered yet. One of the person's own that is drawn at once counts from its press, and again while it is sent. */
let going = 0;
let quiet: (() => void)[] = [];
const watching = new Set<() => void>();

/** Whether a change is on its way. */
export const changesGoing = (): boolean => going > 0;

const watch = (changed: () => void) => {
  watching.add(changed);
  return () => watching.delete(changed);
};
/** The same, for a page that says so. */
export const useChangesGoing = (): boolean => useSyncExternalStore(watch, changesGoing, () => false);

function count(by: 1 | -1): void {
  going += by;
  watching.forEach((changed) => changed());
}

function landed(): void {
  count(-1);
  if (going) return;
  quiet.forEach((tell) => tell());
  quiet = [];
}

/** Counts a change as on its way until what this gives is called: also while it waits for its turn, and between being refused and going once more. */
export function goes(): () => void {
  count(1);
  return landed;
}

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
      if (op.direction === 'up') return count(1);
      landed();
      const error = op.result instanceof Error ? op.result : null;
      if (error && op.context.goesAgain) return;
      hearers.forEach((hears) => hears(op.path, error));
    },
  });
