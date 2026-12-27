/**
 * The Budget page's sentences (docs/ui/pages/roles.md section 12), from sums code worked out. Sums are whole minor units of
 * the project's currency. A forecast is never said without what it rests on.
 */
import { secondCount } from './counts';
import { formatAmountMinor, formatDate, formatNumber, interpolate, intlTag, isolate, pluralise, type Locale } from './format';
import { headlines, type HeadlineAt, type HeadlineSaid } from './headlines';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { slipLargeSum, slipShare, slipSum } from './slipWords';

export const budgetPageWords = (locale: Locale): typeof en.budgetPage => (locale === 'ar' ? ar : en).budgetPage;

export interface BudgetMoney {
  currency: string;
  digits: number;
}

/** A line as the page's sentences read it. */
export interface BudgetLineForWords {
  name: string;
  plannedMinor: string;
  spentMinor: string;
  earnedMinor: string;
  /** Work done, from 0 to 100. */
  percent: number;
}

const opening = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The page's large thing: what the work would cost in the end, or, while that can't be said, what is spent or what there is to spend. */
export function budgetHeadline(
  at: HeadlineAt,
  of: { case: 'no_lines' | 'no_costs' | 'too_early' | 'forecast'; plannedMinor: bigint; spentMinor: bigint; atRateMinor: bigint | null },
  { currency, digits }: BudgetMoney,
): HeadlineSaid {
  const sum = (minor: bigint) => ({ minor, digits, currency });
  if (of.case === 'no_lines') return headlines.budget.none(at);
  if (of.case === 'no_costs') return headlines.budget.unspent(at, { sum: sum(of.plannedMinor) });
  if (of.case === 'too_early' || of.atRateMinor === null) return headlines.budget.early(at, { sum: sum(of.spentMinor) });
  const by = of.atRateMinor - of.plannedMinor;
  const costs = sum(of.atRateMinor);
  if (by === 0n) return headlines.budget.even(at, { sum: costs });
  return by > 0n ? headlines.budget.over(at, { sum: costs, by: sum(by) }) : headlines.budget.inside(at, { sum: costs, by: sum(-by) });
}

/** "in riyals", said once over a column of amounts. */
export function budgetUnit(locale: Locale, currency: string): string {
  const w = budgetPageWords(locale);
  return (w.unit as Record<string, string>)[currency] ?? interpolate(w.unitOther, { currency });
}

/** To the nearest whole unit, a half away from nothing. */
const nearest = (minor: bigint, unit: bigint) => (minor < 0n ? -1n : 1n) * (((minor < 0n ? -minor : minor) + unit / 2n) / unit);

/**
 * How the amounts of one table are written: whole while all of them are, and else every one to its last digit, so that a
 * column always adds up. A share of them that comes to more digits than they have is written to theirs.
 */
export function budgetAmounts(locale: Locale, digits: number, all: readonly (string | bigint)[]): (minor: string | bigint) => string {
  const unit = 10n ** BigInt(digits);
  const whole = all.every((minor) => BigInt(minor) % unit === 0n);
  return (minor) => (whole ? formatNumber(locale, Number(nearest(BigInt(minor), unit))) : formatAmountMinor(locale, minor, digits));
}

/** A day of the budget: its year is said only where it isn't this one. */
export const budgetDay = (locale: Locale, on: string, today: string): string => formatDate(locale, on, on.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'long');

/** "February", and "December 2026" where it is another year. `month` is "2027-02". */
export function budgetMonth(locale: Locale, month: string, today: string): string {
  const year = month.slice(0, 4) === today.slice(0, 4) ? {} : ({ year: 'numeric' } as const);
  return new Intl.DateTimeFormat(intlTag(locale), { month: 'long', ...year, timeZone: 'UTC' }).format(new Date(`${month}-01`));
}

/** "Costs up to 28 February", at the end of the page's first line. */
export function budgetCostsTo(locale: Locale, on: string | null, today: string): string {
  const w = budgetPageWords(locale);
  return on ? interpolate(w.costsTo, { date: budgetDay(locale, on, today) }) : w.noCosts;
}

/** "Seven lines", "12 lines". */
export const budgetLinesTitle = (locale: Locale, count: number): string => opening(pluralise(locale, budgetPageWords(locale).lines.title, count, { word: secondCount(locale, count) }));

/** Where what was spent beyond the work's worth is: in one line by its name, in several, or in none. */
export function budgetExtraTitle(locale: Locale, over: readonly string[]): string {
  const { extra } = budgetPageWords(locale);
  if (over.length === 0) return extra.none;
  if (over.length === 1) return interpolate(extra.one, { line: isolate(over[0]!) });
  return pluralise(locale, extra.some, over.length, { word: secondCount(locale, over.length) });
}

/** What the extra comes from, in one sentence: the one line that has cost more than its work is worth, with what the others cost less; or how many such lines there are. */
export function budgetExtraFrom(locale: Locale, lines: readonly BudgetLineForWords[], { currency, digits }: BudgetMoney): string {
  const { tiles: w } = budgetPageWords(locale);
  const by = (line: BudgetLineForWords) => BigInt(line.spentMinor) - BigInt(line.earnedMinor);
  const over = lines.filter((line) => by(line) > 0n);
  if (over.length !== 1) return budgetExtraTitle(locale, over.map(({ name }) => name));
  const under = lines.filter((line) => by(line) < 0n);
  const less = under.reduce((sum, line) => sum - by(line), 0n);
  const sum = (minor: bigint) => budgetIn(locale, budgetAmounts(locale, digits, [minor])(minor), currency);
  const said = { line: isolate(over[0]!.name), more: sum(by(over[0]!)) };
  if (under.length === 0) return interpolate(w.extraIn, said);
  return under.length === 1 ? interpolate(w.extraBut, { ...said, other: isolate(under[0]!.name), less: sum(less) }) : interpolate(w.extraButMany, { ...said, less: sum(less) });
}

