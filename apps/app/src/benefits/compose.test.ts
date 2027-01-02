import { importColumns, importPeriod, type MeasureField } from '@almodeer/domain';
import { benefitPageWords } from '@almodeer/i18n';
import { describe, expect, it } from 'vitest';
import { composeImport, composeNext, composeStory, leadOf, liveByOf, settingsOf, shareOf, standingCounts, standingOf, stoneOf, timelineOf, verdictsOf } from './compose';
import type { BenefitHistory, ImportRow } from './data';
import { goalOf, standsOf, valuesOf } from './say';
import { freePeriods, heldFor, kindsOffered, nextUp, periodFirst, periodInFile, periodsFor, periodsOffered, typedNumber } from './recording';
import { benefit, CALLS, historyOf, PRINTS, SOONER, THREE, TODAY } from './test/qamar';

const [calls, sooner, prints] = THREE as [ReturnType<typeof benefit>, ReturnType<typeof benefit>, ReturnType<typeof benefit>];
const calls_ = (over: Partial<typeof CALLS>) => benefit({ ...CALLS, ...over });

describe('how a benefit stands', () => {
  it('says what is still to go, the day it was realised, and how many values it needs', () => {
    expect(standingOf(calls)).toEqual({ is: 'short', still: 850, by: '2027-04-30' });
    expect(standingOf(sooner)).toEqual({ is: 'realised', on: '2027-02-08' });
    expect(standingOf(prints)).toEqual({ is: 'early', more: 2 });
  });

  it('is never short of a target that isn’t set', () => {
    const untold = calls_({ measure: { unit: 'calls', every: 'month' } });
    expect(untold.state).toBe('short');
    expect(standingOf(untold)).toEqual({ is: 'noTarget' });
    expect(stoneOf(untold)).toBe('none');
    expect(standingCounts([untold, calls]).untold.noTarget).toBe(1);
  });

  it('missed its day with a figure or without one', () => {
    expect(standingOf(calls_({ targetDate: '2027-02-28' }))).toEqual({ is: 'missed', still: 850, by: '2027-02-28' });
    expect(standingOf(calls_({ targetDate: '2027-02-28', measure: { every: 'month' } }))).toEqual({ is: 'missed', still: null, by: '2027-02-28' });
  });

  it('says no more than its last value once its date has passed, while that date’s own month isn’t recorded', () => {
    const may = benefit(CALLS, '2027-05-03');
    expect([may.state, may.due]).toEqual(['awaited', ['2027-03-31', '2027-04-30']]);
    expect(standingOf(may)).toEqual({ is: 'awaited', still: 850, for: '2027-02-28' });
    expect(stoneOf(may)).toBe('risk');
    const at = { locale: 'en', today: '2027-05-03' } as const;
    expect(standsOf(at, may)).toBe('Waiting for April’s value');
    expect(goalOf(at, may)).toEqual({ figure: '1,500', when: 'was due 30\u00a0April', late: false });
    // Whoever records it is still asked for the oldest first.
    expect(leadOf({ benefits: [may], drafts: 0, gaps: [], changes: true, today: '2027-05-03' })).toMatchObject({ is: 'due', next: { for: '2027-03-31', count: 2 } });
    // Its own month recorded short of the target is a date missed.
    expect(goalOf(at, benefit({ ...CALLS, values: [...CALLS.values!, ['2027-04-30', '1700.00']] }, '2027-05-03'))?.late).toBe(true);
  });

  it('marks the day it went live, not the day that was accepted', () => {
    expect(valuesOf({ locale: 'en', today: TODAY }, calls)?.event).toEqual({ after: 2, words: 'Live 28\u00a0October\u00a02026' });
    // Not known, the drawing says what it does know: the day measuring started.
    expect(valuesOf({ locale: 'en', today: TODAY }, calls_({ start: { kind: 'go_live' } }))?.event?.words).toBe('Measured from 3\u00a0November\u00a02026');
  });

  it('takes the day of go-live from the contract, and from the plan only where the contract gives none', () => {
    expect(liveByOf('2027-08-31', '2027-09-26', TODAY)).toEqual({ on: '2027-08-31', from: 'contract' });
    expect(liveByOf(null, '2027-09-26', TODAY)).toEqual({ on: '2027-09-26', from: 'plan' });
    // A day that has passed isn't said, and the plan's isn't put in the place of the contract's.
    expect(liveByOf('2027-08-31', '2027-09-26', '2027-09-01')).toBeNull();
    expect(liveByOf(null, null, TODAY)).toBeNull();
  });

  it('keeps the contract’s own day where that is a day off, and never gives it to the plan’s', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    expect(liveByOf('2027-05-13', '2027-09-26', TODAY, off)).toEqual({ on: '2027-05-13', from: 'contract', off });
    expect(liveByOf(null, '2027-09-26', TODAY, off)).toEqual({ on: '2027-09-26', from: 'plan' });
  });

  it('waits for go-live, for another milestone, for a day, or for somebody to set it', () => {
    const waits = (over: Partial<typeof CALLS>) => standingOf(calls_({ startedOn: null, values: [], ...over }));
    expect(waits({})).toEqual({ is: 'live', by: null });
    expect(standingOf(calls_({ startedOn: null, values: [], start: { kind: 'go_live' }, measure: {} }), { on: '2027-08-31', from: 'contract' })).toEqual({ is: 'live', by: { on: '2027-08-31', from: 'contract' } });
    expect(waits({ start: { kind: 'milestone', name: 'Training done' } })).toEqual({ is: 'after' });
    expect(waits({ start: { kind: 'go_live', undated: true } })).toEqual({ is: 'undated' });
    expect(waits({ start: { kind: 'date', date: '2027-05-01' } })).toEqual({ is: 'starts', on: '2027-05-01' });
    // Before go-live how it is measured can wait; after that, or without go-live, it is what is missing.
    expect(waits({ measure: {}, start: { kind: 'date', date: '2027-05-01' } })).toEqual({ is: 'unset' });
    expect(waits({ measure: {}, start: { kind: 'go_live', on: '2026-10-28' } })).toEqual({ is: 'unset' });
    // Once part of it is set, only how often is missing.
    expect(waits({ measure: { unit: 'calls', targetValue: 800 }, start: { kind: 'go_live', on: '2026-10-28' } })).toEqual({ is: 'often' });
    expect(standingOf(calls_({ values: [] }))).toEqual({ is: 'empty' });
  });

  it('draws only the way that its figures say', () => {
    expect(shareOf(calls)).toBeCloseTo(1850 / 2700);
    expect(shareOf(calls_({ before: null }))).toBeNull();
    expect(shareOf(calls_({ values: [] }))).toBeNull();
  });
});

