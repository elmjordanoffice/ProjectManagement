/**
 * What stands beside the clauses of a contract that is being read: every fact on the words it was read from, every open
 * point on the first of its words in this file, and what was settled where it was asked. Each clause has one line, so its
 * facts and points come to it together.
 */
import type { AppRouterOutputs } from '@almodeer/server/router';
import { clausePlace, type FactForWords, type PointForWords } from '@almodeer/i18n';
import type { Marked } from '../../kit/sheet';
import type { AskedQuestion } from '../../matters/questions';
import type { SettledPoint } from '../settled';
import type { UndatedPromise } from '../useContract';

export type PaperDocument = AppRouterOutputs['projects']['document'];
export type Passage = PaperDocument['passages'][number];
export type Fact = AppRouterOutputs['reading']['items'][number];
type Citation = Fact['citations'][number];

export interface FactHere {
  fact: Fact;
  said: FactForWords;
}

export interface Fee {
  /** Its sum, written out for the reader. */
  sum: string;
  confirmed: boolean;
}

export interface BesideClause {
  facts: FactHere[];
  points: AskedQuestion[];
  settled: SettledPoint[];
  fee: Fee | null;
  marks: Marked[];
}

/** Where quoted words stand in a passage: by their own place, or by the words where the text has moved since. Null where they are gone. */
export function placeOf(text: string, c: { quote: string; start?: number; end?: number }): { start: number; end: number } | null {
  if (c.start !== undefined && c.end !== undefined && text.slice(c.start, c.end) === c.quote) return { start: c.start, end: c.end };
  const at = c.quote ? text.indexOf(c.quote) : -1;
  return at < 0 ? null : { start: at, end: at + c.quote.length };
}

/** A penalty names its rate in one clause and its cap in another: which of the two this one is. */
function partOf(fact: Fact, c: Citation): FactForWords['part'] {
  if (fact.kind !== 'penalty') return null;
  const clauses = [...new Set(fact.citations.map((x) => x.passageId))];
  return clauses.length < 2 ? null : c.passageId === clauses[0] ? 'rate' : 'cap';
}

export const wordsOf = (fact: Fact, undated: readonly UndatedPromise[], rhythm: boolean, part: FactForWords['part'] = null): FactForWords => ({
  kind: fact.kind,
  fields: fact.fields as Record<string, unknown>,
  when: undated.find((u) => u.id === fact.id) ?? null,
  rhythm,
  part,
});

export const isOpen = (fact: Fact): boolean => fact.reviewStatus === 'proposed';
export const isKept = (fact: Fact): boolean => fact.reviewStatus === 'confirmed' || fact.reviewStatus === 'corrected';

interface From {
  document: Pick<PaperDocument, 'id' | 'passages'>;
  facts: readonly Fact[];
  asked: readonly AskedQuestion[];
  settled: readonly SettledPoint[];
  undated: readonly UndatedPromise[];
  fee: (Fee & { passageId: string; quote: string }) | null;
}

export function besideClauses({ document, facts, asked, settled, undated, fee }: From): Map<string, BesideClause> {
  const found = new Map<string, BesideClause>();
  const passages = new Map(document.passages.map((p) => [p.id, p]));
  const beside = (passageId: string): BesideClause => {
    let one = found.get(passageId);
    if (!one) found.set(passageId, (one = { facts: [], points: [], settled: [], fee: null, marks: [] }));
    return one;
  };
  const mark = (passageId: string, id: string, of: { quote: string; start?: number; end?: number }, asks: boolean) => {
    const place = placeOf(passages.get(passageId)!.text, of);
    if (place) beside(passageId).marks.push({ id, asks, ...place });
  };
  const rhythm = asked.some((a) => a.by === 'rhythm');

  for (const fact of facts) {
    if (fact.reviewStatus === 'rejected') continue;
    const here = fact.citations.filter((c) => passages.has(c.passageId));
    for (const c of here) {
      const one = beside(c.passageId);
      if (!one.facts.some((f) => f.fact.id === fact.id)) one.facts.push({ fact, said: wordsOf(fact, undated, rhythm, partOf(fact, c)) });
      mark(c.passageId, fact.id, c, false);
    }
  }
  for (const a of asked) {
    const quote = a.of.quotes.find((q) => passages.has(q.passageId));
    if (!quote) continue;
    beside(quote.passageId).points.push(a);
    mark(quote.passageId, a.key, quote, true);
  }
  for (const s of settled) {
    const c = s.citations.find((x) => passages.has(x.passageId));
    if (!c) continue;
    beside(c.passageId).settled.push(s);
    mark(c.passageId, s.id, c, false);
  }

  if (fee && passages.has(fee.passageId)) {
    beside(fee.passageId).fee = { sum: fee.sum, confirmed: fee.confirmed };
    if (!beside(fee.passageId).marks.length) mark(fee.passageId, 'fee', { quote: fee.quote }, false);
  }
  return found;
}

/** A point as its line asks it, beside this clause. */
export function pointHere(asked: AskedQuestion, passage: Pick<Passage, 'clauseRef'>, title: string): PointForWords {
  const dates = ['first_date', 'second_date'].flatMap((id) => {
    const own = asked.words.options?.find((o) => o.id === id)?.words;
    return own?.date ? [{ date: own.date, clause: own.clause ?? null }] : [];
  });
  return { by: asked.by, file: asked.words.file, dates, here: passage.clauseRef ? (clausePlace('en', passage.clauseRef, title) ?? passage.clauseRef) : null };
}

/** The parts of a document in reading order: each heading with the passages under it. */
export interface PartOf {
  id: string;
  heading: string | null;
  passages: Passage[];
}

export function partsOf(passages: readonly Passage[]): PartOf[] {
  const parts: PartOf[] = [];
  for (const [i, p] of passages.entries()) {
    const last = parts.at(-1);
    const heads = passages[i + 1]?.heading === p.text;
    if (last && !heads && last.heading === p.heading) last.passages.push(p);
    else parts.push({ id: p.id, heading: heads ? p.text : p.heading, passages: [p] });
  }
  return parts;
}

/** A heading that says something of its own ("Phase 1: Discovery") is a passage too: the first of its part, and said once. */
export const headingLine = (part: PartOf): Passage | null => (part.passages[0]!.text === part.heading ? part.passages[0]! : null);

/** What a file is called in its own project while it isn't read yet: its name without the project's, which often ends it. */
export const calledHere = (title: string, project: string | undefined): string => (project && title.endsWith(`: ${project}`) ? title.slice(0, -project.length - 2) : title);

/** The first of a file's words are its own title where they say no clause: the opening of an agreement. */
export const opensWith = (parts: readonly PartOf[]): PartOf | null => {
  const first = parts[0];
  return first?.heading && first.passages.every((p) => p.clauseRef === null) ? first : null;
};
