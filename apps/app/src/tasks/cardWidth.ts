/** The narrowest a card in a grid gets before the grid has one column fewer. */
export const CARD_MIN = 300;

/**
 * How wide each card is when as many as fit share a row of this width, with this gap between them:
 * one to a row on a phone, two on a tablet, three or more on a desktop.
 */
export function cardWidth(row: number, gap: number, min = CARD_MIN): number {
  const columns = Math.max(1, Math.floor((row + gap) / (min + gap)));
  return Math.floor((row - gap * (columns - 1)) / columns);
}
