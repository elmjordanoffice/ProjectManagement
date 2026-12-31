import type { ReactNode } from 'react';
import { waitWords } from '@almodeer/i18n';
import { useNotHeard } from '../../foresight/data';
import { silencesOf } from '../../foresight/heard/read';
import { PageHead, useLook, Views } from '../../kit';
import type { ViewsProps } from '../../kit/parts/contract';
import { useToView } from '../../lib/toView';

/** Who waits for whom, and what no word has come on. */
type CommitmentsView = 'waits' | 'heard';
const HREF: Record<CommitmentsView, string> = { waits: '/run/commitments', heard: '/run/not-heard' };

/**
 * The two views of Commitments, for the managers. Nobody else is told that word is waited for, so theirs is a page with one view.
 * `silent`: how many no word has come on, from the page that lists them. It counts what was answered on it before the list is read again.
 */
export function CommitmentsViews({ shown, at, silent }: { shown: CommitmentsView; at?: ViewsProps['at']; silent?: number }) {
  const { locale, m } = useLook();
  const show = useToView();
  const { managing, query } = useNotHeard();
  if (!managing) return null;
  const count = silent ?? (query.data && silencesOf(query.data.lines).length);
  const of = [
    { id: 'waits' as const, words: waitWords(locale, '').view },
    { id: 'heard' as const, words: m.notHeard.title, ...(count ? { count } : null) },
  ];
  return <Views at={at} of={of} shown={shown} onShow={(id) => show(HREF[id])} />;
}

/** The head over the two lists. The other view has a line under its title, and this one leaves that line's room, so the views stay where they are from one to the other. */
export function WaitsHead({ end }: { end?: ReactNode }) {
  const { locale } = useLook();
  const { managing } = useNotHeard();
  return (
    <>
      <PageHead title={waitWords(locale, '').title} end={end} awaits={managing} />
      <CommitmentsViews at="tiles" shown="waits" />
    </>
  );
}
