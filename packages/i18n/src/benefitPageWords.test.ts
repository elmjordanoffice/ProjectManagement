import { describe, expect, it } from 'vitest';
import {
  benefitAmount,
  benefitBefore,
  benefitFigure,
  benefitGoal,
  benefitHead,
  benefitHeadline,
  benefitsHead,
  benefitName,
  benefitNothing,
  benefitOften,
  benefitPlaceName,
  benefitPlaceNote,
  benefitsHeadline,
  benefitSoFar,
  benefitStands,
  benefitStarts,
  benefitValuesSaid,
  benefitWhen,
  unitAlone,
  type BenefitPlace,
} from './benefitPageWords';

const en = { locale: 'en' as const, today: '2027-03-10' };
const ar = { locale: 'ar' as const, today: '2027-03-10' };
const calls = { unit: 'calls a month', better: 'down' as const, decimals: 0 as const, targetValue: 1500, every: 'month' as const };
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replace(/[\u2066-\u2069]/g, '');

describe('what a figure counts', () => {
  it('leaves out the period that stands beside it', () => {
    expect(['calls a month', 'results printed per month', 'orders/month', 'calls, monthly', 'مكالمة شهريًا', 'مكالمة كل شهر'].map((unit) => unitAlone(unit, 'month'))).toEqual(['calls', 'results printed', 'orders', 'calls', 'مكالمة', 'مكالمة']);
    expect(unitAlone('visits a quarter', 'quarter')).toBe('visits');
  });

  it('keeps a period that isn’t the one it is measured by, and a unit that is nothing else', () => {
    expect(unitAlone('calls a month', 'quarter')).toBe('calls a month');
    expect(unitAlone('calls a month', 'recorded')).toBe('calls a month');
    expect(unitAlone('monthly', 'month')).toBe('monthly');
    expect(unitAlone('days', 'month')).toBe('days');
    expect(unitAlone(undefined, 'month')).toBe('');
  });

  it('says a value with its period, its year only when it isn’t this one', () => {
    expect(benefitFigure(en, { for: '2027-02-28', value: '2350' }, calls)).toEqual({ figure: '2,350', rest: 'calls in February', said: '2,350 calls in February' });
    expect(benefitFigure(en, { for: '2026-12-31', value: '45' }, { unit: '%', every: 'quarter' })).toEqual({ figure: '45%', rest: 'in Q4 2026', said: '45% in Q4 2026' });
    expect(plain(benefitFigure(en, { for: '2026-11-12', value: '1.8' }, { unit: 'days', decimals: 1, every: 'recorded' }).said)).toBe('1.8 days on 12 November 2026');
    expect(benefitWhen(en, 'month', '2026-09-30')).toBe('September 2026');
    expect(benefitAmount('en', 1500, calls)).toBe('1,500 calls');
  });

  it('keeps an English unit apart on an Arabic page', () => {
    expect(benefitFigure(ar, { for: '2027-02-28', value: '2350' }, calls).rest).toBe('\u2068calls\u2069 في فبراير');
    expect(benefitFigure(ar, { for: '2027-02-28', value: '2350' }, { ...calls, unit: 'مكالمة شهريًا' }).rest).toBe('مكالمة في فبراير');
  });

  it('says before what a value stood, in Arabic', () => {
    expect(benefitBefore('en', '4200', calls, { kind: 'go_live' })).toBe('4,200 before');
    expect(benefitBefore('ar', '4200', calls, { kind: 'go_live' })).toBe('4,200 قبل التشغيل');
    expect(benefitBefore('ar', '4200', calls, { kind: 'date', date: '2027-02-01' })).toBe('4,200 قبل بدء القياس');
  });
});

