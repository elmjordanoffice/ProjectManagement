/** Less than this and it is the browser's own bars that come and go, not the keys. */
const KEYS = 120;

export interface KeysRoom {
  /** The keys are on the screen. */
  open: boolean;
  /** How much of the page's own foot is behind them. */
  behind: number;
}

/**
 * What a phone's keyboard takes of a page. Most browsers make the page shorter by it (`page` under `tallest`); others leave
 * the page as it was and show less of it, `seen` of it from `top` on, so its foot is behind the keys.
 */
export function keysRoom({ page, tallest, seen, top, writing }: { page: number; tallest: number; seen: number; top: number; /** Something is being written in. */ writing: boolean }): KeysRoom {
  const under = Math.max(0, Math.round(page - seen - top));
  const behind = under > KEYS ? under : 0;
  return { open: writing && (behind > 0 || tallest - page > KEYS), behind };
}
