import { describe, expect, it } from 'vitest';
import { clauseLine, contractPaperWords, factLine, feeLine, pointLine, pointWhy, type FactForWords, type PointForWords } from './contractPaperWords';
import { pluralise, type Locale } from './format';

const TODAY = '2027-03-10';
const bare = (s: string | null) => s?.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replaceAll('\u00a0', ' ') ?? null;
const said = (locale: Locale, ...facts: FactForWords[]) => {
  const line = clauseLine(locale, TODAY, facts);
  return [bare(line.value), bare(line.rest)];
};
const when = (over: object) => ({ by: 'words' as const, twice: false, mode: 'once' as const, event: null, offset: null, from: null, said: null, language: 'en' as const, on: null, ...over });

describe('a fact beside its clause', () => {
  it('leads with its date and then says what it is', () => {
    expect(said('en', { kind: 'milestone', fields: { title: 'Go-live', date: '2027-08-31' } })).toEqual(['31 August', 'Go-live']);
    expect(said('en', { kind: 'deliverable', fields: { title: 'Solution design document', dueRule: '45 days after the Start Date' }, when: when({ on: '2027-02-24', offset: { n: 45, unit: 'calendar_days', direction: 'after' }, from: 'Start Date' }) })).toEqual(['24 February', '45 days after the start']);
  });

  it('keeps the contract’s own words for when, before anyone has confirmed it', () => {
    expect(said('en', { kind: 'deliverable', fields: { title: 'Design', dueRule: '45 days after the Start Date' } })).toEqual(['45 days after the Start Date', 'Design']);
    expect(said('en', { kind: 'obligation', fields: { description: 'Report', recurrence: 'Every two weeks' } })).toEqual(['Every two weeks', null]);
  });

  it('says a scope, a condition and what silence means in the reader’s words', () => {
    expect(said('en', { kind: 'scope', fields: { boundary: 'excluded', statement: 'x' } })[0]).toBe('Outside the scope');
    expect(said('en', { kind: 'acceptance_criterion', fields: { criterion: 'A deliverable is deemed accepted if the Client does not respond' } })[0]).toBe('No answer means accepted');
    expect(said('ar', { kind: 'acceptance_criterion', fields: { criterion: 'Passes the tests' } })[0]).toBe('شرط من شروط القبول');
  });

  it('puts the rate beside its clause and the cap beside its own', () => {
    const fields = { ratePercent: 0.5, ratePer: 'week', rateBase: 'the total fee', capPercent: 10, trigger: 'Go-live is late' };
    expect(said('en', { kind: 'penalty', fields, part: 'rate' })).toEqual(['0.5% a week', 'of the fee, if it is late']);
    expect(said('en', { kind: 'penalty', fields, part: 'cap' })).toEqual(['At most 10%', 'of the fee']);
  });

  it('says several of a kind together, and anything else by its first', () => {
    const share = (percentage: number): FactForWords => ({ kind: 'payment_term', fields: { percentage, trigger: 'x' } });
    const undated: FactForWords = { kind: 'deliverable', fields: { title: 'Handbook' } };
    expect(said('en', share(10), share(20), share(30), share(30), share(10))).toEqual(['5 instalments', '10%, 20%, 30%, 30%, 10%']);
    expect(said('en', undated, undated, undated)).toEqual(['No date', 'for 3 deliverables']);
    expect(said('ar', undated, undated)).toEqual(['بلا موعد', 'لمخرجين']);
    expect(said('en', { kind: 'milestone', fields: { title: 'Go-live', date: '2027-08-31' } }, undated)).toEqual(['31 August', 'and 1 more']);
  });

  it('says the fee, and that nobody has confirmed it', () => {
    expect(feeLine('en', 'SAR 4,800,000', false)).toEqual({ value: 'SAR 4,800,000', rest: 'nobody has confirmed it' });
    expect(feeLine('ar', 'SAR 4,800,000', true).rest).toBe('الأتعاب');
  });

  it('has words for every kind, in both languages', () => {
    for (const locale of ['en', 'ar'] as const) {
      expect(bare(factLine(locale, TODAY, { kind: 'party', fields: { name: 'Bayan Hosting', side: 'supplier' } }).value)).toBe('Bayan Hosting');
      expect(factLine(locale, TODAY, { kind: 'agreement', fields: { subject: 'Portal', startDate: '2027-01-10', finishDate: null } }).value).not.toBe('');
      expect(factLine(locale, TODAY, { kind: 'payment_term', fields: { trigger: 'Each valid invoice', daysToPay: 45 } }).rest).toBe(contractPaperWords(locale).line.pays);
    }
  });
});

describe('an open point beside its clause', () => {
  const dates: PointForWords = { by: 'date', file: null, dates: [{ date: '2027-06-15', clause: '4.3' }, { date: '2027-06-22', clause: 'Annex B, B.2' }], here: '4.3' };

  it('is asked with its own two answers, and says where each stands', () => {
    expect(bare(pointLine('en', TODAY, dates))).toBe('15 June or 22 June?');
    expect(bare(pointWhy('en', TODAY, dates))).toBe('15 June here, 22 June in Annex B, B.2.');
    expect(bare(pointWhy('en', TODAY, { ...dates, here: 'Annex B, B.2' }))).toBe('22 June here, 15 June in Clause 4.3.');
    expect(bare(pointLine('ar', TODAY, dates))).toBe('15 يونيو أم 22 يونيو؟');
  });

  it('names the file that never came, and leaves a question of its own words to them', () => {
    expect(bare(pointLine('en', TODAY, { by: 'file', file: 'Annex A', dates: [], here: '1.1' }))).toBe('Annex A never arrived');
    expect(pointLine('en', TODAY, { by: 'words', file: null, dates: [], here: '1.1' })).toBeNull();
    expect(pointWhy('en', TODAY, { ...dates, here: null })).toBeNull();
  });
});

describe('what is left on the paper', () => {
  it('is counted with one and two as words in Arabic', () => {
    const { go, state } = contractPaperWords('ar');
    expect([1, 2, 5, 12].map((n) => pluralise('ar', go.settle, n))).toEqual(['حسم آخر مسألة', 'حسم مسألتين', 'حسم 5 مسائل', 'حسم 12 مسألة']);
    expect(pluralise('ar', state.toSettle, 2)).toBe('مسألتان للحسم');
  });
});
