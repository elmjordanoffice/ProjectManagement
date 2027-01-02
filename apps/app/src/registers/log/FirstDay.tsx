import type { ReactNode } from 'react';
import { View } from 'react-native';
import { contractPageWords, headlines, outlineWords, type RiskPageWords } from '@almodeer/i18n';
import { Brief, Empty, Go, LargeThing, Loading, NotSaved, Second, useLook, useTell } from '../../kit';
import { useDocuments, useReadingState } from '../../screens/hooks';
import { PAGE_HREF } from '../../shell/navOrder';
import { useSession } from '../../state/session';
import { useDraftingState, useStartRegisters } from '../data';
import { ToRehearsal } from './ToRehearsal';
import type { LogPage } from './useLog';

/** Risks before anything is in it: what each will say, and how the first ones come. */
export function FirstDay({ page, w, onAdd }: { page: LogPage; w: RiskPageWords; onAdd: () => void }) {
  const { locale, m } = useLook();
  const { project } = useSession();
  const tell = useTell();
  const drafting = useDraftingState();
  const start = useStartRegisters(() => tell(w.first.drafting.join('. ')));
  const from = useDraftsFrom();
  const name = w.title;
  const at = { locale, today: page.log.today };
  const rehearsal = page.manages ? (
    <View style={{ width: '100%', paddingHorizontal: 6 }}>
      <ToRehearsal today={page.log.today} />
    </View>
  ) : null;
  // Nothing more comes into an archived project, so nothing is promised of it.
  if (project?.archivedOn)
    return (
      <Brief name={name} top={<LargeThing says={headlines.risks.noneEver(at)} />}>
        {rehearsal}
      </Brief>
    );
  // What the one button offers rests on the contract, so it comes with what is known of that.
  if (page.edits && !from) return <Brief name={name} waiting top={<Loading blocks={[{ kind: 'drawing', height: 280 }, { kind: 'button' }]} />} />;
  const deputy = !!drafting.data?.visible && drafting.data.deputy.available;
  // Deputy drafts them once, and only from what the contract is confirmed to say.
  const drafts = (deputy && (!page.started || page.offered) && from) || 'nobody';
  const tile = (says: string | readonly [string, string], ways?: { go?: ReactNode; second?: ReactNode }) => (
    <Empty of={{ as: 'boxes', names: outlineWords(locale).risks }} says={says} live {...ways}>
      {start.error ? <NotSaved error={start.error} /> : null}
    </Empty>
  );
  const one = (
    <Go arrow onPress={onAdd}>
      {w.first.one}
    </Go>
  );
  const quiet = <Second onPress={onAdd}>{w.first.one}</Second>;
  return (
    <Brief
      name={name}
      top={<LargeThing says={headlines.risks.none(at)} />}
      first={
        !page.manages
          ? tile(w.first.reader)
          : page.drafting
            ? tile(w.first.drafting, { second: quiet })
            : drafts === 'facts'
              ? tile(w.first.deputy, {
                  go: (
                    <Go arrow waiting={start.isPending} onPress={() => project && start.mutate({ projectId: project.id, language: locale })} landing="start-registers">
                      {m.drafting.offer.yes}
                    </Go>
                  ),
                  second: quiet,
                })
              : drafts === 'nobody'
                ? tile(w.first.alone, { go: one })
                : tile(w.first[drafts], {
                    go: one,
                    second: drafts === 'noContract' ? <Second href={`${PAGE_HREF.documents}?add=contract`}>{contractPageWords(locale).add}</Second> : <Second href={PAGE_HREF.contract}>{w.first.toContract}</Second>,
                  })
      }
    >
      {rehearsal}
    </Brief>
  );
}

/** What Deputy has to draft the first risks from: facts of the contract somebody has confirmed, and until then what is missing. */
function useDraftsFrom(): 'facts' | 'unchecked' | 'noContract' | null {
  const [documents, reading] = [useDocuments(), useReadingState()];
  if (!documents.data || !reading.data) return documents.isError || reading.isError ? 'unchecked' : null;
  const { counts } = reading.data;
  if ((counts?.confirmed ?? 0) + (counts?.corrected ?? 0)) return 'facts';
  return documents.data.some((d) => d.kind === 'contract') ? 'unchecked' : 'noContract';
}
