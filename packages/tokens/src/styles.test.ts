import { describe, expect, it } from 'vitest';
import type { LayoutClass } from './shape';
import { growthOf, styleOf, typeStyles, type StyleName } from './styles';

const names = Object.keys(typeStyles) as StyleName[];
const sizes: LayoutClass[] = ['desktop', 'tablet', 'phone'];

describe('the six type styles', () => {
  it('have nothing under 13, nothing heavier than 600, and no tracking in Arabic', () => {
    for (const name of names)
      for (const size of sizes) {
        for (const script of ['en', 'ar'] as const) {
          const s = styleOf(name, script, size);
          expect(s.size).toBeGreaterThanOrEqual(13);
          expect(s.line).toBeGreaterThan(s.size);
          expect(Number(s.weight)).toBeLessThanOrEqual(600);
        }
        expect(styleOf(name, 'ar', size).tracking).toBe(0);
        // Arabic needs more room between its lines.
        expect(styleOf(name, 'ar', size).line).toBeGreaterThan(styleOf(name, 'en', size).line);
      }
  });

  it('never grow from a phone to a desktop the wrong way round', () => {
    for (const name of names) for (const script of ['en', 'ar'] as const) expect(styleOf(name, script, 'phone').size).toBeLessThanOrEqual(styleOf(name, script, 'desktop').size);
  });

  it('grow with the reader’s text, what is already large less', () => {
    expect(growthOf('lead', 2)).toBe(1.3);
    expect(growthOf('title', 2)).toBe(1.6);
    expect(growthOf('body', 2)).toBe(2);
    expect(growthOf('lead', 1.15)).toBe(1.15);
    expect(growthOf('note', 0.85)).toBe(0.85);
  });
});
