/**
 * A report that was given by a link and is open again: what whoever has the link sees until this version is approved, and what becomes of the
 * link then (docs/reports-and-sponsor.md section 12.8, decision E186). It can be stopped at once from beside the draft, or with the approval.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { interpolate, isolateName, pluralise, reportPaperWords, slipDay, type Locale } from '@almodeer/i18n';
import { Act, Acts, Choices, Go, NotSaved, Panel, useLook, useTell } from '../../kit';
import { BesideCard } from '../../kit/sheet';
import { Note } from '../../links/giving';
import { useSession } from '../../state/session';
import type { ManagedReport } from '../data';
import { useReportRefusal } from '../page/refusals';
import type { LinksThen, ReportSteps } from './useReportSteps';

type Open = NonNullable<ManagedReport['meanwhile']>;

/** Whom the report is for, by name where it is for a company. */
const whom = (page: Pick<ManagedReport, 'party' | 'audience'>, locale: Locale) => (page.party ? isolateName(locale, page.party) : reportPaperWords(locale).link.who[page.audience]);

/** When the link was made, which says which it is; more than one are counted. */
const made = (links: Open['links'], date: (day: string) => string) => ({ made: date(links[0]!.madeOn) });

export function Meanwhile({ page, open, steps: { stopAll }, stops }: { page: ManagedReport; open: Open; steps: ReportSteps; stops: boolean }) {
  const { locale } = useLook();
  const w = reportPaperWords(locale).link;
  const refused = useReportRefusal();
  const tell = useTell();
  const date = (day: string) => slipDay({ locale, today: page.today }, day);
  const { links } = open;
  return (
    <BesideCard title={interpolate(w.title, { name: whom(page, locale) })}>
      <Note>{pluralise(locale, w.now, links.length, { date: date(open.approvedOn), ...made(links, date) })}</Note>
      {stops ? (
        <Acts>
          <Act small waiting={stopAll.isPending} onPress={() => stopAll.mutate(links.map((l) => l.id), { onSuccess: () => tell(pluralise(locale, w.done, links.length)) })}>
            {pluralise(locale, w.stop, links.length)}
          </Act>
        </Acts>
      ) : null}
      {stopAll.error ? <NotSaved error={stopAll.error} why={refused(stopAll.error)} /> : null}
    </BesideCard>
  );
}

/** Approving a report whose link is still out: whose link it is and what it shows then is said and chosen before the press. */
export function ApprovePanel({ page, open, steps: { approve }, onApprove, onClose }: { page: ManagedReport; open: Open; steps: ReportSteps; onApprove: (links: LinksThen) => void; onClose: () => void }) {
  const { locale } = useLook();
  const { go, link: w } = reportPaperWords(locale);
  const refused = useReportRefusal();
  const { org } = useSession();
  const [then, setThen] = useState<LinksThen>('show');
  const date = (day: string) => slipDay({ locale, today: page.today }, day);
  const many = open.links.length;
  const ask = pluralise(locale, w.ask, many, { name: whom(page, locale), ...made(open.links, date) });
  return (
    <Panel
      open
      onClose={onClose}
      title={ask}
      foot={
        <View style={{ gap: 10 }}>
          <Acts>
            <Go waiting={approve.isPending} onPress={() => onApprove(then)}>
              {approve.isPending ? go.approving : go.approve}
            </Go>
          </Acts>
          {approve.error ? <NotSaved error={approve.error} why={refused(approve.error)} /> : null}
        </View>
      }
    >
      <Choices
        whole
        label={ask}
        choices={[
          { id: 'show', words: pluralise(locale, w.choices.show, many) },
          { id: 'stop', words: pluralise(locale, w.choices.stop, many), note: interpolate(w.stopped, { organisation: isolateName(locale, org.name) }) },
        ]}
        chosen={then}
        onChoose={setThen}
      />
    </Panel>
  );
}

/** Beside a report that is approved: its links that were made before, whose addresses are no longer known here, show this version by now. */
export function ShownAlready({ links, today }: { links: Open['links']; today: string }) {
  const { locale } = useLook();
  if (!links.length) return null;
  return (
    <View style={{ marginTop: 8 }}>
      <Note>{pluralise(locale, reportPaperWords(locale).link.shows, links.length, made(links, (day) => slipDay({ locale, today }, day)))}</Note>
    </View>
  );
}
