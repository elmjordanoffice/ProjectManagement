import { describe, expect, it } from 'vitest';
import { questionAnsweredBy } from './openQuestion';

const option = (id: string) => ({ id, label: id, origin: 'code' as const, consequence: null, cites: [] });
const asked = (text: string | null, title = 'An issue') => ({
  question: text === null ? null : { id: 'q', version: 1, text, why: '', said: null },
  findings: [{ id: 'f', version: 1, title, explanation: '' }],
  options: null,
  dated: null,
});
const MISSING = [{ name: 'Annex A' }];

describe('what answers a question the contract leaves', () => {
  it('is one of its two dates, or of its two rhythms', () => {
    const dated = { taskId: 't', version: 1, dates: [{ on: '2027-06-15', source: null }, { on: '2027-06-22', source: null }] };
    expect(questionAnsweredBy({ ...asked('Which date?'), options: [option('first_date'), option('second_date'), option('confirm_date')], dated }, []).by).toBe('date');
    expect(questionAnsweredBy({ ...asked(null), options: [option('keep_both'), option('two_weekly'), option('monthly')] }, []).by).toBe('rhythm');
  });

  it('is the file it asks for, only while nobody holds it', () => {
    const q = asked('Do you have Annex A, which describes the portal?', 'Annex A is missing');
    expect(questionAnsweredBy(q, MISSING)).toEqual({ by: 'file', file: 'Annex A' });
    expect(questionAnsweredBy(q, []).by).toBe('words');
  });

  it('is yes where the question is put so, in either language, and words otherwise', () => {
    expect(questionAnsweredBy(asked('Has the Client already approved Bayan Hosting in writing?'), MISSING).by).toBe('yes');
    expect(questionAnsweredBy(asked('هل اعتمد العميل شركة الاستضافة كتابيًا؟'), []).by).toBe('yes');
    expect(questionAnsweredBy(asked('Who pays for the hosting?'), []).by).toBe('words');
    expect(questionAnsweredBy(asked(null, 'Issued without a date'), []).by).toBe('words');
  });
});
