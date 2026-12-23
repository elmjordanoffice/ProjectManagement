/**
 * A benefit as the screens word it (docs/closure-and-portfolio.md sections 3.2, 5.4 and 5.6): its
 * sentence, what its values show, its values and periods, through packages/i18n's benefitWords so
 * every place, the reports included, says the same.
 */
import { benefitPeriod, benefitSentence, benefitStateLine, benefitStateWord, benefitValue, benefitValueWithUnit, type Locale } from '@almodeer/i18n';
import type { Messages } from '@almodeer/i18n';
import type { BenefitItem } from './data';

type W = { m: Messages; locale: Locale };

/** What its values show; a benefit whose milestone is done but whose measure is not set says so. */
export function stateLine(w: W, b: BenefitItem): string {
  if (!b.measureReady && b.startedOn !== null && b.verdict === null) return w.m.benefits.measure.notSet;
  return benefitStateLine(w.locale, b.reading, b.measure, b.start, b.targetDate);
}

/** Its sentence, the page's answer: "{measure}: {baseline} before go-live, {latest} for {period}; the target is …". */
export function sentenceOf(w: W, b: BenefitItem): string {
  return benefitSentence(w.locale, { measure: b.words.measure ?? b.title, baseline: b.baseline, latest: b.latest, targetDate: b.targetDate, m: b.measure, start: b.start });
}

export const valueOf = (w: W, b: Pick<BenefitItem, 'measure'>, value: string | number) => benefitValue(w.locale, value, b.measure.decimals ?? 0);
export const valueWithUnit = (w: W, b: Pick<BenefitItem, 'measure'>, value: string | number) => benefitValueWithUnit(w.locale, value, b.measure);
export const periodOf = (w: W, b: Pick<BenefitItem, 'measure'>, end: string, style: 'long' | 'short' = 'long') => benefitPeriod(w.locale, b.measure.every, end, style);
export const stateWord = (w: W, b: Pick<BenefitItem, 'state'>) => benefitStateWord(w.locale, b.state);

/** A benefit's name as a row shows it: its number, then its title. */
export const nameOf = (b: Pick<BenefitItem, 'label' | 'title'>) => (b.label ? `${b.label} · ${b.title}` : b.title);
