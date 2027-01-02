/** Each benefit's drawing with its words on it, from what the server holds of it. */
import { measureBegun, VALUES_NEEDED } from '@almodeer/domain';
import {
  benefitBefore,
  benefitFigure,
  benefitGoal,
  benefitName,
  benefitNothing,
  benefitPageWords,
  benefitPlain,
  benefitPlaceName,
  benefitPlaceNote,
  benefitStands,
  benefitStarted,
  benefitValuesSaid,
  benefitWhen,
  interpolate,
  isolateName,
  type SlipReader,
} from '@almodeer/i18n';
import type { TrackRow, ValuesProps } from '../drawings/benefit';
import { aimed, closed, metOn, shareOf, stoneOf, timelineOf } from './compose';
import type { BenefitRow } from './contract';
import type { BenefitItem } from './data';

export const benefitHref = (id: string) => `/plan/scope/benefits/${id}`;
export const IMPORT_HREF = '/plan/scope/benefits/import';
export const BENEFITS_HREF = '/plan/scope?view=benefits';

/** How it stands, in a few words. */
export const standsOf = (at: SlipReader, b: BenefitItem): string =>
  benefitStands(at.locale, { state: b.state, values: b.measured.length, needed: VALUES_NEEDED, ready: b.measureReady, begun: measureBegun(b.measure), aimed: aimed(b), awaits: awaitsOf(at, b) });

/** The month or the quarter whose value says whether its target was reached; null where nothing waits for one, or for no period. */
const awaitsOf = (at: SlipReader, { reading, measure: { every } }: BenefitItem): string | null =>
  reading.key === 'awaited' && (every === 'month' || every === 'quarter') ? benefitWhen(at, every, reading.awaits) : null;

export const goalOf = (at: SlipReader, b: BenefitItem) =>
  b.measure.targetValue === undefined ? null : benefitGoal(at, { target: b.measure.targetValue, targetDate: b.targetDate, metOn: metOn(b), closed: closed(b), awaited: b.state === 'awaited' }, b.measure);

export const nothingOf = (at: SlipReader, b: BenefitItem): string =>
  benefitNothing(at, { state: b.state, ready: b.measureReady, start: b.start, startedOn: b.startedOn, firstFor: b.reading.key === 'no_value' ? b.reading.firstFor : null, target: b.words.target }, b.measure.every);

export function trackOf(at: SlipReader, b: BenefitRow): TrackRow {
  const now = b.latest && benefitFigure(at, b.latest, b.measure);
  return {
    id: b.id,
    name: benefitName(b.title),
    state: stoneOf(b),
    stands: standsOf(at, b),
    share: shareOf(b),
    now,
    before: b.baseline && benefitBefore(at.locale, b.baseline.value, b.measure, b.start),
    goal: goalOf(at, b),
    nothing: nothingOf(at, b),
    open: { href: benefitHref(b.id) },
  };
}

/** The drawing of several in one sentence: each with how it stands, where it is and where it goes. */
export const tracksSaid = (at: SlipReader, benefits: readonly BenefitRow[]): string => benefits.map((b) => lineOf(at, b)).join(at.locale === 'ar' ? '؛ ' : '; ');

/** One benefit in a line: its name, how it stands, its latest value, the one from before and its target. */
export function lineOf(at: SlipReader, b: BenefitRow): string {
  return `${isolateName(at.locale, benefitName(b.title))}: ${[standsOf(at, b), ...factsOf(at, b)].join(at.locale === 'ar' ? '، ' : ', ')}`;
}

/** Its figures in words, for a list: "2,350 calls in February", "4,200 before", "Target 1,500 by 30 April". */
export function factsOf(at: SlipReader, b: BenefitRow): string[] {
  const goal = goalOf(at, b);
  const w = benefitPageWords(at.locale).figure;
  return [
    b.latest ? benefitFigure(at, b.latest, b.measure).said : null,
    b.baseline ? benefitBefore(at.locale, b.baseline.value, b.measure, b.start) : null,
    goal ? [w.target, goal.figure, goal.when].filter(Boolean).join(' ') : null,
    ...(b.latest || b.baseline ? [] : [nothingOf(at, b)]),
  ].filter((fact) => fact !== null);
}

/** One benefit's bars with their words; null while there is no value to draw. */
export function valuesOf(at: SlipReader, b: BenefitItem): ValuesProps | null {
  const { places, startsAfter } = timelineOf(b, at.today);
  if (!places.length) return null;
  const { every, targetValue: target } = b.measure;
  return {
    places: places.map((place, i) => ({
      value: place.value === undefined ? null : Number(place.value),
      figure: place.value === undefined ? null : benefitPlain(at.locale, place.value, b.measure),
      before: place.kind === 'before',
      target: place.kind === 'target',
      name: benefitPlaceName(at, places, i, every),
      split: benefitPlaceName(at, places, i, every, true),
      note: benefitPlaceNote(at, place, every),
    })),
    target: target === undefined ? null : { value: target, words: interpolate(benefitPageWords(at.locale).drawing.target, { value: benefitPlain(at.locale, target, b.measure) }) },
    event: b.startedOn && startsAfter !== null && startsAfter > 0 ? { after: startsAfter, words: benefitStarted(at, b.startedOn, b.start) } : null,
    said: benefitValuesSaid(at, places, { target: target ?? null, targetDate: b.targetDate }, b.measure),
  };
}
