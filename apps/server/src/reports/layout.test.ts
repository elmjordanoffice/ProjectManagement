import { describe, expect, it } from 'vitest';
import { asSentence, own } from './layout';

describe('a record’s name before what is said of it', () => {
  it('ends as a sentence whether or not whoever wrote it ended it', () => {
    expect(asSentence('Annex A is missing')).toBe('Annex A is missing.');
    expect(asSentence('Annex A is missing.')).toBe('Annex A is missing.');
    expect(asSentence('هل وصل الملحق؟')).toBe('هل وصل الملحق؟');
    expect(asSentence(own('ar', 'Annex A is missing.'))).toBe('\u2068Annex A is missing.\u2069');
    expect(asSentence(own('ar', 'Annex A is missing'))).toBe('\u2068Annex A is missing\u2069.');
  });
});
