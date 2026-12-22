import { describe, expect, it } from 'vitest';
import { messages } from '@almodeer/i18n';
import { nothingListed, searchState } from './paletteState';

const waiting = { data: undefined, isError: false, fetchStatus: 'fetching' } as const;
const found = { data: { hits: [] }, isError: false, fetchStatus: 'idle' } as const;
const plain = (s: string | null) => s?.replace(/[\u2066-\u2069]/g, '') ?? null;

describe('what the palette knows of its search', () => {
  it('is still searching while the person types and until the answer comes', () => {
    expect(searchState({ typed: '', searched: '', answer: waiting })).toBe('idle');
    expect(searchState({ typed: 'hosting', searched: 'host', answer: found })).toBe('searching');
    expect(searchState({ typed: 'hosting', searched: 'hosting', answer: waiting })).toBe('searching');
    expect(searchState({ typed: 'hosting', searched: 'hosting', answer: found })).toBe('done');
  });

  it('has failed when the request failed, and when it waits for a connection', () => {
    expect(searchState({ typed: 'hosting', searched: 'hosting', answer: { ...waiting, isError: true, fetchStatus: 'idle' } })).toBe('failed');
    expect(searchState({ typed: 'hosting', searched: 'hosting', answer: { ...waiting, fetchStatus: 'paused' } })).toBe('failed');
  });

  it('does not search the records for one letter, but does for a row’s number', () => {
    expect(searchState({ typed: 'h', searched: 'h', answer: waiting })).toBe('tooShort');
    expect(searchState({ typed: '7', searched: '7', answer: found, short: true })).toBe('done');
  });
});

describe('what the palette says with nothing in its list', () => {
  it('says nothing was found only once the search is done, and where it looked', () => {
    const en = messages('en');
    const at = { project: 'Qamar patient portal', asks: true };
    expect(nothingListed(en, 'searching', at)).toBeNull();
    expect(nothingListed(en, 'failed', at)).toBe('Search didn’t work. Try again.');
    expect(nothingListed(en, 'done', at)).toBe('No record has all of these words in Qamar patient portal. Ask may still find an answer.');
    // Ask is not offered to a guest, or while Deputy is off.
    expect(nothingListed(en, 'done', { ...at, asks: false })).toBe('No record has all of these words in Qamar patient portal.');
    // Tasks and commitments are not searched across projects, so the sentence does not speak for them.
    expect(nothingListed(en, 'done', { project: null, asks: false })).toBe('No record has all of these words in any of your projects. Tasks and commitments are searched in one project at a time.');
  });

  it('says the same in Arabic', () => {
    const ar = messages('ar');
    expect(plain(nothingListed(ar, 'done', { project: 'Qamar patient portal', asks: true }))).toBe('لا يوجد سجل يضم كل هذه الكلمات في Qamar patient portal. قد يجد «طرح السؤال» إجابة.');
    expect(plain(nothingListed(ar, 'failed', { project: null, asks: true }))).toBe('تعذّر البحث. يُرجى المحاولة مرة أخرى.');
    expect(nothingListed(ar, 'searching', { project: null, asks: true })).toBeNull();
  });
});
