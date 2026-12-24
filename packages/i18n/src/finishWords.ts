/**
 * When something finishes, in one set of words for every page, file and panel (docs/architecture.md
 * section 3.19). A date is never said without what it rests on: the contract's, "if the rest goes to plan",
 * or "at the pace so far"; a finished project's is the day it was done, which is the day it was delivered
 * where a delivery is recorded (E164), and a milestone's delivered and waiting for its party is said as that
 * and never as a date still to come (E168). The dates are worked out by
 * packages/domain/src/finish.ts and `contractDates` of packages/domain/src/status.ts; this only says them.
 */
import { formatDate, interpolate, pluralise, type Locale } from './format';
import { finishAr } from './messages/finishAr';
import { finishEn } from './messages/finishEn';
import { isolateName } from './names';
import { contractSource, noBreak } from './reportingWords';

const words = (locale: Locale) => (locale === 'ar' ? finishAr : finishEn);

/** How a date is written: in full, with a short month, or with a short month and no year where a line is narrow, never broken across two lines. */
export type DateLength = 'long' | 'medium' | 'short' | 'dayMonth';

const dateOf = (locale: Locale, on: string, style: DateLength): string => (style === 'short' ? noBreak(formatDate(locale, on, 'short')) : formatDate(locale, on, style));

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

/** A date with its label: "At the pace so far: 8 December 2027". */
export const finishDateLabel = (locale: Locale, basis: keyof typeof finishEn.basis, date: string, length: DateLength = 'long'): string =>
  interpolate(words(locale).labelled, { label: finishBasis(locale, basis), date: dateOf(locale, date, length) });

/** Why there is no date, or none at the pace so far. */
export const noDateText = (locale: Locale, reason: keyof typeof finishEn.noDate): string => words(locale).noDate[reason];

/** ", 26 days after its contract date", with the contract date itself when `contract` is given; nothing with no contract date. */
function distance(locale: Locale, days: number | null, contract?: string): string {
  if (days === null) return '';
  const d = words(locale).distance;
  if (days === 0) return d.on;
  return pluralise(locale, days > 0 ? d.after : d.before, Math.abs(days), { contract: contract ? interpolate(d.contract, { date: formatDate(locale, contract, 'long') }) : '' });
}

/** The second date's distance, from the contract date the first has named: ", 99 days after it". */
function distanceAgain(locale: Locale, days: number | null): string {
  if (days === null) return '';
  const d = words(locale).distance.again;
  return days === 0 ? d.on : pluralise(locale, days > 0 ? d.after : d.before, Math.abs(days));
}

/** "Finished on 28 October 2026, 28 days after its contract date", with that date itself when `contract` is given; "Done" with no day recorded. */
export function finishedText(locale: Locale, on: string | null, days: number | null, contract?: string): string {
  if (on === null) return words(locale).doneNoDate;
  return interpolate(words(locale).finished, { date: formatDate(locale, on, 'long'), distance: distance(locale, days, contract) });
}

/**
 * The finish told in full, with the contract date and the client's acceptance on its later day beside it:
 * "Finished on 28 October 2026, 28 days after its contract date, 30 September 2026. Accepted on 3 November
 * 2026." One line, a list or a drawing says `finishedText` alone.
 */
export function finishedInFull(locale: Locale, f: NonNullable<FinishForWords['finished']>, contract?: string): string {
  const said = `${finishedText(locale, f.on, f.days, contract)}.`;
  return f.accepted ? `${said} ${interpolate(words(locale).accepted, { date: formatDate(locale, f.accepted, 'long') })}` : said;
}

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
 * The finish in one or two sentences, every date with its basis and its distance from the contract date:
 * "If the rest goes to plan, Go-live is on 26 September 2027, 26 days after its contract date, 31 August
 * 2027. At the pace so far, it is on 8 December 2027, 99 days after it." One date when the two are the same
 * day; the reason where there is none; for a finished project, the day it finished; for one whose key date's
 * milestone was delivered and waits, that.
 */
