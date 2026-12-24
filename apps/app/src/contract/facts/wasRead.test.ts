import { messages } from '@almodeer/i18n';
import { describe, expect, it } from 'vitest';
import { wasRead } from './wasRead';

const release = { title: 'M4 Release for user acceptance testing', date: '2027-06-22', dateRule: null };
const fact = (fields: object, reviewStatus: 'corrected' | 'confirmed' = 'corrected') => ({ kind: 'milestone', fields, extractedFields: release, reviewStatus }) as unknown as Parameters<typeof wasRead>[2];
const plain = (words: string | null) => words?.replace(/[\u2068\u2069]/g, '') ?? null;

describe('what Deputy read, beside what a person made of it', () => {
  it('says only what was changed', () => {
    expect(plain(wasRead(messages('en'), 'en', fact({ ...release, date: '2027-06-15' })))).toBe('Deputy read: 22 June 2027');
    expect(plain(wasRead(messages('ar'), 'ar', fact({ ...release, date: '2027-06-15' })))).toBe('قرأ النائب: 22 يونيو 2027');
    expect(plain(wasRead(messages('en'), 'en', fact({ ...release, title: 'Release for testing' })))).toBe('Deputy read: M4 Release for user acceptance testing');
  });
  it('says nothing of a fact that was only confirmed', () => {
    expect(wasRead(messages('en'), 'en', fact(release, 'confirmed'))).toBeNull();
    expect(wasRead(messages('en'), 'en', fact(release))).toBeNull();
  });
});
