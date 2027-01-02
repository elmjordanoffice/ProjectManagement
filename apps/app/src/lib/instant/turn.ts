/**
 * One press of Undo or Redo: the step is turned back, or made again, and what came of it is said. Apart from React, so that it can
 * be tested on its own.
 *
 * What the server refuses can't be done any more, so its step goes. Where no answer came, or the fault was ours, nothing was decided:
 * the step waits where it was, the words say that it isn't done, and the same press does it once there is a connection again.
 */
import { interpolate, type Messages } from '@almodeer/i18n';
import { readBeside } from '../beside';
import { saveErrorText, unheard } from '../readErrorText';
import { errorCode, refused } from '../trpc';
import type { Made, Outcome } from './types';
import type { KeptStep, Ref, Side, UndoHistory } from './undo';

/** An undo (or redo) the server refused, or that found the record no longer as the change left it. */
const REFUSED = new Set(['changedElsewhere', 'notFound', 'duplicate', 'wouldLoop', 'summaryLink', 'summaryRollsUp', 'noLongerValid', 'invalid']);

/** Thrown by a step that finds it can't be undone any more, with why in words where it knows. */
export class UndoRefused extends Error {}

interface Around {
  m: Messages;
  history: UndoHistory;
  scope: string;
  success: (words: string) => void;
  /** `again`: the step waits, and this is pressed for it. */
  error: (words: string, again?: KeptStep) => void;
  /** The pages are read again beside the turns: the next one waits for what the server answers to this change, and for no reading. */
  reread: () => void;
}

export function turning({ m, history, scope, success, error: wrong, reread }: Around): (side: Side, step: KeptStep) => Promise<void> {
  const words = {
    undo: { named: m.feel.undone, plain: m.plan.undone, gone: m.plan.cannotUndo, not: m.feel.notUndone },
    redo: { named: m.feel.redone, plain: m.plan.redone, gone: m.plan.cannotRedo, not: m.feel.notRedone },
  };
  return async (side, step) => {
    const w = words[side];
    const turn = () => (side === 'undo' ? step.revert(step.after) : step.reapply!(step.before));
    const turned = (now: Ref | null) => {
      if (side === 'undo') history.reverted(scope, step, now);
      else history.reapplied(scope, step, now);
      success(step.words ? interpolate(w.named, { words: step.words }) : w.plain);
    };
    try {
      if (step.drawn) {
        const landing = turn();
        turned(null);
        const now = await landing;
        if (now) history.landedAgain(step.id, side === 'undo' ? 'before' : 'after', now);
        return;
      }
      turned(await readBeside(turn));
    } catch (error) {
      if (error instanceof UndoRefused || refused(error)) {
        history.drop(step.id);
        // One pressed again may be refused for what the first press did, whose answer was lost.
        const gone = step.unsure ? w.not.already : w.gone;
        wrong(error instanceof UndoRefused ? error.message || gone : REFUSED.has(errorCode(error) ?? '') ? gone : saveErrorText({ m }, error));
      } else {
        const why = unheard(error);
        if (history.waits(scope, step, side, why === 'unanswered')) wrong(why ? w.not[why] : saveErrorText({ m }, error), step);
        else wrong(saveErrorText({ m }, error));
      }
    }
    reread();
  };
}

/** Puts back a change that is drawn in its press, and makes it again, press by press. One that failed leaves it as it stood, so the next press does the same. */
export function backAndForth<O>(first: Made<O>): { turn: () => Promise<Outcome<O>>; stands: () => boolean } {
  let last = first;
  let stands = true;
  return {
    turn: async () => {
      const was = last;
      const mine = was.back!();
      [last, stands] = [mine, !stands];
      const end = await mine.done;
      if (end.standing !== 'refused') return end;
      if (last === mine) [last, stands] = [was, !stands];
      throw end.error;
    },
    stands: () => stands,
  };
}

/** Asks the server one after the other, for a step of several requests. Pressed again after one of them got no answer, it goes on with those that are left. */
export function goingOn<A, B>(ask: (one: A) => Promise<B>): (all: readonly A[]) => Promise<B[]> {
  let done: B[] = [];
  return async (all) => {
    for (const one of all.slice(done.length)) done.push(await ask(one));
    const answers = done;
    done = [];
    return answers;
  };
}
