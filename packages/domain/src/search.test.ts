import { describe, expect, it } from 'vitest';
import { comparedWords, fold, matchRank, rowNumberIn, sharesWordRun, textMatches } from './search';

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

describe('words compared for a shared run', () => {
  it('reads the same word the same way on both sides: apostrophes dropped, hyphens and slashes between words', () => {
    expect(comparedWords("The hospital’s API can't arrive before go-live/sign-off.")).toEqual(['the', 'hospitals', 'api', 'cant', 'arrive', 'before', 'go', 'live', 'sign', 'off']);
    expect(comparedWords("hospital's")).toEqual(comparedWords('hospital’s'));
  });

  it('folds Arabic as the database does: marks, hamza and alef forms, ta marbuta and Arabic-Indic digits', () => {
    expect(comparedWords('تُسلَّم إدارة الشاشة ٣')).toEqual(comparedWords('تسلم ادارة الشاشه 3'));
    expect(comparedWords('مسؤول على')).toEqual(comparedWords('مسوول علي'));
  });

  it('finds a run of six words of a note in a longer text, and not a shorter one', () => {
    const note = 'The booking screen can’t be finished until the hospital’s API arrives';
    expect(sharesWordRun('{"title":"The booking screen can\'t be finished until it is designed"}', note, 6)).toBe(true);
    expect(sharesWordRun('The booking screen cannot be finished until the API arrives', note, 6)).toBe(false);
    expect(sharesWordRun('anything', 'too short', 6)).toBe(false);
  });
});
