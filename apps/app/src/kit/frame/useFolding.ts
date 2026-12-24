import { useCallback, useEffect, useRef, useState } from 'react';
import { Easing, ReduceMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { movement } from '@almodeer/tokens';
import { isWeb } from '../../ui/web';
import { useLook } from '../look';
import { folding, PUT, rests, unfolded } from './folding';
import type { Follow } from './room';

/** The page has stood still for this long. */
const STILL = 150;

export interface Folds {
  /** How much of the bar at the head is out of the window, in points. */
  away: SharedValue<number>;
  /** The page has the room of both: the bar at the head is gone, and the tab bar is one round. */
  small: boolean;
  unfold: () => void;
  /** Whatever scrolls the page, as it comes and as it goes. */
  follow: Follow;
}

/**
 * A phone's bars, folding as the page is scrolled down and back as it is scrolled up. They follow the page and take no
 * part in it: nothing in it changes its height. `on` is false where they stay whole, and brings them back. `upwards` is for a
 * page that opens at its foot and is read towards its top, as a conversation is.
 */
export function useFolding(on: boolean, height: number, upwards = false): Folds {
  const { still } = useLook();
  const away = useSharedValue(0);
  const [small, setSmall] = useState(false);
  const [page, setPage] = useState<HTMLElement | null>(null);
  const now = useRef(unfolded(0, 0));

  const goTo = useCallback(
    (to: number) => {
      away.set(still ? to : withTiming(to, { duration: movement.standard, easing: Easing.bezier(...movement.curve), reduceMotion: ReduceMotion.Never }));
      setSmall(to > 0);
    },
    [away, still],
  );
  const unfold = useCallback(() => {
    now.current = unfolded(now.current.y, now.current.end);
    goTo(0);
  }, [goTo]);

  useEffect(() => {
    if (!page || !on) return;
    let rest: ReturnType<typeof setTimeout> | undefined;
    const end = () => page.scrollHeight - page.clientHeight;
    const y = () => (upwards ? end() - page.scrollTop : page.scrollTop);
    now.current = unfolded(y(), end());
    const moved = () => {
      const was = now.current;
      const next = folding(was, { y: y(), end: end(), seen: page.clientHeight, height, put: page.hasAttribute(PUT) });
      clearTimeout(rest);
      if (next.whole) {
        now.current = { ...next, away: 0 };
        if (!was.whole || was.away) goTo(0);
        return;
      }
      now.current = next;
      const to = rests(next, height);
      // With less motion asked for, the bar doesn't follow the finger: it is there or it isn't.
      if (still) {
        if (to !== rests(was, height)) goTo(to);
        return;
      }
      if (next.away !== was.away) away.set(next.away);
      setSmall(to > 0);
      if (next.away !== to)
        rest = setTimeout(() => {
          now.current = { ...next, away: to };
          goTo(to);
        }, STILL);
    };
    page.addEventListener('scroll', moved, { passive: true });
    return () => {
      clearTimeout(rest);
      page.removeEventListener('scroll', moved);
      now.current = unfolded(y(), end());
      goTo(0);
    };
  }, [page, on, height, upwards, still, away, goTo]);

  const follow = useCallback<Follow>((node) => setPage(isWeb && node ? (node.getScrollableNode() as unknown as HTMLElement) : null), []);
  return { away, small, unfold, follow };
}
