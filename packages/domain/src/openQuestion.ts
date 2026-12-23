/**
 * How a question the contract leaves open is asked on a page: by what would answer it, worked out by code from the
 * question's own records. Two dates and two rhythms are answered with one of them, a file that isn't here by adding it,
 * and a question that yes answers with yes; the rest in the person's own words.
 */
import { RHYTHM_OPTIONS } from './decisions';
import type { OpenQuestion } from './matters';

export const QUESTION_ANSWERED_BY = ['date', 'rhythm', 'file', 'yes', 'words'] as const;
export type QuestionAnsweredBy = (typeof QUESTION_ANSWERED_BY)[number];

/** Asked so that yes answers it: "Has the client approved …", «هل …». */
const YES = /^\s*(?:(?:has|have|had|is|are|was|were|did)\b|هل\s)/i;

export function questionAnsweredBy(q: Pick<OpenQuestion, 'question' | 'findings' | 'options' | 'dated'>, missing: readonly { name: string }[]): { by: QuestionAnsweredBy; file: string | null } {
  const ids = q.options?.map((o) => o.id) ?? [];
  if (q.dated && ids.includes('first_date')) return { by: 'date', file: null };
  if (ids.length > 0 && ids.every((id) => (RHYTHM_OPTIONS as readonly string[]).includes(id))) return { by: 'rhythm', file: null };
  const said = [q.question?.text, ...q.findings.map((f) => f.title)].join(' ').toLowerCase();
  const file = missing.find((m) => said.includes(m.name.toLowerCase()))?.name ?? null;
  if (file) return { by: 'file', file };
  return { by: q.question && YES.test(q.question.text) ? 'yes' : 'words', file: null };
}