describe('what comes next', () => {
  it('has the running month’s values together, then each target by its day', () => {
    expect(composeNext(THREE, TODAY).map((one) => [one.is, one.on, 'benefits' in one ? one.benefits.map(({ id }) => id) : one.benefit.id])).toEqual([
      ['soon', '2027-04-01', ['B1', 'B3']],
      ['target', '2027-04-30', 'B1'],
      ['target', '2027-06-30', 'B3'],
    ]);
  });

  it('puts the values that wait first, from the oldest, one row a benefit', () => {
    const waits = calls_({ values: CALLS.values!.slice(0, 2) });
    expect(composeNext([prints, waits], TODAY)[0]).toMatchObject({ is: 'due', on: '2027-02-01', for: '2027-01-31', count: 2, benefit: { id: 'B1' } });
  });

  it('asks nothing of a benefit whose measuring has ended', () => {
    expect(composeNext([sooner], TODAY)).toEqual([]);
  });

  it('says the day that measuring starts', () => {
    const later = benefit({ ...PRINTS, startedOn: null, start: { kind: 'date', date: '2027-05-01' }, values: [] });
    expect(composeNext([later], TODAY).map(({ is, on }) => [is, on])).toEqual([['starts', '2027-05-01'], ['target', '2027-06-30']]);
  });
});

