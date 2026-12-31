import { useEffect, useRef, useState } from 'react';
import type { Matter, OpenQuestion } from '@almodeer/domain';
import type { Did } from '../kit';
import type { useDid } from '../state/history';

/** What was done with a matter, or one of its questions, on this visit. */
export interface Handled {
  /** The press is still being answered. */
  busy: boolean;
  /** What it did, in the place of the button. */
  did: Did | null;
  /** What was done with a part of it before a press that kept nothing. Its way back stays. */
  earlier: Did | null;
  /** It was recorded and settles nothing: "Not yet". */
  still: boolean;
  /** The answer that was pressed, by its id. */
  chosen: string | null;
  /** What was kept, in the words that were kept. */
  kept: string | null;
  /** The work whose owners were asked for a day by it, and when the server had that. */
  asked: Asked | null;
  /** It is put off, for so long. */
  later: Later | null;
  /** Something of it is left to do, so it stays in hand. */
  part: boolean;
  /** Its turn among all that was done on this visit. */
  turn: number;
  /** What it failed with; nothing was kept. */
  error: unknown;
}

/** For this week, or for today alone where tomorrow asks for it again. */
export type Later = 'week' | 'day';

interface Asked {
  tasks: readonly string[];
  at: number;
}

const UNTOUCHED: Handled = { busy: false, did: null, earlier: null, still: false, chosen: null, kept: null, asked: null, later: null, part: false, turn: 0, error: null };

/** What a press did, and what the page says of it. Where there is a way back it is a step of the app's one history. */
export interface Done {
  words: string;
  kept?: string;
  still?: boolean;
  /** Something of it is left: some were asked, and others can still be. */
  part?: boolean;
  /** The work whose owners it asked for a day. */
  asked?: readonly string[];
  /** It put the matter off. */
  later?: Later;
  /** Puts it back on the server. The step is kept here, and doing it again is the same press. */
  undo?: () => Promise<unknown>;
  /** The press that undoes a change whose step is kept already, such as the plan's. */
  step?: () => void;
}

/** What a press sends. Null where nothing was done and somebody else has said why. */
export type Doing = () => Promise<Done | null>;

/** Kept in the order in which each was first seen, with the newest of each. */
export function remember<T>(seen: Map<string, T>, live: readonly T[], keyOf: (one: T) => string): Map<string, T> {
  const next = new Map(seen);
  for (const one of live) next.set(keyOf(one), one);
  return next;
}

/** Which of what was seen still stands on the page: what is there now, and what was handled on this visit, each in its place. */
export function standing<T>(seen: ReadonlyMap<string, T>, live: readonly T[], keyOf: (one: T) => string, handled: (key: string) => boolean): T[] {
  const now = new Map(live.map((one, i) => [keyOf(one), { one, i }]));
  const kept = [...seen].filter(([key]) => now.has(key) || handled(key)).map(([key, one]) => ({ key, one: now.get(key)?.one ?? one }));
  // What is there now keeps the server's order; what was handled stays after the one it stood after.
  const order: { key: string; one: T }[] = live.map((one) => ({ key: keyOf(one), one }));
  kept.forEach((each, i) => {
    if (now.has(each.key)) return;
    const before = kept.slice(0, i).findLast((other) => order.some((o) => o.key === other.key));
    order.splice(before ? order.findIndex((o) => o.key === before.key) + 1 : 0, 0, each);
  });
  return order.map(({ one }) => one);
}

/**
 * What stands once a press is taken back, where `was` stood before it. What was done with a part of a matter before that
 * press is said again, until the list is read that has the rest of it open. Where the list on the page `isOpen` already, as it
 * was when the press was made, it is open at once: read again, that list is the same one, and nothing would say so later.
 */
export function putBack(was: Handled | undefined, isOpen: boolean): Handled {
  const part = was?.did ?? was?.earlier ?? null;
  if (!part) return UNTOUCHED;
  return isOpen ? { ...UNTOUCHED, earlier: part } : { ...was!, did: part, earlier: null, error: null };
}

const questionsIn = (matters: readonly Matter[]) => matters.flatMap((m) => (m.kind === 'questions' ? m.questions : []));
const matterKey = (m: Matter) => m.key;
const questionKey = (q: OpenQuestion) => q.key;

/**
 * What the reader has done on this visit (docs/one-today.md section 5.3). A matter leaves the count and the page as soon as
 * the server has what was done with it, and what that was stays in the order it was done in, with the way back, until the page
 * is left. On a page of several projects it keeps its place instead. The count is always the server's: what is drawn here never
 * adds to it or takes from it.
 */
