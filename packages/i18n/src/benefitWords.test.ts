import { describe, expect, it } from 'vitest';
import {
  archivedDueLine,
  benefitDueCaption,
  benefitDueLine,
  benefitPeriod,
  benefitProgressTitle,
  benefitSentence,
  benefitsStatesSentence,
  benefitStateLine,
  benefitValue,
  benefitValueWithUnit,
  measureFromWords,
  notStartedLine,
} from './benefitWords';
import { ar, en } from './index';
import { pluralise } from './format';
import { sinceLineText } from './sinceWords';

const GO_LIVE = { kind: 'go_live' } as const;
const B1 = { unit: 'calls a month', better: 'down', decimals: 0, targetValue: 1500, every: 'month' } as const;
const B2 = { unit: 'days', better: 'down', decimals: 1, targetValue: 2, every: 'month' } as const;

describe('values and periods', () => {
  it('writes a value with the benefit’s decimals, from its digits, and its unit', () => {
    expect([benefitValue('en', '4200'), benefitValue('en', '2.00', 1), benefitValue('ar', '2350.00'), benefitValue('en', '1.75', 1)]).toEqual(['4,200', '2.0', '2,350', '1.75']);
    expect([benefitValueWithUnit('en', '2.0', B2), benefitValueWithUnit('en', '45', { unit: '%' }), benefitValueWithUnit('ar', '2.0', B2)]).toEqual(['2.0 days', '45%', '2.0 \u2068days\u2069']);
  });

  it('names a month, a quarter and a recorded date', () => {
    expect([benefitPeriod('en', 'month', '2027-02-28'), benefitPeriod('en', 'month', '2026-09-30', 'short'), benefitPeriod('en', 'quarter', '2027-03-31'), benefitPeriod('en', 'recorded', '2027-03-04')]).toEqual([
      'February 2027',
      'Sep 2026',
      'Q1 2027',
      '4 March 2027',
    ]);
    expect([benefitPeriod('ar', 'month', '2027-02-28'), benefitPeriod('ar', 'quarter', '2027-03-31')]).toEqual(['فبراير 2027', 'الربع 1 من 2027']);
  });
});

describe('what the values show (section 5.4)', () => {
  it('B1, short of its target on 10 March 2027', () => {
    const r = { key: 'short', baseline: { for: '2026-09-30', value: '4200.00' }, latest: { for: '2027-02-28', value: '2350.00' }, target: 1500, targetDate: '2027-04-30' } as const;
    expect(benefitStateLine('en', r, B1, GO_LIVE, '2027-04-30')).toBe('Down from 4,200 to 2,350 since go-live; the target is 1,500 by 30 April 2027.');
    expect(benefitStateLine('ar', r, B1, GO_LIVE, '2027-04-30')).toBe('انخفضت من 4,200 إلى 2,350 منذ التشغيل؛ والمستهدف 1,500 بحلول 30 أبريل 2027.');
    expect(benefitStateLine('en', { ...r, baseline: null }, B1, GO_LIVE, '2027-04-30')).toBe('2,350 for February 2027; the target is 1,500 by 30 April 2027.');
  });

  it('B2, met on 31 December 2026 at 2.0 days against 2.0', () => {
    const r = { key: 'met', on: '2026-12-31', value: '2.00', target: 2 } as const;
    expect(benefitStateLine('en', r, B2, GO_LIVE)).toBe('Met its target on 31 December 2026: 2.0 days against 2.0.');
    expect(benefitStateLine('ar', r, B2, GO_LIVE)).toBe('بلغت المستهدف في 31 ديسمبر 2026: 2.0 \u2068days\u2069 مقابل 2.0.');
  });

  it('B3, too early with one value; two values in Arabic take the dual', () => {
    const r = { key: 'too_early', count: 1, startedOn: '2027-02-01' } as const;
    expect(benefitStateLine('en', r, B1, { kind: 'date', date: '2027-02-01' })).toBe('Too early to say which way it is moving: 1 value since measuring started on 1 February 2027; 3 are needed.');
    expect(benefitStateLine('ar', r, B1, null)).toBe('من السابق لأوانه الحكم على اتجاهها: قيمة واحدة منذ بدء القياس في 1 فبراير 2027، ويلزم 3.');
    expect(benefitStateLine('ar', { ...r, count: 2 }, B1, null)).toContain('قيمتان منذ بدء القياس');
  });

  it('before measuring starts, with no value yet, and once the target date has passed', () => {
    expect([notStartedLine('en', GO_LIVE), notStartedLine('ar', GO_LIVE), notStartedLine('en', { kind: 'date', date: '2027-02-01' })]).toEqual([
      'Measuring starts after go-live.',
      'يبدأ القياس بعد التشغيل.',
      'Measuring starts on 1 February 2027.',
    ]);
    // Done with no day recorded, as a go-live before the progress history (review finding 4): said so, never a day made up.
    expect([
      notStartedLine('en', { kind: 'go_live', undated: true }),
      notStartedLine('ar', { kind: 'go_live', undated: true }),
      notStartedLine('en', { kind: 'milestone', name: 'Training done', undated: true }),
    ]).toEqual([
      'Go-live is done, but the day it was done is not recorded, so measuring has not started. A manager can set it to start on a date.',
      'اكتمل التشغيل، لكن يوم اكتماله غير مسجَّل، فلم يبدأ القياس بعد. ويمكن لأحد المديرين تحديد تاريخ لبدئه.',
      'Training done is done, but the day it was done is not recorded, so measuring has not started. A manager can set it to start on a date.',
    ]);
    expect(benefitStateLine('en', { key: 'no_value', startedOn: '2026-11-03', firstFor: '2026-11-30' }, B1, GO_LIVE)).toBe(
      'No value recorded since measuring started on 3 November 2026. The first is due for November 2026.',
    );
    expect(benefitStateLine('en', { key: 'missed', latest: { for: '2027-04-30', value: '1700' }, target: 1500, targetDate: '2027-04-30' }, B1, GO_LIVE)).toBe(
      'Short of its target at its date, 30 April 2027: 1,700 calls a month against 1,500.',
    );
  });
});

