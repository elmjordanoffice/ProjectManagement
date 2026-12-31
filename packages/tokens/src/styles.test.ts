import { describe, expect, it } from 'vitest';
import type { LayoutClass } from './shape';
import { growthOf, leadAir, recordLines, styleOf, typeStyles, underLine, type StyleName } from './styles';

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

  it('leave room under a line for the dots of a ي where the line is tight, and nowhere else', () => {
    const under = (name: StyleName, script: 'en' | 'ar') => {
      const { size, line } = styleOf(name, script, 'phone');
      return underLine(script, size, line);
    };
    expect(names.map((name) => [name, under(name, 'ar'), under(name, 'en')])).toEqual([
      ['lead', 3, 1],
      ['title', 1, 0],
      ['name', 0, 0],
      ['body', 0, 0],
      ['note', 0, 0],
      ['small', 0, 0],
    ]);
  });

  it('give a record’s name two lines, and more when the letters are larger', () => {
    expect([1, 1.15, 1.3, 1.6, 2].map(recordLines)).toEqual([2, 2, 3, 4, 4]);
  });

  it('take back the air of an Arabic large thing, so both languages stand at one height', () => {
    expect([leadAir('ar', 'desktop'), leadAir('ar', 'tablet'), leadAir('ar', 'phone'), leadAir('en', 'desktop')]).toEqual([8, 8, 0, 0]);
  });
});
