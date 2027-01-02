/**
 * What the panel of how a benefit is measured holds, and what of it the server is asked to change: only what differs from
 * how it is measured now, so that every other field keeps who set it and when, and what a colleague set meanwhile stays.
 */
import { MEASURE_FIELDS, type BenefitMeasure, type MeasureChange } from '@almodeer/domain';
import { benefitPlain, type Locale } from '@almodeer/i18n';
import { dayOrNone } from '../lib/dates';
import type { BenefitItem } from './data';
import { typedNumber } from './recording';

/** Measuring starts on a day, not with a milestone. */
export const ON_A_DAY = 'day';
export const DECIMALS = ['0', '1', '2'] as const;

export interface MeasureForm {
  unit: string;
  every: BenefitMeasure['every'] | null;
  /** A milestone, or `ON_A_DAY`. */
  starts: string;
  /** As it was typed. */
  day: string;
  better: BenefitMeasure['better'] | null;
  target: string;
  decimals: (typeof DECIMALS)[number];
  valuesFrom: string;
}

/** What the panel shows of the measure as it stands. What nobody has set yet is offered: go-live, no decimals. */
export function measureForm(locale: Locale, { measure, start }: Pick<BenefitItem, 'measure' | 'start'>, live: string | null): MeasureForm {
  const from = measure.measureFrom;
  // The milestone it started with has no day any more, so a day is asked for.
  const undated = start !== null && 'undated' in start && !!start.undated;
  return {
    unit: measure.unit ?? '',
    every: measure.every ?? null,
    starts: undated || (from && 'date' in from) ? ON_A_DAY : ((from && 'milestone' in from ? from.milestone : live) ?? ON_A_DAY),
    day: from && 'date' in from ? from.date : '',
    better: measure.better ?? null,
    target: measure.targetValue === undefined ? '' : benefitPlain(locale, measure.targetValue, measure),
    decimals: String(measure.decimals ?? 0) as MeasureForm['decimals'],
    valuesFrom: measure.valuesFrom ?? '',
  };
}

/** Whether values can be recorded once this change is kept, so that it isn't told as the whole while how often is missing. */
export const measureWhole = (measure: BenefitMeasure, change: MeasureChange): boolean => Boolean(change.every === undefined ? measure.every : change.every);

/** What can't be sent as it stands. */
export function measureLacks({ target, starts, day }: MeasureForm): 'target' | 'day' | null {
  if (target.trim() && typedNumber(target) === null) return 'target';
  return starts === ON_A_DAY && !dayOrNone(day) ? 'day' : null;
}

/** What to change of the measure as it stands. */
export function measureChange(measure: BenefitMeasure, form: MeasureForm): MeasureChange {
  const next: { [K in keyof BenefitMeasure]-?: BenefitMeasure[K] | null } = {
    unit: form.unit.trim() || null,
    better: form.better ?? null,
    decimals: Number(form.decimals) as 0 | 1 | 2,
    targetValue: form.target.trim() ? Number(typedNumber(form.target)) : null,
    measureFrom: form.starts === ON_A_DAY ? { date: dayOrNone(form.day)! } : { milestone: form.starts },
    every: form.every ?? null,
    valuesFrom: form.valuesFrom.trim() || null,
  };
  return Object.fromEntries(MEASURE_FIELDS.filter((key) => JSON.stringify(next[key]) !== JSON.stringify(measure[key] ?? null)).map((key) => [key, next[key]]));
}
