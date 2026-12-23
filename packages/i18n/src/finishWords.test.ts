import { describe, expect, it } from 'vitest';
import { FSI, PDI } from './format';
import { contractDateText, deliveredText, deliveredToYouText, doneText, dueDayText, expectedText, finishBasis, finishDateLabel, finishLine, finishSentence, missedCountText, noDateText, type FinishForWords } from './finishWords';

const plain = (s: string | null) => s?.replaceAll(FSI, '').replaceAll(PDI, '').replaceAll('\u00A0', ' ') ?? null;

const DEMO: FinishForWords = {
  key: { name: 'Go-live' },
  contract: { date: '2027-08-31', source: 'Clause 4.4' },
  finished: null,
  restToPlan: { on: '2027-09-26', days: 26 },
  atPace: { on: '2027-12-08', days: 99 },
  oneDate: false,
  noDate: null,
};
const LAB: FinishForWords = { ...DEMO, contract: { date: '2026-09-30', source: 'Clause 4.3' }, finished: { on: '2026-10-28', days: 28 }, restToPlan: null, atPace: null };

describe('when a project finishes, in one set of words', () => {
  it('says each date with what it rests on, in calendar days from the contract date', () => {
    expect(finishSentence('en', DEMO)).toBe(
      'If the rest goes to plan, Go-live is on 26 September 2027, 26 days after its contract date, 31 August 2027. At the pace so far, it is on 8 December 2027, 99 days after it.',
    );
    expect(plain(finishSentence('ar', DEMO))).toBe(
      '«Go-live» في 26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة، بعد موعد العقد 31 أغسطس 2027 بـ26 يومًا. وبالوتيرة الحالية في 8 ديسمبر 2027، بعده بـ99 يومًا.',
    );
    expect(finishLine('en', DEMO)).toBe('26 September 2027 if the rest goes to plan, or 8 December 2027 at the pace so far');
    expect(finishLine('ar', DEMO)).toBe('26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة، أو 8 ديسمبر 2027 بالوتيرة الحالية');
    expect(plain(finishLine('en', DEMO, 'short'))).toBe('26 Sep if the rest goes to plan, or 8 Dec at the pace so far');
  });

  it('says one date when the two are the same day', () => {
    const one: FinishForWords = { ...DEMO, restToPlan: { on: '2027-08-22', days: -9 }, atPace: { on: '2027-08-22', days: -9 }, oneDate: true };
    expect(finishSentence('en', one)).toBe('If the rest goes to plan, Go-live is on 22 August 2027, 9 days before its contract date, 31 August 2027.');
    expect(finishLine('en', one)).toBe('22 August 2027 if the rest goes to plan');
    expect(finishSentence('en', { ...one, restToPlan: { on: '2027-08-31', days: 0 } })).toBe('If the rest goes to plan, Go-live is on 31 August 2027, its contract date.');
    expect(finishSentence('en', { ...one, key: null, contract: null, restToPlan: { on: '2027-08-22', days: null } })).toBe('If the rest goes to plan, the finish is on 22 August 2027.');
  });

  it('says the actual day of a finished project, and nothing expected', () => {
    expect(finishSentence('en', LAB)).toBe('Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.');
    expect(finishLine('en', LAB)).toBe('Finished on 28 October 2026, 28 days after its contract date');
    expect(plain(finishLine('ar', LAB))).toBe('انتهى في 28 أكتوبر 2026، بعد موعد العقد بـ28 يومًا');
    // In full, the client's acceptance is said beside it, on its own later day; on one line, the day it was done alone.
    const accepted: FinishForWords = { ...LAB, finished: { on: '2026-10-28', days: 28, accepted: '2026-11-03' } };
    expect(finishSentence('en', accepted)).toBe('Finished on 28 October 2026, 28 days after its contract date, 30 September 2026. Accepted on 3 November 2026.');
    expect(plain(finishSentence('ar', accepted))).toBe('انتهى في 28 أكتوبر 2026، بعد موعد العقد 30 سبتمبر 2026 بـ28 يومًا. وقُبل في 3 نوفمبر 2026.');
    expect(finishLine('en', accepted)).toBe(finishLine('en', LAB));
    expect(finishLine('en', { ...LAB, finished: { on: '2026-09-29', days: -1 } })).toBe('Finished on 29 September 2026, 1 day before its contract date');
    expect(finishLine('en', { ...LAB, finished: { on: '2026-09-30', days: 0 } })).toBe('Finished on 30 September 2026, its contract date');
    expect(finishLine('en', { ...LAB, contract: null, finished: { on: '2026-09-30', days: null } })).toBe('Finished on 30 September 2026');
    // Done, with no day recorded: no day is made up.
    expect([finishLine('en', { ...LAB, finished: { on: null, days: null } }), finishLine('ar', { ...LAB, finished: { on: null, days: null } })]).toEqual(['Done', 'أُنجز']);
  });

  it('says a delivery that waits in place of the dates it was expected (E168)', () => {
    const waits: FinishForWords = { ...DEMO, delivered: { on: '2027-09-05', daysAfter: 5, to: 'client' } };
    expect(finishSentence('en', waits)).toBe('Delivered on 5 September 2027, 5 days after its date, waiting for the client.');
    expect(finishLine('en', waits, 'medium')).toBe('Delivered on 5 Sep 2027, 5 days after its date, waiting for the client');
    expect(finishSentence('ar', waits)).toBe('سُلِّم في 5 سبتمبر 2027، بعد موعده بـ5 أيام، وهو بانتظار العميل.');
  });

  it('gives the reason where there is too little to go on', () => {
    const early: FinishForWords = { ...DEMO, restToPlan: { on: '2027-08-22', days: -9 }, atPace: null, noDate: 'too_early' };
    expect(finishSentence('en', early)).toBe('If the rest goes to plan, Go-live is on 22 August 2027, 9 days before its contract date, 31 August 2027. It is too early to say when at the pace so far.');
    expect(finishLine('en', early)).toBe('22 August 2027 if the rest goes to plan');
    const held: FinishForWords = { ...DEMO, restToPlan: null, atPace: null, noDate: 'held_before_today' };
    expect(finishLine('en', held)).toBe('The Schedule holds it to a day that has passed, so no date can be given.');
    for (const reason of ['no_baseline', 'too_early', 'too_slow', 'no_schedule', 'held_before_today'] as const) {
      expect(noDateText('en', reason)).not.toMatch(/\d{4}/);
      expect(noDateText('ar', reason)).toMatch(/[\u0600-\u06FF]/);
    }
  });

  it('has one label for each date', () => {
    expect((['contract', 'restToPlan', 'atPace', 'finished'] as const).map((b) => finishBasis('en', b))).toEqual(['Contract date', 'If the rest goes to plan', 'At the pace so far', 'Finished']);
    expect(finishDateLabel('en', 'atPace', '2027-12-08')).toBe('At the pace so far: 8 December 2027');
    expect(plain(finishDateLabel('ar', 'restToPlan', '2027-09-26', 'short'))).toBe('إذا سار باقي العمل وفق الخطة: 26 سبتمبر');
  });
});

