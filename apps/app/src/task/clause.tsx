/** Where the contract says something of a task: a press on the clause's number opens its own words beside it. */
import type { ReactNode } from 'react';
import { clauseNumber, interpolate, isolate } from '@almodeer/i18n';
import { SourceCard, SourceLink, Sources } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import type { ForTask } from '../living/data';
import { PAGE_HREF } from '../shell/nav';
import { useTaskPage } from './useTask';

type Quote = ForTask['paymentTerms'][number]['quotes'][number];
interface Held {
  clause: string;
  quote: Quote;
}

/** Gives every clause of the panel its card. */
export function Clauses({ children }: { children: ReactNode }) {
  return (
    <Sources
      card={({ source, onClose }) => {
        const { quote } = JSON.parse(source.id) as Held;
        return <Card label={source.label} id={source.id} quote={quote} onClose={onClose} />;
      }}
    >
      {children}
    </Sources>
  );
}

function Card({ id, label, quote: q, onClose }: { id: string; label: string; quote: Quote; onClose: () => void }) {
  const { w } = useTaskPage();
  const href = `${PAGE_HREF.documents}/${q.documentId}?${new URLSearchParams({ passage: q.passageId, quote: q.quote }).toString()}`;
  return (
    <SourceCard
      source={{ id, label }}
      place={w.fill(w.clause.place, { title: isolate(q.documentTitle), page: w.number(q.page) })}
      quote={{ before: q.passageText.slice(0, q.start), key: q.passageText.slice(q.start, q.end), after: q.passageText.slice(q.end), language: q.language }}
      ways={[{ words: w.clause.open, href }]}
      onClose={onClose}
    />
  );
}

/** The clause, with its words where the app holds them, or only its number where it holds no more. */
export function Clause({ clause, quotes = [] }: { clause: string | null; quotes?: readonly Quote[] }) {
  const { m } = useLook();
  const [quote] = quotes;
  const number = clause ?? quote?.clauseRef ?? null;
  if (number === null) return null;
  const label = interpolate(m.dates.source.clause, { clause: clauseNumber(number) });
  return quote ? (
    <SourceLink source={{ id: JSON.stringify({ clause: number, quote } satisfies Held), label }} />
  ) : (
    <Words as="small" weight="500" tone="mute">
      {label}
    </Words>
  );
}
