/**
 * When something finishes, in one set of words for every page, file and panel (docs/architecture.md
 * section 3.19). A date is never said without what it rests on: the contract's, "if the rest goes to plan",
 * or "at the pace so far"; a finished project's is the day it was done, which is the day it was delivered
 * where a delivery is recorded (E164), and a milestone's delivered and waiting for its party is said as that
 * and never as a date still to come (E168). The dates are worked out by
 * packages/domain/src/finish.ts and `contractDates` of packages/domain/src/status.ts; this only says them.
 */
import { bothDays, eitherOf } from './bothDays';
import { dayOffInFull, dayOffText, type OffDay } from './dayOff';
import { formatDate, interpolate, pluralise, type Locale } from './format';
import { finishAr } from './messages/finishAr';
import { finishEn } from './messages/finishEn';
import { isolateName } from './names';
import { contractSource, noBreak } from './reportingWords';

const words = (locale: Locale) => (locale === 'ar' ? finishAr : finishEn);

/** How a date is written: in full, with a short month, or with a short month and no year where a line is narrow, never broken across two lines. */
export type DateLength = 'long' | 'medium' | 'short' | 'dayMonth';

const dateOf = (locale: Locale, on: string, style: DateLength): string => (style === 'short' ? noBreak(formatDate(locale, on, 'short')) : formatDate(locale, on, style));

const WITHOUT_YEAR: Readonly<Record<DateLength, DateLength>> = { long: 'dayMonth', medium: 'short', short: 'short', dayMonth: 'dayMonth' };

/** How the first of two dates is written: the year is said once when both share it. */
const firstOfTwo = (first: string, second: string, length: DateLength): DateLength => (first.slice(0, 4) === second.slice(0, 4) ? WITHOUT_YEAR[length] : length);

/** A finish date and how many calendar days it falls after the contract date. */
interface DateForWords {
  on: string;
  days: number | null;
}

/** The parts of a finish its words read (packages/domain `Finish`). */
export interface FinishForWords {
  key: { name: string } | null;
  contract: { date: string; source: string | null } | null;
  finished: { on: string | null; days: number | null; accepted?: string } | null;
  restToPlan: DateForWords | null;
  atPace: DateForWords | null;
  oneDate: boolean;
  noDate: keyof typeof finishEn.noDate | null;
  /** Delivered, and waiting for its party: said in place of the dates it is expected. */
  delivered?: DeliveredForWords;
}

/** A delivery that waits, as its words read it (packages/domain `Delivered`). `to` is left out where the reader is not told whom it waits for. */
export interface DeliveredForWords {
  on: string;
  daysAfter: number | null;
  to?: 'client' | 'party' | null;
}

/** A date's label: "Contract date", "If the rest goes to plan", "At the pace so far", "Finished". */
export const finishBasis = (locale: Locale, basis: keyof typeof finishEn.basis): string => words(locale).basis[basis];

/** Why there is no date, or none at the pace so far. */
export const noDateText = (locale: Locale, reason: keyof typeof finishEn.noDate): string => words(locale).noDate[reason];

/** What is known of go-live while no work leads to it: the contract's date, and the day the open work ends, where each is known. */
export interface UnlinkedForWords {
  contract: { date: string; source?: string | null; other?: string | null; /** The contract's own day, where that is a day off. */ off?: OffDay | null } | null;
  unlinked?: { workEnds: string | null };
}

/** "No work leads to go-live yet", and the way on: "Choose what go-live waits for", or "Add a task" where there is nothing to choose from. */
export const unlinkedWords = (locale: Locale): { title: string; act: string; add: string; until: string } => words(locale).unlinked;

/** "Make go-live wait for: Train the staff", the last of the open work linked to it in one press. */
export const waitForText = (locale: Locale, name: string): string => interpolate(words(locale).unlinked.wait, { name: isolateName(locale, name) });