describe('a target and its day', () => {
  const goal = (over: Partial<Parameters<typeof benefitGoal>[1]>) => {
    const { when, ...rest } = benefitGoal(en, { target: 1500, targetDate: '2027-04-30', metOn: null, closed: false, ...over }, calls);
    return { ...rest, when: when && plain(when) };
  };
  it('is due, reached, or came without it', () => {
    expect(goal({})).toEqual({ figure: '1,500', when: 'by 30 April', late: false });
    expect(goal({ metOn: '2026-12-31' })).toEqual({ figure: '1,500', when: 'reached 31 December 2026', late: false });
    expect(goal({ targetDate: '2027-02-28' })).toEqual({ figure: '1,500', when: 'was due 28 February', late: true });
    expect(goal({ targetDate: '2027-02-28', closed: true }).late).toBe(false);
  });
  it('says how often instead, where it has no day', () => {
    expect(goal({ targetDate: null }).when).toBe('a month');
    expect(benefitGoal(en, { target: 2, targetDate: null, metOn: null, closed: false }, { unit: 'days', every: 'month' }).when).toBeNull();
  });
});

describe('the large things', () => {
  const lines = (said: { lines: readonly string[] }) => plain(said.lines.join(' / '));
  const none = { noTarget: 0, notByLive: 0 };

  it('says first the benefits that ask for a look', () => {
    expect(lines(benefitsHeadline(en, { realised: 1, short: 1, too_early: 1 }, none))).toBe('One benefit is short / of its target');
    expect(lines(benefitsHeadline(en, { short: 1, missed: 2 }, none))).toBe('2 benefits missed / their target dates');
    expect(lines(benefitsHeadline(en, { short: 1, awaited: 1 }, none))).toBe('One benefit waits / for its value');
    expect(lines(benefitsHeadline(ar, { awaited: 2 }, none))).toBe('منفعتان / بانتظار قيمتيهما');
    expect(lines(benefitsHeadline(en, { realised: 1, not_realised: 1 }, none))).toBe('One benefit / not met');
    expect(lines(benefitsHeadline(en, { realised: 1, met: 1, too_early: 4 }, none))).toBe('2 benefits / met, none short');
    expect(lines(benefitsHeadline(en, { too_early: 2 }, none))).toBe('Too early to say what / the benefits show');
    expect(lines(benefitsHeadline(en, { no_value: 2, not_started: 1 }, none))).toBe('No benefit has / a value yet');
    expect(lines(benefitsHeadline(en, { stopped: 1 }, none))).toBe('No benefit is / still measured');
    expect(lines(benefitsHeadline(en, {}, none))).toBe('No benefits yet');
  });

  it('never calls a benefit short of a target it doesn’t have', () => {
    expect(lines(benefitsHeadline(en, { short: 1 }, { noTarget: 1, notByLive: 0 }))).toBe('Too early to say what / the benefits show');
  });

  it('says go-live only where all of them wait for it', () => {
    expect(lines(benefitsHeadline(en, { not_started: 3 }, none))).toBe('Benefits are measured / after go-live');
    expect(lines(benefitsHeadline(en, { not_started: 3 }, { noTarget: 0, notByLive: 1 }))).toBe('No benefit is / measured yet');
  });

  it('gives the day go-live is due before it, in the page’s head, and calls it planned only where it is the plan’s', () => {
    const [due, planned] = [{ on: '2027-08-31', from: 'contract' }, { on: '2027-09-26', from: 'plan' }] as const;
    expect(plain(benefitsHead(en, { not_started: 3 }, none, due))).toBe('Benefits are measured after go-live, due 31 August');
    expect(plain(benefitsHead(en, { not_started: 3 }, none, planned))).toBe('Benefits are measured after go-live, planned for 26 September');
    expect(plain(benefitsHead(ar, { not_started: 3 }, none, due))).toBe('تُقاس المنافع بعد التشغيل، وموعده في العقد 31 أغسطس');
    expect(plain(benefitsHead(ar, { not_started: 3 }, none, planned))).toBe('تُقاس المنافع بعد التشغيل المخطط له في 26 سبتمبر');
    // Without the day, and where one waits for something else or is measured already, it is what it was.
    expect(plain(benefitsHead(en, { not_started: 3 }, none, null))).toBe('Benefits are measured after go-live');
    expect(plain(benefitsHead(en, { not_started: 3 }, { ...none, notByLive: 1 }, due))).toBe('No benefit is measured yet');
    expect(plain(benefitsHead(en, { not_started: 1, short: 1 }, none, due))).toBe('One benefit is short of its target');
    expect(plain(benefitHead(en, { is: 'live', by: due }, calls))).toBe('Measured after go-live, due 31 August');
    expect(plain(benefitHead(en, { is: 'live', by: planned }, calls))).toBe('Measured after go-live, planned for 26 September');
    expect(plain(benefitHead(ar, { is: 'live', by: due }, calls))).toBe('تُقاس بعد التشغيل، وموعده في العقد 31 أغسطس');
    expect(plain(benefitHead(ar, { is: 'live', by: planned }, calls))).toBe('تُقاس بعد التشغيل المخطط له في 26 سبتمبر');
    expect(plain(benefitHead(ar, { is: 'live', by: null }, calls))).toBe('تُقاس بعد التشغيل');
  });

  it('gives that day as the contract does where it is a day off, with the working day before it', () => {
    const due = { on: '2027-05-13', from: 'contract', off: { on: '2027-05-15', by: '2027-05-13', holiday: false } } as const;
    expect(plain(benefitsHead(en, { not_started: 3 }, none, due))).toBe('Benefits are measured after go-live, due 15 May (a Saturday, so by 13 May)');
    expect(plain(benefitHead(ar, { is: 'live', by: due }, calls))).toBe('تُقاس بعد التشغيل، وموعده في العقد 15 مايو (يوم السبت، أي بحلول 13 مايو)');
  });

  it('says one benefit’s own standing', () => {
    expect(lines(benefitHeadline(en, { is: 'short', still: 850, by: '2027-04-30' }, calls))).toBe('850 to go / by 30 April');
    expect(lines(benefitHeadline(en, { is: 'short', still: 850, by: null }, calls))).toBe('850 to go');
    expect(lines(benefitHeadline(en, { is: 'missed', still: 0.4, by: '2027-01-31' }, { unit: 'days', decimals: 1, every: 'month' }))).toBe('0.4 short / on 31 January');
    expect(lines(benefitHeadline(en, { is: 'awaited', still: 850, for: '2027-02-28' }, calls))).toBe('850 short / in February');
    expect(lines(benefitHeadline(ar, { is: 'awaited', still: 850, for: '2027-02-28' }, calls))).toBe('ينقصها 850 / في فبراير');
    expect(lines(benefitHeadline(en, { is: 'awaited', still: 850, for: '2027-02-12' }, { ...calls, every: 'recorded' }))).toBe('850 short / on 12 February');
    expect(lines(benefitHeadline(en, { is: 'notRealised', still: null }, calls))).toBe('Not met');
    expect(benefitHeadline(ar, { is: 'short', still: 12.5, by: '2027-04-30' }, { unit: '%', decimals: 1, every: 'month' }).lines[0]).toBe('المتبقي \u206812.5%\u2069');
  });

  it('counts the values that a judgement still needs', () => {
    expect(benefitStands('en', { state: 'too_early', values: 1, needed: 3, ready: true, aimed: true })).toBe('Too early to say, 1 value of 3');
    expect(benefitStands('ar', { state: 'too_early', values: 2, needed: 3, ready: true, aimed: true })).toBe('من المبكر الحكم، قيمتان من ثلاث');
    expect(benefitStands('en', { state: 'not_started', values: 0, needed: 3, ready: false, aimed: true })).toBe('How it is measured isn’t set yet');
    expect(benefitStands('en', { state: 'not_started', values: 0, needed: 3, ready: false, begun: true, aimed: true })).toBe('How often it is measured isn’t set yet');
    expect(benefitStands('en', { state: 'short', values: 4, needed: 3, ready: true, aimed: false })).toBe('It has no target to reach');
  });
});

