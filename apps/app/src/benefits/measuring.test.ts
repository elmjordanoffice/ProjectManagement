import { describe, expect, it } from 'vitest';
import type { BenefitMeasure } from '@almodeer/domain';
import { measureChange, measureForm, measureLacks, measureWhole, ON_A_DAY } from './measuring';

const opened: BenefitMeasure = { unit: 'calls a month', every: 'month', measureFrom: { milestone: 'm6' }, better: 'down', targetValue: 800, decimals: 0 };
const formOf = (measure: BenefitMeasure) => measureForm('en', { measure, start: null }, 'm6');

describe('how a benefit is measured, changed by two people at once', () => {
  it('asks for what this person changed and leaves what a colleague set meanwhile', () => {
    // Omar changed the target while Layla had the panel open; Layla changes only how often.
    const now: BenefitMeasure = { ...opened, targetValue: 650, valuesFrom: 'The call centre' };
    expect(measureChange(now, { ...formOf(now), every: 'quarter' })).toEqual({ every: 'quarter' });
  });

  it('asks for nothing where nothing differs from how it is measured now', () => {
    expect(measureChange(opened, formOf(opened))).toEqual({});
    expect(measureChange(opened, { ...formOf(opened), unit: ' calls a month ' })).toEqual({});
  });

  it('reads a target back as it is kept, whatever the decimals the benefit is said with', () => {
    for (const targetValue of [1500, 12.5, 0.25]) {
      const kept: BenefitMeasure = { ...opened, targetValue };
      for (const locale of ['en', 'ar'] as const) expect(measureChange(kept, { ...measureForm(locale, { measure: kept, start: null }, 'm6'), unit: 'days' })).toEqual({ unit: 'days' });
    }
    expect(measureChange(opened, { ...formOf(opened), target: '12.75' })).toEqual({ targetValue: 12.75 });
    expect(measureChange(opened, { ...formOf(opened), target: '' })).toEqual({ targetValue: null });
  });
});

describe('a measure that nobody has set yet', () => {
  it('is offered to start with go-live and to have no decimals, and that is sent with the first change', () => {
    const shown = formOf({});
    expect(shown).toMatchObject({ starts: 'm6', decimals: '0', every: null, target: '' });
    expect(measureChange({}, { ...shown, unit: 'days' })).toEqual({ unit: 'days', decimals: 0, measureFrom: { milestone: 'm6' } });
  });

  it('is saved whole only with how often, whoever said that', () => {
    expect(measureWhole({}, { unit: 'days', targetValue: 2 })).toBe(false);
    expect(measureWhole({}, { unit: 'days', every: 'month' })).toBe(true);
    expect(measureWhole({ every: 'month' }, { unit: 'days' })).toBe(true);
    expect(measureWhole({ every: 'month' }, { every: null })).toBe(false);
  });

  it('starts on a day where the project has no go-live, and the day is sent as the calendar has it', () => {
    const shown = measureForm('en', { measure: {}, start: null }, null);
    expect(shown.starts).toBe(ON_A_DAY);
    expect(measureLacks(shown)).toBe('day');
    expect(measureLacks({ ...shown, day: 'soon' })).toBe('day');
    const dated = { ...shown, day: '1 May 2027' };
    expect(measureLacks(dated)).toBeNull();
    expect(measureChange({}, dated)).toMatchObject({ measureFrom: { date: '2027-05-01' } });
  });
});

it('waits while the target is no figure', () => {
  const shown = formOf(opened);
  expect(measureLacks({ ...shown, target: 'fewer' })).toBe('target');
  expect(measureLacks({ ...shown, target: '٦٥٠' })).toBeNull();
});