/** The same words of any other milestone of the contract, whose name stands beside them: "No work leads to it yet", "Choose what it waits for". */
export const unlinkedItsWords = (locale: Locale): { title: string; act: string } => ({ title: words(locale).unlinked.it, act: words(locale).unlinked.actIt });

/** "Make it wait for: Test the forms", the one task that fits a milestone by its name or its phase. */
export const itWaitsForText = (locale: Locale, name: string): string => interpolate(words(locale).unlinked.waitIt, { name: isolateName(locale, name) });

/** All the milestones of the contract that no work leads to, on one line: by its name where it is one, else how many there are. */
export const unlinkedLine = (locale: Locale, names: readonly string[]): string =>
  names.length === 1 ? interpolate(words(locale).unlinked.named, { name: isolateName(locale, names[0]!) }) : pluralise(locale, words(locale).unlinked.several, names.length);

/** What is said of them together: go-live alone in the words of its own, one other by its name, and several by how many there are. */
export function unlinkedOfThem(locale: Locale, them: readonly { name: string; goLive: boolean }[]): { title: string; act: string; until: string } {
  const [one, ...others] = them;
  if (one?.goLive && !others.length) return unlinkedWords(locale);
  const all = unlinkedAllWords(locale);
  return { title: unlinkedLine(locale, them.map(({ name }) => name)), act: others.length ? all.act : unlinkedItsWords(locale).act, until: all.until };
}

/** The way on from that line to all of them, and what the plan can't say until some work comes before each. */
export const unlinkedAllWords = (locale: Locale): { act: string; until: string } => ({ act: words(locale).unlinked.actSeveral, until: words(locale).unlinked.untilSeveral });

/** How long a page writes these days: without the year while that is `today`'s, as `slipDay` does. A report is kept, so it passes no `today` and has each year. */
export const yearlessOn = (today: string | undefined, ...days: readonly string[]): 'dayMonth' | 'long' => (today && days.every((on) => on.slice(0, 4) === today.slice(0, 4)) ? 'dayMonth' : 'long');

/** Under that: "The contract asks for 30 September 2027. The work ends on 30 November 2027 if the rest goes to plan.", on a page (`today`) without this year. */
export function unlinkedDates(locale: Locale, { contract, unlinked }: UnlinkedForWords, today?: string): string {
  const w = words(locale).unlinked;
  const long = (on: string) => dateOf(locale, on, yearlessOn(today, on));
  const day =
    contract &&
    (contract.other
      ? dueDayText(locale, contract.date, contract.other, yearlessOn(today, contract.date, contract.other))
      : contract.off
        ? dayOffText(locale, contract.off, { day: long, near: (on) => dateOf(locale, on, 'dayMonth'), source: contract.source ? contractSource(locale, contract.source) : null })
        : contractDay(locale, contract, yearlessOn(today, contract.date)));
  return [day ? interpolate(w.contract, { date: day }) : null, unlinked?.workEnds ? interpolate(w.ends, { date: long(unlinked.workEnds) }) : null].filter(Boolean).join(' ');
}

/** Why a project has no status yet while its plan can't say when it finishes: its Schedule has no task, or no work in it leads to go-live. What builds up against it is said by `firstStatusLines`. */
export const noStatusWhy = (locale: Locale, reason: 'no_schedule' | 'unlinked', forecast: UnlinkedForWords | null, today?: string): string =>
  reason === 'unlinked' && forecast ? [`${unlinkedWords(locale).title}.`, unlinkedDates(locale, forecast, today)].filter(Boolean).join(' ') : noDateText(locale, reason);

const contractDay = (locale: Locale, { date, source }: { date: string; source?: string | null }, length: DateLength): string =>
  source ? interpolate(words(locale).withSource, { date: dateOf(locale, date, length), source: contractSource(locale, source) }) : dateOf(locale, date, length);

