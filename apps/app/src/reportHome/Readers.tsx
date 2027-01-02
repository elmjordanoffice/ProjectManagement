import type { Stage } from '@almodeer/domain';
import { managementStage, reportHomeWords, sponsorDayWords } from '@almodeer/i18n';
import { Coming, Go, PageHead, Tile, TilePage, useLook } from '../kit';
import { unanswered } from '../lib/waiting';
import { useReadiness } from '../plans/data';
import { useReportsList } from '../reports/data';
import type { Reports } from '../reports/page/compose';
import { reportPage } from '../reports/page/hrefs';
import { sentToYou } from '../reports/page/words';
import { useSession } from '../state/session';
import { useSponsorHome, useStatus } from '../status/data';
import { reasonsOf, standsSaid, stoodOf } from '../today/sponsor/sponsor';
import { untilHere } from '../ui/untilHere';
import { Against } from './Against';
import { lanesOf } from './compose';
import { Missing, PagesOnPhone, SentReports, StagesTile } from './Tiles';

/** How many of the reasons stand under the page's line. All of them are behind "How we know". */
const REASONS = 2;

/** How the project stands, what was sent to the reader, and what the stage still misses: for the team, an observer and the sponsor. */
export function Readers({ stage }: { stage: Stage }) {
  const { locale, m } = useLook();
  const { project, projectRole } = useSession();
  const w = reportHomeWords(locale);
  const [status, sent, readiness] = [useStatus(), useReportsList('sent'), useReadiness()];
  // The budget is the sponsor's to read. Nobody else here is told that there is one.
  const home = useSponsorHome(projectRole === 'sponsor' ? (project?.id ?? null) : null);
  const all = [status, sent, readiness, home];
  if (!status.data || unanswered(all)) return <Coming title={m.nav.spaces.report} tiles="home" failed={status.error} onRetry={() => void status.refetch()} />;

  const { data: view } = status;
  const { today } = view;
  const start = project?.startsOn ?? null;
  const budget = home.data?.budget ?? null;
  const [latest] = sent.data?.reports ?? [];
  const known = readiness.data?.visible;
  const reports: Reports | null = latest ? { today, waiting: [], sent: sent.data!.reports, rules: [] } : null;
  return (
    <TilePage
      head={
        <PageHead
          title={standsSaid({ locale, today }, stoodOf(view), start).lines.join(' ')}
          line={reasonsOf(locale, view, sponsorDayWords(locale, today)).slice(0, REASONS).map(({ text }) => closed(text)).join(' ') || undefined}
        />
      }
    >
      <Against status={view} lanes={lanesOf({ start, today, forecast: view.forecast, budget })} budget={budget} written={view.forecast && project?.finishesOn} talk={projectRole !== 'observer'}>
        {latest ? (
          <Go arrow href={reportPage(latest.id)}>
            {w.latest}
          </Go>
        ) : null}
      </Against>
      <PagesOnPhone facts={{ reports: reports && { words: sentToYou(locale, reports) }, stages: { words: managementStage(locale, stage) } }} />
      {projectRole === 'sponsor' && !home.data ? (
        <Tile size="full" name={w.budget}>
          {untilHere(home)}
        </Tile>
      ) : null}
      {reports ? <SentReports of={reports} size="full" /> : null}
      {sent.data ? null : (
        <Tile size="full" name={m.reports.page.title}>
          {untilHere(sent, 3)}
        </Tile>
      )}
      {known ? <Missing stage={stage} size="lead" /> : null}
      <StagesTile stage={stage} today={today} size={known ? 'beside' : 'full'} />
    </TilePage>
  );
}

/** A reason as a sentence, where two of them follow each other. */
const closed = (text: string) => (/[.؟!]$/.test(text) ? text : `${text}.`);