describe('a milestone’s dates', () => {
  it('says when it is expected with its basis, or nothing', () => {
    expect(expectedText('en', { restToPlan: '2027-07-06', atPace: null })).toBe('6 July 2027 if the rest goes to plan');
    expect(plain(expectedText('en', { restToPlan: null, atPace: '2027-07-15' }, 'short'))).toBe('15 Jul at the pace so far');
    expect(expectedText('en', { restToPlan: null, atPace: null })).toBeNull();
  });

  it('says a contract date once it is settled, and both while the contract gives two', () => {
    expect(contractDateText('en', { due: '2027-06-15', other: null })).toBe('due 15 June 2027');
    const two = { due: '2027-06-15', other: { date: '2027-06-22' } };
    expect(contractDateText('en', two)).toBe('due 15 June or 22 June 2027; the contract gives two dates');
    expect(contractDateText('ar', two)).toBe('الاستحقاق 15 يونيو أو 22 يونيو 2027؛ وفي العقد موعدان');
    // Inside a sentence with its own words, the two days alone; the earlier first, whichever the plan keeps first.
    expect(dueDayText('en', '2027-06-15', null, 'medium')).toBe('15 Jun 2027');
    expect(dueDayText('en', '2027-06-22', '2027-06-15', 'medium')).toBe('15\u00A0Jun or 22 Jun 2027');
    expect(dueDayText('ar', '2027-06-15', '2027-06-22')).toBe('15 يونيو أو 22 يونيو 2027');
    expect(dueDayText('en', '2027-12-28', '2028-01-04')).toBe('28 December 2027 or 4 January 2028');
    expect(plain(contractDateText('en', two, { length: 'short' }))).toBe('due 15 Jun or 22 Jun; the contract gives two dates');
    expect(contractDateText('en', { due: '2027-03-07', other: null }, { length: 'short' })).toBe('due 7\u00A0Mar');
    expect(contractDateText('en', { due: '2027-03-07', other: null }, { start: true })).toBe('Due 7 March 2027');
    expect(contractDateText('ar', { due: '2027-03-07', other: null }, { start: true })).toBe('الاستحقاق 7 مارس 2027');
    // The earlier date first, whichever the plan holds as its deadline, and each year said when they differ.
    expect(contractDateText('en', { due: '2028-01-05', other: { date: '2027-12-29' } })).toBe('due 29 December 2027 or 5 January 2028; the contract gives two dates');
  });

  it('names where the contract gives each date, for the person who settles it', () => {
    const two = { due: '2027-06-15', source: 'Clause 4.3', other: { date: '2027-06-22', source: 'Annex B, M4' } };
    expect(contractDateText('en', two, { sources: true })).toBe('due 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4); the contract gives two dates');
    expect(plain(contractDateText('ar', two, { sources: true }))).toBe('الاستحقاق 15 يونيو 2027 (البند 4.3) أو 22 يونيو 2027 (Annex B, M4)؛ وفي العقد موعدان');
    expect(contractDateText('en', { due: '2027-04-30', source: 'Annex B, M3', other: null }, { sources: true })).toBe('due 30 April 2027 (Annex B, M3)');
  });

  it('says the day it was done, or "Done" when no day is recorded', () => {
    expect([doneText('en', '2027-02-04'), doneText('en', null), plain(doneText('en', '2027-02-04', 'short'))]).toEqual(['Done 4 February 2027', 'Done', 'Done 4 Feb']);
    expect([doneText('ar', '2027-02-04'), doneText('ar', null)]).toEqual(['أُنجز في 4 فبراير 2027', 'أُنجز']);
  });

  it('counts the dates already missed and those expected to be, in words that tell them apart', () => {
    expect([missedCountText('en', 'missed', 1), missedCountText('en', 'expected', 3)]).toEqual(['1 contract date already missed', '3 contract dates expected to be missed']);
    expect([missedCountText('en', 'metLate', 1), missedCountText('en', 'metLate', 2)]).toEqual(['1 contract date met late', '2 contract dates met late']);
    expect([missedCountText('ar', 'metLate', 1), missedCountText('ar', 'metLate', 2)]).toEqual(['موعد واحد في العقد أُنجز عمله بعد فواته', 'موعدان في العقد أُنجز عملهما بعد فواتهما']);
    expect([missedCountText('ar', 'missed', 1), missedCountText('ar', 'missed', 2), missedCountText('ar', 'expected', 3)]).toEqual(['فات موعد واحد في العقد', 'فات موعدان في العقد', 'يُتوقَّع أن تفوت 3 مواعيد في العقد']);
  });
});

