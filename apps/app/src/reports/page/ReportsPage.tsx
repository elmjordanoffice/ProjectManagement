/**
 * The project's reports as a page of tiles (docs/design-system.md section 15): which report comes next, for whom and by which
 * day, and what still needs the manager; then what has gone out; then a report of one's own. Whoever a report was sent to
 * finds the ones sent to them. Nothing goes out until the project manager approves it.
 */
import { useState } from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Loading, NotLoaded, PageHead, Tile, TilePage, useLook, useInFrame } from '../../kit';
import { useManages } from '../../living/data';
import { unanswered } from '../../lib/waiting';
import { useNav } from '../../shell/nav';
import { useReportsList } from '../data';
import { useClients } from '../ReportNow';
import { CUSTOM_PAGE } from './hrefs';
import { ListOfReports } from './ListOfReports';
import { NewReport, type OwedDay } from './NewReport';
import { useOwed } from './Owed';
import { ReportsView } from './ReportsView';
import { ToYou } from './ToYou';

export function ReportsPage() {
  const { m } = useLook();
  const manages = useManages();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string; new?: string }>();
  const name = m.reports.page.title;
  // Where Report holds nothing else, this is the space itself.
  const home = useNav().spaces.some(({ key, home }) => key === 'report' && home);
  useInFrame({ name, back: home ? { words: m.nav.spaces.report, href: '/report' } : undefined });
  const drafts = useReportsList('drafts', manages);
  const sent = useReportsList('sent');
  const owed = useOwed(manages);
  const clients = useClients(manages);
  const [making, setMaking] = useState<{ owed?: OwedDay | undefined } | null>(params.new === '1' ? {} : null);
  if (params.view === 'custom') return <Redirect href={CUSTOM_PAGE} />;
  const failed = drafts.error ?? sent.error;
  // Whether anything is owed settles how wide the first tile is, and whether there is a client what its button says, so both are known before the page is drawn.
  if (!sent.data || (manages && !drafts.data) || unanswered([owed.items, owed.questions, ...(manages ? [clients] : [])]))
    return (
      <TilePage head={<PageHead title={name} />}>
        <Tile size="full" name={failed ? undefined : name}>
          {failed ? <NotLoaded error={failed} onRetry={() => void Promise.all([sent.refetch(), manages ? drafts.refetch() : null])} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 3 }]} />}
        </Tile>
      </TilePage>
    );
  const shown = params.view === 'drafts' || params.view === 'sent' || params.view === 'others' ? params.view : null;
  const show = (view: typeof shown) => router.setParams({ view: view ?? undefined });
  const of = { today: sent.data.today, waiting: drafts.data?.reports ?? [], sent: sent.data.reports, rules: drafts.data?.rules ?? [] };
  return (
    <>
      {manages ? <ReportsView of={of} others={sent.data.others} owed={owed} clients={clients.data?.length ?? 0} onNew={(day) => setMaking({ owed: day })} /> : <ToYou of={of} others={sent.data.others} />}
      <ListOfReports open={shown} of={of} others={sent.data.others} onClose={() => show(null)} />
      {making ? <NewReport key={making.owed ? `${making.owed.rule.id}/${making.owed.on}` : 'any'} today={of.today} owed={making.owed} onClose={() => (setMaking(null), router.setParams({ new: undefined }))} /> : null}
    </>
  );
}
