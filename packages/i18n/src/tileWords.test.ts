import { describe, expect, it } from 'vitest';
import { interpolate } from './format';
import { tileWords } from './tileWords';

describe('the words of a page of tiles', () => {
  it('are the same ones in both languages, and none is empty', () => {
    const [en, ar] = [tileWords('en'), tileWords('ar')];
    expect(Object.keys(ar)).toEqual(Object.keys(en));
    for (const words of [...Object.values(en), ...Object.values(ar)]) expect(words.trim()).not.toBe('');
  });

  it('say which card comes to the front', () => {
    for (const locale of ['en', 'ar'] as const) expect(interpolate(tileWords(locale).bringForward, { words: 'Where is Annex A?' })).toContain('Where is Annex A?');
  });
});
