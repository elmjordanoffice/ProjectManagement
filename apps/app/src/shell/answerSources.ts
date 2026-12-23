/** What an answer rests on (docs/knowledge-and-archive.md section 18.1): each quote once, by its number, and where it opens. */
import type { RegisterKind } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { ENTRY_PLACE, registerHref } from '../registers/registerHref';
import { answeringPart } from './answering';

type Sentence = NonNullable<AppRouterOutputs['ask']['question']['answer']>['sentences'][number];
export type Source = Sentence['quotes'][number]['source'];

/** The address of a source; a passage opens with the quoted words marked. */
export function sourceHref(source: Source, quote: string): string {
  switch (source.kind) {
    case 'passage':
      return `/plan/documents/${source.refId}?passage=${source.id}&quote=${encodeURIComponent(quote)}`;
    case 'entry':
      return registerHref(ENTRY_PLACE[(source.sub ?? 'lesson') as RegisterKind], source.id);
    case 'decision':
      return `/plan/decisions/${source.id}`;
    case 'change_request':
      return `/plan/scope/changes/${source.id}`;
    case 'outgoing':
      // A report opens in Report → Reports; a closure pack under Closing, its own page.
      return source.sub === 'report' ? `/report/reports/${source.id}` : source.sub === 'closure_pack' ? `/report/stages/closure/${source.id}` : `/plan/documents/outgoing/${source.id}`;
    case 'org_lesson':
      return `/knowledge/lessons/${source.id}`;
    case 'library':
      return `/knowledge/library/${source.id}`;
  }
}

/** The sentences with the numbers of the quotes under each, the quotes in the order they are first rested on, and how many records they come from. */
export function sourcesOf(sentences: readonly Sentence[]) {
  const sources: { source: Source; quote: string; href: string }[] = [];
  const numbered = sentences.map(({ text, quotes }) => ({
    words: text,
    answers: answeringPart(text, quotes.map(({ quote }) => quote)),
    rests: quotes.map(({ source, quote }) => {
      const at = sources.findIndex((s) => s.source.kind === source.kind && s.source.id === source.id && s.quote === quote);
      return at >= 0 ? at + 1 : sources.push({ source, quote, href: sourceHref(source, quote) });
    }),
  }));
  return { sentences: numbered, sources, records: new Set(sources.map(({ source }) => `${source.kind}:${source.id}`)).size };
}
