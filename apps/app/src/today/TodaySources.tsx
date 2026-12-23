import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dayWords, interpolate, isolate, type Locale } from '@almodeer/i18n';
import type { OpenQuestion } from '@almodeer/domain';
import { SourceCard, Sources, useLook, type Quoted, type Source, type Way } from '../kit';
import { useTRPC } from '../lib/trpc';
import { ENTRY_PLACE, registerHref } from '../registers/registerHref';

/** How much of a clause stands round the words that prove something. */
const ROUND = 220;

/** A passage's text with the words that prove something set apart. Words that are no longer in it leave it as it is. */
export function quotedIn(text: string, quote: string, language: Locale): Quoted {
  const at = quote ? text.indexOf(quote) : -1;
  const head = at < 0 ? '' : text.slice(0, at);
  const tail = at < 0 ? '' : text.slice(at + quote.length);
  const start = head.length <= ROUND ? head : `…\u00a0${head.slice(head.indexOf(' ', head.length - ROUND) + 1)}`;
  const end = tail.length <= ROUND ? tail : `${tail.slice(0, tail.lastIndexOf(' ', ROUND))}\u00a0…`;
  return at < 0 ? { before: text.length <= ROUND * 2 ? text : `${text.slice(0, text.lastIndexOf(' ', ROUND * 2))}\u00a0…`, key: '', after: '', language } : { before: start, key: quote, after: end, language };
}

/** What the sources of some questions open: the contract's own words, or the dependency by its name. */
export function TodaySources({ questions, today, children }: { questions: readonly OpenQuestion[]; today: string; children: ReactNode }) {
  const quotes = questions.flatMap((q) => q.quotes);
  const entries = questions.flatMap((q) => q.entries);
  return (
    <Sources
      card={({ source, onClose }) => {
        const [kind, id] = source.id.split(/:(.*)/s) as [string, string];
        const entry = kind === 'entry' ? entries.find((e) => e.id === id) : undefined;
        if (entry) return <EntryCard entry={entry} today={today} source={source} onClose={onClose} />;
        const quote = quotes.find((q) => q.passageId === id);
        return quote ? <PassageCard quote={quote} source={source} onClose={onClose} /> : null;
      }}
    >
      {children}
    </Sources>
  );
}

function PassageCard({ quote, source, onClose }: { quote: OpenQuestion['quotes'][number]; source: Source; onClose: () => void }) {
  const { m } = useLook();
  const trpc = useTRPC();
  const document = useQuery(trpc.projects.document.queryOptions({ documentId: quote.documentId }));
  const passage = document.data?.passages.find((p) => p.id === quote.passageId);
  const title = isolate(quote.documentTitle);
  const ways: Way[] = [{ words: m.day.source.read, href: `/plan/documents/${quote.documentId}?${new URLSearchParams({ passage: quote.passageId, quote: quote.quote })}` }];
  return (
    <SourceCard
      source={source}
      place={passage?.page ? interpolate(m.day.source.place, { title, page: String(passage.page) }) : title}
      // The words that prove it are held with the question, so they are read even where the clause round them can't be.
      quote={quotedIn(passage?.text ?? quote.quote, quote.quote, quote.language)}
      ways={ways}
      loading={document.isPending}
      onClose={onClose}
    />
  );
}

function EntryCard({ entry, today, source, onClose }: { entry: OpenQuestion['entries'][number]; today: string; source: Source; onClose: () => void }) {
  const { locale, m } = useLook();
  const say = dayWords(locale, today);
  return (
    <SourceCard
      source={source}
      place={isolate(entry.title)}
      quote={null}
      note={entry.dueOn ? say.fill(say.source.needed, { date: say.date(entry.dueOn) }) : null}
      ways={[{ words: m.day.matter.openEntry[entry.kind], href: registerHref(ENTRY_PLACE[entry.kind], entry.id) }]}
      onClose={onClose}
    />
  );
}
