/**
 * The thumbnail grid of documents (docs/redesign.md section 2, Documents): page-shaped tiles in
 * columns that fit the width given, never narrower than the drawing's smallest tile.
 */
import { round } from './geometry';
import { SIZES, type Dir, type Drawing } from './sizes';

/** A page's height to its width (A4 portrait). */
export const PAGE_RATIO = 297 / 210;

export interface ThumbnailGridLayout {
  columns: number;
  tileWidth: number;
  /** The preview shows the top half of the first page, so a tile with its words stays near square. */
  pageHeight: number;
  tiles: { index: number; x: number; row: number; column: number }[];
}

export function layoutThumbnails({ count, width, drawing, gap = 12, dir = 'ltr' }: { count: number; width: number; drawing: Drawing; gap?: number; dir?: Dir }): ThumbnailGridLayout {
  const min = SIZES.thumbnail[drawing];
  const columns = Math.max(1, Math.floor((width + gap) / (min + gap)));
  const tileWidth = Math.max(0, (width - gap * (columns - 1)) / columns);
  return {
    columns,
    tileWidth: round(tileWidth),
    pageHeight: round(tileWidth * PAGE_RATIO * 0.5),
    tiles: Array.from({ length: Math.max(0, count) }, (_, index) => {
      const column = index % columns;
      const along = column * (tileWidth + gap);
      return { index, column, row: Math.floor(index / columns), x: round(dir === 'rtl' ? width - along - tileWidth : along) };
    }),
  };
}
