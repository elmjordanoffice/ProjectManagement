import { describe, expect, it } from 'vitest';
import { citedIn } from './cited';

const quote = (clauseRef: string | null) => ({ clauseRef });
const [q31, q32, q34] = [quote('3.1'), quote('3.2'), quote('3.4')];

describe('the clauses a sentence names', () => {
  it('are the way to each, with the bracket and the stop that stand against them', () => {
    expect(citedIn('Each release takes 3.1 days (Clause 3.1).', [q31])).toEqual({
      parts: ['Each release takes 3.1 days ', { before: '(', words: 'Clause 3.1', after: ').', quote: q31 }],
      rest: [],
    });
    expect(citedIn('It fixes a date for each release (Clauses 3.2 and 3.4).', [q32, q34]).parts).toEqual([
      'It fixes a date for each release (Clauses ',
      { before: '', words: '3.2', after: '', quote: q32 },
      ' and ',
      { before: '', words: '3.4', after: ').', quote: q34 },
    ]);
  });

  it('are found in Arabic, where "and" stands against the number', () => {
    expect(citedIn('يحدد العقد موعدًا لكل إصدار (البندان 3.2 و3.4).', [q32, q34]).parts).toEqual([
      'يحدد العقد موعدًا لكل إصدار (البندان ',
      { before: '', words: '3.2', after: '', quote: q32 },
      ' ',
      { before: 'و', words: '3.4', after: ').', quote: q34 },
    ]);
    expect(citedIn('يطلب العقد دورات قصيرة (البند 3.1).', [q31]).parts[1]).toEqual({ before: '(', words: 'البند 3.1', after: ').', quote: q31 });
  });

  it('keep every word of the sentence, and a clause that it does not name stands after it', () => {
    const text = 'The contract asks for iterations of 3.4 weeks (Clause 3.41) by 3.2.';
    expect(citedIn(text, [q32, q34, quote(null)])).toEqual({ parts: [text], rest: [q32, q34, quote(null)] });
  });

  it('are linked once for two quotes of the same clause', () => {
    expect(citedIn('Iterations with the product owner (Clause 3.1).', [q31, quote('3.1')])).toMatchObject({ parts: { length: 2 }, rest: [] });
  });
});
