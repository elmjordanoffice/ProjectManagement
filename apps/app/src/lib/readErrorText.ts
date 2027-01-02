/**
 * Why something did not load, in the person's words: the record is not there, it is not theirs to read,
 * the server could not be reached or has no room for more just now, or the fault is ours. Every page's error state reads this, so a fault of
 * ours never tells the person to check a connection that works, and nothing asks them to try again for a
 * record that is not there. `saveErrorText` is its counterpart for a save.
 */
import { onlineManager } from '@tanstack/react-query';
import { refusalWords, unfitWords, type Messages, type Unfit } from '@almodeer/i18n';
import { hadLeft, stayedHere } from './heard';
import { PartLost } from './part';
import { errorCode, httpStatus, refused } from './trpc';

type Words = { m: Messages };

export type Fault = 'notFound' | 'notAllowed' | 'unreachable' | 'busy' | 'ours' | 'unknown';

/** What browsers and phones say when a request got no answer at all. */
const NO_ANSWER = /failed to fetch|load failed|networkerror|network request failed/i;

/** The one word the server names a refusal with. */
const NAMED = /^[a-z][a-zA-Z]+$/;

/** What the server calls more than it takes in at once (apps/server/src/requestSize.ts). */
const TOO_LARGE = 'tooLarge';

/** The word it has where other people's files fill the room it has for them, and what the answer to a file says then (`openFile.ts`). */
export const BUSY = 'busy';
const NO_ROOM = / status 503$/;

/** The word it gives a fault of its own (apps/server/src/trpc.ts). */
const OURS = 'internal';

/** What the server couldn't take as it was sent, where it says so as a list of what didn't fit. */
function unfit(message: string): Unfit[] | null {
  if (!/^\s*\[\s*\{/.test(message)) return null;
  try {
    return JSON.parse(message) as Unfit[];
  } catch {
    return [];
  }
}

/** What was sent couldn't be taken as it is, whatever the record is like by now. */
export const unfitting = (error: unknown): boolean => error instanceof Error && unfit(error.message) !== null;

/** An address that names nothing, such as an id with a letter missing. */
const namesNothing = (issues: readonly Unfit[]) => issues.every(({ format }) => format === 'uuid');

/** Why a request failed, from the error itself or from the message a page passes on as its detail. */
export function faultOf(error: unknown): Fault {
  if (error instanceof PartLost) return error.why === 'line' ? 'unreachable' : 'ours';
  const message = typeof error === 'string' ? error : error instanceof Error ? error.message : '';
  const code = errorCode(error) ?? message;
  const issues = unfit(message);
  if (code === 'notFound' || code === 'NOT_FOUND' || (issues && namesNothing(issues))) return 'notFound';
  if (code === 'notAllowed' || code === 'notAMember' || code === 'FORBIDDEN') return 'notAllowed';
  if (code === BUSY || NO_ROOM.test(message)) return 'busy';
  if (!onlineManager.isOnline() || NO_ANSWER.test(message)) return 'unreachable';
  // A refusal the server names, such as `signInRequired`, is no fault of ours, and only the page knows its words.
  if (!message || issues || code === 'UNAUTHORIZED' || (message !== OURS && NAMED.test(message))) return 'unknown';
  return 'ours';
}

export interface ReadError {
  fault: Fault;
  title: string;
  body: string | null;
  /** Whether asking again could bring another answer. */
  again: boolean;
}

/** What a page that did not load says, and whether it offers to try again. */
export function readErrorText(t: Words, error: unknown): ReadError {
  const w = t.m.common;
  const fault = faultOf(error);
  switch (fault) {
    case 'notFound':
      return { fault, title: w.notFound, body: null, again: false };
    case 'notAllowed':
      return { fault, title: w.notAllowed, body: null, again: false };
    case 'unreachable':
      return { fault, title: w.errorTitle, body: w.errorBody, again: true };
    case 'busy':
      return { fault, title: w.errorTitle, body: w.errorBusy, again: true };
    case 'ours':
      return { fault, title: w.errorTitle, body: w.errorOurs, again: true };
    case 'unknown':
      return { fault, title: w.errorTitle, body: null, again: true };
  }
}

/** The word a refusal goes by where the server gave only its kind. */
const KINDS: Readonly<Record<string, string>> = { UNAUTHORIZED: 'signInRequired', CONFLICT: 'changedElsewhere', TOO_MANY_REQUESTS: 'tooManyAtOnce' };

/**
 * Why the server took no change, where it refused it: the same change would be refused again, so nobody is asked to try again.
 * Undefined where it refused nothing: no answer came, or the fault is ours. A record that isn't there, and one that isn't the
 * person's, are said as everywhere (`faultOf`). Anything else that it refuses without a word we know is about what has changed
 * since, and the page is read again (`lib/reread.ts`).
 */
export function whyRefused(m: Messages, error: unknown): string | undefined {
  const status = httpStatus(error);
  if (status === null || status >= 500 || ['notFound', 'notAllowed'].includes(faultOf(error))) return undefined;
  const issues = unfit((error as Error).message);
  if (issues) return issues.map((issue) => unfitWords(m, issue)).find((words) => words !== undefined) ?? m.refusals.unfit.other;
  const code = errorCode(error) ?? '';
  return refusalWords(m, KINDS[code] ?? code) ?? (refused(error) ? m.refusals.since : undefined);
}

/**
 * Why a file wasn't taken: in the page's own words, and in the app's where the server's reason is none of the page's. `failed` is
 * of a fault that may pass, and `answer` what the server said, where it refused it.
 */
export const whyNotTaken = <Why extends string>(m: Messages, words: Record<Why | 'failed', string>, error: Why | 'failed', answer: unknown): string =>
  error === 'failed' && (httpStatus(answer) ?? 500) < 500 ? saveErrorText({ m }, answer) : words[error];

/** Whether a change got no answer: one made offline never left the device, also once it is online again, and one whose answer was lost on the way may have been kept. */
export function unheard(error: unknown): 'offline' | 'unanswered' | null {
  if (faultOf(error) !== 'unreachable') return null;
  return stayedHere(error) || (!hadLeft(error) && !onlineManager.isOnline()) ? 'offline' : 'unanswered';
}

/** Why a save failed, where a page has no words of its own for it. One that may have been kept asks the person to look. */
export function saveErrorText(t: Words, error: unknown): string {
  if (errorCode(error) === TOO_LARGE) return t.m.common.saveTooLarge;
  switch (faultOf(error)) {
    case 'notFound':
      return t.m.common.notFound;
    case 'notAllowed':
      return t.m.common.notAllowed;
    case 'unreachable':
      if (unheard(error) === 'unanswered') return t.m.common.saveUnanswered;
      return onlineManager.isOnline() ? t.m.common.saveStayed : t.m.common.saveOffline;
    case 'busy':
      return t.m.common.errorBusy;
    default:
      return whyRefused(t.m, error) ?? t.m.plan.errors.generic;
  }
}
