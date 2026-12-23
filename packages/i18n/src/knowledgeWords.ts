/**
 * The words of Knowledge (docs/knowledge-and-archive.md sections 3.2 and 13 to 15), composed from
 * what packages/domain and the database computed; nothing here computes a figure. A count that can be
 * nought has a sentence of its own. Names written in English keep their own direction in an Arabic
 * line, and no line guesses anyone's gender.
 */
import { budgetAmount } from './moneyWords';
import { formatDate, formatNumber, interpolate, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { joinList } from './names';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).knowledge;
// The stages' own words, as the archive names them: «التنفيذ» for Delivering, the word of the Run space.
const stages = (locale: Locale) => (locale === 'ar' ? ar : en).archive.stages;
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

export type KnowledgeStage = 'initiating' | 'planning' | 'executing' | 'closing';
export const KNOWLEDGE_STAGES: readonly KnowledgeStage[] = ['initiating', 'planning', 'executing', 'closing'];

/** A counted phrase of Knowledge: lessons, projects, guides, terms, contacts, client questions, template files, more. */
export function knowledgePhrase(locale: Locale, kind: keyof ReturnType<typeof words>['phrases'], n: number): string {
  return pluralise(locale, words(locale).phrases[kind], n);
}

/** Knowledge → Lessons' answer: "3 lessons shared from 1 project; none added in the last 30 days.", or the sentence for none. */
export function orgLessonsSentence(locale: Locale, f: { lessons: number; projects: number; recent: number }): string {
  const w = words(locale).lessons;
  if (f.lessons === 0) return w.none;
  return interpolate(f.recent === 0 ? w.sentenceNoneRecent : w.sentence, {
    lessons: knowledgePhrase(locale, 'lessons', f.lessons),
    projects: knowledgePhrase(locale, 'projects', f.projects),
    recent: formatNumber(locale, f.recent),
  });
}

/**
 * The four bars' title: "most" for a stage with more than half of the lessons, "more than any other" for
 * the largest that has not, the stages that share the largest number, or null when no stage has one.
 * `total` counts every lesson, those recorded in no known stage too.
 */
export function stageBarsTitle(locale: Locale, counts: Readonly<Record<KnowledgeStage, number>>, total: number = KNOWLEDGE_STAGES.reduce((n, s) => n + counts[s], 0)): string | null {
  const w = words(locale).lessons.bars;
  const most = Math.max(...KNOWLEDGE_STAGES.map((s) => counts[s]));
  if (most === 0) return null;
  const top = KNOWLEDGE_STAGES.filter((s) => counts[s] === most);
  if (top.length === KNOWLEDGE_STAGES.length) return w.even;
  const stage = joinList(locale, top.map((s) => stages(locale)[s]));
  return interpolate(top.length > 1 ? w.tied : most * 2 > total ? w.title : w.more, { stage });
}

/** One bar's label: "Delivering: 3". */
export function stageBarLabel(locale: Locale, stage: KnowledgeStage, count: number): string {
  return interpolate(words(locale).lessons.bars.bar, { stage: stages(locale)[stage], count: formatNumber(locale, count) });
}

/** The bars' text equivalent. */
export function stageBarsText(locale: Locale, counts: Readonly<Record<KnowledgeStage, number>>): string {
  const w = words(locale).lessons.bars;
  return interpolate(w.text, { parts: KNOWLEDGE_STAGES.map((s) => stageBarLabel(locale, s, counts[s])).join(w.partsJoin) });
}

/** "Recorded on 23 November 2026, in the management stage Delivering": the stage a manager had set that day (E167). */
export function recordedLine(locale: Locale, on: string, stage: KnowledgeStage | null): string {
  const w = words(locale).lessons;
  return stage ? interpolate(w.recorded, { date: longDate(locale, on), stage: stages(locale)[stage] }) : longDate(locale, on);
}

/** A lesson's cost or saving: "Cost: SAR 64,000.00, four weeks of the test environment and the team on standby". */
export function costOrSavingLine(locale: Locale, c: { kind: 'cost' | 'saving'; amountMinor: number; currency: string; how: string | null }, digits: number): string {
  const line = costOrSavingAmount(locale, c, digits);
  return c.how ? interpolate(words(locale).costOrSaving.withHow, { line, how: c.how }) : line;
}

/**
 * The cost or saving without how it was worked out: "Saving: SAR 18,000.00". Where the note may be in
 * another language than the page, it goes on a line of its own, in its own direction, rather than
 * after a comma in the middle of a line.
 */
export function costOrSavingAmount(locale: Locale, c: { kind: 'cost' | 'saving'; amountMinor: number; currency: string }, digits: number): string {
  return interpolate(words(locale).costOrSaving.line[c.kind], { amount: budgetAmount(locale, String(c.amountMinor), digits, c.currency) });
}

/** What matched, kept as keys by the server, in the reader's language. */
export type FitReasonWords =
  | { kind: 'client'; client: string }
  | { kind: 'term'; term: string; record: { kind: keyof ReturnType<typeof words>['offers']['why']['term']; title: string } }
  | { kind: 'approach'; approachName: string };

