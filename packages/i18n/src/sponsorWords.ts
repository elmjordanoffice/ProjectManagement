/**
 * The words of the sponsor's home, the project manager's note, comments and the title of the
 * project's confidence trend (docs/reports-and-sponsor.md sections 5.5, 9.7, 11 and 11.2),
 * composed from what the server computed. Names, clauses and words in another language keep their
 * own direction inside an Arabic sentence; counts take the plural forms Arabic grammar sets.
 */
import { formatDate, interpolate, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { joinList } from './names';
import { noStatusSaid } from './reportHomeWords';
import { forecastSentence, projectStatusWord, type ForecastForWords, type ForecastReader, type ProjectStatusWord } from './reportingWords';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).sponsor;
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

// ---------------------------------------------------------------------------------------------
// The sponsor's home
// ---------------------------------------------------------------------------------------------

/** Block 1's sentence: the status word, then the forecast's sentence as everyone but the managers reads it; a finished project's finish alone. */
export function sponsorStatusSentence(locale: Locale, status: ProjectStatusWord | null, forecast: ForecastForWords | null, reader: Exclude<ForecastReader, 'manager'> = 'other'): string {
  const word = status && projectStatusWord(locale, status);
  if (!forecast) return word ? `${word}.` : noStatusSaid(locale, null);
  // With no status yet, that and why. A client's report says nothing of a status that isn't there.
  if (!word) return [reader === 'client' ? null : noStatusSaid(locale, null), forecastSentence(locale, forecast, reader)].filter(Boolean).join(' ');
  // "Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.", never "Finished. Finished on…".
  if (status === 'finished') return forecastSentence(locale, forecast, reader);
  return interpolate(words(locale).home.statusSentence, { status: word, forecast: forecastSentence(locale, forecast, reader) });
}

// ---------------------------------------------------------------------------------------------
// The note and comments
// ---------------------------------------------------------------------------------------------

/** "Layla Haddad, 10 March 2027, written when the status was At risk.", or without its end where there was no status then. */
export function noteMeta(locale: Locale, note: { byName: string; on: string; under: ProjectStatusWord | null }): string {
  const { meta, metaAlone } = words(locale).note;
  const by = { name: own(locale, note.byName), date: longDate(locale, note.on) };
  return note.under ? interpolate(meta, { ...by, status: projectStatusWord(locale, note.under) }) : interpolate(metaAlone, by);
}

/** A comment's author and the project's day it was written. */
export function commentMeta(locale: Locale, comment: { authorName: string; on: string }): string {
  return interpolate(words(locale).comments.meta, { name: own(locale, comment.authorName), date: longDate(locale, comment.on) });
}

/** The subject of a thread, as its box names who can read it. A report names the roles it is shared with on our side. */
export type CommentSubject = { kind: 'status' } | { kind: 'risk' } | { kind: 'decision' } | { kind: 'report'; team: boolean; sponsor: boolean };

/** "The project manager, the co-manager, the team and the sponsor can read this.", composed for the subject. */
export function commentReaders(locale: Locale, subject: CommentSubject): string {
  const r = words(locale).comments.readers;
  if (subject.kind !== 'report') return r[subject.kind];
  if (subject.team && subject.sponsor) return r.reportTeamAndSponsor;
  if (subject.team) return r.reportTeam;
  if (subject.sponsor) return r.reportSponsor;
  return r.reportManagers;
}

// ---------------------------------------------------------------------------------------------
// The project's confidence trend
// ---------------------------------------------------------------------------------------------

/** What the trend says in one line: which way it goes from last week to this week. */
export function trendTitle(locale: Locale, points: readonly { count: number }[]): string {
  const t = words(locale).trend;
  const now = points.at(-1)?.count ?? 0;
  const before = points.at(-2)?.count ?? 0;
  if (now === 0) return before === 0 ? t.none : pluralise(locale, t.gone, before);
  if (now > before) return pluralise(locale, t.up, now);
  if (now < before) return pluralise(locale, t.down, now);
  return pluralise(locale, t.same, now);
}

/** The drawing as it is heard: "By week: none from the week of 14 February, 1 from the week of 28 February and 3 this week." `begin` is where a count becomes another one. */
export function trendHeard(locale: Locale, points: readonly { weekOf: string; count: number }[], begin: readonly number[]): string {
  const t = words(locale).trend;
  const said = begin.map((i) => {
    const { weekOf, count } = points[i]!;
    const date = longDate(locale, weekOf);
    if (i === points.length - 1) return count === 0 ? t.noneNow : pluralise(locale, t.now, count);
    return count === 0 ? interpolate(t.noneFrom, { date }) : pluralise(locale, t.from, count, { date });
  });
  return interpolate(t.heard, { counts: joinList(locale, said) });
}
