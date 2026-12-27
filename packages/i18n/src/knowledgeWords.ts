/**
 * The words of Knowledge (docs/knowledge-and-archive.md sections 3.2 and 13 to 15), composed from
 * what packages/domain and the database computed; nothing here computes a figure. A count that can be
 * nought has a sentence of its own. Names written in English keep their own direction in an Arabic
 * line, and no line guesses anyone's gender.
 */
import { budgetAmount } from './moneyWords';
import { slipSum } from './slipWords';
import { formatDate, formatNumber, interpolate, isolate, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).knowledge;
// The stages' own words, as the archive names them: «التنفيذ» for Delivering, the word of the Run space.
const stages = (locale: Locale) => (locale === 'ar' ? ar : en).archive.stages;
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

export type KnowledgeStage = 'initiating' | 'planning' | 'executing' | 'closing';

/** "Recorded on 23 November 2026, in the management stage Delivering": the stage a manager had set that day (E167). */
export function recordedLine(locale: Locale, on: string, stage: KnowledgeStage | null): string {
  const w = words(locale).lessons;
  return stage ? interpolate(w.recorded, { date: longDate(locale, on), stage: stages(locale)[stage] }) : longDate(locale, on);
}

/** What a lesson cost or saved, as it was typed: "SAR 64,000", and its halalas only where it has some. */
export function lessonSum(locale: Locale, c: { amountMinor: number; currency: string }, digits: number): string {
  return (c.amountMinor % 10 ** digits ? budgetAmount : slipSum)(locale, String(c.amountMinor), digits, c.currency);
}

/**
 * The cost or saving without how it was worked out: "Saving: SAR 18,000". Where the note may be in
 * another language than the page, it goes on a line of its own, in its own direction, rather than
 * after a comma in the middle of a line.
 */
export function costOrSavingAmount(locale: Locale, c: { kind: 'cost' | 'saving'; amountMinor: number; currency: string }, digits: number): string {
  return interpolate(words(locale).costOrSaving.line[c.kind], { amount: lessonSum(locale, c, digits) });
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

/** What an item of the Library is called: a term by its own name in the reader's language, anything else by its title. */
export function termName(locale: Locale, item: { kind: string; title: string; fields?: Readonly<Record<string, unknown>> | null }): string {
  const name = item.kind === 'term' ? item.fields?.[locale === 'ar' ? 'arabic' : 'english'] : null;
  return typeof name === 'string' && name.trim() ? name.trim() : item.title;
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
