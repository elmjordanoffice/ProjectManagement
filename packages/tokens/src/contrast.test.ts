import { describe, expect, it } from 'vitest';
import { canvasLight, colors, identity, projectIdentity, type Appearance } from './color';
import { contrastRatio, over } from './contrast';
import { floatingGlass, glass } from './elevation';
import { rolesFor } from './roles';

const AA = 4.5;
const appearances: Appearance[] = ['light', 'dark'];

/** The darkest or brightest point of the canvas: each pool at its strongest, and Deputy's two pools together. */
function canvasPoints(a: Appearance): string[] {
  const c = colors(a);
  const l = canvasLight[a];
  return [c.canvas, over(l.nav, c.canvas), over(l.deputy, c.canvas), over(l.deputyEdge, over(l.deputy, c.canvas))];
}

describe.each(appearances)('%s appearance', (a) => {
  const c = colors(a);

  it('primary and muted text pass on every solid surface', () => {
    for (const ground of [c.bg, c.surface, c.raised, c.card, c.canvas]) {
      expect(contrastRatio(c.ink, ground)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(c.inkMuted, ground)).toBeGreaterThanOrEqual(AA);
    }
    expect(contrastRatio(c.inkMutedOnFill, c.fill)).toBeGreaterThanOrEqual(AA);
  });

  it('text that sits on the canvas passes where its light is strongest', () => {
    for (const point of canvasPoints(a)) {
      expect(contrastRatio(c.ink, point)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(c.inkMuted, point)).toBeGreaterThanOrEqual(AA);
    }
  });

  it('text on floating glass passes over the strongest canvas light, and on a selected row', () => {
    for (const point of canvasPoints(a)) {
      const ground = over(floatingGlass.tint[a], point);
      expect(contrastRatio(c.ink, ground)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(c.inkMuted, ground)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(c.inkMuted, over(c.glassSelected, ground))).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(c.inkMuted, over(glass.tint[a], point))).toBeGreaterThanOrEqual(AA);
    }
  });

  it('menu glass stays legible over anything that can pass beneath it, the ink spotlight included', () => {
    for (const beneath of [c.button, c.card, ...canvasPoints(a)]) {
      const ground = over(glass.tint[a], beneath);
      expect(contrastRatio(c.ink, ground)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(c.inkMuted, ground)).toBeGreaterThanOrEqual(AA);
    }
  });

  it('tab bar labels stay legible while the ink spotlight scrolls beneath the floating glass', () => {
    for (const beneath of [c.button, c.card]) {
      expect(contrastRatio(c.ink, over(floatingGlass.tint[a], beneath))).toBeGreaterThanOrEqual(AA);
    }
  });

  it('the phone’s bars: the orange tint and the muted tab labels pass over anything that scrolls beneath their glass, and a badge’s count on red', () => {
    for (const beneath of [c.button, c.card, ...canvasPoints(a)]) {
      const ground = over(glass.tint[a], beneath);
      expect(contrastRatio(c.accentInk, ground)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(c.inkMuted, ground)).toBeGreaterThanOrEqual(AA);
    }
    for (const ground of [c.card, c.canvas]) expect(contrastRatio(c.accentInk, ground)).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio('#FFFFFF', c.red)).toBeGreaterThanOrEqual(AA);
  });

  it('text on the ink spotlight passes', () => {
    expect(contrastRatio(c.onButton, c.button)).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(c.onButtonMuted, c.button)).toBeGreaterThanOrEqual(AA);
  });

  it('ink labels on the accent pass: the main action, and the current page, tab and segment (D13)', () => {
    for (const fill of [c.accent, c.accentHover]) expect(contrastRatio(c.onAccent, fill)).toBeGreaterThanOrEqual(AA);
  });

  it('links pass on cards', () => {
    expect(contrastRatio(c.link, c.card)).toBeGreaterThanOrEqual(AA);
  });

  it('red text passes on every solid surface, the panels and chips inside cards included', () => {
    for (const ground of [c.bg, c.surface, c.card, c.canvas, c.fill]) expect(contrastRatio(c.redInk, ground)).toBeGreaterThanOrEqual(AA);
  });

  it('plan bars, the part to do and the part done, stand out from the card at 3:1 or more (docs/design-system.md section 14.2)', () => {
    // What remains in ink-muted, what is done and the critical outline in ink, a behind bar's amber end edged in its darker line.
    for (const fill of [c.inkMuted, c.ink, c.amberEdge]) {
      expect(contrastRatio(fill, c.card)).toBeGreaterThanOrEqual(3);
    }
    // A late bar's red end and its hatching past its finish are drawn in the red of red text.
    expect(contrastRatio(c.redInk, c.card)).toBeGreaterThanOrEqual(3);
  });

  it('text on the Schedule’s rows for today passes on both washes, and the washes stay lighter than a chosen row', () => {
    const page = rolesFor(a);
    for (const wash of [c.todayWash, c.notStartedWash]) {
      // The page, and what is quieter: the days past the contract, and a row that has just changed.
      for (const paper of [page.paper, page.quiet]) {
        const ground = over(wash, paper);
        // The task's name, its dates and the words beside its bar, a missed date's red, and the words under a pointer.
        for (const text of [page.ink, page.mute, page.lateInk]) expect(contrastRatio(text, ground)).toBeGreaterThanOrEqual(AA);
        for (const text of [page.ink, page.mute]) expect(contrastRatio(text, over(page.hover, ground))).toBeGreaterThanOrEqual(AA);
        // The bar's outline, what is done of it, and the today line.
        for (const mark of [page.ink, page.mute, page.today]) expect(contrastRatio(mark, ground)).toBeGreaterThanOrEqual(3);
      }
      const ground = over(wash, page.paper);
      // The today line's blue would be read as words too.
      expect(contrastRatio(page.today, ground)).toBeGreaterThanOrEqual(AA);
      // A wash is lighter than a chosen row's fill: it sits closer to the page than the fill does.
      expect(contrastRatio(ground, page.paper)).toBeLessThan(contrastRatio(page.fill, page.paper));
      // It is seen all the same.
      expect(contrastRatio(ground, page.paper)).toBeGreaterThan(1.08);
    }
  });

  it('green text passes on the surfaces it sits on (it is never on a chip)', () => {
    for (const ground of [c.bg, c.surface, c.card, c.canvas]) expect(contrastRatio(c.greenInk, ground)).toBeGreaterThanOrEqual(AA);
  });
});

describe('identity colours', () => {
  it('carry white initials at 4.5:1 or more', () => {
    for (const fill of identity) expect(contrastRatio('#FFFFFF', fill)).toBeGreaterThanOrEqual(AA);
  });

  it('give a project the colour at the place it keeps, six apart', () => {
    expect([0, 1, 2, 3, 4, 5].map(projectIdentity)).toEqual([...identity]);
    expect(projectIdentity(6)).toBe(identity[0]);
  });
});
