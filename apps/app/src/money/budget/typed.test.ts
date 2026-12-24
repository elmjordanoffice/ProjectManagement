import { describe, expect, it } from 'vitest';
import { typedMinor, typedOf } from './typed';

describe('an amount as it is typed', () => {
  it('is read to its last digit, in either language', () => {
    expect(['64,000.00', '64000', ' 1 500.5 ', '-1500', '−1500', '٦٤٬٠٠٠٫٥٠', '0'].map((text) => typedMinor(text, 2))).toEqual([6_400_000n, 6_400_000n, 150_050n, -150_000n, -150_000n, 6_400_050n, 0n]);
    expect(typedMinor('1200', 0)).toBe(1200n);
  });
  it('stands in its field as it is read, and comes back as it was', () => {
    expect([typedOf('42000000', 2), typedOf('-150050', 2), typedOf('1200', 0)]).toEqual(['420,000', '-1,500.50', '1,200']);
    expect(typedMinor(typedOf('-150050', 2), 2)).toBe(-150_050n);
  });
  it('is refused where it can’t be read exactly', () => {
    expect(['', 'SAR 5', '1.234', '5-', '1.2.3', '--5'].map((text) => typedMinor(text, 2))).toEqual([null, null, null, null, null, null]);
  });
});
