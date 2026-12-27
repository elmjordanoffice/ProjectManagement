/**
 * One undo for the whole app: every change that shows Undo beside it keeps a step here, thirty of them, for the project that is
 * open and this visit. Ctrl+Z (Cmd on a Mac) takes back the last change made on the page that is open. If the last one was made
 * on another page it changes nothing out of sight: it says where that was, with a button that undoes it. In a field the keys
 * are the field's.
 *
 * Nothing that was approved, sent or signed enters it, nor a file removed for good.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'expo-router';
import { interpolate, type Messages } from '@almodeer/i18n';
import { readBeside } from '../lib/beside';
import { undoing } from '../lib/instant/naming';
import { useChanges } from '../lib/instant/Provider';
import type { DrawnPath, Kind, Outcome } from '../lib/instant/types';
import { UndoHistory, type KeptStep, type UndoStep } from '../lib/instant/undo';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPC } from '../lib/trpc';
import { freshenFromPlan } from '../plan/refresh';
import { useSaid } from '../plan/said';
import { turnBack, typing } from '../schedule/keys';
import { PAGES } from '../shell/nav';
import { sectionFor } from '../shell/navOrder';
import { useTheme } from '../theme/ThemeProvider';
import { isWeb } from '../ui/web';
import { useSession } from './session';

/** An undo (or redo) the server refused, or that found the record no longer as the change left it. */
const REFUSED = new Set(['changedElsewhere', 'notFound', 'duplicate', 'wouldLoop', 'summaryLink', 'summaryRollsUp', 'noLongerValid', 'invalid']);

/** Thrown by a step that finds it can't be undone any more, with why in words where it knows. */
export class UndoRefused extends Error {}

interface Steps {
  /** Keeps a step for a change made here, and gives its id; null once another project is open. */
  keep: (step: UndoStep) => number | null;
  /** The press that undoes this step. */
  undoOf: (id: number | null) => () => void;
  /** Undoes this step, or the last change made on this page. */
  undo: (id?: number) => Promise<void>;
  /** Makes the change undone last again. */
  redo: () => Promise<void>;
}

const HistoryCtx = createContext<{ history: UndoHistory; steps: Steps } | null>(null);

function useKept() {
  const kept = useContext(HistoryCtx);
  if (!kept) throw new Error('The history needs UndoProvider');
  return kept;
}

/** A page of the app is its section, whichever of its views or records is open. */
const pageOf = (pathname: string): string => sectionFor(pathname) ?? pathname;

function elsewhere(m: Messages, page: string): string {
  const section = page in PAGES ? PAGES[page as keyof typeof PAGES] : null;
  return section ? interpolate(m.feel.lastChangeOn, { page: section.label(m) }) : m.feel.lastChangeElsewhere;
}

/** `keys`: Ctrl+Z is heard here. A task opened in another project has a history of its own, and its Undo beside each change. */
export function UndoProvider({ keys = false, children }: { keys?: boolean; children: ReactNode }) {
  const { m } = useTheme();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const say = useSaid();
  const { org, project } = useSession();
  // One history per project in one organisation: switching either starts a new one.
  const scope = `${org.id}:${project?.id ?? ''}`;
  const [history] = useState(() => new UndoHistory());
  // Undo and redo take their turns: one pressed while another is on its way waits for it, so it finds the step that one keeps.
  // Those that are drawn in the press wait for nothing but the ones that are not.
  const [turns] = useState(() => ({ last: Promise.resolve<unknown>(undefined), waiting: 0 }));
  history.enter(scope);
  const page = pageOf(usePathname());
  const here = useRef(page);
  useEffect(() => {
    here.current = page;
  }, [page]);

  const steps = useMemo<Steps>(() => {
    const words = (step: KeptStep, named: string, plain: string) => (step.words ? interpolate(named, { words: step.words }) : plain);
    /** Why a step couldn't be taken back or made again: `gone` where the record isn't as it was left. */
    const why = (error: unknown, gone: string) => (error instanceof UndoRefused ? error.message || gone : REFUSED.has(errorCode(error) ?? '') ? gone : saveErrorText({ m }, error));

    /** The pages read again beside the turns: the next one waits for what the server answers to this change, and for no reading, the step's own neither. */
    const reread = () => freshenFromPlan(qc, trpc);

    const back = async (step: KeptStep) => {
      try {
        if (step.drawn) {
          const landing = step.revert(step.after);
          history.reverted(scope, step, null);
          say.success(words(step, m.feel.undone, m.plan.undone));
          const now = await landing;
          if (now) history.landedAgain(step.id, 'before', now);
          return;
        }
        const { given, read } = await readBeside(() => step.revert(step.after));
        history.reverted(scope, step, given);
        say.success(words(step, m.feel.undone, m.plan.undone));
        void Promise.all([read, reread()]).then(step.shown);
      } catch (error) {
        history.drop(step.id);
        say.error(why(error, m.plan.cannotUndo));
        void reread();
      }
    };

    const forth = async (step: KeptStep) => {
      try {
        if (step.drawn) {
          const landing = step.reapply!(step.before);
          history.reapplied(scope, step, null);
          say.success(words(step, m.feel.redone, m.plan.redone));
          const again = await landing;
          if (again) history.landedAgain(step.id, 'after', again);
          return;
        }
        history.reapplied(scope, step, (await readBeside(() => step.reapply!(step.before))).given);
        say.success(words(step, m.feel.redone, m.plan.redone));
      } catch (error) {
        history.drop(step.id);
        say.error(why(error, m.plan.cannotRedo));
      }
      void reread();
    };

    /** Runs at once when it is drawn and nothing before it has still to land; otherwise in its turn. */
    const inTurn = (drawn: boolean, run: () => Promise<void> | void): Promise<void> => {
      if (drawn && turns.waiting === 0) {
        const landed = Promise.resolve(run());
        turns.last = Promise.all([turns.last, landed]);
        return landed;
      }
      turns.waiting += 1;
      const landed = turns.last.then(run).finally(() => {
        turns.waiting -= 1;
      });
      turns.last = landed;
      return landed;
    };

    const undo: Steps['undo'] = (id) =>
      inTurn(!!history.look(scope, id)?.drawn, () => {
        const step = history.look(scope, id);
        if (!step) return say.success(m.plan.nothingToUndo);
        if (id === undefined && step.page !== undefined && step.page !== here.current) {
          say.ask(elsewhere(m, step.page), { label: m.feel.undoIt, run: () => void undo(step.id) });
          return;
        }
        return back(history.take(scope, step.id)!);
      });

    const redo: Steps['redo'] = () =>
      inTurn(!!history.lookRedo(scope)?.drawn, () => {
        const step = history.takeRedo(scope);
        return step?.reapply ? forth(step) : say.success(m.plan.nothingToRedo);
      });

    return {
      keep: (step) => history.push(scope, { page: here.current, ...step }),
      undoOf: (id) =>
        undoing(
          () => void (id === null ? say.success(m.plan.nothingToUndo) : undo(id)),
          (said) => id !== null && history.name(id, said),
        ),
      undo,
      redo,
    };
  }, [history, scope, turns, qc, trpc, m, say]);

  useUndoKeys(keys, steps);
  const value = useMemo(() => ({ history, steps }), [history, steps]);
  return <HistoryCtx.Provider value={value}>{children}</HistoryCtx.Provider>;
}

