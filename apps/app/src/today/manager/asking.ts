import { calendarDaysBetween, type CallAnswer, type OpenQuestion } from '@almodeer/domain';
import { clauseLabel, clausePlace, isolate, type DayWords, type LetterQuestion, type Locale } from '@almodeer/i18n';
import type { Source } from '../../kit';

/** How a question is answered: by one of the dates or rhythms the contract gives, by a yes, with a file that isn't here, or in words. */
export type AskedAs = 'dates' | 'rhythm' | 'approval' | 'file' | 'words';

/** A paper by its letter or number, as a contract names it. A "schedule" with neither is a timetable. */
const FILE = /\b(?:Annex|Appendix|Schedule|Exhibit|Attachment)\s+(?:[A-Z]|\d{1,2})\b|(?:الملحق|المرفق)\s+\(?(?:[A-Zأ-ي]|\d{1,2})\)?(?![\u0621-\u064a\d])/u;

/** The paper a question asks for, by its name in the question itself. */
export const fileOf = (q: OpenQuestion): string | null => FILE.exec(q.question?.text ?? q.findings[0]?.title ?? '')?.[0] ?? null;

const isNeeded = (entry: OpenQuestion['entries'][number]) => entry.kind === 'dependency' && entry.dueOn !== null;

export function askedAs(q: OpenQuestion): AskedAs {
  const ids = (q.options ?? []).map((o) => o.id);
  if (ids.includes('first_date') && ids.includes('second_date')) return 'dates';
  if (ids.includes('two_weekly') && ids.includes('monthly')) return 'rhythm';
  // Something another company owes by a day is in or it isn't.
  if (q.entries.some(isNeeded)) return 'approval';
  return fileOf(q) ? 'file' : 'words';
}

/** The dependency the question rests on, and the day it is needed by. */
export function neededOf(say: DayWords, q: OpenQuestion): { on: string; source: Source } | null {
  const d = q.entries.filter(isNeeded).sort((a, b) => a.dueOn!.localeCompare(b.dueOn!))[0];
  return d ? { on: d.dueOn!, source: { id: `entry:${d.id}`, label: d.label ? say.fill(say.source.dependency, { label: d.label }) : d.title } } : null;
}

export const daysUntil = (today: string, on: string): number => (on >= today ? calendarDaysBetween(today, on) : -calendarDaysBetween(on, today));

/** Where a question's words stand in the contract. Several quotes of one clause are one source. */
export function sourcesOf(locale: Locale, q: OpenQuestion): Source[] {
  const seen = new Set<string>();
  return q.quotes.flatMap((quote) => {
    const label = clausePlace(locale, quote.clause, quote.documentTitle) ?? quote.documentTitle;
    if (seen.has(label)) return [];
    seen.add(label);
    return [{ id: `passage:${quote.passageId}`, label }];
  });
}

/** One of the two dates or rhythms, with the clause that gives it. */
export interface GivenAnswer {
  id: string;
  /** The date itself, for a date. */
  on: string | null;
  words: string;
  source: Source | null;
}

/** The answers the contract itself holds. */
export function givenAnswers(locale: Locale, say: DayWords, q: OpenQuestion): GivenAnswer[] {
  const cited = (label: string | undefined): Source | null => {
    const cite = q.options?.flatMap((o) => o.cites ?? []).find((c) => c.kind === 'clause' && c.label === label);
    const from = q.quotes.find((quote) => quote.passageId === cite?.id);
    return cite && label ? { id: `passage:${cite.id}`, label: clausePlace(locale, label, from?.documentTitle)! } : null;
  };
  const option = (id: string) => q.options?.find((o) => o.id === id)?.words ?? {};
  if (askedAs(q) === 'dates') {
    return ['first_date', 'second_date'].map((id) => {
      const { date = '', clause } = option(id);
      return { id, on: date, words: say.date(date), source: cited(clause) };
    });
  }
  if (askedAs(q) !== 'rhythm') return [];
  const { twoWeekly, monthly } = option('two_weekly');
  return [
    { id: 'two_weekly', on: null, words: say.questions.twoWeekly, source: cited(twoWeekly) },
    { id: 'monthly', on: null, words: say.questions.monthly, source: cited(monthly) },
    { id: 'keep_both', on: null, words: say.questions.both, source: null },
  ];
}

/** A question on the page, in as few words as answer it. One that code can't word keeps the reading's own. */
export function questionTitle(locale: Locale, say: DayWords, q: OpenQuestion): string {
  const kind = askedAs(q);
  if (kind === 'dates') return say.questions.dates;
  if (kind === 'rhythm') return say.questions.rhythm;
  if (kind === 'file') return say.fill(say.questions.file, { file: clauseLabel(locale, fileOf(q)!) });
  // It is the contract's own language, inside a page of either.
  return isolate(q.question?.text ?? q.findings[0]?.title ?? '');
}

/** A question in a letter: its own words, which say what they are about, or the app's where the contract left only an issue. */
export function questionText(say: DayWords, q: OpenQuestion): string {
  const kind = askedAs(q);
  if (q.question) return q.question.text;
  return kind === 'dates' ? say.questions.dates : kind === 'rhythm' ? say.questions.rhythm : (q.findings[0]?.title ?? '');
}

/** Its line on a phone, while the questions stand under each other: when it is needed, or the two answers the contract gives. */
export function questionShort(locale: Locale, say: DayWords, q: OpenQuestion, today: string): string {
  const needed = neededOf(say, q);
  if (needed) return say.needed(daysUntil(today, needed.on));
  const given = givenAnswers(locale, say, q).filter((a) => a.source);
  return given.length > 1 ? say.either(given.map((a) => a.words)) : sourcesOf(locale, q).map((s) => s.label).join(say.comma);
}

/** The question as the letter to the client asks it, in the contract's language. */
export function forLetter(locale: Locale, say: DayWords, q: OpenQuestion, answer: string | null = null): LetterQuestion {
  return { text: questionText(say, q), clauses: sourcesOf(locale, q).map((s) => s.label), neededBy: q.neededBy, answer };
}

/** The key a question that was put to the client has among those that are open. */
export const questionKeyOf = (questionId: string): string => `question:${questionId}`;

/** What was answered today and isn't on the page: an answer given on this visit stays in its question's own place. */
export const answeredBefore = (answered: readonly CallAnswer[] = [], onPage: readonly { key: string }[]): CallAnswer[] => answered.filter((a) => !onPage.some((q) => q.key === questionKeyOf(a.questionId)));

/** Where an answered question's words stand, each clause once. */
export const clausesOf = (locale: Locale, clauses: CallAnswer['clauses']): string[] => [...new Set(clauses.map((c) => clausePlace(locale, c.clause, c.documentTitle) ?? isolate(c.documentTitle)))];