/** ", 26 days after its contract date", with the contract date itself when `contract` is given; nothing with no contract date. */
function distance(locale: Locale, days: number | null, contract?: string, off?: OffDay | null): string {
  if (days === null) return '';
  const d = words(locale).distance;
  if (days === 0) return d.on;
  return pluralise(locale, days > 0 ? d.after : d.before, Math.abs(days), { contract: contract ? interpolate(d.contract, { date: off ? dayOffInFull(locale, off) : formatDate(locale, contract, 'long') }) : '' });
}

/** "Finished on 28 October 2026, 28 days after its contract date", with that date itself when `contract` is given, and the contract's own day (`off`) where that is a day off; "Done" with no day recorded. */
export function finishedText(locale: Locale, on: string | null, days: number | null, contract?: string, off?: OffDay | null): string {
  if (on === null) return words(locale).doneNoDate;
  return interpolate(words(locale).finished, { date: formatDate(locale, on, 'long'), distance: distance(locale, days, contract, off) });
}

/**
 * The finish told in full, with the contract date and the client's acceptance on its later day beside it:
 * "Finished on 28 October 2026, 28 days after its contract date, 30 September 2026. Accepted on 3 November
 * 2026." One line, a list or a drawing says `finishedText` alone.
 */
export function finishedInFull(locale: Locale, f: NonNullable<FinishForWords['finished']>, contract?: string, off?: OffDay | null): string {
  const said = `${finishedText(locale, f.on, f.days, contract, off)}.`;
  return f.accepted ? `${said} ${interpolate(words(locale).accepted, { date: formatDate(locale, f.accepted, 'long') })}` : said;
}

/** The day the client accepted it, in a line of its own. */
export const acceptedOn = (locale: Locale, on: string): string => interpolate(words(locale).clientAccepted, { date: formatDate(locale, on, 'long') });

/**
 * A milestone delivered and waiting for its party (E168), for every page, file and report: "Delivered on 10 March
 * 2027, waiting for the client", or "Delivered on 20 March 2027, 5 days after its date, waiting for the client" when
 * it was late. Another party is named where `party` gives its name; one owed to nobody waits only to be marked done.
 */
export function deliveredText(locale: Locale, d: DeliveredForWords, options: { party?: string | null; length?: DateLength } = {}): string {
  const w = words(locale).delivered;
  const delivered = deliveredOnText(locale, d, options.length);
  if (d.to === null) return interpolate(w.nobody, { delivered });
  if (d.to === 'client') return interpolate(w.client, { delivered });
  return d.to === 'party' && options.party ? interpolate(w.party, { delivered, party: isolateName(locale, options.party) }) : interpolate(w.acceptance, { delivered });
}

/** The day alone, where there is no room for the rest, as beside a mark on a track: "Delivered on 10 Mar 2027". */
export const deliveredDayText = (locale: Locale, on: string, length: DateLength = 'long'): string => deliveredOnText(locale, { on, daysAfter: null }, length);

const deliveredOnText = (locale: Locale, d: { on: string; daysAfter: number | null }, length: DateLength = 'long'): string => {
  const w = words(locale).delivered;
  return interpolate(w.on, { date: dateOf(locale, d.on, length), after: d.daysAfter ? pluralise(locale, w.after, d.daysAfter) : '' });
};

/**
 * The same to the one who answers it, the client's own representative: "Delivered on 10 March 2027. Your answer is
 * due by 24 March.", by the review's last day where the contract gives one. Null when they were not asked yet, so
 * their page says nothing of a delivery (packages/domain `PartyDelivery`).
 */
export function deliveredToYouText(locale: Locale, d: { on: string | null; daysAfter: number | null; answerBy: string | null }, today: string, length: DateLength = 'long'): string | null {
  if (d.on === null) return null;
  const w = words(locale).delivered;
  const delivered = deliveredOnText(locale, { on: d.on, daysAfter: d.daysAfter }, length);
  if (d.answerBy === null) return interpolate(w.yours, { delivered });
  return interpolate(d.answerBy < today ? w.yoursWasBy : w.yoursBy, { delivered, day: dateOf(locale, d.answerBy, firstOfTwo(d.on, d.answerBy, length)) });
}

