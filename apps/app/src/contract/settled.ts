import type { AppRouterOutputs } from '@almodeer/server/router';

/** A point of the contract that was settled: what it was, what was said, by whom and when. */
export interface SettledPoint {
  id: string;
  /** What it goes by among the points, settled or open: `OpenQuestion.key`. */
  key: string;
  name: string;
  answer: string;
  by: string | null;
  on: string | null;
  /** What opens it again: the question whose answer settled it, or the issue by itself where nobody asked. */
  opens: { of: 'question' | 'finding'; id: string; version: number };
  /** The words it was asked of, the issue's own first. */
  citations: Findings[number]['citations'];
}

type Questions = AppRouterOutputs['reading']['questions'];
type Findings = AppRouterOutputs['reading']['findings'];

/** The settled points, each once: an answer that closed an issue stands under the issue's own name. */
export function settledPoints(questions: Questions, findings: Findings): SettledPoint[] {
  const closed = findings.filter((f) => f.status !== 'open');
  const answered = questions.flatMap((q) => (q.status === 'answered' && q.answer ? [{ ...q, answer: q.answer, under: closed.find((f) => f.answeredIn === q.id) }] : []));
  return [
    ...answered.map(({ under, ...q }): SettledPoint => ({ id: q.id, key: `question:${q.id}`, name: under?.title ?? q.text, answer: q.answer, by: q.answeredBy, on: q.answeredOn, opens: { of: 'question', id: q.id, version: q.version }, citations: [...(under?.citations ?? []), ...q.citations] })),
    ...closed.filter((f) => f.answeredIn === null).map((f): SettledPoint => ({ id: f.id, key: `finding:${f.id}`, name: f.title, answer: f.note ?? '', by: f.settledBy, on: f.settledOn, opens: { of: 'finding', id: f.id, version: f.version }, citations: f.citations })),
  ];
}