describe('the drawing’s names', () => {
  const at = (kind: BenefitPlace['kind'], on: string, over: Partial<BenefitPlace> = {}): BenefitPlace => ({ kind, for: on, ...over });
  const year = [at('before', '2026-09-30'), at('empty', '2026-10-31'), at('value', '2026-11-30'), at('value', '2027-01-31'), at('next', '2027-03-31', { from: '2027-04-01' })];

  it('names a month alone while no name would come twice', () => {
    expect(year.map((_, i) => benefitPlaceName(en, year, i, 'month'))).toEqual(['Sep, before', 'Oct', 'Nov', 'Jan', 'Mar']);
    expect(benefitPlaceName(en, year, 0, 'month', true)).toBe('Sep\nbefore');
    expect(benefitPlaceName(ar, year, 0, 'month')).toBe('سبتمبر، قبل');
  });

  it('gives the first name and each new year’s first its year, once a name would come twice', () => {
    const long = [...year.slice(0, 4), at('gap', '2027-02-28', { count: 8 }), at('target', '2027-10-31')];
    expect(long.map((_, i) => benefitPlaceName(en, long, i, 'month'))).toEqual(['Sep 2026, before', 'Oct', 'Nov', 'Jan 2027', '', 'Oct']);
  });

  it('says what stands where there is no bar', () => {
    expect(year.map((place) => plain(benefitPlaceNote(en, place, 'month') ?? '–'))).toEqual(['–', '–', '–', '–', 'record from 1 April']);
    expect(benefitPlaceNote(en, at('due', '2027-02-28'), 'month')).toBe('no value');
    expect(plain(benefitPlaceNote(ar, at('gap', '2027-02-28', { count: 8 }), 'month')!)).toBe('8 أشهر');
  });

  it('says the whole drawing in one line', () => {
    const places = [{ ...at('before', '2026-09-30'), value: '4200' }, at('empty', '2026-10-31'), { ...at('value', '2027-02-28'), value: '2350' }];
    expect(plain(benefitValuesSaid(en, places, { target: 1500, targetDate: '2027-04-30' }, calls))).toBe('September 2026, before: 4,200 calls; February: 2,350 calls; Target 1,500 calls by 30 April');
  });

  it('names what is set while how often is asked for, and when measuring starts', () => {
    const set = { unit: '% of bookings', better: 'up', targetValue: 60, decimals: 0, measureFrom: { milestone: 'm6' } };
    expect(benefitSoFar('en', set)).toBe('Set so far: what is counted, which way is better, when measuring starts and the target.');
    expect(benefitSoFar('ar', { unit: set.unit, targetValue: 60 })).toBe('حُدّد حتى الآن: ما يُحسب والمستهدف.');
    expect(benefitSoFar('en', { decimals: 0 } as never)).toBeNull();
    expect(benefitStarts(en, { kind: 'go_live' })).toBe('When go-live is done');
    expect(plain(benefitStarts(en, { kind: 'date', date: '2027-05-01' }))).toBe('1 May');
  });

  it('says how often and since when', () => {
    expect(benefitOften(en, 'month', { kind: 'go_live' }, '2026-11-03')).toBe('Each month since go-live');
    expect(benefitOften(en, 'quarter', { kind: 'go_live' }, null)).toBe('Each quarter after go-live');
    expect(plain(benefitOften(en, 'recorded', { kind: 'date', date: '2027-02-01' }, '2027-02-01')!)).toBe('When someone records it, since 1 February');
    expect(benefitOften(en, undefined, null, null)).toBeNull();
  });
});