export function finishSentence(locale: Locale, f: FinishForWords): string {
  const w = words(locale);
  if (f.finished) return finishedInFull(locale, f.finished, f.contract?.date);
  if (f.delivered) return `${deliveredText(locale, f.delivered)}.`;
  if (!f.restToPlan) return noDateText(locale, f.noDate ?? 'no_schedule');
  const name = f.key ? interpolate(w.named, { name: isolateName(locale, f.key.name) }) : w.theFinish;
  const first = interpolate(w.sentence, { name, date: formatDate(locale, f.restToPlan.on, 'long'), distance: distance(locale, f.restToPlan.days, f.contract?.date) });
  if (f.oneDate) return first;
  if (f.atPace) return `${first} ${interpolate(w.paceSentence, { date: formatDate(locale, f.atPace.on, 'long'), distance: distanceAgain(locale, f.atPace.days) })}`;
  return f.noDate ? `${first} ${noDateText(locale, f.noDate)}` : first;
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
 * "due 15 June or 22 June 2027; the contract gives two dates", the earlier first. `sources` adds where the
 * contract gives each, for the person who settles it; `start` begins the line with it: "Due 15 June 2027".
 */
export function contractDateText(
  locale: Locale,
  d: { due: string; source?: string | null; other: { date: string; source?: string | null } | null },
  options: { length?: DateLength; sources?: boolean; start?: boolean } = {},
): string {
  if (options.start) {
    const text = contractDateText(locale, d, { ...options, start: false });
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  const w = words(locale);
  const length = options.length ?? 'long';
  const written = (date: string, source: string | null | undefined, style: DateLength | 'dayMonth') =>
    options.sources && source ? interpolate(w.withSource, { date: dateOf(locale, date, style), source: contractSource(locale, source) }) : dateOf(locale, date, style);
  if (!d.other) return interpolate(w.due, { date: written(d.due, d.source, length) });
  const [a, b] = [{ date: d.due, source: d.source }, d.other].sort((x, y) => x.date.localeCompare(y.date)) as [{ date: string; source?: string | null }, { date: string; source?: string | null }];
  // Each date is in full where its source stands beside it.
  const first = options.sources ? length : firstOfTwo(a.date, b.date, length);
  return interpolate(w.dueTwo, { first: written(a.date, a.source, first), second: written(b.date, b.source, length) });
}

/** How the first of two dates is written: the year is said once when both share it. */
function firstOfTwo(first: string, second: string, length: DateLength): DateLength | 'dayMonth' {
  if (first.slice(0, 4) !== second.slice(0, 4)) return length;
  return length === 'long' ? 'dayMonth' : length === 'medium' ? 'short' : length;
}

/**
 * The day something is due, inside a sentence with its own words: "15 Jun", or "15 Jun or 22 Jun" while
 * the contract gives two dates for it and neither is settled.
 */
export function dueDayText(locale: Locale, due: string, other: string | null | undefined, length: DateLength = 'long'): string {
  if (!other) return formatDate(locale, due, length);
  const [a, b] = [due, other].sort() as [string, string];
  return interpolate(words(locale).twoDays, { first: dateOf(locale, a, firstOfTwo(a, b, length)), second: dateOf(locale, b, length) });
}

/**
 * What a drawing of open milestones says of where it puts them, under it: on the day each is expected if the
 * rest goes to plan and, where `pace` says some are a release's, at the pace so far.
 */
export const milestonesDrawnText = (locale: Locale, pace: boolean): string => words(locale).drawn[pace ? 'withPace' : 'restToPlan'];

/** How many contract dates are already missed, are expected to be, or were met after their day: never one count for two of them. */
export const missedCountText = (locale: Locale, which: 'missed' | 'expected' | 'metLate', count: number): string =>
  pluralise(locale, words(locale)[which === 'expected' ? 'expectedMissed' : which], count);
