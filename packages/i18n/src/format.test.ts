import { describe, expect, it } from 'vitest';
import { direction, formatDate, formatMoney, formatMoneyMinor, interpolate, isolate, pluralise } from './format';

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

  it('writes amounts held in minor units exactly, with every minor digit', () => {
    // Intl puts a no-break space between the currency code and the figure.
    const money = (...args: Parameters<typeof formatMoneyMinor>) => formatMoneyMinor(...args).replace(/\u00a0/g, ' ');
    expect(money('en', 96_000_000n, 2, 'SAR')).toBe('SAR 960,000.00');
    expect(money('en', '480000000', 2, 'SAR')).toBe('SAR 4,800,000.00');
    // Beyond what a floating-point number holds exactly.
    expect(money('en', 1_234_567_890_123_456_789n, 2, 'SAR')).toBe('SAR 12,345,678,901,234,567.89');
    expect(money('en', 1005n, 3, 'KWD')).toBe('KWD 1.005');
    expect(money('en', 7n, 2, 'SAR')).toBe('SAR 0.07');
    expect(money('en', 500n, 0, 'JPY')).toBe('JPY 500');
    expect(money('ar', 96_000_000n, 2, 'SAR')).toContain('960,000.00');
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

  it('isolates text in the other language, so an Arabic line keeps an English quote in its own order', () => {
    const line = interpolate('البند {clause}: «{quote}»', { clause: '8.2', quote: isolate('10% on signature') });
    expect(line).toBe('البند 8.2: «\u206810% on signature\u2069»');
    // The marks are the only thing added: removed, the quote is word for word.
    expect(line.replace(/[\u2068\u2069]/g, '')).toBe('البند 8.2: «10% on signature»');
  });

  it('isolates a name quoted «…» so it keeps its own direction in an Arabic sentence', () => {
    expect(interpolate('اسأل عن سير «{task}» بكلماتهم.', { task: 'Build secure messaging' })).toBe('اسأل عن سير «\u2068Build secure messaging\u2069» بكلماتهم.');
    expect(interpolate('{name}: «{note}»', { name: 'Sami Odeh', note: 'Need the API keys' })).toBe('Sami Odeh: «\u2068Need the API keys\u2069»');
    expect(interpolate('Ask how “{task}” is going', { task: 'Build' })).toBe('Ask how “Build” is going');
    expect(interpolate('«{missing}»', {})).toBe('«{missing}»');
  });
});