/** Ctrl+Z and what makes it again, on every page. In a field, under an open menu or dialog, or where a page took the key, they aren't heard. */
function useUndoKeys(on: boolean, { undo, redo }: Steps): void {
  useEffect(() => {
    if (!isWeb || !on) return;
    const down = (e: KeyboardEvent) => {
      const turn = turnBack(e);
      if (!turn || e.defaultPrevented || typing(e.target as HTMLElement | null) || document.querySelector('[aria-modal="true"], [role="menu"]')) return;
      e.preventDefault();
      void (turn === 'undo' ? undo() : redo());
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [on, undo, redo]);
}

/** Whether there is a change to undo, and one to make again. */
export function useCanUndo(): { undo: boolean; redo: boolean } {
  const { history } = useKept();
  return { undo: useSyncExternalStore(history.subscribe, history.canUndo, history.canUndo), redo: useSyncExternalStore(history.subscribe, history.canRedo, history.canRedo) };
}

export const useSteps = (): Steps => useKept().steps;

/**
 * For a change a page saves itself: once the server has it, `did(words, undo, redo)` keeps its step and gives the press for the
 * Undo beside those words. `undo` and `redo` call the server and throw when it refuses. What they ask for again is read beside
 * them, so what the page says of the change goes in `shown`: it is told once the change is undone and the pages have been read.
 * Never for what was approved, sent or signed.
 */
export function useDid(): (words: string, undo: () => Promise<unknown>, redo?: () => Promise<unknown>, shown?: () => void) => () => void {
  const { keep, undoOf } = useSteps();
  return useCallback(
    (words, undo, redo, shown) => {
      // Made again before the pages were read, it stands.
      let stands = true;
      const turn = (run: () => Promise<unknown>, to: boolean) => () =>
        run().then(() => {
          stands = to;
          return null;
        });
      return undoOf(keep({ before: null, after: null, words, revert: turn(undo, false), shown: () => stands || shown?.(), ...(redo ? { reapply: turn(redo, true) } : {}) }));
    },
    [keep, undoOf],
  );
}

/**
 * Makes a change that is on screen in the press itself. It keeps its step at once, and gives the press for the Undo beside the
 * words that say what the hand did (`stands`: it hasn't been taken back since). If the server refuses, it goes back in view, its step goes, and the reason is said where
 * those words stood.
 */
export function useInstant(): <I extends object, O, P extends DrawnPath>(kind: Kind<I, O, P>, input: I, saw: number) => { undo: () => void; done: Promise<Outcome<O>>; stands: () => boolean } {
  const changes = useChanges();
  const { history, steps } = useKept();
  const say = useSaid();
  const { m } = useTheme();
  return useCallback(
    (kind, input, saw) => {
      const first = changes.make(kind, input, saw);
      const record = kind.record(input);
      let last = first;
      let stands = true;
      const turn = async () => {
        stands = !stands;
        last = last.back!();
        const end = await last.done;
        if (end.standing === 'refused') throw end.error;
        return end.standing === 'saved' ? { id: record, version: end.reached } : null;
      };
      const id = first.back ? steps.keep({ drawn: true, before: null, after: null, revert: turn, reapply: turn }) : null;
      void first.done.then((end) => {
        if (end.standing === 'saved' && id !== null) history.landed(id, { id: record, version: end.from }, { id: record, version: end.reached });
        if (end.standing !== 'refused') return;
        if (id !== null) history.drop(id);
        say.error(kind.refusals(m)[errorCode(end.error) ?? ''] ?? saveErrorText({ m }, end.error));
      });
      return { undo: steps.undoOf(id), done: first.done, stands: () => stands };
    },
    [changes, history, steps, say, m],
  );
}

