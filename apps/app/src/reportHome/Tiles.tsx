import { View } from 'react-native';
import { healthHeadline, healthWhy, asksTitle, managementStage, pluralise, readinessName, reportHomeWords, reportsPageWords, stagesPageWords, interpolate, type HealthAt } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { calendarDaysBetween, type Stage } from '@almodeer/domain';
import { Stones } from '../drawings';
import { areasOf, countAreas, STONE } from '../health/compose';
import type { HealthSeen } from '../health/contract';
import { Bits } from '../health/Bits';
import { areaPage, HOME as HEALTH } from '../health/targets';
import { titleOf } from '../health/words';
import { DatedRow, DayCards, NotLoaded, Row, Rows, StonesKey, Tile, useLook, Words } from '../kit';
import { WaitingRow } from '../reports/page/ReportsView';
import { SentRow } from '../reports/page/ListOfReports';
import { daysOf, leadOf, othersWaiting, type Reports } from '../reports/page/compose';
import { REPORTS_PAGE } from '../reports/page/hrefs';
import { dayCard, reportsTitle } from '../reports/page/words';
import { useReadiness } from '../plans/data';
import { itemsOf, standingOf } from '../stages/compose';
import type { Checks, Shown } from '../stages/contract';
import { Path, PathDown } from '../stages/Path';
import { HOME as STAGES } from '../stages/StagesView';
import type { SponsorAsk } from '../status/data';
import { initialsOf } from '../ui/initials';

/** What stands on a tile that opens a page: a few of them, and the rest there. */
const FEW = 3;

/** The questions the sponsor was asked and hasn't answered, the one with the nearest day first. */
export function Asks({ asks, sponsor, today }: { asks: readonly SponsorAsk[]; sponsor: string | null; today: string }) {
  const { locale } = useLook();
  const { asks: w } = reportHomeWords(locale);
  const title = asksTitle(locale, asks.length, sponsor);
  return (
    <Tile tone="risk" size="lead" name={title} who={sponsor ? { name: sponsor, initials: initialsOf(sponsor), side: 'us' } : undefined} open={{ href: '/run/decisions', words: w.open }}>
      <Rows label={title}>
        {asks.slice(0, FEW).map((ask) => (
          <DatedRow
            key={ask.id}
            when={ask.decideBy ? { on: ask.decideBy } : null}
            today={today}
            name={ask.question}
            note={
              ask.late && ask.decideBy ? (
                <Words weight="600" tone="lateInk">
                  {pluralise(locale, w.late, calendarDaysBetween(ask.decideBy, today))}
                </Words>
              ) : null
            }
            open={{ href: `/run/decisions/${ask.id}` }}
            caret
          />
        ))}
      </Rows>
    </Tile>
  );
}

/** The managers' reports: how many wait and for what, or the day of the next. */
export function ManagedReports({ of, approves, size }: { of: Reports; approves: boolean; size: TileSize }) {
  const { locale, m } = useLook();
  const lead = leadOf(of);
  const waiting = [...('report' in lead && lead.report ? [lead.report] : []), ...othersWaiting(of, lead)];
  // A day that went by with nothing prepared has no report to open, so the days themselves are shown.
  const listed = waiting.length > 0 && !(lead.is === 'late' && !lead.report);
  const title = m.reports.page.title;
  return (
    <Tile size={size} tone={lead.is === 'late' ? 'late' : lead.is === 'approve' || lead.is === 'give' ? 'risk' : 'plain'} name={title} under={reportsTitle(locale, of, lead, approves)} open={{ href: REPORTS_PAGE, words: reportHomeWords(locale).open.reports }}>
      {listed ? (
        <Rows label={title}>
          {waiting.slice(0, FEW).map((r) => (
            <WaitingRow key={r.id} of={r} today={of.today} />
          ))}
        </Rows>
      ) : (
        <DayCards none={reportsPageWords(locale).days.none} cards={daysOf(of, FEW).map((day) => dayCard(locale, day))} />
      )}
    </Tile>
  );
}

