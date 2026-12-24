/**
 * Answers given on a task without a connection. Each is kept on the device under the person who gave it, one for each piece of
 * work and owner, until the server has recorded it or has said why it can't: over a reload, in every tab, and past a session
 * that ran out. The server takes the same one once, however often it is sent (apps/server/src/commitments/waited.ts).
 */
import { useMemo, useSyncExternalStore } from 'react';
import { TRPCClientError } from '@trpc/client';
import type { Confidence } from '@almodeer/domain';
import { kept, keptKey, keptOf, WAITS } from '../lib/kept';
import type { KeptKey } from '../lib/local';
import { errorCode, httpStatus } from '../lib/trpc';
import { draftName, type DraftName } from '../drafts/names';
import { draftAt, writeDraft } from '../drafts/store';

/** What was answered: how sure they are, or the day it lands, with what goes with it. */
export interface Answer {
  confidence: Confidence | null;
  expectedOn: string | null;
  percent: number | null;
  note: string | null;
  draftId: string | null;
}

export interface Waiting extends Answer {
  org: string;
  projectId: string;
  taskId: string;
  personId: string;
  /** What the task is called, for the words that say its answer wasn't recorded. */
  task: string;
  /** The share of the work that was done when it was given, and when that was. */
  done: number;
  at: number;
  /** Why the server didn't record it. It then stays until the person has answered again or let it go. */
  refused: { message: string; code?: string; httpStatus?: number } | null;
}

/** Sends one, with who gave it and how long ago. */
export type Send = (answer: Waiting, waited: { by: string; ms: number; percent: number }) => Promise<unknown>;

export const waitingKey = (userId: string, orgId: string, taskId: string, personId: string): KeptKey => keptKey(userId, orgId, `${WAITS}.${taskId}.${personId}`);

/** What is written of an answer that isn't given yet: its words, the day it lands, how much is done, and Deputy's offer where its words were taken. */
export interface Answering {
  words: string;
  on: string | null;
  percent: number | null;
  used: { id: string; percent: number | null } | null;
}
export const NOTHING: Answering = { words: '', on: null, percent: null, used: null };

/** The record an answer that is being written is a draft of: one owner's word on one piece of work (`useWhy`). */
export const answeringOf = (taskId: string, personId: string): string => `${taskId} ${personId}`;
export const whyOf = (userId: string, { org, projectId, taskId, personId }: Pick<Waiting, 'org' | 'projectId' | 'taskId' | 'personId'>): DraftName =>
  draftName('checkIn', answeringOf(taskId, personId), { person: userId, organisation: org, project: projectId });

const listening = new Set<() => void>();
const changed = () => listening.forEach((hear) => hear());
if (typeof addEventListener !== 'undefined') addEventListener('storage', ({ key }) => void ((key === null || key.includes(`.${WAITS}.`)) && changed()));
export function onWaiting(hear: () => void): () => void {
  listening.add(hear);
  return () => void listening.delete(hear);
}

const read = (written: string | null): Waiting | null => (written === null ? null : (JSON.parse(written) as Waiting));

export function keepWaiting(key: KeptKey, answer: Waiting | null): void {
  kept.set(key, answer && JSON.stringify(answer));
  changed();
}

/** Every one of this person's that is kept here, the oldest first. */
export const allWaiting = (userId: string): { key: KeptKey; written: string; answer: Waiting }[] =>
  keptOf(userId, WAITS)
    .flatMap((key) => {
      const written = kept.get(key);
      return written === null ? [] : [{ key, written, answer: read(written)! }];
    })
    .sort((a, b) => a.answer.at - b.answer.at);

/** The one that waits, or was refused, for this piece of work and owner. */
export function useWaiting(key: KeptKey): Waiting | null {
  const written = useSyncExternalStore(
    onWaiting,
    () => kept.get(key),
    () => null,
  );
  return useMemo(() => read(written), [written]);
}

/** How many haven't gone. */
export const useUnsent = (userId: string): number =>
  useSyncExternalStore(
    onWaiting,
    () => allWaiting(userId).length,
    () => 0,
  );

/** The refusal as the server gave it, so that it is worded like any other. */
export const refusalOf = ({ refused }: Waiting): Error | null => refused && TRPCClientError.from({ error: { code: -32603, message: refused.message, data: { code: refused.code, httpStatus: refused.httpStatus } } });

/** No answer came, or none of the app's: whatever stands before it can say that it is away, or that there is too much at once. */
const LATER: ReadonlySet<number> = new Set([408, 425, 429, 502, 503, 504]);
const goesLater = (error: unknown): boolean => {
  const status = httpStatus(error);
  // Whoever is signed in now is somebody else, or nobody: it waits for the person who gave it.
  return status === null || LATER.has(status) || status === 401 || errorCode(error) === 'otherAccount';
};

/** Those on their way from this tab. */
const going = new Set<KeptKey>();

/**
 * Sends what waits, one after the other, and says whether any still does. One that was given anew or taken back meanwhile is
 * passed over: what the person did last holds.
 */
export async function sendWaiting(userId: string, send: Send, told: { recorded: (answer: Waiting) => void; refused: (answer: Waiting) => void }): Promise<boolean> {
  for (const { key, written, answer } of allWaiting(userId)) {
    if (answer.refused || going.has(key)) continue;
    going.add(key);
    try {
      await send(answer, { by: userId, ms: Math.max(0, Date.now() - answer.at), percent: answer.done });
      if (kept.get(key) === written) keepWaiting(key, null);
      told.recorded(answer);
    } catch (error) {
      if (goesLater(error)) return true;
      if (kept.get(key) !== written) continue;
      const refused = { ...answer, refused: { message: error instanceof Error ? error.message : '', code: (error as { data?: { code?: string } }).data?.code, httpStatus: httpStatus(error) ?? undefined } };
      keepWaiting(key, refused);
      wordsBack(userId, refused);
      told.refused(refused);
    } finally {
      going.delete(key);
    }
  }
  return false;
}

/** The words of one that was refused are back where they were written, unless something else is by now. */
function wordsBack(userId: string, answer: Waiting): void {
  const { note, expectedOn, percent, draftId } = answer;
  const name = whyOf(userId, answer);
  if (note && draftAt(name) === undefined) writeDraft(name, { words: note, on: expectedOn, percent: expectedOn ? percent : null, used: draftId ? { id: draftId, percent } : null } satisfies Answering);
}

/** As the app opens: what was written is only in memory, and a refusal is kept over a reload. */
export const wordsBackOf = (userId: string): void => allWaiting(userId).forEach(({ answer }) => void (answer.refused && wordsBack(userId, answer)));
