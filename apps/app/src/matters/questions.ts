/**
 * The questions the contract leaves open, as a page asks them: in short words, with the answers the contract gives, and what
 * an answer sends (`matters.questions`, `matters.answer`). Code works out how each is asked (`questionAnsweredBy`); this joins
 * its words to the records it came from.
 */
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { questionAnsweredBy, type QuestionAnsweredBy } from '@almodeer/domain';
import { answeredBy, clausePlace, interpolate, isolate, questionAnswers, questionSaid, questionWords, type Locale, type QuestionAnswer, type QuestionForWords, type QuestionSaid } from '@almodeer/i18n';

export type OpenQuestions = AppRouterOutputs['matters']['questions'];
export type OpenQuestion = OpenQuestions['questions'][number];
type Answering = AppRouterInputs['matters']['answer'];

export interface AskedQuestion {
  key: string;
  of: OpenQuestion;
  by: QuestionAnsweredBy;
  /** What its words are written from: for a letter that asks it. */
  words: QuestionForWords;
  says: QuestionSaid;
  /** What was said of it last, with who said it and when, where it is open all the same. */
  last: string | null;
  /** None where only a file or their own words answer it. */
  answers: QuestionAnswer[];
}

/** An answer in the person's own words, not yet sent, wherever it is asked: whose words they are is asked on the contract's own pages. */
export const NO_WORDS: { words: string; from: 'client' | 'us' | null } = { words: '', from: null };

/** A clause as the question's own quotes place it: an annex's with its annex. */
const placed = (q: OpenQuestion, clause: string): string => {
  const title = q.quotes.find((x) => x.clause === clause)?.documentTitle;
  // English, which every page then writes in its reader's language: "Annex B, B.2".
  return clausePlace('en', clause, title) ?? clause;
};

const CLAUSES = ['clause', 'other', 'twoWeekly', 'monthly'];

export function askQuestion(
  locale: Locale,
  today: string,
  q: OpenQuestion,
  from: { missing: readonly { name: string }[]; nameOf: (taskId: string) => string | null },
): AskedQuestion {
  const { by, file } = questionAnsweredBy(q, from.missing);
  const options = q.options?.map((o) => ({ id: o.id, words: Object.fromEntries(Object.entries(o.words ?? {}).map(([k, v]) => [k, CLAUSES.includes(k) ? placed(q, String(v)) : String(v)])) })) ?? null;
  const words: QuestionForWords = {
    by,
    file,
    question: q.question ? { text: q.question.text, why: q.question.why } : null,
    findings: q.findings,
    options,
    task: q.dated ? from.nameOf(q.dated.taskId) : null,
  };
  const said = q.question?.said;
  const who = said ? answeredBy(locale, today, said) : null;
  const last = said ? (who ? interpolate(questionWords(locale).said, { by: who, answer: isolate(said.words) }) : said.words) : null;
  return { key: q.key, of: q, by, words, last, says: questionSaid(locale, words), answers: questionAnswers(locale, today, words) };
}

/**
 * What answering sends. "Not yet" is kept beside the question that was asked, and the point stays open with everything that
 * rests on it, on every page that shows it.
 */
export function answering(projectId: string, asked: AskedQuestion, given: { answer: string; on?: string | undefined; open?: boolean | undefined; fromClient: boolean }): Answering {
  const { of } = asked;
  const versions = (rows: readonly { id: string; version: number }[]) => rows.map(({ id, version }) => ({ id, version }));
  return {
    projectId,
    key: of.key,
    answer: given.answer,
    question: of.question ? { id: of.question.id, version: of.question.version } : null,
    findings: versions(of.findings),
    dependencies: versions(of.entries.filter((e) => e.kind === 'dependency')),
    date: of.dated && given.on ? { taskId: of.dated.taskId, version: of.dated.version, on: given.on } : null,
    fromClient: given.fromClient,
    open: given.open ?? false,
  };
}
