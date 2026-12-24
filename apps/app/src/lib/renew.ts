/**
 * Loading the app again for its new version. A tab that was open before it finds a part gone, and nothing but a fresh start
 * brings that back. It happens by itself once in a while at most, so a version that is broken can't send anybody round and
 * round, and never while something is written that would be lost: what this device keeps as a draft is there again after it.
 */
import { draftsAlone, isDraft } from '../drafts/store';
import { changesGoing } from './heard';

const DID = 'almodeer.renewed';
/** By itself no more than once in this long. */
const REST = 5 * 60_000;

/** The fields that were typed in since the app was loaded. */
const typed = new Set<HTMLInputElement | HTMLTextAreaElement>();
if (typeof document !== 'undefined') {
  document.addEventListener(
    'input',
    ({ target }) => {
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) typed.add(target);
    },
    true,
  );
}

/** Something is written that this device doesn't keep: in a field that is no draft, or in a draft that only this tab's memory may hold. */
export function unkept(): boolean {
  for (const field of typed) if (!field.isConnected) typed.delete(field);
  return draftsAlone() || [...typed].some(({ value }) => value.trim() !== '' && !isDraft(value));
}

const parts = new Set<() => boolean>();
/** For a part of the app that holds in this tab's memory alone what a person filled in: `something` says whether it holds any now. */
export function holds(something: () => boolean): void {
  parts.add(something);
}
/** Whether loading the app again would lose something of that kind, on whichever page the person is. */
export const held = (): boolean => [...parts].some((something) => something());

/** What a press on loading again would lose, as the one sentence that says it (`m.feel`). `sending`: a change or a file is on its way. */
export function wouldLose(sending: boolean): 'bothLost' | 'stillSending' | 'notKept' | null {
  const written = held() || unkept();
  if (sending) return written ? 'bothLost' : 'stillSending';
  return written ? 'notKept' : null;
}

const lastTime = (): number => {
  try {
    return Number(sessionStorage.getItem(DID) ?? 0);
  } catch {
    // Without a store there is no telling whether it just happened, so it is left to the person.
    return Infinity;
  }
};

/** Loads the app again at this address, or another of its own. A person may ask for that at any time. */
export function loadAgain(address?: string): void {
  if (address === undefined) window.location.reload();
  else window.location.assign(address);
}

/** Loads the app again for its new version, and says whether it does: not if it just did, and not over words or a change that would be lost. */
export function renew(address?: string): boolean {
  if (Date.now() - lastTime() < REST || changesGoing() || held() || unkept()) return false;
  try {
    sessionStorage.setItem(DID, String(Date.now()));
  } catch {
    return false;
  }
  loadAgain(address);
  return true;
}
