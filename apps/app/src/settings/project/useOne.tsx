import { useState, type ReactNode } from 'react';
import { Done, useLanding } from '../../kit';
import { useDid } from '../../state/history';

export interface One {
  /** The change that is open: one at a time over the whole page, so that one action is orange. */
  at: string | null;
  open: (at: string) => void;
  leave: () => void;
  /** Says what was changed in its place, with the way back where there is one, and closes the change. */
  made: (at: string, words: string, again?: { undo: () => Promise<unknown>; redo: () => Promise<unknown> }) => void;
  /** What was just changed there. */
  said: (at: string) => ReactNode;
}

interface Last {
  at: string;
  words: string;
  undo?: () => void;
}

/** The changes of a project's settings that are looked at before they are made. */
export function useOne(opens: string | null = null): One {
  const did = useDid();
  const land = useLanding();
  const [at, setAt] = useState<string | null>(opens);
  const [last, setLast] = useState<Last | null>(null);
  return {
    at,
    open: (to) => {
      setLast(null);
      setAt(to);
    },
    leave: () => setAt(null),
    made: (where, words, again) => {
      const it: Last = { at: where, words };
      const undone = async () => {
        await again!.undo();
        // What was changed since says so still.
        setLast((now) => (now === it ? null : now));
      };
      if (again) it.undo = did(words, undone, again.redo);
      setAt(null);
      setLast(it);
      land(`${where} said`);
    },
    said: (where) => (last?.at === where ? <Done words={last.words} undo={last.undo} landing={`${where} said`} /> : null),
  };
}