export function fitReasonLine(locale: Locale, r: FitReasonWords): string {
  const w = words(locale).offers.why;
  switch (r.kind) {
    case 'client':
      return interpolate(w.client, { client: own(locale, r.client) });
    case 'term':
      // The record's title is quoted inside a sentence, so its own closing stop goes; it is set apart, so an English title keeps
      // its own direction and the closing » and the sentence's stop stay outside it.
      return interpolate(w.term[r.record.kind], { term: own(locale, r.term), title: own(locale, r.record.title.trim().replace(/[.!?؟]+$/, '')) });
    case 'approach':
      return interpolate(w.approach, { approach: r.approachName });
  }
}

/**
 * "From other projects"'s answer: how many lessons may help, or that none fits yet; once some are
 * answered, how many of them are still to answer, so the count never reads as the cards listed.
 */
export function offersSentence(locale: Locale, n: number, open: number = n): string {
  const w = words(locale).offers;
  const s = w.sentence;
  const first = n === 0 && s.zero ? s.zero : pluralise(locale, s, n);
  if (n === 0 || open >= n) return first;
  const rest = open === 0 && w.open.zero ? w.open.zero : pluralise(locale, w.open, open);
  // Arabic joins the two as one sentence, with a comma and «و».
  return locale === 'ar' ? `${first.replace(/\.$/, '،')} ${rest}` : `${first} ${rest}`;
}

/** The Library's answer: its counts by kind and how many are due for a check, or that it is empty. */
export function librarySentence(locale: Locale, c: { guide: number; term: number; contact: number; client_question: number; template_file: number; due: number }): string {
  const w = words(locale).library;
  if (c.guide + c.term + c.contact + c.client_question + c.template_file === 0) return w.empty;
  const params = {
    guides: knowledgePhrase(locale, 'guides', c.guide),
    terms: knowledgePhrase(locale, 'terms', c.term),
    contacts: knowledgePhrase(locale, 'contacts', c.contact),
    questions: knowledgePhrase(locale, 'questions', c.client_question),
    files: knowledgePhrase(locale, 'templateFiles', c.template_file),
    due: formatNumber(locale, c.due),
  };
  return interpolate(c.due === 0 ? w.noneDue : c.due === 1 ? w.sentenceOneDue : w.sentence, params);
}

/** What an item of the Library is called: a term by its own name in the reader's language, anything else by its title. */
export function termName(locale: Locale, item: { kind: string; title: string; fields?: Readonly<Record<string, unknown>> | null }): string {
  const name = item.kind === 'term' ? item.fields?.[locale === 'ar' ? 'arabic' : 'english'] : null;
  return typeof name === 'string' && name.trim() ? name.trim() : item.title;
}

/** When an item is to be checked, or since when it has been due for its check. */
export function reviewLine(locale: Locale, item: { reviewOn: string; due: boolean }): string {
  const w = words(locale).library;
  return interpolate(item.due ? w.dueSince : w.reviewLine, { date: longDate(locale, item.reviewOn) });
}

/** "Showing 20 of 43" over a list cut short; null when it is whole. */
export function shownOfLine(locale: Locale, shown: number, count: number): string | null {
  return shown < count ? interpolate(words(locale).library.shownOf, { shown: formatNumber(locale, shown), count: formatNumber(locale, count) }) : null;
}

const sentenceEnd = (text: string) => {
  const t = text.trim();
  return /[.!?؟。]$/.test(t) ? t : `${t}.`;
};

/** The words code writes for "What happened" when a moment drafts a lesson (section 13.3). Dates are calendar dates. */
export const momentWords = {
  missedDate(locale: Locale, f: { milestone: string; date: string; clause: string | null }): string {
    const w = words(locale).moments;
    const params = { milestone: f.milestone, date: longDate(locale, f.date), clause: f.clause ? own(locale, f.clause) : '' };
    return interpolate(f.clause ? w.missedDate : w.missedDateNoClause, params);
  },
  /** A duty the contract set on our side, past its date and not marked done; `clause` is the clause's own reference, such as "6.2". */
  missedDuty(locale: Locale, f: { duty: string; date: string; clause: string | null }): string {
    const w = words(locale).moments;
    const clause = f.clause ? interpolate((locale === 'ar' ? ar : en).outgoingDoc.clause, { clause: own(locale, f.clause) }) : '';
    const params = { duty: f.duty, date: longDate(locale, f.date), clause };
    return interpolate(f.clause ? w.missedDuty : w.missedDutyNoClause, params);
  },
  slip(locale: Locale, f: { task: string; old: string; new: string | null; reason: string }): string {
    const w = words(locale).moments;
    if (f.new) return sentenceEnd(interpolate(w.slipMoved, { task: f.task, old: longDate(locale, f.old), new: longDate(locale, f.new), reason: f.reason }));
    return sentenceEnd(interpolate(w.slipKept, { task: f.task, old: longDate(locale, f.old), reason: f.reason }));
  },
  changeSigned(locale: Locale, f: { number: number; title: string; date: string }): string {
    // The request is quoted inside a sentence, so its own closing stop goes.
    const title = f.title.trim().replace(/[.!?؟]+$/, '');
    return interpolate(words(locale).moments.changeSigned, { number: String(f.number), title, date: longDate(locale, f.date) });
  },
};

/** The sprint close sheet's line for "What held us back" notes not made into anything. */
export function closeNotesLine(locale: Locale, n: number): string {
  return pluralise(locale, words(locale).moments.closeNotes, n);
}
