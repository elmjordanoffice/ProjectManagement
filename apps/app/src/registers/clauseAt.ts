import { clausePlace, type Locale } from '@almodeer/i18n';
import { quotedIn } from '../contract/quoted';
import type { Quoted, Source } from '../kit';

/** The words of a document that prove something, with the clause they stand in. */
export interface ClauseAt {
  documentId: string;
  passageId: string;
  documentTitle: string;
  page: number | null;
  /** Its number, or null where the words stand in no numbered clause. */
  clause: string | null;
  quote: string;
  /** The whole clause. */
  text: string;
  language: Locale;
}

/** What `reading.items` and a request's page say of a quote. */
export const citedAt = (c: { documentId: string; passageId: string; documentTitle: string; page: number | null; clauseRef: string | null; quote: string; passageText: string; language: Locale }): ClauseAt => ({
  documentId: c.documentId,
  passageId: c.passageId,
  documentTitle: c.documentTitle,
  page: c.page,
  clause: c.clauseRef,
  quote: c.quote,
  text: c.passageText,
  language: c.language,
});

/** The contract's sentence as far as the words that prove the fact, said on a page that is about it. What it goes on to say is left to its clause. */
export function sentenceAt({ text, quote }: Pick<ClauseAt, 'text' | 'quote'>): string {
  const from = quote ? text.indexOf(quote) : -1;
  if (from < 0) return quote || text;
  const start = Math.max(0, ...[...text.slice(0, from).matchAll(/[.!?؟;؛]\s+/g)].map((stop) => stop.index + stop[0].length));
  const said = text.slice(start, from + quote.length);
  const [, rest = '', stop = ''] = /^([^.!?؟;؛]*)([.!?؟;؛]?)/.exec(text.slice(from + quote.length)) ?? [];
  if (/[.!?؟]$/.test(said)) return said;
  return rest.trim() ? `${said}…` : `${said}${stop === ';' || stop === '؛' ? '' : stop}`;
}

/** The clause's words with those that prove the fact set apart. */
export const quotedAt = (at: ClauseAt): Quoted => quotedIn(at.text, at.quote, at.language);

/** The clause as the kit's source: its card finds the rest by its id. */
export function clauseSource(locale: Locale, at: ClauseAt | null | undefined): Source | null {
  const label = at ? clausePlace(locale, at.clause, at.documentTitle) : null;
  return label && at ? { id: JSON.stringify(at), label } : null;
}
