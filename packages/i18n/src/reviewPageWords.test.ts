import { describe, expect, it } from 'vitest';
import { en as messages } from './messages/en';
import { reviewPageWords } from './reviewPageWords';

const en = reviewPageWords('en', '2027-03-10');
const ar = reviewPageWords('ar', '2027-03-10');
const bare = (s: string) => s.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');

describe('the words of a private review', () => {
  it('says the milestone’s date or the day it was reached, and how far back it looks', () => {
    expect(bare(en.when({ on: '2027-03-07', from: '2027-01-21', reached: false }))).toBe('Due 7 March, looking back to 21 January');
    expect(bare(en.when({ on: '2027-01-21', from: null, reached: true }))).toBe('Reached 21 January');
    expect(bare(ar.when({ on: '2027-03-07', from: '2027-01-21', reached: false }))).toBe('كان موعده 7 مارس، والمراجعة منذ 21 يناير');
  });

  it('says a sign with the day it came and how it stands to its date', () => {
    const at = (w: typeof en, days: number, came = false) => {
      const { kind, rest } = w.sign({ kind: 'at_risk', on: '2027-03-04', days, came });
      return bare(kind + rest);
    };
    expect(at(en, 22)).toBe('At risk, 4 March, 22 days after its date');
    expect(at(en, -1)).toBe('At risk, 4 March, 1 day before its date');
    expect(at(en, 0)).toBe('At risk, 4 March, on its date');
    expect(at(ar, 22)).toBe('معرّض للخطر، 4 مارس، بعد الموعد بـ22 يومًا');
    expect(at(ar, 2)).toBe('معرّض للخطر، 4 مارس، بعد الموعد بيومين');
    expect(at(ar, -5)).toBe('معرّض للخطر، 4 مارس، قبل الموعد بـ5 أيام');
    expect(bare(en.sign({ kind: 'risk', on: '2027-02-01', days: -12, came: true }).rest)).toBe(', 1 February, 12 days before it came');
  });

  it('says of each row without a sign how late it was, by which day, and of an issue that no risk was raised before it', () => {
    const at = (w: typeof en, days: number, milestone = false, on = '2027-03-10') => {
      const { before, late, after } = w.noSign({ on, days }, milestone);
      return bare([before, late, after].join(''));
    };
    expect(at(en, 24)).toBe('No sign, 24 days late');
    expect(at(en, 1, true)).toBe('No sign, 1 day late');
    expect(at(en, 24, false, '2027-03-08')).toBe('No sign, 24 days late by 8 March');
    // A task is late in the feminine, and a milestone in the masculine.
    expect(at(ar, 24)).toBe('دون إشارة، متأخرة 24 يومًا');
    expect(at(ar, 3, true)).toBe('دون إشارة، متأخر 3 أيام');
    expect(at(ar, 24, false, '2027-03-08')).toBe('دون إشارة، متأخرة 24 يومًا حتى 8 مارس');
    expect(en.noSign(null, false)).toEqual({ before: 'No risk raised before it' });
  });

  it('offers each habit of the fixed list as what is done and when, and a record by its own name', () => {
    expect(en.habit('ask_before_review_ends')).toBe('A week before a review period ends, ask how the review is going');
    for (const key of Object.keys(messages.privateReview.habits)) for (const page of [en, ar]) expect(page.habit(key), key).not.toBe('');
    expect(bare(en.drawnFrom(['Client review of the design'])!)).toBe('From Client review of the design');
  });

  it('names the records a habit is drawn from, and counts the rest of many', () => {
    expect(en.drawnFrom([])).toBeUndefined();
    expect(en.drawnFrom(['A', 'B', 'C', 'D'])).toBe('From these\nA\nB\nC\nD');
    expect(en.drawnFrom(['A', 'B', 'C', 'D', 'E'])).toBe('From these\nA\nB\nC\nand 2 more');
    expect(ar.drawnFrom(['A', 'B', 'C', 'D', 'E'])).toBe('مستمدة من\nA\nB\nC\nواثنان آخران');
  });

  it('says when a decision is to be looked back on, or how it turned out', () => {
    const d = { decidedOn: '2027-02-24', lookBackOn: '2027-03-10', outcome: null, outcomeOn: null };
    expect(bare(en.decided(d))).toBe('Decided 24 February, to look back on today');
    expect(bare(en.decided({ ...d, lookBackOn: '2027-03-15' }))).toBe('Decided 24 February, to look back on 15 March');
    expect(bare(en.decided({ ...d, lookBackOn: '2027-03-01' }))).toBe('Decided 24 February. It was to be looked back on 1 March.');
    expect(bare(en.decided({ ...d, lookBackOn: null }))).toBe('Decided 24 February, with no outcome recorded yet');
    expect(bare(en.decided({ ...d, outcome: 'It held.', outcomeOn: '2027-03-09' }))).toBe('Decided 24 February. It held.');
    expect(bare(ar.decided(d))).toBe('بُتّ فيه في 24 فبراير، ومراجعته اليوم');
  });

  it('says what became of the other reviews’ milestones', () => {
    expect(bare(en.other({ on: '2027-01-21', reached: true, days: 4 }))).toBe('Reached 21 January, 4 days after its date');
    expect(bare(en.other({ on: '2027-01-21', reached: true, days: null }))).toBe('Reached 21 January');
    expect(bare(en.other({ on: '2027-03-07', reached: false, days: null }))).toBe('Passed its date, 7 March');
    expect(bare(ar.other({ on: '2027-01-21', reached: true, days: 4 }))).toBe('أُنجز في 21 يناير، بعد موعده بـ4 أيام');
  });

  it('says when the first one opens', () => {
    expect(bare(en.opensAt('Project kick-off'))).toBe('It opens when Project kick-off is reached or passes its date.');
    expect(en.opensAt(null)).toBe('It opens when a milestone is reached or passes its date.');
  });
});
