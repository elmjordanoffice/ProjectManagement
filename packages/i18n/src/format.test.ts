import { describe, expect, it } from 'vitest';
import { direction, formatDate, formatMoney, interpolate, pluralise } from './format';

describe('formatting', () => {
  it('sets direction by language', () => {
    expect(direction('ar')).toBe('rtl');
    expect(direction('en')).toBe('ltr');
  });

  it('uses Western digits and the Gregorian calendar in Arabic', () => {
    const ar = formatDate('ar', '2027-08-31', 'long');
    expect(ar).toMatch(/31/);
    expect(ar).toMatch(/2027/);
    expect(ar).toMatch(/أغسطس|اغسطس/);
    expect(formatMoney('ar', 4_800_000, 'SAR')).toMatch(/4,800,000|4٬800٬000/);
  });

  it('chooses Arabic plural forms', () => {
    const m = { zero: 'لا مستندات', one: 'مستند واحد', two: 'مستندان', few: '{count} مستندات', many: '{count} مستندًا', other: '{count} مستند' };
    expect(pluralise('ar', m, 0)).toBe('لا مستندات');
    expect(pluralise('ar', m, 1)).toBe('مستند واحد');
    expect(pluralise('ar', m, 2)).toBe('مستندان');
    expect(pluralise('ar', m, 3)).toBe('3 مستندات');
    expect(pluralise('ar', m, 11)).toBe('11 مستندًا');
    expect(pluralise('ar', m, 100)).toBe('100 مستند');
  });

  it('leaves unknown placeholders visible rather than inventing text', () => {
    expect(interpolate('Hello {name}, {missing}', { name: 'Layla' })).toBe('Hello Layla, {missing}');
  });

  it('isolates a name quoted «…» so it keeps its own direction in an Arabic sentence', () => {
    expect(interpolate('اسأل عن سير «{task}» بكلماتهم.', { task: 'Build secure messaging' })).toBe('اسأل عن سير «\u2068Build secure messaging\u2069» بكلماتهم.');
    expect(interpolate('{name}: «{note}»', { name: 'Sami Odeh', note: 'Need the API keys' })).toBe('Sami Odeh: «\u2068Need the API keys\u2069»');
    expect(interpolate('Ask how “{task}” is going', { task: 'Build' })).toBe('Ask how “Build” is going');
    expect(interpolate('«{missing}»', {})).toBe('«{missing}»');
  });
});
