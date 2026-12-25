import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { goLiveLine } from '@almodeer/charts';
import { framesOf, lasts } from '../../kit/frame/smooth';
import { isWeb } from '../../ui/web';

/** Go-live's bar on the Schedule moves on the same spring. */
const SOON = 0.3;
const FRAME = 1000 / 60;

/** What the line is drawn in: what lies up to the contract, its diamonds, and the days past it. */
export type Part = 'near' | 'stones' | 'far';

/**
 * The pace has changed: go-live's line closes up, or spreads, from where the eye has it. All of it lies on one scale from its
 * first day, so what is up to the contract is stretched from there, the diamonds go along, and what is past it from its end.
 */
export function useTravels(box: RefObject<unknown>, { per, stones }: Pick<ReturnType<typeof goLiveLine>, 'per' | 'stones'>, width: number, still: boolean): void {
  const stood = useRef<{ per: number; width: number; on: { ways: number[]; run: Animation } | null }>({ per, width: 0, on: null });
  const [first] = stones;
  useLayoutEffect(() => {
    const { per: was, width: wide, on } = stood.current;
    if (was === per && wide === width) return;
    stood.current = { per, width, on: null };
    // At another width it is another line, and simply stands.
    if (!isWeb || !box.current || still || wide !== width || first === undefined) return;
    const i = Math.round(Number(on?.run.currentTime ?? 0) / FRAME);
    const at = (frame: number) => on?.ways[Math.min(frame, on.ways.length - 1)] ?? was;
    const ways = framesOf({ way: at(i), speed: (at(i + 1) - at(i)) * 60 }, per, SOON);
    const timing = { duration: lasts(ways.length), easing: 'linear' };
    const node = box.current as HTMLElement;
    const move = (part: Part, look: (scale: number, i: number) => Keyframe) =>
      [...(node.querySelector(`[data-part="${part}"]`)?.children ?? [])].map((child, i) => child.animate(ways.map((way) => look(way / per, i)), timing));
    const across = (scale: number, stone: number) => (stone - 1) * (scale - 1);
    const [run] = [
      ...move('stones', (scale, i) => ({ translate: `${across(scale, stones[i] ?? first).toFixed(2)}px` })),
      ...move('near', (scale) => ({ transformOrigin: '1px 0px', scale: `${scale.toFixed(4)} 1` })),
      ...move('far', (scale) => ({ transformOrigin: `${width - 1}px 0px`, scale: `${((width - 1 - first - across(scale, first)) / Math.max(1, width - 1 - first)).toFixed(4)} 1` })),
    ];
    if (run) stood.current.on = { ways, run };
  });
}
