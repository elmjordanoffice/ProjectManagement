/**
 * The clauses a page's facts stand on. A press on "Clause 4.3" opens the contract's own words beside it, with the words
 * that prove the fact marked, and the way to read them in the document.
 */
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { clausePlace, contractPageWords, interpolate, isolate, type Locale } from '@almodeer/i18n';
import { SourceCard, SourceLink, Sources, useLook, type Source } from '../kit';
import { useTRPC } from '../lib/trpc';
import { PAGE_HREF } from '../shell/nav';
import { quotedIn } from './quoted';

/** The words of a document that prove something, as every read of the contract gives them. */
export interface ClauseAt {
  documentId: string;
  passageId: string;
  documentTitle: string;
  /** Its number, or null where the words stand in no numbered clause. */
  clause: string | null;
  quote: string;
}

/** Where a clause is read: in its document, with the words marked. */
export const clauseHref = (at: Pick<ClauseAt, 'documentId' | 'passageId' | 'quote'>): string =>
  `${PAGE_HREF.documents}/${at.documentId}?${new URLSearchParams({ passage: at.passageId, ...(at.quote ? { quote: at.quote } : {}) })}`;

/** A clause as the kit's source: all that its card needs is in its id. Null where nothing names it. */
export function clauseSource(locale: Locale, at: ClauseAt | null | undefined): Source | null {
  const label = at ? clausePlace(locale, at.clause, at.documentTitle) : null;
  return label && at ? { id: JSON.stringify([at.documentId, at.passageId, at.quote]), label } : null;
}

/** What `reading.items`, `reading.findings` and the contract's setup say of a quote. */
export const citedAt = (c: { documentId: string; passageId: string; documentTitle: string; clauseRef: string | null; quote: string }): ClauseAt => ({
  documentId: c.documentId,
  passageId: c.passageId,
  documentTitle: c.documentTitle,
  clause: c.clauseRef,
  quote: c.quote,
});

/** Gives every clause under it its card. A page has one. */
export function ClauseSources({ children }: { children: ReactNode }) {
  return <Sources card={(at) => <ClauseCard {...at} />}>{children}</Sources>;
}

/** The clause just named, after the words that it proves, or `first` in a line of its own. Nothing where no clause does. */
export function Clause({ at, after, first = false }: { at: ClauseAt | null | undefined; after?: string | undefined; first?: boolean }) {
  const { locale } = useLook();
  const source = clauseSource(locale, at);
  return source ? (
    <>
      {first ? null : ' '}
      <SourceLink source={source} after={after} />
    </>
  ) : (
    (after ?? null)
  );
}

function ClauseCard({ source, onClose }: { source: Source; onClose: () => void }) {
  const { locale } = useLook();
  const trpc = useTRPC();
  const w = contractPageWords(locale).clause;
  const [documentId, passageId, quote] = JSON.parse(source.id) as [string, string, string];
  const document = useQuery(trpc.projects.document.queryOptions({ documentId }));
  const passage = document.data?.passages.find((p) => p.id === passageId);
  const title = document.data ? isolate(document.data.title) : '';
  return (
    <SourceCard
      source={source}
      place={passage?.page ? interpolate(w.place, { title, page: String(passage.page) }) : title}
      quote={passage ? quotedIn(passage.text, quote, document.data!.language) : null}
      note={document.data && !passage ? w.gone : null}
      ways={[{ words: w.open, href: clauseHref({ documentId, passageId, quote }) }]}
      loading={document.isPending}
      onClose={onClose}
    />
  );
}
