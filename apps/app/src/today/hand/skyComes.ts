/**
 * The line of a project that has just begun, in a browser: it is drawn from its first day to its last as the sun comes up on today,
 * once. All that is said stands from the first frame and nothing waits for it, so it takes no press from anybody; the first press,
 * key or turn of the wheel brings its end. With less motion, and in the apps, it stands.
 */
import { useLayoutEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { movement } from '@almodeer/tokens';
import { useLook } from '../../kit';
import { isWeb } from '../../ui/web';

/** In milliseconds: the sun is up before the line is at its end. */
const RISES = 900;
const DRAWN = 1300;
/** How far under the line the sun comes from: more than the half of it that is seen. */
const FROM = 64;
const ENDS = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;

type Part = RefObject<ComponentRef<typeof View> | null>;
const nodeOf = (part: Part) => (isWeb ? (part.current as unknown as HTMLElement | null) : null);

export function useSkyComes(begins: boolean): { sun: Part; line: Part } {
  const sun = useRef<ComponentRef<typeof View>>(null);
  const line = useRef<ComponentRef<typeof View>>(null);
  const { rtl, still } = useLook();
  const moves = begins && !still;
  useLayoutEffect(() => {
    const [up, drawn] = [nodeOf(sun), nodeOf(line)];
    if (!moves || !up || !drawn) return;
    const runs = [
      up.animate([{ transform: `translateY(${FROM}px)`, opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: RISES, easing: `cubic-bezier(${movement.curve.join()})` }),
      drawn.animate([{ clipPath: rtl ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: DRAWN, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' }),
    ];
    const ends = () => {
      for (const what of ENDS) window.removeEventListener(what, ends, true);
      for (const run of runs) run.cancel();
    };
    for (const what of ENDS) window.addEventListener(what, ends, { capture: true, passive: true });
    return ends;
  }, [moves, rtl]);
  return { sun, line };
}
