import { tilePlace, tilesAside } from '@almodeer/tokens';
import { useLook } from '../look';

/**
 * Where what a page holds starts and ends across its window, past the bars: the same on every page, so that going from one
 * to another moves nothing. A tool may fill a window wider than tiles are read across.
 */
export function useEdges(): { start: number; end: number } {
  const { frame, window } = useLook();
  const { start, end } = tilePlace[frame];
  const spare = tilesAside(window.width - start - end);
  return { start: start + spare, end: end + spare };
}
