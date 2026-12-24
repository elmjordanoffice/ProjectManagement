import { useCallback, useEffect, useRef, useState } from 'react';

/** How long a value rests before it is kept. */
const REST = 600;

/**
 * A value that a hand moves step by step and that is kept once it rests: what is on the page is always the one in hand. One
 * save follows another, never beside it. Leaving the page keeps what was in hand. A save that failed leaves the value as it
 * was given, with why.
 */
export function useKept<T>(saved: T, keep: (value: T) => Promise<unknown>): { value: T; set: (value: T) => void; error: unknown; done: boolean } {
  const [mine, setMine] = useState<{ value: T } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState(false);
  const latest = useRef(keep);
  useEffect(() => {
    latest.current = keep;
  });
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; go: () => void } | null>(null);
  const line = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(
    () => () => {
      if (!waiting.current) return;
      clearTimeout(waiting.current.timer);
      waiting.current.go();
    },
    [],
  );
  const set = useCallback((value: T) => {
    const held = { value };
    setMine(held);
    setError(null);
    setDone(false);
    if (waiting.current) clearTimeout(waiting.current.timer);
    const go = () => {
      waiting.current = null;
      line.current = line.current.then(() =>
        latest.current(value).then(
          () => {
            setMine((now) => (now === held ? null : now));
            setDone(true);
          },
          (why: unknown) => setError(why),
        ),
      );
    };
    waiting.current = { go, timer: setTimeout(go, REST) };
  }, []);
  return { value: mine ? mine.value : saved, set, error, done };
}
