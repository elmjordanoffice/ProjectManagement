import { describe, expect, it } from 'vitest';
import { formatExactMillions, formatForecastRange } from './moneyFormat';

describe('a forecast between two amounts', () => {
  const say = (locale: 'en' | 'ar', low: bigint, high: bigint, millions: number | null, currency = 'SAR', digits = 2) => formatForecastRange(locale, [low, high], { millions, digits, currency }).replace(/\u00a0/g, ' ');

  it('names the currency and the million once, with as many decimals at both ends', () => {
    expect(say('en', 363_000_000n, 391_000_000n, 2)).toBe('SAR 3.63 to 3.91 million');
    expect(say('ar', 363_000_000n, 391_000_000n, 2)).toBe('من 3.63 إلى 3.91 مليون ريال');
    expect(say('en', 360_000_000n, 390_000_000n, 1)).toBe('SAR 3.6 to 3.9 million');
    expect(say('en', 300_000_000n, 390_000_000n, 1)).toBe('SAR 3.0 to 3.9 million');
  });

  it('counts whole millions as Arabic counts them', () => {
    expect(say('ar', 300_000_000n, 500_000_000n, 1)).toBe('من 3 إلى 5 ملايين ريال');
    expect(say('en', 300_000_000n, 500_000_000n, 1)).toBe('SAR 3 to 5 million');
  });

  it('says one amount where the two are one', () => {
    expect(say('en', 360_000_000n, 360_000_000n, 1)).toBe('SAR 3.6 million');
    expect(say('ar', 360_000_000n, 360_000_000n, 1)).toBe('3.6 مليون ريال');
    expect(say('en', 36_300_000n, 36_300_000n, null)).toBe('SAR 363,000');
  });

  it('writes less than a million, or what no rounding tells apart, in full', () => {
    expect(say('en', 36_300_000n, 39_100_000n, null)).toBe('SAR 363,000 to 391,000');
    expect(say('ar', 36_300_000n, 39_100_000n, null)).toBe('من 363,000 إلى 391,000 ريال');
    expect(say('en', 360_000_001n, 390_865_385n, null)).toBe('SAR 3,600,000.01 to 3,908,653.85');
    expect(say('en', 3_630_000_000n, 3_910_000_000n, 2, 'KWD', 3)).toBe('KWD 3.63 to 3.91 million');
  });
});

describe('a budget beside a forecast in millions', () => {
  const say = (locale: 'en' | 'ar', minor: bigint) => formatExactMillions(locale, minor, { digits: 2, currency: 'SAR' })?.replace(/\u00a0/g, ' ');

  it('is said in millions too, with no decimal it has no use for', () => {
    expect(say('en', 360_000_000n)).toBe('SAR 3.6 million');
    expect(say('ar', 360_000_000n)).toBe('3.6 مليون ريال');
    expect(say('en', 1_200_050_000_00n)).toBe('SAR 1,200.05 million');
    expect(say('ar', 300_000_000n)).toBe('3 ملايين ريال');
  });

  it('is never rounded: what three decimals cannot hold has no such words', () => {
    expect(say('en', 360_050_000n)).toBeUndefined();
  });
});
