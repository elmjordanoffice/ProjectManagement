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
});
