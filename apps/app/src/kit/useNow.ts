import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * A handler that does what the control says now. On the web a Pressable is given its new handler in an effect, a moment
 * after the page has changed, and a press can come before it: a tab that has just come to lead home would still lead to the
 * page that is open already, and the press would do nothing. This one is new with the page itself.
 */
export function useNow<A extends unknown[], R>(does: (...given: A) => R): (...given: A) => R {
  const now = useRef(does);
  useLayoutEffect(() => {
    now.current = does;
  });
  return useCallback((...given: A) => now.current(...given), []);
}
