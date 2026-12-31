import { useCallback, useEffect, useMemo, useRef } from 'react';
import { changeOf, stepped, type Pull, type PulledOn, type Shifted } from './pull';

/** Presses that come one after the other are one change, saved once they have rested this long, and said a little before. */
const RESTS = 600;
const SAYS = 500;

export interface NudgeOf {
  on: PulledOn;
  onPull: (pull: Pull | null) => void;
  onDrop: (pull: Shifted) => void;
  /** Its days, for someone who can't see them move. */
  onRest: (pull: Shifted) => void;
}

/** Bars moved a working day at a time with the keyboard, by their start or by their end. */
export function useNudge(of: NudgeOf): { nudge: (id: string, kind: Shifted['kind'], by: 1 | -1) => void; giveUp: () => boolean } {
  const now = useRef(of);
  useEffect(() => {
    now.current = of;
  });
  const going = useRef<{ pull: Shifted; waits: ReturnType<typeof setTimeout>[] } | null>(null);
  const end = useCallback(() => {
    const was = going.current;
    was?.waits.forEach(clearTimeout);
    going.current = null;
    return was?.pull ?? null;
  }, []);
  const save = useCallback(() => {
    const pull = end();
    if (pull) now.current.onDrop(pull);
  }, [end]);
  // A page that is left keeps what was done on it.
  useEffect(() => save, [save]);

  return useMemo(
    () => ({
      nudge: (id, kind, by) => {
        const was = going.current?.pull;
        const same = was?.id === id && was.kind === kind;
        if (was && !same) save();
        const { on, onPull, onRest } = now.current;
        const next = stepped(on, id, kind, same ? was.days : 0, by);
        if (!next) return;
        const pull: Shifted = { ...next, keys: true };
        end();
        // Brought back to where it was, there is nothing to save.
        if (!changeOf(on, pull)) return onPull(null);
        onPull(pull);
        going.current = { pull, waits: [setTimeout(() => onRest(pull), SAYS), setTimeout(save, RESTS)] };
      },
      giveUp: () => {
        if (!end()) return false;
        now.current.onPull(null);
        return true;
      },
    }),
    [end, save],
  );
}