/** The reports that were sent to the reader, the latest first. */
export function SentReports({ of, size }: { of: Reports; size: TileSize }) {
  const { locale, m } = useLook();
  const title = m.reports.page.title;
  return (
    <Tile size={size} name={title} under={pluralise(locale, reportsPageWords(locale).title.readers, of.sent.length)} open={{ href: REPORTS_PAGE, words: reportHomeWords(locale).open.reports }}>
      <Rows label={title}>
        {of.sent.slice(0, FEW).map((r) => (
          <SentRow key={r.id} of={r} today={of.today} brief />
        ))}
      </Rows>
    </Tile>
  );
}

/** The seven areas in one line each, the worst first: a stone for each of its checks, and its one reason, as Project health says them. */
export function Areas({ at, seen }: { at: HealthAt; seen: HealthSeen }) {
  const { locale, m } = useLook();
  const w = reportHomeWords(locale);
  const areas = areasOf(at, seen.rings);
  const name = m.sponsor.report.pages.health;
  const states = (['late', 'risk', 'done', 'none'] as const).filter((state) => areas.some(({ checks }) => checks.some((check) => STONE[check.state] === state)));
  return (
    <Tile size="lead" name={name} under={healthHeadline(at, countAreas(seen.rings)).lines.join(' ')} open={{ href: HEALTH, words: w.open.health }}>
      <Rows label={name}>
        {areas.map((area) => (
          <Row
            key={area.domain}
            name={<>{area.name}</>}
            note={<Words>{area.lead ? <Bits of={healthWhy(at, area.lead)} /> : titleOf(at, seen, area)}</Words>}
            end={<Stones said={area.said} of={area.checks.map((check) => STONE[check.state])} />}
            open={{ href: areaPage(area.domain) }}
            caret
          />
        ))}
      </Rows>
      <StonesKey of={states.map((state) => ({ state, words: w.key[state] }))} />
    </Tile>
  );
}

const pageOf = (stage: Shown) => `${STAGES}?stage=${stage}`;

/** The way from start to close, with the stage the project is in, and how much of each is ready for whoever may read it. */
export function StagesTile({ stage, size }: { stage: Stage; size: 'beside' | 'full' }) {
  const { locale, m } = useLook();
  const readiness = useReadiness();
  const checks = checksOf(readiness.data);
  const way = { now: stage, checks, pageOf, here: false };
  return (
    <Tile size={size} name={m.stagesPage.title} under={managementStage(locale, stage)} open={{ href: STAGES, words: reportHomeWords(locale).open.stages }}>
      {readiness.isError && !readiness.data ? (
        <NotLoaded error={readiness.error} onRetry={() => void readiness.refetch()} />
      ) : (
        <View style={{ marginTop: 14, flexGrow: 1 }}>{size === 'full' ? <Path {...way} /> : <PathDown {...way} tall />}</View>
      )}
    </Tile>
  );
}

/** What the stage the project is in still misses, for those who read it and don't settle it. */
export function Missing({ stage, size }: { stage: Stage; size: TileSize }) {
  const { locale, m } = useLook();
  const checks = checksOf(useReadiness().data);
  const { missing: w } = reportHomeWords(locale);
  if (!checks) return null;
  const open = itemsOf(checks, stage).filter((item) => standingOf(item) === 'open');
  const name = interpolate(open.length ? w.title : w.none, { stage: m.stages[stage] });
  return (
    <Tile size={size} name={name} under={open.length ? stagesPageWords(locale).aims[stage] : undefined}>
      {open.length ? (
        <Rows label={name}>
          {open.map(({ key }) => (
            <Row key={key} plain name={<>{readinessName(locale, key)}</>} open={{ href: STAGES }} caret />
          ))}
        </Rows>
      ) : null}
    </Tile>
  );
}

const checksOf = (read: ReturnType<typeof useReadiness>['data']): Checks | null => (read?.visible ? { ...read, lists: read.lists as Checks['lists'] } : null);
