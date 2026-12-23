import { describe, expect, it } from 'vitest';
import { annexOf, clausePlace } from './clausePlace';

const plain = (text: string | null) => text?.replace(/[\u2068\u2069]/g, '') ?? null;

describe('where a clause stands', () => {
  it('has its annex before it, by the start of the file’s title', () => {
    expect(clausePlace('en', 'B.2', 'Annex B: delivery schedule')).toBe('Annex B, B.2');
    expect(plain(clausePlace('ar', 'B.2', 'Annex B: delivery schedule'))).toBe('الملحق ب، B.2');
    expect(plain(clausePlace('en', 'S.1', 'Schedule 3 - fees'))).toBe('Schedule 3, S.1');
    expect(clausePlace('en', 'Annex B, M4', 'Annex B: delivery schedule')).toBe('Annex B, M4');
  });

  it('is the number alone in the contract itself, and nothing where the words stand in no clause', () => {
    expect(clausePlace('en', '4.3', 'Services agreement: Qamar patient portal')).toBe('Clause 4.3');
    expect(clausePlace('ar', '4.3', null)).toBe('البند 4.3');
    expect(clausePlace('en', null, 'Services agreement')).toBeNull();
    expect(clausePlace('en', null, 'Annex B: delivery schedule')).toBe('Annex B');
    expect(annexOf('Annexes of the agreement')).toBeNull();
    expect(annexOf('الملحق (ب): جدول التسليم')).toBe('الملحق (ب)');
  });
});
