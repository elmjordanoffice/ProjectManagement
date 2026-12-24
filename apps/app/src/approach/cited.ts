/**
 * A sentence of Deputy's names the clauses it rests on itself: "(Clauses 3.2 and 3.4)". Those words are the way to each clause, so
 * nothing is written twice. Apart from React, so that it can be tested.
 */

/** The words before a number that make it a clause's, with the other numbers of the same list. */
const CLAUSES = /(?:clauses?|البند(?:ان|ين)?|البنود)\s(?:[\d.]+[,،]?\s(?:and\s|و)?)*$/i;
const ONE = /(?:clause|البند)\s$/i;

/** The words that name a clause, and what stands against them on either side: a bracket, a full stop, an Arabic "and". */
export interface Named<Q> {
  before: string;
  words: string;
  after: string;
  quote: Q;
}

/** The sentence in its parts, and the quotes whose clause it doesn't name. */
export function citedIn<Q extends { clauseRef: string | null }>(text: string, quotes: readonly Q[]): { parts: (string | Named<Q>)[]; rest: Q[] } {
  const found: { start: number; end: number; quote: Q }[] = [];
  const rest: Q[] = [];
  for (const quote of quotes) {
    const clause = quote.clauseRef?.trim();
    const at = clause && /^\d+(\.\d+)*$/.test(clause) ? [...text.matchAll(new RegExp(`(?<![\\d.])${clause.replaceAll('.', '\\.')}(?!\\d|\\.\\d)`, 'g'))].map((m) => m.index).find((i) => CLAUSES.test(text.slice(0, i))) : undefined;
    if (at === undefined) rest.push(quote);
    // Two quotes of one clause open the same clause.
    else if (!found.some(({ end }) => end === at + clause!.length)) found.push({ start: at - (ONE.exec(text.slice(0, at))?.[0].length ?? 0), end: at + clause!.length, quote });
  }
  const parts: (string | Named<Q>)[] = [];
  let from = 0;
  for (const { start, end, quote } of found.sort((a, b) => a.start - b.start)) {
    const before = /\S*$/.exec(text.slice(from, start))![0];
    const after = /^\S*/.exec(text.slice(end))![0];
    if (start - before.length > from) parts.push(text.slice(from, start - before.length));
    parts.push({ before, words: text.slice(start, end), after, quote });
    from = end + after.length;
  }
  if (from < text.length) parts.push(text.slice(from));
  return { parts, rest };
}
