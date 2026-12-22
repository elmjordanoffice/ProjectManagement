import { describe, expect, it } from 'vitest';
import type { Appearance } from './color';
import { contrastRatio, over } from './contrast';
import { focusWidth, roles, rolesFor, type Role, type Roles } from './roles';

/** docs/ui/house-style.md section 5: what each role must stand out by, and the least it does over the page's three grounds, light and dark. */
const WORDS = 4.5;
const MARK = 3;
const LEAST: [Role, number, number, number][] = [
  ['ink', WORDS, 15.46, 14.38],
  ['mute', WORDS, 5.5, 6.09],
  ['planned', MARK, 3.33, 4.27],
  ['control', MARK, 3.33, 4.8],
  ['late', MARK, 4.4, 5.1],
  ['lateInk', WORDS, 5.81, 6.18],
  ['riskEdge', MARK, 4.47, 7.11],
  ['riskInk', WORDS, 6.2, 8.4],
  ['today', WORDS, 5.11, 5.53],
  ['focus', MARK, 4.31, 5.53],
  ['accentInk', WORDS, 5.4, 6.04],
  ['faceClient', MARK, 5.27, 3.27],
  ['faceVendor', MARK, 5.03, 3.14],
];
/** Words on a fill, with their numbers in light and dark. */
const ON_FILL: [Role, Role, number, number][] = [
  ['onAccent', 'accent', 5.53, 6.49],
  ['onAccent', 'accentHover', 4.85, 7.48],
  ['onFaceUs', 'faceUs', 13.28, 10.07],
  ['onFace', 'faceClient', 5.74, 4.78],
  ['onFace', 'faceVendor', 5.47, 4.99],
];

const grounds = (c: Roles) => [c.paper, c.quiet, c.raised];
const least = (c: Roles, role: Role) => Math.min(...grounds(c).map((ground) => contrastRatio(c[role], ground)));

describe.each<[Appearance, 2 | 3]>([
  ['light', 2],
  ['dark', 3],
])('the house style’s roles, %s', (appearance, column) => {
  const c = roles[appearance];

  it.each(LEAST)('%s stands out by %d or more on the page, a band and a card, as the house style says', (...row) => {
    const [role, need] = row;
    const measured = least(c, role);
    expect(measured).toBeGreaterThanOrEqual(need);
    expect(measured.toFixed(2)).toBe(row[column].toFixed(2));
  });

  it.each(ON_FILL)('%s is read on %s', (...row) => {
    const [words, fill] = row;
    const measured = contrastRatio(c[words], c[fill]);
    expect(measured).toBeGreaterThanOrEqual(WORDS);
    expect(measured.toFixed(2)).toBe(row[column].toFixed(2));
  });

  it('words are read under a pointer, and on a button that can’t be pressed yet', () => {
    for (const ground of grounds(c)) {
      const held = over(c.hover, ground);
      for (const words of [c.ink, c.mute, c.lateInk, c.riskInk, c.accentInk]) expect(contrastRatio(words, held)).toBeGreaterThanOrEqual(WORDS);
    }
    expect(contrastRatio(c.mute, c.fill)).toBeGreaterThanOrEqual(WORDS);
  });

  it('the words of the bars are read on their glass, over the page and with no blur to help', () => {
    for (const beneath of grounds(c)) for (const words of [c.ink, c.mute, c.accentInk]) expect(contrastRatio(words, over(c.glass, beneath))).toBeGreaterThanOrEqual(WORDS);
    // Without a blur what passes beneath keeps its shape, so the plain glass is held over the strongest thing on a page.
    for (const words of [c.ink, c.mute, c.accentInk]) expect(contrastRatio(words, over(c.glassPlain, c.ink))).toBeGreaterThanOrEqual(WORDS);
  });

  it('more contrast asked for darkens the second line, draws every line at 3 to 1, makes the bars solid and the focus ring 3 wide', () => {
    const firm = rolesFor(appearance, true);
    expect(least(firm, 'mute')).toBeGreaterThanOrEqual(7);
    expect(least(firm, 'hair')).toBeGreaterThanOrEqual(MARK);
    expect(firm.glass).toBe(c.raised);
    expect(firm.glassPlain).toBe(c.raised);
    expect([focusWidth(), focusWidth(true)]).toEqual([2, 3]);
    // Nothing else changes, so a mark keeps its colour.
    const same = (Object.keys(c) as Role[]).filter((role) => firm[role] === c[role]);
    expect(same).toHaveLength(Object.keys(c).length - 4);
    expect(rolesFor(appearance)).toEqual(c);
  });
});
