import { describe, expect, it } from 'vitest';
import { sentenceAt } from './clauseAt';

describe('sentenceAt', () => {
  it('says the sentence as far as the words that prove the fact', () => {
    expect(sentenceAt({ text: 'Anything not described in clause 2 or in Annex A is outside the scope of this Agreement unless the parties agree a change.', quote: 'is outside the scope of this Agreement' })).toBe(
      'Anything not described in clause 2 or in Annex A is outside the scope of this Agreement…',
    );
  });
  it('ends with the stop of the contract where the sentence ends there', () => {
    expect(sentenceAt({ text: 'The Portal release is accepted when it passes the tests.', quote: 'passes the tests' })).toBe('The Portal release is accepted when it passes the tests.');
    expect(sentenceAt({ text: 'يُعد المُخرَج مقبولًا إن لم يرد العميل.', quote: 'إن لم يرد العميل' })).toBe('يُعد المُخرَج مقبولًا إن لم يرد العميل.');
  });
  it('starts at the sentence that holds the words, not at the one before', () => {
    expect(sentenceAt({ text: 'The client answers in writing. No answer means acceptance; the fee falls due.', quote: 'means acceptance' })).toBe('No answer means acceptance');
  });
  it('leaves words that are no longer in the clause as they were read', () => {
    expect(sentenceAt({ text: 'Another text.', quote: 'words once read' })).toBe('words once read');
    expect(sentenceAt({ text: 'The whole clause.', quote: '' })).toBe('The whole clause.');
  });
});
