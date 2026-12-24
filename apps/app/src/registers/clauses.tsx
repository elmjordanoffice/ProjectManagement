/**
 * The clauses these pages' facts stand on. A press on "Clause 7.2" opens the contract's own words beside it, with the words
 * that prove the fact marked, and the way to read them in the document. The words came with the fact, so nothing is fetched.
 */
import type { ReactNode } from 'react';
import { interpolate, isolate, scopePageWords } from '@almodeer/i18n';
import { SourceCard, SourceLink, Sources, useLook, type Source } from '../kit';
import { PAGE_HREF } from '../shell/navOrder';
import { clauseSource, quotedAt, type ClauseAt } from './clauseAt';

/** Gives every clause under it its card. A page has one, and so has a panel over it. */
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
  const w = scopePageWords(locale).clause;
  const at = JSON.parse(source.id) as ClauseAt;
  const title = isolate(at.documentTitle);
  const href = `${PAGE_HREF.documents}/${at.documentId}?${new URLSearchParams({ passage: at.passageId, ...(at.quote ? { quote: at.quote } : {}) })}`;
  return <SourceCard source={source} place={at.page ? interpolate(w.place, { title, page: String(at.page) }) : title} quote={quotedAt(at)} ways={[{ words: w.open, href }]} onClose={onClose} />;
}