export function useVisit(live: readonly Matter[], /** Keeps the way back in the app's one history. */ keep: ReturnType<typeof useDid>, /** One was taken back, so it is the thing in hand again. */ onBack?: (key: string) => void) {
  const [handled, setHandled] = useState<Record<string, Handled & { at: readonly Matter[] }>>({});
  const questions = questionsIn(live);
  // Remembering what was drawn is what keeps a settled matter in its place.
  const [seen, setSeen] = useState(() => ({ live, matters: remember(new Map(), live, matterKey), questions: remember(new Map(), questions, questionKey) }));
  if (seen.live !== live) setSeen({ live, matters: remember(seen.matters, live, matterKey), questions: remember(seen.questions, questions, questionKey) });
  const now = useRef(live);
  const turns = useRef(0);
  useEffect(() => {
    now.current = live;
  }, [live]);

  const isLive = (key: string) => live.some((m) => m.key === key) || questions.some((q) => q.key === key);
  /** Read again since it was handled, and there: it is open, whatever was done with it before. Something new in it brings it back. */
  const returned = (key: string) => handled[key] !== undefined && !handled[key].busy && !handled[key].still && handled[key].at !== live && isLive(key);
  const of = (key: string): Handled => (handled[key] === undefined || returned(key) ? UNTOUCHED : handled[key]);
  /** One that was put back stays until the list that has it again is read. */
  const touched = (key: string) => of(key).busy || of(key).did !== null || handled[key]?.at === live;
  const stays = (key: string) => touched(key) || (seen.matters.get(key)?.kind === 'questions' && [...seen.questions.keys()].some(touched));

  /** Done with, for this visit: there is nothing more to do about it, and it says so elsewhere. */
  const gone = (key: string) => {
    const { did, still, part } = of(key);
    return did !== null && !still && (!part || !isLive(key));
  };

  const set = (key: string, next: Partial<Handled>) => setHandled((was) => ({ ...was, [key]: { ...UNTOUCHED, ...was[key], ...next, at: now.current } }));

  /** Does it, says it in the button's place, and gives the way back. */
  const act = async (key: string, doing: Doing, chosen: string | null = null) => {
    if (of(key).busy) return;
    // Part of a matter may be done before the rest of it, so the way back is to what stood here before this press.
    const was = handled[key];
    const part = was?.did ?? was?.earlier ?? null;
    const read = returned(key) ? now.current : null;
    // One that came back is open again, and what was done before it did says nothing of this press.
    set(key, { ...(returned(key) ? { ...UNTOUCHED, earlier: part } : {}), busy: true, error: null, chosen });
    try {
      const done = await doing();
      if (!done) {
        set(key, { ...UNTOUCHED, earlier: part });
        return;
      }
      const { words, kept = null, still = false, part: some = false, asked, later = null } = done;
      turns.current += 1;
      const said = { busy: false, still, kept, chosen, asked: asked ? { tasks: asked, at: Date.now() } : null, later, part: some, turn: turns.current, error: null };
      let { undo } = done;
      const back = async () => {
        set(key, { busy: true });
        try {
          await undo!();
          set(key, putBack(was, now.current === read));
          onBack?.(key);
        } catch (refused) {
          // The history says why. It stands as it was done, with no way back any more.
          set(key, { ...said, did: { words } });
          throw refused;
        }
      };
      const again = async () => {
        const redone = await doing();
        undo = redone?.undo;
        set(key, { ...said, did });
      };
      const press = done.step ?? (undo && keep(words, back, again));
      const did: Did = { words, ...(press ? { undo: press } : {}) };
      set(key, { ...said, did });
    } catch (error) {
      set(key, { ...UNTOUCHED, error, earlier: part });
    }
  };

  return {
    /** The matters on the page, settled ones among them. */
    shown: standing(seen.matters, live, matterKey, stays),
    /** The ones that still need the reader, as the server counts them. */
    open: live,
    /** The questions on the page, answered ones among them. */
    questions: standing(seen.questions, questions, questionKey, touched),
    isOpen: isLive,
    /** It keeps its place: something was done with it, or it was put back and not read again since. */
    stands: touched,
    settled: (key: string) => of(key).did !== null && !of(key).still,
    gone,
    /** All that was done and stands on the page no more, the first of it first: with what has left, or, as "Not yet", with what hasn't. */
    done: Object.keys(handled)
      .filter((key) => gone(key) || (of(key).still && of(key).did !== null))
      .map((key) => ({ key, ...of(key) }))
      .sort((a, b) => a.turn - b.turn),
    /** The way back from what was last done with it, though it is open again: part of a matter can be done. */
    back: (key: string) => (handled[key]?.did ?? handled[key]?.earlier)?.undo,
    of,
    act,
  };
}

export type Visit = ReturnType<typeof useVisit>;