describe('what needs the reader first', () => {
  const page = { benefits: THREE, drafts: 0, gaps: [], changes: true, today: TODAY };
  const waits = calls_({ values: CALLS.values!.slice(0, 2) });

  it('is the benefits nobody has confirmed, then a value that waits, then what a benefit lacks', () => {
    const gaps = [{ key: 'benefit:B3:owner' }];
    expect(leadOf({ ...page, benefits: [waits], drafts: 2, gaps })).toEqual({ is: 'drafts' });
    expect(leadOf({ ...page, benefits: [waits], gaps })).toMatchObject({ is: 'due', next: { for: '2027-01-31', count: 2, benefit: { id: 'B1' } } });
    expect(leadOf({ ...page, gaps })).toEqual({ is: 'gap', key: 'benefit:B3:owner' });
  });

  it('asks how a benefit is measured, and only how often once the rest is set', () => {
    const [none, some] = [{}, { unit: 'calls', better: 'down' as const, targetValue: 800 }].map((measure, i) => calls_({ id: `N${i}`, startedOn: null, values: [], before: null, measure }));
    expect(leadOf({ ...page, benefits: [none!, some!] })).toEqual({ is: 'unset', first: none, count: 1 });
    expect(leadOf({ ...page, benefits: [some!, none!, some!] })).toEqual({ is: 'often', first: some, count: 2 });
    const at = { locale: 'en', today: TODAY } as const;
    expect([standsOf(at, none!), standsOf(at, some!)]).toEqual(['How it is measured isn’t set yet', 'How often it is measured isn’t set yet']);
  });

  it('asks nobody for a value they can’t record', () => {
    expect(leadOf({ ...page, benefits: [{ ...waits, canRecord: false }] })).toBeNull();
  });

  it('is nothing when nothing waits, and the first benefit where there is none', () => {
    expect(leadOf(page)).toBeNull();
    expect(leadOf({ ...page, benefits: [] })).toEqual({ is: 'begin' });
    expect(leadOf({ ...page, benefits: [], changes: false })).toBeNull();
  });
});

describe('where each value came from', () => {
  const value = (over: Partial<Extract<BenefitHistory, { type: 'value' }>>): BenefitHistory => ({ ...(historyOf({ ...CALLS, before: null, values: [CALLS.values![0]!] })[0] as Extract<BenefitHistory, { type: 'value' }>), ...over });

  it('has a row a period, the latest first and the one from before last', () => {
    expect(composeStory(historyOf(CALLS)).map(({ kind, for: on, value: now }) => [kind, on, now])).toEqual([
      ['value', '2027-02-28', '2350.00'],
      ['value', '2027-01-31', '2600.00'],
      ['value', '2026-12-31', '3100.00'],
      ['value', '2026-11-30', '3900.00'],
      ['starting', '2026-09-30', '4200.00'],
    ]);
  });

  it('keeps a correction with the value it corrects, and one from before that was for another month', () => {
    const story = composeStory([
      value({ id: 'a', kind: 'starting', for: '2026-09-30', value: '4100', at: '1', replaced: true }),
      value({ id: 'b', kind: 'starting', for: '2026-08-31', value: '4200', at: '2', replaces: { value: '4100' }, reason: 'A typing mistake' }),
    ]);
    expect(story).toHaveLength(1);
    expect(story[0]).toMatchObject({ id: 'b', for: '2026-08-31', value: '4200' });
    expect(story[0]!.happened.map(({ is }) => is)).toEqual(['corrected', 'recorded']);
  });

  it('says what an undone import withdrew, and keeps no value there', () => {
    const [period] = composeStory([value({ id: 'a', value: '2350', withdrawn: { on: '2027-03-05', by: 'Hana Aziz' } })]);
    expect(period!.value).toBeNull();
    expect(period!.happened.map(({ is }) => is)).toEqual(['withdrawn', 'recorded']);
  });

  it('gives the verdicts apart, and ends the drawing of a closed benefit at its last value', () => {
    expect(verdictsOf(historyOf(SOONER)).map(({ verdict }) => verdict)).toEqual(['realised']);
    expect(timelineOf(sooner, TODAY).places.at(-1)).toMatchObject({ kind: 'value', for: '2027-01-31' });
    expect(timelineOf(calls, TODAY).places.map(({ kind }) => kind)).toEqual(['before', 'empty', 'value', 'value', 'value', 'value', 'next', 'target']);
  });
});

