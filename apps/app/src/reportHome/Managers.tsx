import { useState } from 'react';
import type { Stage } from '@almodeer/domain';
import { aheadSaid, healthHeadline, managementStage, noStatusSaid, reportHomeWords, seenSaid, type HeadlineAt, type ReasonContext } from '@almodeer/i18n';
import { Coming, FootLinks, Go, GroupHeading, PageHead, Second, Tile, TilePage, useLook } from '../kit';
import { areasOf, countAreas, healthAt } from '../health/compose';
import { healthSeen } from '../health/useHealthPage';
import { unanswered } from '../lib/waiting';
import { useReadiness } from '../plans/data';
import { useReportsList } from '../reports/data';
import { NewReport } from '../reports/page/NewReport';
import { NothingOwed, Owed, useOwed } from '../reports/page/Owed';
import { leadOf, toShow, type Reports } from '../reports/page/compose';
import { reportsTitle } from '../reports/page/words';
import { PAGE_HREF } from '../shell/nav';
import { useTurn } from '../state/goOn';
import { useSession } from '../state/session';
import { useHealth, useSponsorHome, useStatus, useWarning, type StatusView, type Warning } from '../status/data';
import { forWords, whyLines } from '../status/words';
import { untilHere } from '../ui/untilHere';
import { Against, Sums } from './Against';
import { lanesOf, sponsorSees } from './compose';
import { Areas, Asks, FEW, ManagedReports, PagesOnPhone, StagesTile, type PageFacts } from './Tiles';

/** What the sponsor sees and what is owed to them, for the project manager and the co-manager. */
export function Managers({ stage }: { stage: Stage }) {
  const { layout, locale, m } = useLook();
  const { project, projectRole } = useSession();
  const [writing, setWriting] = useState(false);
  const turn = useTurn(writing, setWriting);
  const w = reportHomeWords(locale);
  const [status, warning, health, home] = [useStatus(), useWarning(), useHealth(), useSponsorHome(project?.id ?? null)];
  const [drafts, sent, readiness, owed] = [useReportsList('drafts'), useReportsList('sent'), useReadiness(), useOwed()];
  // What needs the managers stands first, so the page is drawn once it is known what does, and no tile changes its place or its width.
  const all = [status, warning, health, home, drafts, sent, readiness, owed.items, owed.questions];
  if (!status.data || unanswered(all)) return <Coming title={m.nav.spaces.report} failed={status.error} onRetry={() => void Promise.all(all.filter((read) => read.isError).map((read) => read.refetch()))} />;

  const archived = !!project?.archivedOn;
  const { data: view } = status;
  const { today } = view;
  const at = { locale, today };
  const start = project?.startsOn ?? null;
  const sees = sponsorSees(at, view, sent.data?.reports ?? null, start);
  const seen = health.data && healthSeen(health.data, { phase: stage, archived, load: null });
  const budget = seen?.budget ?? null;
  const lanes = lanesOf({ start, today, forecast: view.forecast, budget });
  const areas = seen && healthAt(locale, seen);
  const asks = home.data?.asks ?? [];
  const reports: Reports | null = drafts.data && sent.data ? { today: drafts.data.today, waiting: drafts.data.reports, sent: sent.data.reports, rules: drafts.data.rules } : null;
  const counted = seen && areas && countAreas(areasOf(areas, seen.rings));
  const facts: PageFacts = {
    reports: reports && { words: reportsTitle(locale, reports, leadOf(reports), projectRole === 'manager'), needs: reports.waiting.length > 0 },
    stages: { words: managementStage(locale, stage) },
    health: areas && counted && { words: healthHeadline(areas, counted).lines.join(' '), needs: counted.troubled > 0 },
  };
  const unasked = untilHere(home, 2);
  // The reports lead where nothing of the sponsor's stands before them.
  const second = !!unasked || asks.length > 0;
  const first = owed.nothing ? 'full' : 'lead';
  const shows = reports && toShow(reports, FEW);
  // On a phone the page's own tile says that there is no report to show, and a second one would hold nothing. On a wider screen this one says it, and is the way to the page.
  const said = layout === 'phone' && !!reports && !shows;
  const theirs = (size: 'lead' | 'full') =>
    said ? null : reports ? (
      <ManagedReports of={reports} shows={shows} approves={projectRole === 'manager'} size={size} />
    ) : (
      <Tile size={size} name={m.reports.page.title}>
        {untilHere([drafts, sent], 2)}
      </Tile>
    );
  return (
    <>
      <TilePage head={<PageHead title={sees.says.lines.join(' ')} line={sees.under === 'none' ? noStatusSaid(locale, view.sponsorName, { drawn: lanes.length > 0, why: view.noStatus === 'no_schedule' ? null : whyLines(locale, view).map(({ text }) => text).join(' ') }) : lineOf(at, sees.under, view, warning.data ?? null)} />}>
        <Against status={view} lanes={lanes} budget={budget} written={project?.finishesOn} sums={areas && <Sums at={areas} seen={seen} />}>
          {archived ? null : (
            <Go arrow landing="new-report" onPress={() => setWriting(true)}>
              {w.write}
            </Go>
          )}
          <Second href={PAGE_HREF.sponsorView}>{m.nav.known.sponsorView}</Second>
        </Against>
        <PagesOnPhone facts={facts} />
        {asks.length ? <Asks asks={asks} sponsor={view.sponsorName} today={today} size={first} /> : null}
        {unasked ? (
          <Tile size={first} name={w.asks.name}>
            {unasked}
          </Tile>
        ) : null}
        {second ? null : theirs(first)}
        {owed.nothing ? <NothingOwed /> : <Owed size={said && !second ? 'full' : 'beside'} of={owed} today={today} rules={reports?.rules ?? null} readOnly={archived} />}
        {second ? theirs('full') : null}
        <GroupHeading>{w.stands}</GroupHeading>
        {areas ? (
          <Areas at={areas} seen={seen} />
        ) : (
          <Tile size="lead" name={m.sponsor.report.pages.health}>
            {untilHere(health, 3)}
          </Tile>
        )}
        <StagesTile stage={stage} today={today} size="beside" />
        <FootLinks
          ways={[
            { words: w.foot.schedule, href: PAGE_HREF.schedule },
            { words: w.foot.budget, href: PAGE_HREF.budget },
            { words: w.foot.communication, href: `${PAGE_HREF.stakeholders}?view=communication` },
          ]}
        />
      </TilePage>
      {writing ? <NewReport today={today} onClose={() => turn(false)} /> : null}
    </>
  );
}

/** Under the page's own line: since when the sponsor has seen it, and the change that is coming. */
function lineOf(at: HeadlineAt, under: 'since' | 'status', { shown, since, sponsorName }: StatusView, change: Warning | null): string | undefined {
  const seen = sponsorName && shown ? seenSaid(at, { sponsor: sponsorName, status: shown, since }, { names: under === 'status' }) : null;
  const context: ReasonContext = change ?? { money: { currency: '', digits: 0 } };
  const ahead = aheadSaid(at, change && { worse: change.worse && { ...change.worse, reasons: change.worse.reasons.map(forWords) }, better: change.better }, context);
  return [seen, ahead].filter(Boolean).join(' ') || undefined;
}
