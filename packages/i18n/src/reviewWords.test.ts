import { describe, expect, it } from 'vitest';
import { reviewDecisionLine, reviewDecisionShown, reviewPassedSentence } from './reviewWords';

const decision = { decidedOn: '2027-02-10', lookBackOn: '2027-03-10', outcome: null, outcomeOn: null };
const TODAY = '2027-03-10';

/** The isolates an Arabic line sets around a Latin name. */
const plain = (text: string) => text.replace(/[\u2066-\u2069]/g, '');

describe('a decision’s line on the review’s page', () => {
  it('looks ahead to the look-back only while it is ahead, and says once its day has come that nothing is recorded', () => {
    expect(reviewDecisionShown('en', decision, '2027-03-09')).toBe('Decided on 10 February 2027. No outcome recorded yet. Look back on 10 March 2027.');
    expect(reviewDecisionShown('en', decision, TODAY)).toBe('Decided on 10 February 2027. The look-back date was 10 March 2027; no outcome is recorded.');
    expect(reviewDecisionShown('en', decision, '2027-04-01')).not.toContain('Look back on');
    expect(reviewDecisionShown('ar', decision, TODAY)).toBe('تقرّر في 10 فبراير 2027. كان موعد مراجعته 10 مارس 2027، ولم يُسجَّل ما آل إليه.');
    expect(reviewDecisionShown('ar', decision, TODAY)).not.toContain('مراجعته في');
  });

  it('says nothing of the look-back once an outcome is recorded, or when the day is not known', () => {
    const settled = { ...decision, outcome: 'Kept', outcomeOn: '2027-03-01' };
    expect(reviewDecisionShown('en', settled, TODAY)).toBe(reviewDecisionLine('en', settled));
    expect(reviewDecisionShown('en', { ...decision, lookBackOn: null }, TODAY)).toBe('Decided on 10 February 2027. No outcome recorded yet.');
  });

  it('stays as recorded in the words Deputy reads', () => {
    expect(reviewDecisionLine('en', decision)).toBe('Decided on 10 February 2027. No outcome recorded yet. Look back on 10 March 2027.');
    expect(reviewDecisionLine('ar', decision)).toBe('تقرّر في 10 فبراير 2027. لم يُسجَّل ما آل إليه بعد. مراجعته في 10 مارس 2027.');
  });
});

describe('a review of a milestone not done by its date', () => {
  const input = { last: 'the project’s start', milestone: 'Solution design accepted', on: '2027-03-07' };
  it('says it was due then and is not done, never that anything passed since', () => {
    expect(reviewPassedSentence('en', { ...input, stillOpen: true })).toBe('Since the project’s start, Solution design accepted was due on 7 March 2027 and is not done.');
    expect(plain(reviewPassedSentence('ar', { ...input, last: 'بدء المشروع', stillOpen: true }))).toBe('منذ بدء المشروع، كان استحقاق «Solution design accepted» في 7 مارس 2027، ولم يُنجز بعد.');
  });
  it('says it was not done by then once it has been done, or when the project is no longer seen', () => {
    expect(reviewPassedSentence('en', { ...input, stillOpen: false })).toBe('Since the project’s start, Solution design accepted was due on 7 March 2027 and was not done by then.');
    expect(plain(reviewPassedSentence('ar', { ...input, last: 'بدء المشروع', stillOpen: false }))).toBe('منذ بدء المشروع، كان استحقاق «Solution design accepted» في 7 مارس 2027، ولم يُنجز في موعده.');
  });
});
