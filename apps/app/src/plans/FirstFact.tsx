/** What comes before the first plan can be written: read once for Charter and plans and for a plan's own page, so both say it alike and lead to the same place. */
import { plansPageWords } from '@almodeer/i18n';
import { stageOf, unwritten } from '../contract/reading';
import { useStartReading } from '../contract/useContract';
import { waitingOf } from '../contract/written';
import { useWritten } from '../contract/WrittenDates';
import { Go, NotSaved, useLook } from '../kit';
import { useDocuments, useReadingState } from '../screens/hooks';
import { PAGE_HREF } from '../shell/nav';
import { firstFact, type FirstFact } from './nextAction';

const PLACE = { contract: `${PAGE_HREF.documents}?add=contract`, check: `${PAGE_HREF.documents}/review`, dates: PAGE_HREF.contract, byHand: `${PAGE_HREF.documents}/review`, unwritten: PAGE_HREF.contract } as const;

/** `needed`: no fact is confirmed, and its reader may have a plan written. `is` comes once what it rests on is known. */
export function useFirstFact(needed: boolean, deputy: boolean) {
  const documents = useDocuments();
  const reading = useReadingState();
  // Without Deputy the first fact is a date that somebody confirms by hand, or what they write down.
  const written = useWritten(needed && !deputy);
  const counts = reading.data?.counts;
  const is: FirstFact | null =
    needed && documents.data && reading.data
      ? firstFact({
          stage: stageOf(reading.data, documents.data.some((d) => d.kind === 'contract')),
          deputy,
          unwritten: unwritten(reading.data),
          toCheck: counts?.proposed ?? 0,
          leftOut: counts?.rejected ?? 0,
          dates: written.data && !reading.data.documents.pending ? written.data.days.filter((d) => !d.said).length + waitingOf(written.data).length : null,
        })
      : null;
  return { is, asked: needed ? [documents, reading] : [] };
}

/** The one way on from there. While Deputy reads there is none. */
export function FirstFactGo({ is, wide = false }: { is: Exclude<FirstFact, 'reading'>; wide?: boolean }) {
  const { locale } = useLook();
  const w = plansPageWords(locale).go.first;
  const reading = useStartReading();
  if (is === 'contract' || is === 'check' || is === 'dates' || is === 'byHand' || is === 'unwritten') {
    return (
      <Go wide={wide} href={PLACE[is]}>
        {w[is]}
      </Go>
    );
  }
  return (
    <>
      <Go wide={wide} waiting={reading.waiting} onPress={reading.start}>
        {w[is]}
      </Go>
      {reading.error ? <NotSaved error={reading.error} /> : null}
    </>
  );
}

/** Whether there is anything to press. */
export const goesOn = (is: FirstFact): is is Exclude<FirstFact, 'reading'> => is !== 'reading';