describe('a milestone delivered and waiting for its party (E168)', () => {
  const on = '2027-03-10';
  it('says the day it was delivered, how late that was, and whom it waits for', () => {
    expect(deliveredText('en', { on, daysAfter: 0, to: 'client' })).toBe('Delivered on 10 March 2027, waiting for the client');
    expect(deliveredText('en', { on: '2027-03-20', daysAfter: 5, to: 'client' })).toBe('Delivered on 20 March 2027, 5 days after its date, waiting for the client');
    expect(deliveredText('en', { on, daysAfter: 1, to: 'party' }, { party: 'Najd Cloud Services', length: 'medium' })).toBe('Delivered on 10 Mar 2027, 1 day after its date, waiting for Najd Cloud Services');
    expect(deliveredText('ar', { on, daysAfter: 0, to: 'client' })).toBe('سُلِّم في 10 مارس 2027، وهو بانتظار العميل');
    expect(deliveredText('ar', { on, daysAfter: 2, to: 'party' }, { party: 'الاعتماد' })).toBe('سُلِّم في 10 مارس 2027، بعد موعده بيومين، وهو بانتظار الاعتماد');
    expect([1, 2, 5, 12, 100].map((n) => deliveredText('ar', { on, daysAfter: n, to: null }))).toEqual([
      'سُلِّم في 10 مارس 2027، بعد موعده بيوم واحد، ولم يُسجَّل منجزًا بعد',
      'سُلِّم في 10 مارس 2027، بعد موعده بيومين، ولم يُسجَّل منجزًا بعد',
      'سُلِّم في 10 مارس 2027، بعد موعده بـ5 أيام، ولم يُسجَّل منجزًا بعد',
      'سُلِّم في 10 مارس 2027، بعد موعده بـ12 يومًا، ولم يُسجَّل منجزًا بعد',
      'سُلِّم في 10 مارس 2027، بعد موعده بـ100 يوم، ولم يُسجَّل منجزًا بعد',
    ]);
  });

  it('says that it only waits to be marked done when it is owed to nobody, and no more than is known where the party is not', () => {
    expect(deliveredText('en', { on, daysAfter: null, to: null })).toBe('Delivered on 10 March 2027, not marked done yet');
    expect([deliveredText('en', { on, daysAfter: null }), deliveredText('en', { on, daysAfter: null, to: 'party' })]).toEqual(Array(2).fill('Delivered on 10 March 2027, waiting to be accepted'));
  });

  it('tells the client’s own representative by when their answer is due, and nothing of a delivery they were not asked about', () => {
    const d = { on, daysAfter: 0, answerBy: '2027-03-24' };
    expect(deliveredToYouText('en', d, '2027-03-12')).toBe('Delivered on 10 March 2027. Your answer is due by 24 March.');
    expect(deliveredToYouText('en', d, '2027-03-24')).toBe('Delivered on 10 March 2027. Your answer is due by 24 March.');
    expect(deliveredToYouText('en', { ...d, daysAfter: 3 }, '2027-03-25')).toBe('Delivered on 10 March 2027, 3 days after its date. Your answer was due by 24 March.');
    expect(deliveredToYouText('en', { ...d, on: '2027-12-28', answerBy: '2028-01-11' }, '2027-12-28')).toBe('Delivered on 28 December 2027. Your answer is due by 11 January 2028.');
    expect(deliveredToYouText('en', { ...d, answerBy: null }, on)).toBe('Delivered on 10 March 2027. It waits for your answer.');
    expect(deliveredToYouText('ar', d, on)).toBe('سُلِّم في 10 مارس 2027. وموعد ردّك أقصاه 24 مارس.');
    expect(deliveredToYouText('en', { on: null, daysAfter: null, answerBy: null }, on)).toBeNull();
  });
});