describe('what can be recorded', () => {
  it('reads a number as people type it', () => {
    expect(['2,350', '٢٬٣٥٠', '1.8', '١٫٨', ' 45 '].map(typedNumber)).toEqual(['2350', '2350', '1.8', '1.8', '45']);
    expect(['', 'many', '1.234', '--1'].map(typedNumber)).toEqual([null, null, null, null]);
  });

  it('offers the periods that have ended without a value, the oldest first chosen', () => {
    const waits = calls_({ values: [CALLS.values![0]!, CALLS.values![2]!] });
    expect(freePeriods(waits, TODAY)).toEqual(['2027-02-28', '2026-12-31']);
    expect(periodFirst(waits, 'value', TODAY, false)).toBe('2026-12-31');
    expect(kindsOffered(waits, TODAY, false)).toEqual(['value']);
    expect(kindsOffered(calls, TODAY, false)).toEqual([]);
  });

  it('offers the twelve periods before measuring started for the value from before', () => {
    const none = calls_({ before: null });
    expect(kindsOffered(none, TODAY, false)).toEqual(['starting']);
    expect(periodsFor(none, 'starting', TODAY)[0]).toBe('2026-10-31');
    expect(periodsFor(none, 'starting', TODAY)).toHaveLength(12);
    expect(periodsFor(calls_({ startedOn: null, values: [] }), 'starting', TODAY)[0]).toBe('2027-02-28');
  });

  it('corrects a value that is there, the newest first chosen', () => {
    expect(periodsOffered(calls, 'value', TODAY, true)).toEqual(['2027-02-28', '2027-01-31', '2026-12-31', '2026-11-30']);
    expect(periodFirst(calls, 'value', TODAY, true)).toBe('2027-02-28');
    expect(periodFirst(calls, 'starting', TODAY, true)).toBe('2026-09-30');
    expect(heldFor(calls, 'value', '2027-01-31')?.value).toBe('2600.00');
  });

  it('knows the running period and when it can be recorded', () => {
    expect(nextUp(calls, TODAY)).toEqual({ for: '2027-03-31', from: '2027-04-01' });
    expect(nextUp(calls_({ startedOn: null, values: [] }), TODAY)).toBeNull();
    expect(nextUp(calls_({ measure: { every: 'recorded' } }), TODAY)).toBeNull();
  });
});

describe('who set how it is measured', () => {
  const HANA = { on: '2026-10-20', by: 'Hana Aziz' };
  const set = (field: MeasureField, over: Partial<typeof HANA> = {}) => ({ field, ...HANA, ...over });

  it('is said once for what was set together, and apart for what was set again', () => {
    expect(settingsOf([])).toEqual({ usual: null, apart: [] });
    expect(settingsOf([set('unit'), set('every'), set('valuesFrom')])).toEqual({ usual: set('unit'), apart: [] });
    const again = set('unit', { on: '2027-03-10' });
    expect(settingsOf([again, set('every'), set('valuesFrom')])).toEqual({ usual: set('every'), apart: [again] });
    expect(settingsOf([set('unit'), set('every', { by: 'Omar Saleh' })]).apart).toHaveLength(1);
  });
});

describe('a values file', () => {
  it('is read by the headings the page names, in either language, and by the periods it shows', () => {
    for (const locale of ['en', 'ar'] as const) expect(importColumns(Object.values(benefitPageWords(locale).import.columns))).toEqual({ benefit: 0, for: 1, value: 2, from: 3, note: 4 });
    expect([periodInFile('month', '2027-02-28'), periodInFile('quarter', '2027-03-31'), periodInFile('recorded', '2027-03-09')]).toEqual(['2027-02', '2027-Q1', '2027-03-09']);
    expect([importPeriod('2027-02', 'month'), importPeriod('2027-Q1', 'quarter'), importPeriod('2027-03-09', 'recorded')]).toEqual(['2027-02-28', '2027-03-31', '2027-03-09']);
  });

  it('is what it adds, what it would change, what is there already, and what is left out', () => {
    const rows = (['keep', 'correct', 'same', 'same', 'badPeriod', 'unknownBenefit'] as const).map((outcome, index) => ({ index, outcome }) as ImportRow);
    const { adds, changes, same, out } = composeImport(rows);
    expect([adds.length, changes.length, same, out.map(({ outcome }) => outcome)]).toEqual([1, 1, 2, ['badPeriod', 'unknownBenefit']]);
  });
});
