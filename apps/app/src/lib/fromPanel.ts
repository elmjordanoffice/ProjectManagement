/**
 * Which panel a change was sent from. A panel says at its foot what failed; once somebody has closed it, nobody would be
 * told, and they would go on believing that it was saved. So a change remembers the press that sent it, and what fails after
 * the panel has gone is said in a message instead (`state/useLost.ts`).
 */
import { onlineManager } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { changesGoing, changesKept, hadLeft, sentWith } from './heard';
import { faultOf } from './readErrorText';
import { httpStatus } from './trpc';

/** A panel: what it is about, and once it has gone, how much the person had done by then. */
export interface PanelNow {
  about: string;
  gone: number | null;
}

/** Draws a panel by its name, until what this gives is called as it goes. */
export function stands(panel: PanelNow, about: string): () => void {
  [panel.about, panel.gone] = [about, null];
  return () => {
    panel.gone = done;
  };
}

/** One press in a panel. */
export interface PressIn {
  panel: PanelNow;
  /** What the panel was about as it was pressed: its title may say something else by the time an answer comes. */
  about: string;
  /** Makes the very same press again, with the words as they stood then. */
  again: () => void;
  /** The press was made in a message, once the panel had gone. */
  repeated: boolean;
  /** One before it was never answered, so what the server says of this one doesn't tell what became of that. */
  unsure: boolean;
  /** Whose it was, where it was made, and what the app knew then. */
  whose: number;
  at: Standing;
  online: boolean;
  done: number;
  kept: number;
  /** How many of its changes are on their way. */
  going: number;
  /** How much had been said by the time it was answered, and what has been told of it. A failure is told also after a part of it was. */
  said: number;
  told: 'lost' | 'kept' | null;
}

/** The page that a press was made on: its address where it has one, and the project that is open. */
export interface Standing {
  address: string | null;
  project: string | null;
}

/** What is told of a change that failed where nobody could see it. */
export interface Lost {
  about: string;
  error: unknown;
  /** `no`: the server refused it, or it never left the device. `unknown`: it was sent and no answer came, so it may well have been saved. */
  saved: 'no' | 'unknown';
  /** The same press again, only where that can't save it twice. */
  again: (() => void) | null;
  at: Standing;
}

/** What a person has done: a press, a key, the way back. A panel that goes with none of them since the press was shut by the press itself, and its page has taken over. */
let done = 0;
export const acted = (): void => void (done += 1);
if (typeof addEventListener !== 'undefined') {
  addEventListener('keydown', (e) => void (e.repeat || acted()), true);
  addEventListener('popstate', acted, true);
}

/** What was said in a message, by anyone. A page that says itself what became of a change is not said over. */
let said = 0;
export const spoke = (): void => void (said += 1);

/** One person in one organisation. What was pressed as somebody else, or in another organisation, is nobody's any more. */
let whose = 0;
let standing: () => Standing = () => ({ address: null, project: null });
type Tells = { lost: (lost: Lost) => void; kept: (about: string) => void };
let tells: Tells | null = null;

/** Tells whoever is signed in, in the organisation that is open, until what this gives is called. */
export function tellLost(to: Tells, at: () => Standing): () => void {
  [tells, standing] = [to, at];
  return () => {
    whose += 1;
    tells = null;
  };
}

let now: PressIn | null = null;

function within<T>(press: PressIn | null, does: () => T): T {
  const before = now;
  now = press;
  try {
    return does();
  } finally {
    now = before;
  }
}

/** Does what was pressed in a panel. Whatever is sent before it returns was sent by this press; what is sent later, once something was answered or read again, was not (but see `ofThisPress`). */
export function pressIn(panel: PanelNow, does: () => void, { repeated = false, unsure = false } = {}): void {
  const press: PressIn = { panel, about: panel.about, again: () => (whose === press.whose ? pressIn(panel, does, { repeated: true, unsure: press.unsure }) : undefined), repeated, unsure, whose, at: standing(), online: onlineManager.isOnline(), done, kept: changesKept(), going: 0, said, told: null };
  within(press, does);
}

/** What a press goes on with once something it waited for is there. */
export interface ThisPress {
  /** Sends a later part of it as its own. */
  sends: <T>(part: () => T) => T;
  /** The rest was never sent, because what it waited for wasn't kept. `again`: the whole press can be made once more as it was. */
  stops: (again?: boolean) => void;
}

/** For a press that waits before it sends the rest: for words that are kept first, or for one change after another. Asked for in the press itself, before the first wait. */
export function ofThisPress(): ThisPress {
  const press = now;
  return {
    sends: (part) => within(press, part),
    stops: (again = true) => {
      ends(press);
      told(press, 'lost', (to) => to.lost({ ...lostAs(press!), error: null, again: again ? press!.again : null }));
    },
  };
}

/** The press in a panel that is being made at this moment, for whatever it sends. */
export const sentBy = (): PressIn | null => now;

/** Nobody can read in the panel what became of it. Whose press it was is asked below, so what somebody else had pressed is told to nobody at all. */
export const unseen = (press: PressIn): boolean => tells !== null && press.panel.gone !== null && (press.repeated || press.panel.gone > press.done);

/** Its answer has just come: what is said from here on may be the page's own words for it. */
export function ends(press: PressIn | null): void {
  if (press) press.said = said;
}

const lostAs = (press: PressIn): Pick<Lost, 'about' | 'saved' | 'at'> => ({ about: press.about, saved: press.unsure ? 'unknown' : 'no', at: press.at });

/**
 * What to tell of it. Pressing again is offered only where it can't save anything twice: the server refused it for a fault
 * that passes, it never left the device, or it names the version it changes, which the server takes once. A press that has
 * saved a part of its work already is never made again.
 */
export function lostOf(press: PressIn, error: unknown): Lost | null {
  const status = httpStatus(error);
  // Signing in comes first, and nothing of whoever was here goes on after it.
  if (status === 401) return null;
  // What the app itself refuses, such as a file that has changed, is no lost answer.
  const unanswered = status === null && (error instanceof TRPCClientError || faultOf(error) === 'unreachable');
  const lost = unanswered && (press.online || hadLeft(error));
  if (lost) press.unsure = true;
  const once = typeof (sentWith(error) as { version?: unknown } | null)?.version === 'number';
  const passes = status !== null ? status >= 500 || status === 429 : unanswered && (!lost || once);
  // Another change that was kept since, or may yet be, can be a part of the same press.
  const whole = changesKept() === press.kept && !changesGoing();
  return { ...lostAs(press), error, again: passes && whole ? press.again : null };
}

/** Once the page has had its say. */
function told(press: PressIn | null, what: 'lost' | 'kept', tell: (to: Tells) => void): void {
  if (!press || press.told === 'lost' || !unseen(press)) return;
  if (what === 'lost') press.told = what;
  setTimeout(() => {
    if (!tells || said !== press.said || press.whose !== whose) return;
    // It is saved once all of it is.
    if (what === 'kept' && (press.going || press.told)) return;
    press.told = what;
    const before = said;
    tell(tells);
    // This was about one change alone. Another that ended with it is told as well.
    said = before;
  }, 0);
}

/** It failed. Where its panel still stands, that says so. */
export const failed = (press: PressIn | null, error: unknown): void =>
  told(press, 'lost', (to) => {
    const lost = lostOf(press!, error);
    if (lost) to.lost(lost);
  });

/** It was kept. Nobody waits to hear so, but for whoever pressed again in a message. */
export const kept = (press: PressIn | null): void => (press?.repeated ? told(press, 'kept', (to) => to.kept(press.about)) : undefined);
