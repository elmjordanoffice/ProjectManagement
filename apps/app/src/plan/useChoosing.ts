import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { rangeOf, toggled } from './selection';

export const NONE: ReadonlySet<string> = new Set();

/** The rows chosen in a list, and the one the keyboard is on, wherever tasks are changed together. */
export function useChoosing(order: readonly string[], can: boolean) {
  const [current, setCurrent] = useState<string | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(NONE);
  const [several, setSeveral] = useState(false);
  const anchor = useRef<string | null>(null);
  // A row that is folded away, filtered out or deleted elsewhere is no longer chosen.
  const chosen = useMemo<ReadonlySet<string>>(() => {
    const shown = new Set(order);
    const live = [...picked].filter((id) => shown.has(id));
    return live.length ? new Set(live) : NONE;
  }, [picked, order]);
  const now = useRef({ order, chosen, current });
  useEffect(() => {
    now.current = { order, chosen, current };
  });
  const choose = useCallback(
    (id: string, how: 'toggle' | 'range') => {
      if (!can) return;
      const was = now.current;
      if (how === 'range') setPicked(new Set(rangeOf(was.order, anchor.current ?? was.current ?? id, id)));
      else {
        setPicked(toggled(new Set(was.chosen), id));
        anchor.current = id;
      }
      setCurrent(id);
    },
    [can],
  );
  const extendTo = useCallback((id: string) => {
    const was = now.current;
    anchor.current ??= was.current ?? id;
    setPicked(new Set(rangeOf(was.order, anchor.current, id)));
    setCurrent(id);
  }, []);
  const chooseAll = useCallback(() => setPicked(new Set(now.current.order)), []);
  const chooseNone = useCallback(() => {
    setPicked(NONE);
    setSeveral(false);
    anchor.current = null;
  }, []);
  const stand = useCallback((id: string) => {
    if (now.current.chosen.size === 0) anchor.current = null;
    setCurrent(id);
  }, []);
  return { current, setCurrent, chosen, several, chooseSeveral: useCallback(() => setSeveral(true), []), choose, extendTo, chooseAll, chooseNone, stand, now };
}