/** How far a line's work is, how its cost stands to what that work is worth, and both sums. */
export function budgetExtra(locale: Locale, line: BudgetLineForWords, { currency, digits }: BudgetMoney): { done: string; says: string; late: boolean; worth: string; said: string } {
  const { extra } = budgetPageWords(locale);
  const sum = (minor: bigint | string) => slipSum(locale, minor, digits, currency);
  const [spent, worth, planned] = [BigInt(line.spentMinor), BigInt(line.earnedMinor), BigInt(line.plannedMinor)];
  const by = spent - worth;
  const finished = line.percent >= 100;
  const says = by > 0n ? interpolate(extra.more, { amount: sum(by) }) : by === 0n ? extra.even : finished ? interpolate(extra.underBudget, { amount: sum(planned - spent) }) : interpolate(extra.less, { amount: sum(-by) });
  return {
    done: finished ? extra.done : line.percent > 0 ? interpolate(extra.percent, { percent: slipShare(locale, line.percent / 100) }) : extra.unstarted,
    says,
    late: by > 0n,
    worth: interpolate(extra.worth, { spent: sum(spent), worth: sum(worth) }),
    said: interpolate(extra.said, { line: isolate(line.name), spent: sum(spent), worth: sum(worth) }),
  };
}

/** A line under its bar on a phone: what is spent of it, and what is left or how far past its budget it is. */
export function budgetSpentLeft(locale: Locale, line: Pick<BudgetLineForWords, 'plannedMinor' | 'spentMinor'>, write: (minor: bigint) => string): string {
  const { lines } = budgetPageWords(locale);
  const [spent, planned] = [BigInt(line.spentMinor), BigInt(line.plannedMinor)];
  if (spent === 0n) return lines.notStarted;
  return spent > planned ? interpolate(lines.spentOver, { spent: write(spent), over: write(spent - planned) }) : interpolate(lines.spentLeft, { spent: write(spent), left: write(planned - spent) });
}

/** The ends of the whole budget's bar, as they are written over it. */
export function budgetEnds(locale: Locale, of: { plannedMinor: bigint | string; planMinor: bigint | null }, { currency, digits }: BudgetMoney): { budget: string; plan: string | null } {
  return {
    budget: slipLargeSum(locale, of.plannedMinor, digits, currency),
    plan: of.planMinor === null ? null : slipLargeSum(locale, of.planMinor, digits, currency, of.plannedMinor),
  };
}

/** What a screen reader hears for the whole budget's bar. */
export function budgetSaid(locale: Locale, of: { plannedMinor: bigint | string; planMinor: bigint | null; paceMinor: bigint | null }, { currency, digits }: BudgetMoney): string {
  const { drawing: w } = budgetPageWords(locale);
  const sum = (minor: bigint | string) => slipSum(locale, minor, digits, currency);
  return [
    interpolate(w.said, { budget: sum(of.plannedMinor) }),
    of.planMinor === null ? null : interpolate(w.saidPlan, { amount: sum(of.planMinor) }),
    of.paceMinor === null || of.paceMinor === of.planMinor ? null : interpolate(w.saidPace, { amount: sum(of.paceMinor) }),
  ]
    .filter(Boolean)
    .join(' ');
}

/** A sum as it is worked out: its figures with their signs, and what it comes to. */
export interface BudgetWorked {
  parts: readonly string[];
  comes: string;
}

/** The two sums the forecast rests on, in figures a person can work out again. A share of a sum comes to whole units while its figures are whole. */
export function budgetSums(
  locale: Locale,
  of: { plannedMinor: bigint; spentMinor: bigint; earnedMinor: bigint; asBudgetedMinor: bigint; atRateMinor: bigint | null },
  digits: number,
): { pace: BudgetWorked | null; plan: BudgetWorked } {
  const [all, spent, worth] = [of.plannedMinor, of.spentMinor, of.earnedMinor];
  const write = budgetAmounts(locale, digits, [all, spent, worth]);
  return {
    pace: of.atRateMinor === null || spent <= worth ? null : { parts: [`${write(all)} ×`, `${write(spent)} ÷`, write(worth)], comes: write(of.atRateMinor) },
    plan: { parts: [`${write(all)} +`, `${write(spent)} −`, write(worth)], comes: write(of.asBudgetedMinor) },
  };
}

/** The currency as it stands small before a large figure: "SAR", «ريال». */
export const moneyUnit = (locale: Locale, currency: string): string => (locale === 'ar' ? ((ar.money.budget.currency as Record<string, string>)[currency] ?? currency) : currency);

/** A figure already written, with its currency: "SAR 118,500.50", «118,500.50 ريال». */
export function budgetIn(locale: Locale, figure: string, currency: string): string {
  const unit = moneyUnit(locale, currency);
  return locale === 'ar' ? `${figure}\u00a0${unit}` : `${unit}\u00a0${figure}`;
}
