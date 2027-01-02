/**
 * The questions that the contract leaves open, in the short words a page asks them in, with the answers the contract
 * gives them. What answers a question is worked out by code (`questionAnsweredBy` in packages/domain); one that code
 * can't word is asked in the reading's own words, which are never changed.
 */
import { clauseLabel } from './clauseLabel';
import { formatDate, interpolate, isolate, pluralise, type Locale } from './format';
import { questionAr } from './messages/questionAr';
import { questionEn } from './messages/questionEn';
import { firstName, isolateName, personName } from './names';
import { slipDay } from './slipWords';

export const questionWords = (locale: Locale): typeof questionEn => (locale === 'ar' ? questionAr : questionEn);

export interface QuestionForWords {
  by: 'date' | 'rhythm' | 'file' | 'yes' | 'words';
  file: string | null;
  question: { text: string; why: string } | null;
  findings: readonly { title: string; explanation: string }[];
  options: readonly { id: string; words?: Readonly<Record<string, string>> | undefined }[] | null;
  /** The work the contract dates twice, by its name in the Schedule. */
  task: string | null;
}

export interface QuestionSaid {
  /** As a person would ask it. */
  title: string;
  /** Its title is a record's own words, in their own language. */
  record: boolean;
  /** What it is about, by its own name, where the title doesn't say it. */
  about: string | null;
  why: string | null;
  /** Its name once it is settled: "Annex A". */
  short: string;
}

export function questionSaid(locale: Locale, q: QuestionForWords): QuestionSaid {
  const w = questionWords(locale);
  const issue = q.findings[0];
  if (q.by === 'date') return { title: w.name.date, record: false, about: q.task, why: null, short: q.task ?? issue?.title ?? '' };
  if (q.by === 'rhythm') return { title: w.name.rhythm, record: false, about: null, why: w.why.rhythm, short: issue?.title ?? w.name.rhythm };
  if (q.by === 'file' && q.file) return { title: interpolate(w.name.file, { file: clauseLabel(locale, q.file) }), record: false, about: null, why: w.why.file, short: clauseLabel(locale, q.file) };
  return { title: q.question?.text ?? issue?.title ?? '', record: true, about: null, why: q.question?.why || issue?.explanation || null, short: issue?.title ?? q.question?.text ?? '' };
}

/** Who answered a question and when: "Layla Haddad, 10 March". The day alone where the reader may not know who. */
export function answeredBy(locale: Locale, today: string, { by, on }: { by: string | null; on: string | null }): string | null {
  const day = on && slipDay({ locale, today }, on);
  return by && day ? interpolate(questionWords(locale).by, { name: isolateName(locale, personName(locale, by)), date: day }) : day;
}

/** That a fact's date gave way: "22 June holds, answered 10 March". */
export const gaveWaySaid = (locale: Locale, today: string, to: { on: string; answeredOn: string }): string =>
  interpolate(questionWords(locale).gaveWay, { held: slipDay({ locale, today }, to.on), date: slipDay({ locale, today }, to.answeredOn) });

export interface QuestionAnswer {
  id: string;
  words: string;
  /** Under its words: the clause that gives it. */
  clause?: string;
  /** What the project's record keeps. */
  records: string;
  /** What recording it does. */
  does: string;
  /** The date it settles on. */
  on?: string;
  /** It leaves the point open: it was asked, and there is no answer yet. */
  open?: true;
}

/** The answers a person can press. None where only a file or their own words answer it. */
export function questionAnswers(locale: Locale, today: string, q: Pick<QuestionForWords, 'by' | 'options'>): QuestionAnswer[] {
  const w = questionWords(locale);
  if (q.by === 'yes') {
    return [
      { id: 'yes', words: w.answers.yes, records: w.records.yes, does: w.does.yes },
      { id: 'not_yet', words: w.answers.not_yet, records: w.records.not_yet, does: w.does.not_yet, open: true },
    ];
  }
  const own = (id: string) => q.options?.find((o) => o.id === id)?.words ?? {};
  if (q.by === 'date') {
    return ['first_date', 'second_date'].flatMap((id): QuestionAnswer[] => {
      const { date, clause } = own(id);
      if (!date) return [];
      const label = clause ? clauseLabel(locale, clause) : undefined;
      const day = slipDay({ locale, today }, date);
      return [{ id, words: day, ...(label ? { clause: label } : {}), records: label ? interpolate(w.records.date, { date: formatDate(locale, date, 'long'), clause: label }) : formatDate(locale, date, 'long'), does: interpolate(w.does.date, { date: day }), on: date }];
    });
  }
  if (q.by === 'rhythm') {
    return (['two_weekly', 'monthly', 'keep_both'] as const)
      .filter((id) => q.options?.some((o) => o.id === id))
      .map((id) => {
        const clause = id === 'two_weekly' ? own(id).twoWeekly : id === 'monthly' ? own(id).monthly : undefined;
        return { id, words: w.answers[id], ...(clause ? { clause: clauseLabel(locale, clause) } : {}), records: w.records[id], does: w.does.rhythm };
      });
  }
  return [];
}

/** The letter that asks the client every question still open, each with its clauses, in the contract's language. */
export function questionLetter(language: Locale, today: string, to: string | null, questions: readonly QuestionForWords[]): { subject: string; body: string } {
  const w = questionWords(language).letter;
  const n = questions.length;
  const line = (q: QuestionForWords): string => {
    const own = (id: string) => q.options?.find((o) => o.id === id)?.words ?? {};
    const clause = (ref: string | undefined) => (ref ? clauseLabel(language, ref) : '');
    if (q.by === 'date') {
      const [first, second] = [own('first_date'), own('second_date')];
      if (first.date && second.date) {
        return interpolate(w.date, { task: isolate(q.task ?? q.findings[0]?.title ?? ''), first: formatDate(language, first.date, 'long'), firstClause: clause(first.clause), second: formatDate(language, second.date, 'long'), secondClause: clause(second.clause) });
      }
    }
    if (q.by === 'rhythm') return interpolate(w.rhythm, { twoWeekly: clause(own('keep_both').twoWeekly), monthly: clause(own('keep_both').monthly) });
    if (q.by === 'file' && q.file) return interpolate(w.file, { file: clauseLabel(language, q.file) });
    return q.question?.text ?? q.findings[0]?.explanation ?? '';
  };
  return {
    subject: pluralise(language, w.subject, n),
    body: [to ? interpolate(w.greeting, { name: personName(language, firstName(to)) }) : w.greetingAnyone, pluralise(language, w.intro, n), ...questions.map((q, i) => (n > 1 ? `${i + 1}. ${line(q)}` : line(q))), w.end, w.thanks].join('\n\n'),
  };
}
