/**
 * The words of the sponsor's home, the project manager's note, comments and the title of the
 * project's confidence trend (docs/reports-and-sponsor.md sections 5.5, 9.7, 11 and 11.2),
 * composed from what the server computed. Names, clauses and words in another language keep their
 * own direction inside an Arabic sentence; counts take the plural forms Arabic grammar sets.
 */
import { contractDateText, deliveredText, expectedText, finishedText, type DeliveredForWords, type FinishForWords } from './finishWords';
import { formatDate, interpolate, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { joinList } from './names';
import { forecastSentence, projectStatusWord, type ForecastForWords, type ProjectStatusWord } from './reportingWords';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).sponsor;
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

// ---------------------------------------------------------------------------------------------
// The sponsor's home
// ---------------------------------------------------------------------------------------------

/** Block 1's sentence: the status word, then the forecast's sentence as everyone but the managers reads it; a finished project's finish alone. */
export function sponsorStatusSentence(locale: Locale, status: ProjectStatusWord, forecast: ForecastForWords | null): string {
  const word = projectStatusWord(locale, status);
  if (!forecast) return `${word}.`;
  // "Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.", never "Finished. Finished on…".
  if (status === 'finished') return forecastSentence(locale, forecast, 'other');
  return interpolate(words(locale).home.statusSentence, { status: word, forecast: forecastSentence(locale, forecast, 'other') });
}

/**
 * A project's finish on the sponsor's list, on one line: "Likely 8 December 2027, at the pace so far · contract
 * 31 August 2027". With no pace measured, the date if the rest goes to plan, which is not called likely; with no
 * date at all, that it is too early to say; while its key date's milestone is delivered and waits, that; and
 * once finished, the day it finished alone.
 */
export function sponsorFinishLine(locale: Locale, f: FinishForWords): string {
  const w = words(locale).home.projects;
  if (f.finished) return finishedText(locale, f.finished.on, f.finished.days, f.contract?.date);
  const when = f.delivered ? deliveredText(locale, f.delivered) : f.atPace ? interpolate(w.likely, { date: longDate(locale, f.atPace.on) }) : f.restToPlan ? interpolate(w.restToPlan, { date: longDate(locale, f.restToPlan.on) }) : w.tooEarly;
  return f.contract ? `${when} · ${interpolate(w.contract, { date: longDate(locale, f.contract.date) })}` : when;
}

/** A milestone as block 2 reads it (packages/domain `MilestoneDates`). */
export interface MilestoneForWords {
  name: string;
  done: boolean;
  due: string | null;
  other: { date: string } | null;
  restToPlan: string | null;
  atPace: string | null;
  late: boolean;
  after: boolean;
  /** Delivered, and waiting for its party: neither late nor expected. */
  delivered?: DeliveredForWords;
}

/**
 * Block 2's title, about the open milestone that matters most: the earliest past its due date;
 * failing that, the earliest expected after its due date; failing that, the next. When it is expected is
 * always said with what that rests on, and a milestone the contract gives two dates for with both. One
 * delivered and waiting for its party is said only when no other is open. With none open, or none at all, the block's line stands as its title.
 */
export function milestonesTitle(locale: Locale, milestones: readonly MilestoneForWords[]): string {
  const m = words(locale).home.milestones;
  if (milestones.length === 0) return m.none;
  const byDue = (a: MilestoneForWords, b: MilestoneForWords) => (a.due ?? '').localeCompare(b.due ?? '');
  const waits = milestones.filter((x) => !x.done && x.delivered).sort(byDue)[0];
  const open = milestones.filter((x) => !x.done && !x.delivered);
  if (open.length === 0) return waits ? interpolate(m.delivered, { milestone: own(locale, waits.name), delivered: deliveredText(locale, waits.delivered!) }) : m.allDone;
  const day = (x: MilestoneForWords) => x.restToPlan ?? x.atPace ?? x.due ?? '9999-12-31';
  const late = open.filter((x) => x.late).sort(byDue)[0];
  const after = open.filter((x) => x.after).sort(byDue)[0];
  const next = [...open].sort((a, b) => day(a).localeCompare(day(b)))[0]!;
  const x = late ?? after ?? next;
  const expected = expectedText(locale, x);
  const params = { milestone: own(locale, x.name), expected: expected ?? '', due: x.due ? longDate(locale, x.due) : '' };
  if (x.due && x.other) {
    // Both dates of the contract, whichever side of them it is expected: neither is settled.
    const dates = contractDateText(locale, { due: x.due, other: x.other });
    return interpolate(x.late ? (expected ? m.lateTwo : m.lateTwoNoDate) : expected ? m.two : m.twoNoDate, { ...params, dates });
  }
  if (late) return interpolate(expected ? m.late : m.lateNoDate, params);
  if (after) return interpolate(m.expectedAfter, params);
  if (!expected) return interpolate(x.due ? m.nextDue : m.nextNoDate, params);
  return interpolate(x.due ? m.next : m.nextNoDue, params);
}

/** One of the top three risks, after its title: its rating, then who owns it and when it is reviewed. */
export function riskLines(
  locale: Locale,
  risk: { likelihood: string | null; impact: string | null; owner: string | null; reviewOn: string | null; hasResponse: boolean },
): { rating: string; line: string } {
  const r = words(locale).home.risks;
  const rating = risk.likelihood && risk.impact ? interpolate(r.rating, { likelihood: risk.likelihood, impact: risk.impact }) : r.unrated;
  const owner = risk.owner ? interpolate(r.owner, { owner: own(locale, risk.owner) }) : r.noOwner;
  const review = risk.reviewOn ? interpolate(r.reviewBy, { date: longDate(locale, risk.reviewOn) }) : r.noReview;
  return { rating, line: interpolate(risk.hasResponse ? r.line : r.lineNoResponse, { owner, review, response: r.noResponse }) };
}

// ---------------------------------------------------------------------------------------------
// The note and comments
// ---------------------------------------------------------------------------------------------

/** "Layla Haddad, 10 March 2027, written when the status was At risk." */
export function noteMeta(locale: Locale, note: { byName: string; on: string; under: ProjectStatusWord }): string {
  return interpolate(words(locale).note.meta, { name: own(locale, note.byName), date: longDate(locale, note.on), status: projectStatusWord(locale, note.under) });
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
