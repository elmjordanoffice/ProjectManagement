import { describe, expect, it } from 'vitest';
import { colors, type Appearance } from './color';
import { contrastRatio, over } from './contrast';

const AA = 4.5;
const appearances: Appearance[] = ['light', 'dark'];

describe.each(appearances)('%s appearance', (a) => {
  const c = colors(a);

  it('primary and muted text pass on every solid surface', () => {
    for (const ground of [c.card, c.canvas]) {
      expect(contrastRatio(c.ink, ground)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(c.inkMuted, ground)).toBeGreaterThanOrEqual(AA);
    }
    expect(contrastRatio(c.inkMutedOnFill, c.fill)).toBeGreaterThanOrEqual(AA);
  });

  it('a badge’s count passes on red', () => {
    expect(contrastRatio('#FFFFFF', c.red)).toBeGreaterThanOrEqual(AA);
  });

  it('text on the ink fill passes', () => {
    expect(contrastRatio(c.onButton, c.button)).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(c.onButtonMuted, c.button)).toBeGreaterThanOrEqual(AA);
  });

  it('links pass on cards', () => {
    expect(contrastRatio(c.link, c.card)).toBeGreaterThanOrEqual(AA);
  });

  it('red text passes on every solid surface, the panels and chips inside cards included', () => {
    for (const ground of [c.card, c.canvas, c.fill]) expect(contrastRatio(c.redInk, ground)).toBeGreaterThanOrEqual(AA);
  });

  it('plan bars, the part to do and the part done, stand out from the card at 3:1 or more (docs/design-system.md section 14.2)', () => {
    // What remains in ink-muted, what is done and the critical outline in ink, a behind bar's amber end edged in its darker line.
    for (const fill of [c.inkMuted, c.ink, c.amberEdge]) {
      expect(contrastRatio(fill, c.card)).toBeGreaterThanOrEqual(3);
    }
    // A late bar's red end and its hatching past its finish are drawn in the red of red text.
    expect(contrastRatio(c.redInk, c.card)).toBeGreaterThanOrEqual(3);
  });

  it('text on the Schedule’s rows for today passes on both washes, and the washes stay lighter than a selected row', () => {
    for (const wash of [c.todayWash, c.notStartedWash]) {
      const ground = over(wash, c.card);
      // The task's name, its dates and the words beside its bar, the today line's blue, and a missed deadline's red.
      for (const text of [c.ink, c.inkMuted, c.link, c.redInk]) expect(contrastRatio(text, ground)).toBeGreaterThanOrEqual(AA);
      // A wash is lighter than a chosen row's fill: it sits closer to the card than the fill does.
      expect(contrastRatio(ground, c.card)).toBeLessThan(contrastRatio(c.fill, c.card));
    }
  });

  it('green text passes on the surfaces it sits on (it is never on a chip)', () => {
    for (const ground of [c.card, c.canvas]) expect(contrastRatio(c.greenInk, ground)).toBeGreaterThanOrEqual(AA);
  });
});