describe('sentences', () => {
  const counts = [
    { key: 'realised', count: 1 },
    { key: 'short', count: 1 },
    { key: 'too_early', count: 1 },
  ] as const;
  it('the Benefits page answers first: 3 benefits, 1 realised, 1 short of its target, 1 too early to say', () => {
    expect(benefitsStatesSentence('en', counts)).toBe('3 benefits: 1 realised, 1 short of its target, 1 too early to say.');
    expect(benefitsStatesSentence('ar', counts)).toBe('3 منافع: منفعة واحدة تحققت، ومنفعة واحدة دون المستهدف، ومنفعة واحدة من السابق لأوانه الحكم عليها.');
    expect(benefitsStatesSentence('ar', [{ key: 'realised', count: 2 }])).toBe('منفعتان: منفعتان تحققتا.');
  });

  it('a benefit’s own sentence (section 3.2)', () => {
    const b = {
      measure: 'Calls to Qamar’s clinics asking for lab results, a month.',
      baseline: { for: '2026-09-30', value: '4200.00' },
      latest: { for: '2027-02-28', value: '2350.00' },
      targetDate: '2027-04-30',
      m: B1,
      start: GO_LIVE,
    };
    expect(benefitSentence('en', b)).toBe('Calls to Qamar’s clinics asking for lab results, a month: 4,200 before go-live, 2,350 for February 2027; the target is 1,500 by 30 April 2027.');
    // Measure words too long for one line are set in «…» inside their own direction, so each of their lines reads as theirs (screen review item 2).
    expect(benefitSentence('ar', b)).toBe('\u2068«Calls to Qamar’s clinics asking for lab results, a month»\u2069: القيمة الابتدائية 4,200، وآخر قيمة 2,350 عن فبراير 2027؛ والمستهدف 1,500 بحلول 30 أبريل 2027.');
    expect(benefitSentence('en', { ...b, baseline: null, latest: null, m: { ...B1, targetValue: undefined } })).toBe('Calls to Qamar’s clinics asking for lab results, a month: no value recorded yet.');
  });

  it('values due, on Today, the sponsor’s home and an archived project’s Today', () => {
    expect(benefitDueLine('en', 'Fewer calls to clinics asking for results.', 'month', '2027-03-31')).toBe('Fewer calls to clinics asking for results: the value for March 2027 is due.');
    expect(benefitDueCaption('en', '2027-04-01')).toBe('Record a value · Due since 1 April 2027');
    expect(benefitDueCaption('ar', '2027-04-01')).toBe('تسجيل قيمة · مستحقة منذ 1 أبريل 2027');
    expect([archivedDueLine('en', '2027-04-02', 1), archivedDueLine('en', '2027-04-02', 2)]).toEqual([
      'This project was archived on 2 April 2027. 1 benefit value is due.',
      'This project was archived on 2 April 2027. 2 benefit values are due.',
    ]);
    expect([archivedDueLine('ar', '2027-04-02', 1), archivedDueLine('ar', '2027-04-02', 2), archivedDueLine('ar', '2027-04-02', 3)]).toEqual([
      'أُرشف هذا المشروع في 2 أبريل 2027. قيمة واحدة مستحقة.',
      'أُرشف هذا المشروع في 2 أبريل 2027. قيمتان مستحقتان.',
      'أُرشف هذا المشروع في 2 أبريل 2027. 3 قيم مستحقة.',
    ]);
  });

  it('the progress visual’s title answers for the benefit most worth a look', () => {
    expect(benefitProgressTitle('en', { missed: 'B1', due: null, met: 0, total: 3 })).toBe('B1 missed its target date.');
    expect(benefitProgressTitle('en', { missed: null, due: { label: 'B3', every: 'month', period: '2027-03-31' }, met: 1, total: 3 })).toBe('The value of B3 for March 2027 is due.');
    expect(benefitProgressTitle('en', { missed: null, due: null, met: 1, total: 3 })).toBe('1 of 3 benefits has met its target.');
    // The verb stays beside its object, after the whole counted with its own noun.
    expect(benefitProgressTitle('ar', { missed: null, due: null, met: 1, total: 3 })).toBe('منفعة واحدة من أصل 3 منافع بلغت المستهدف.');
    expect(benefitProgressTitle('ar', { missed: null, due: null, met: 2, total: 3 })).toBe('منفعتان من أصل 3 منافع بلغتا المستهدف.');
    expect(benefitProgressTitle('ar', { missed: null, due: null, met: 1, total: 2 })).toBe('منفعة واحدة من أصل منفعتين بلغت المستهدف.');
    expect(benefitProgressTitle('ar', { missed: null, due: null, met: 0, total: 11 })).toBe('لا منفعة من أصل 11 منفعةً بلغت المستهدف بعد.');
    expect(benefitProgressTitle('en', { missed: null, due: null, met: 0, total: 2 })).toBe('None of the 2 benefits has met its target yet.');
  });

  it('how measuring starts, as its field reads', () => {
    expect([measureFromWords('en', GO_LIVE), measureFromWords('en', { kind: 'milestone', name: 'Training done' }), measureFromWords('ar', { kind: 'date', date: '2027-02-01' })]).toEqual([
      'When go-live is done',
      'When Training done is done',
      'في 1 فبراير 2027',
    ]);
  });
});

