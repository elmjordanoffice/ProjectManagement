import { describe, expect, it } from 'vitest';
import { fold, matchRank, rowNumberIn, textMatches } from './search';

describe('search matching', () => {
  it('ignores case and spacing', () => {
    expect(textMatches('solution  DESIGN', 'Write the solution design document')).toBe(true);
    expect(textMatches('booking', 'Build appointment booking')).toBe(true);
    expect(textMatches('booking', 'Write the solution design document')).toBe(false);
  });

  it('ignores the Arabic differences people do not type', () => {
    expect(fold('إدارة')).toBe(fold('اداره'));
    expect(textMatches('اداره المخاطر', 'سجلّ إدارة المخاطر')).toBe(true);
    expect(textMatches('مستشفي', 'مستشفى')).toBe(true);
    expect(textMatches('تصميم', 'كتابة وثيقة التَّصميم')).toBe(true);
  });

  it('matches everything when nothing is typed, and nothing in empty text', () => {
    expect(textMatches('  ', 'anything')).toBe(true);
    expect(textMatches('risk', null, undefined, '')).toBe(false);
  });

  it('reads a row number in either script, with or without the hash', () => {
    expect(rowNumberIn('12')).toBe(12);
    expect(rowNumberIn('#7')).toBe(7);
    expect(rowNumberIn('١٢')).toBe(12);
    expect(rowNumberIn('0')).toBeNull();
    expect(rowNumberIn('12a')).toBeNull();
    expect(rowNumberIn('row 12')).toBeNull();
  });

  it('ranks a text that starts with the words before one that only contains them', () => {
    expect(matchRank('risk', 'Risk register')).toBe(0);
    expect(matchRank('risk', 'Commitments at risk')).toBe(1);
  });
});
