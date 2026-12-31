import { tilePlace, TILES_ASIDE, TILES_MOST } from '@almodeer/tokens';
import { useLook } from '../look';

/**
 * Where what a page holds starts and ends across its window, past the bars: the same on every page, so that going from one
 * to another moves nothing. A tool may fill a window wider than tiles are read across, and starts where they would.
 */
export function useEdges(): { start: number; end: number } {
  const { frame, window } = useLook();
  const { start, end } = tilePlace[frame];
  const spare = frame === 'phone' ? 0 : Math.min(TILES_ASIDE, Math.max(0, (window.width - start - end - TILES_MOST) / 2));
  return { start: start + spare, end: end + spare };
}