/**
 * The finish on one short line: "26 September 2027 if the rest goes to plan, or 8 December 2027 at the pace
 * so far", "Finished on 28 October 2026, 28 days after its contract date", "Delivered on 10 March 2027, waiting
 * for the client", or the reason there is no date.
 */
export function finishLine(locale: Locale, f: FinishForWords, length: DateLength = 'long'): string {
  if (f.finished) return finishedText(locale, f.finished.on, f.finished.days);
  if (f.delivered) return deliveredText(locale, f.delivered, { length });
  return expectedText(locale, { restToPlan: f.restToPlan?.on ?? null, atPace: f.oneDate ? null : (f.atPace?.on ?? null) }, length) ?? noDateText(locale, f.noDate ?? 'no_schedule');
}

/** When something is expected, each date with its basis; null with no date to give. */
export function expectedText(locale: Locale, dates: { restToPlan: string | null; atPace: string | null }, length: DateLength = 'long'): string | null {
  const w = words(locale);
  const first = dates.restToPlan ? interpolate(w.restToPlan, { date: dateOf(locale, dates.restToPlan, length) }) : null;
  const second = dates.atPace ? interpolate(w.atPace, { date: dateOf(locale, dates.atPace, length) }) : null;
  return first && second ? interpolate(w.both, { first, second }) : (first ?? second);
}

/** "Done 4 February 2027", or "Done" when no day is recorded: a planned day is never given in its place. */
export const doneText = (locale: Locale, on: string | null, length: DateLength = 'long'): string =>
  on ? interpolate(words(locale).done, { date: dateOf(locale, on, length) }) : words(locale).doneNoDate;

/**
 * A contract date: "due 15 June 2027", or both dates while the contract gives two and neither is settled,
 * "due 15 or 22 June 2027; the contract gives two dates", the earlier first. `sources` adds where the
 * contract gives each, for the person who settles it; `start` begins the line with it: "Due 15 June 2027".
 * One that falls on a day off (`off`) is said with its working day: "due 15 May 2027 (a Saturday, so by 13 May)".
 */
export function contractDateText(
  locale: Locale,
  d: { due: string; source?: string | null; other: { date: string; source?: string | null } | null; off?: OffDay | null },
  options: { length?: DateLength; sources?: boolean; start?: boolean } = {},
): string {
  if (options.start) {
    const text = contractDateText(locale, d, { ...options, start: false });
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  const w = words(locale);
  const length = options.length ?? 'long';
  const written = (at: { date: string; source?: string | null }) =>
    options.sources && at.source ? interpolate(w.withSource, { date: dateOf(locale, at.date, length), source: contractSource(locale, at.source) }) : dateOf(locale, at.date, length);
  const here = { date: d.due, source: d.source };
  if (!d.other && d.off) {
    const source = options.sources && d.source ? contractSource(locale, d.source) : null;
    return interpolate(w.due, { date: dayOffText(locale, d.off, { day: (on) => dateOf(locale, on, length), near: (on) => dateOf(locale, on, WITHOUT_YEAR[length]), source }) });
  }
  if (!d.other) return interpolate(w.due, { date: written(here) });
  // Each date is in full where its source stands beside it.
  const [first, second] = here.date < d.other.date ? [here, d.other] : [d.other, here];
  const dates = options.sources ? eitherOf(locale, written(first), written(second)) : dueDayText(locale, d.due, d.other.date, length);
  return interpolate(w.dueTwo, { dates });
}

/**
 * The day something is due, inside a sentence with its own words: "15 Jun", or "15 or 22 Jun" while
 * the contract gives two dates for it and neither is settled.
 */
export function dueDayText(locale: Locale, due: string, other: string | null | undefined, length: DateLength = 'long'): string {
  if (!other) return formatDate(locale, due, length);
  return bothDays(locale, due, other, { day: (on) => dateOf(locale, on, length), first: (on) => dateOf(locale, on, WITHOUT_YEAR[length]) });
}