describe('the plural forms', () => {
  it('give every Arabic count its form, with the verb agreeing', () => {
    const forms = [1, 2, 3, 12, 100].map((n) => pluralise('ar', ar.benefits.states.realised, n));
    expect(forms).toEqual(['منفعة واحدة تحققت', 'منفعتان تحققتا', '3 منافع تحققت', '12 منفعةً تحققت', '100 منفعة تحققت']);
    expect([1, 2, 3, 12, 100].map((n) => pluralise('ar', ar.benefits.import.kept, n))).toEqual(['قيمة واحدة', 'قيمتان', '3 قيم', '12 قيمةً', '100 قيمة']);
    expect(pluralise('en', en.benefits.import.apply, 2)).toBe('Import 2 values');
  });
});

describe('"Since you last looked"', () => {
  it('says a benefit’s verdict, its title kept in its own direction in Arabic', () => {
    expect(sinceLineText('en', { kind: 'benefit', benefit: 'Patients see their results sooner.', verdict: 'realised' })).toBe('Benefit realised: Patients see their results sooner.');
    expect(sinceLineText('ar', { kind: 'benefit', benefit: 'Patients see their results sooner.', verdict: 'stopped' })).toBe('منفعة أُوقف قياسها: \u2068Patients see their results sooner.\u2069');
  });
});
