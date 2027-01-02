/** What became of each change the app sends, whichever way its page sent it. */
import { useSyncExternalStore } from 'react';
import { onlineManager } from '@tanstack/react-query';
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

/** When one of them last got its answer. */
let landedAt = -Infinity;
/** What the server says of this tab's own changes comes within this of their answers. */
const LATELY_MS = 3_000;
/** When what this tab changed a moment ago had its answer: now, where one is still on its way. Null where it changed nothing. */
export const sentLately = (): number | null => (going > 0 ? Date.now() : Date.now() - landedAt < LATELY_MS ? landedAt : null);

function count(by: 1 | -1): void {
  going += by;
  watching.forEach((changed) => changed());
}

function landed(): void {
  landedAt = Date.now();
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

/** How many changes the server has taken since the app was opened, files among them. */
let taken = 0;
export const changesKept = (): number => taken;
export const wasKept = (): void => void (taken += 1);

/** The changes that were made without a connection, which never left the device. */
const stayed = new Set<number>();
/** What was sent and brought this error, where it did leave the device. */
const sent = new WeakMap<Error, { input: unknown }>();
const sentFor = (error: unknown) => (error instanceof Error ? sent.get(error) : undefined);
/** What was sent by another way than the server's own names, such as a file with its form. */
export const lostAnswer = (error: unknown): void => void (error instanceof Error && sent.set(error, { input: null }));
export const sentWith = (error: unknown): unknown => sentFor(error)?.input ?? null;
/** Whether it was on its way when the line broke: without an answer nobody knows then whether it was saved. */
export const hadLeft = (error: unknown): boolean => sentFor(error) !== undefined;
/** What was pressed without a connection: nothing of it was saved, whatever the connection does since. */
const unsent = new WeakSet<Error>();
export const neverLeft = (error: unknown): void => void (error instanceof Error && unsent.add(error));
export const stayedHere = (error: unknown): boolean => error instanceof Error && unsent.has(error);

/** Hears every answer to a change on its way back. One that goes once more by itself hasn't ended yet. */
export const heard = () =>
  loggerLink<AppRouter>({
    logger: (op) => {
      if (op.type !== 'mutation') return;
      if (op.direction === 'up') {
        if (!onlineManager.isOnline()) stayed.add(op.id);
        return count(1);
      }
      landed();
      const left = !stayed.delete(op.id);
      const error = op.result instanceof Error ? op.result : null;
      if (error && op.context.goesAgain) return;
      if (!error) wasKept();
      else if (left) sent.set(error, { input: op.input });
      else neverLeft(error);
      hearers.forEach((hears) => hears(op.path, error));
    },
  });
