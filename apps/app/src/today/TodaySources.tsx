import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { dayWords, interpolate, isolate } from '@almodeer/i18n';
import type { OpenQuestion } from '@almodeer/domain';
import { SourceCard, Sources, useLook, type Source, type Way } from '../kit';
import { useTRPC } from '../lib/trpc';
import { ENTRY_PLACE, registerHref } from '../registers/registerHref';
import { quotedIn } from './quoted';

/** What the sources of some questions open: the contract's own words, or the dependency by its name. */
export function TodaySources({ questions, today, onLeave, children }: { questions: readonly OpenQuestion[]; today: string; /** Before a way out of the page is followed. */ onLeave?: () => void; children: ReactNode }) {
  const quotes = questions.flatMap((q) => q.quotes);
  const entries = questions.flatMap((q) => q.entries);
  return (
    <Sources
      card={({ source, onClose }) => {
        const [kind, id] = source.id.split(/:(.*)/s) as [string, string];
        const entry = kind === 'entry' ? entries.find((e) => e.id === id) : undefined;
        if (entry) return <EntryCard entry={entry} today={today} source={source} onLeave={onLeave} onClose={onClose} />;
        const quote = quotes.find((q) => q.passageId === id);
        return quote ? <PassageCard quote={quote} source={source} onLeave={onLeave} onClose={onClose} /> : null;
      }}
    >
      {children}
    </Sources>
  );
}

interface CardOf {
  source: Source;
  onLeave: (() => void) | undefined;
  onClose: () => void;
}

function PassageCard({ quote, source, onLeave, onClose }: CardOf & { quote: OpenQuestion['quotes'][number] }) {
  const { m } = useLook();
  const trpc = useTRPC();
  const document = useQuery(trpc.projects.document.queryOptions({ documentId: quote.documentId }));
  const passage = document.data?.passages.find((p) => p.id === quote.passageId);
  const title = isolate(quote.documentTitle);
  const ways: Way[] = [{ words: m.day.source.read, href: `/plan/documents/${quote.documentId}?${new URLSearchParams({ passage: quote.passageId, quote: quote.quote })}`, onPress: onLeave }];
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

function EntryCard({ entry, today, source, onLeave, onClose }: CardOf & { entry: OpenQuestion['entries'][number]; today: string }) {
  const { locale, m } = useLook();
  const say = dayWords(locale, today);
  return (
    <SourceCard
      source={source}
      place={isolate(entry.title)}
      quote={null}
      note={entry.dueOn ? say.fill(say.source.needed, { date: say.date(entry.dueOn) }) : null}
      ways={[{ words: m.day.matter.openEntry[entry.kind], href: registerHref(ENTRY_PLACE[entry.kind], entry.id), onPress: onLeave }]}
      onClose={onClose}
    />
  );
}
