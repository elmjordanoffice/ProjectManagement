import { describe, expect, it } from 'vitest';
import { FSI, PDI } from './format';
import { acceptedOn, contractDateText, deliveredText, deliveredToYouText, doneText, dueDayText, expectedText, finishBasis, finishedInFull, finishLine, itWaitsForText, noDateText, unlinkedAllWords, unlinkedDates, unlinkedItsWords, unlinkedLine, unlinkedOfThem, type FinishForWords } from './finishWords';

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
    expect(finishLine('en', DEMO)).toBe('26 September 2027 if the rest goes to plan, or 8 December 2027 at the pace so far');
    expect(finishLine('ar', DEMO)).toBe('26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة، أو 8 ديسمبر 2027 بالوتيرة الحالية');
    expect(plain(finishLine('en', DEMO, 'short'))).toBe('26 Sep if the rest goes to plan, or 8 Dec at the pace so far');
  });

  it('says one date when the two are the same day', () => {
    const one: FinishForWords = { ...DEMO, restToPlan: { on: '2027-08-22', days: -9 }, atPace: { on: '2027-08-22', days: -9 }, oneDate: true };
    expect(finishLine('en', one)).toBe('22 August 2027 if the rest goes to plan');
  });

  it('says the actual day of a finished project, and nothing expected', () => {
    expect(finishLine('en', LAB)).toBe('Finished on 28 October 2026, 28 days after its contract date');
    expect(plain(finishLine('ar', LAB))).toBe('انتهى في 28 أكتوبر 2026، بعد موعد العقد بـ28 يومًا');
    // In full, the client's acceptance is said beside it, on its own later day; on one line, the day it was done alone.
    const accepted: FinishForWords = { ...LAB, finished: { on: '2026-10-28', days: 28, accepted: '2026-11-03' } };
    expect(finishedInFull('en', LAB.finished!, LAB.contract?.date)).toBe('Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.');
    // In a line of its own it says who accepted it.
    expect(acceptedOn('en', accepted.finished!.accepted!)).toBe('The client accepted it on 3 November 2026.');
    expect(plain(acceptedOn('ar', accepted.finished!.accepted!))).toBe('قبله العميل في 3 نوفمبر 2026.');
    expect(finishedInFull('en', accepted.finished!, LAB.contract?.date)).toBe('Finished on 28 October 2026, 28 days after its contract date, 30 September 2026. Accepted on 3 November 2026.');
    expect(plain(finishedInFull('ar', accepted.finished!, LAB.contract?.date))).toBe('انتهى في 28 أكتوبر 2026، بعد موعد العقد 30 سبتمبر 2026 بـ28 يومًا. وقُبل في 3 نوفمبر 2026.');
    expect(finishLine('en', accepted)).toBe(finishLine('en', LAB));
    expect(finishLine('en', { ...LAB, finished: { on: '2026-09-29', days: -1 } })).toBe('Finished on 29 September 2026, 1 day before its contract date');
    expect(finishLine('en', { ...LAB, finished: { on: '2026-09-30', days: 0 } })).toBe('Finished on 30 September 2026, its contract date');
    expect(finishLine('en', { ...LAB, contract: null, finished: { on: '2026-09-30', days: null } })).toBe('Finished on 30 September 2026');
    // Done, with no day recorded: no day is made up.
    expect([finishLine('en', { ...LAB, finished: { on: null, days: null } }), finishLine('ar', { ...LAB, finished: { on: null, days: null } })]).toEqual(['Done', 'أُنجز']);
  });

  it('says a delivery that waits in place of the dates it was expected (E168)', () => {
    const waits: FinishForWords = { ...DEMO, delivered: { on: '2027-09-05', daysAfter: 5, to: 'client' } };
    expect(finishLine('en', waits, 'medium')).toBe('Delivered on 5 Sep 2027, 5 days after its date, waiting for the client');
  });

  it('gives the reason where there is too little to go on', () => {
    const early: FinishForWords = { ...DEMO, restToPlan: { on: '2027-08-22', days: -9 }, atPace: null, noDate: 'too_early' };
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
    expect(contractDateText('en', two)).toBe('due 15 or 22 June 2027; the contract gives two dates');
    expect(contractDateText('ar', two)).toBe('الاستحقاق 15 أو 22 يونيو 2027؛ وفي العقد موعدان');
    // Inside a sentence with its own words, the two days alone; the earlier first, whichever the plan keeps first.
    expect(dueDayText('en', '2027-06-15', null, 'medium')).toBe('15 Jun 2027');
    expect(dueDayText('en', '2027-06-22', '2027-06-15', 'medium')).toBe('15 or 22 Jun 2027');
    expect(dueDayText('ar', '2027-06-15', '2027-06-22')).toBe('15 أو 22 يونيو 2027');
    expect(dueDayText('en', '2027-12-28', '2028-01-04')).toBe('28 December 2027 or 4 January 2028');
    expect(plain(contractDateText('en', two, { length: 'short' }))).toBe('due 15 or 22 Jun; the contract gives two dates');
    expect(contractDateText('en', { due: '2027-03-07', other: null }, { length: 'short' })).toBe('due 7\u00A0Mar');
    expect(contractDateText('en', { due: '2027-03-07', other: null }, { start: true })).toBe('Due 7 March 2027');
    expect(contractDateText('ar', { due: '2027-03-07', other: null }, { start: true })).toBe('الاستحقاق 7 مارس 2027');
    // The earlier date first, whichever the plan holds as its deadline, and each year said when they differ.
    expect(contractDateText('en', { due: '2028-01-05', other: { date: '2027-12-29' } })).toBe('due 29 December 2027 or 5 January 2028; the contract gives two dates');
  });

  it('names where the contract gives each date, for the person who settles it', () => {
    const two = { due: '2027-06-15', source: 'Clause 4.3', other: { date: '2027-06-22', source: 'Annex B, M4' } };
    expect(contractDateText('en', two, { sources: true })).toBe('due 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4); the contract gives two dates');
    expect(plain(contractDateText('ar', two, { sources: true }))).toBe('الاستحقاق 15 يونيو 2027 (البند 4.3) أو 22 يونيو 2027 (الملحق ب، M4)؛ وفي العقد موعدان');
    expect(contractDateText('en', { due: '2027-04-30', source: 'Annex B, M3', other: null }, { sources: true })).toBe('due 30 April 2027 (Annex B, M3)');
  });

  it('says the day it was done, or "Done" when no day is recorded', () => {
    expect([doneText('en', '2027-02-04'), doneText('en', null), plain(doneText('en', '2027-02-04', 'short'))]).toEqual(['Done 4 February 2027', 'Done', 'Done 4 Feb']);
    expect([doneText('ar', '2027-02-04'), doneText('ar', null)]).toEqual(['أُنجز في 4 فبراير 2027', 'أُنجز']);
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

describe('the milestones of the contract that no work leads to', () => {
  it('one is said by its name, several by how many they are', () => {
    expect(plain(unlinkedLine('en', ['Design accepted']))).toBe('No work leads to Design accepted yet');
    expect(plain(unlinkedLine('ar', ['اعتماد التصميم']))).toBe('لا عمل يوصل إلى اعتماد التصميم بعد');
    expect(unlinkedLine('en', ['A', 'B', 'C'])).toBe('3 contract milestones have no work before them yet');
    const several = (n: number) => plain(unlinkedLine('ar', Array(n).fill('أ')));
    expect([several(2), several(3), several(11)]).toEqual(['مَعلَمان في العقد لا عمل قبلهما بعد', '3 معالم في العقد لا عمل قبلها بعد', '11 مَعلَمًا في العقد لا عمل قبلها بعد']);
  });

  it('beside its name, one says what it lacks and what can be done about it', () => {
    expect(unlinkedItsWords('en')).toEqual({ title: 'No work leads to it yet', act: 'Choose what it waits for' });
    expect(plain(itWaitsForText('en', 'Test the forms'))).toBe('Make it wait for: Test the forms');
    expect(plain(itWaitsForText('ar', 'اختبار النماذج'))).toBe('جعله ينتظر: اختبار النماذج');
    expect(unlinkedAllWords('en').act).toBe('Choose what they wait for');
    // A page leaves out the year that today has, and a report, which is kept, never does.
    const asked = { contract: { date: '2027-06-15', other: '2027-06-22' }, unlinked: { workEnds: '2028-01-31' } };
    expect(unlinkedDates('en', asked, '2027-03-10')).toBe('The contract asks for 15 or 22 June. The work ends on 31 January 2028 if the rest goes to plan.');
    expect(unlinkedDates('en', asked)).toBe('The contract asks for 15 or 22 June 2027. The work ends on 31 January 2028 if the rest goes to plan.');
    expect(plain(unlinkedDates('ar', { contract: { date: '2027-06-28', other: '2027-07-05' } }, '2027-03-10'))).toBe('موعده في العقد 28 يونيو أو 5 يوليو.');
    // As one thing on Today: go-live alone has words of its own, and is counted with the others where there are some.
    const [goLive, design] = [{ name: 'Service in use', goLive: true }, { name: 'Design accepted', goLive: false }];
    const saidOf = (...them: { name: string; goLive: boolean }[]) => [unlinkedOfThem('en', them)].flatMap(({ title, act }) => [plain(title), act]);
    expect(saidOf(goLive)).toEqual(['No work leads to go-live yet', 'Choose what go-live waits for']);
    expect(saidOf(design)).toEqual(['No work leads to Design accepted yet', 'Choose what it waits for']);
    expect(saidOf(design, goLive)).toEqual(['2 contract milestones have no work before them yet', 'Choose what they wait for']);
  });
});