describe('a benefit with nothing recorded', () => {
  const said = (over: Partial<Parameters<typeof benefitNothing>[1]>, at: typeof en | typeof ar = en) =>
    plain(benefitNothing(at, { state: 'not_started', ready: true, start: { kind: 'go_live' }, startedOn: null, firstFor: null, target: null, ...over }, 'month'));
  it('says what it waits for', () => {
    expect(said({})).toBe('Measuring starts after go-live.');
    expect(said({ start: { kind: 'go_live', undated: true } })).toBe('It needs a day to measure from');
    expect(said({ ready: false, target: '1,500 calls a month.' })).toBe('Its target as written: 1,500 calls a month');
    expect(said({ ready: false })).toBe('Nothing recorded yet');
    expect(said({ state: 'no_value', startedOn: '2027-02-01', firstFor: '2027-02-28' })).toBe('Measuring started on 1 February. The first value is for February.');
    expect(said({ state: 'no_value', startedOn: '2027-02-01' })).toBe('Measuring started on 1 February.');
  });

  it('is named without the full stop of its sentence', () => {
    expect(benefitName('Fewer calls to clinics asking for results.')).toBe('Fewer calls to clinics asking for results');
    expect(benefitName('نتائج أسرع')).toBe('نتائج أسرع');
  });
});
