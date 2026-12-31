import { View } from 'react-native';
import { asksTitle, daysLate, healthHeadline, healthWhy, interpolate, managementStage, readinessName, reportHomeWords, reportsPageWords, slipLateness, stagesPageWords, type HealthAt } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import type { Stage } from '@almodeer/domain';
import { Stones } from '../drawings';
import { areasOf, countAreas, STONE } from '../health/compose';
import type { HealthSeen } from '../health/contract';
import { Bits } from '../health/Bits';
import { areaPage, HOME as HEALTH } from '../health/targets';
import { lineOf } from '../health/words';
import { DatedRow, DayCards, PageTiles, Row, Rows, StonesKey, Tile, useLook, Words } from '../kit';
import { WaitingRow } from '../reports/page/ReportsView';
import { SentRow } from '../reports/page/ListOfReports';
import { daysOf, leadOf, othersWaiting, type Reports } from '../reports/page/compose';
import { REPORTS_PAGE } from '../reports/page/hrefs';
import { dayCard, reportsTitle, sentToYou } from '../reports/page/words';
import { useReadiness } from '../plans/data';
import { useNav } from '../shell/nav';
import { itemsOf, standingOf } from '../stages/compose';
import type { Checks, Shown } from '../stages/contract';
import { Path, PathDown } from '../stages/Path';
import { HOME as STAGES } from '../stages/StagesView';
import type { SponsorAsk } from '../status/data';
import { initialsOf } from '../ui/initials';
import { untilHere } from '../ui/untilHere';

/** What stands on a tile that opens a page: a few of them, and the rest there. */
const FEW = 3;

/** What each page of Report says at its own head, in a few words. `needs`: something of it waits for the reader. */
export type PageFacts = Partial<Record<string, { words: string; needs?: boolean } | null>>;

/** Report's pages on a phone, right after the tile with its one action. What they say isn't said again on the tiles under them. */
export function PagesOnPhone({ facts }: { facts: PageFacts }) {
  const { layout, m } = useLook();
  const { spaces } = useNav();
  if (layout !== 'phone') return null;
  const lines = spaces.find(({ key }) => key === 'report')?.lines ?? [];
  return <PageTiles label={m.nav.spaces.report} pages={lines.map((line) => ({ key: line.key, name: line.label(m), href: line.href, fact: facts[line.key]?.words ?? null, needs: facts[line.key]?.needs }))} />;
}

/** The questions the sponsor was asked and hasn't answered, the one with the nearest day first. */
export function Asks({ asks, sponsor, today, size }: { asks: readonly SponsorAsk[]; sponsor: string | null; today: string; /** The whole width where nothing stands beside it. */ size: 'lead' | 'full' }) {
  const { locale } = useLook();
  const { asks: w } = reportHomeWords(locale);
  const title = asksTitle(locale, asks.length, sponsor);
  return (
    <Tile tone="risk" size={size} name={title} who={sponsor ? { name: sponsor, initials: initialsOf(sponsor), side: 'us' } : undefined} open={{ href: '/run/decisions', words: w.open }}>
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
                  {slipLateness(locale, daysLate(ask.decideBy, today))}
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

/** What there is to show of the managers' reports: the ones that wait, or else the days of the last and the next. Null while there is neither. */
export function reportsToShow(of: Reports) {
  const lead = leadOf(of);
  const waiting = [...('report' in lead && lead.report ? [lead.report] : []), ...othersWaiting(of, lead)];
  // A day that went by with nothing prepared has no report to open, so the days themselves are shown.
  if (waiting.length > 0 && !(lead.is === 'late' && !lead.report)) return { lead, waiting, days: [] };
  const days = daysOf(of, FEW);
  return days.length > 0 ? { lead, waiting: [], days } : null;
}

/** The managers' reports: how many wait and for what, or the day of the next. White, so that only the decisions that wait for the sponsor are in yellow. */
export function ManagedReports({ of, shows: { lead, waiting, days }, approves, size }: { of: Reports; shows: NonNullable<ReturnType<typeof reportsToShow>>; approves: boolean; size: TileSize }) {
  const { layout, locale, m } = useLook();
  const title = m.reports.page.title;
  return (
    <Tile size={size} name={title} under={layout === 'phone' ? undefined : reportsTitle(locale, of, lead, approves)} open={{ href: REPORTS_PAGE, words: reportHomeWords(locale).open.reports }}>
      {waiting.length > 0 ? (
        <Rows label={title}>
          {waiting.slice(0, FEW).map((r) => (
            <WaitingRow key={r.id} of={r} today={of.today} />
          ))}
        </Rows>
      ) : (
        <DayCards none={reportsPageWords(locale).days.none} cards={days.map((day) => dayCard(locale, day))} />
      )}
    </Tile>
  );
}

/** The reports that were sent to the reader, the latest first. */
export function SentReports({ of, size }: { of: Reports; size: TileSize }) {
  const { layout, locale, m } = useLook();
  const title = m.reports.page.title;
  return (
    <Tile size={size} name={title} under={layout === 'phone' ? undefined : sentToYou(locale, of)} open={{ href: REPORTS_PAGE, words: reportHomeWords(locale).open.reports }}>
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
  const { layout, locale, m } = useLook();
  const w = reportHomeWords(locale);
  const areas = areasOf(at, seen.rings);
  const name = m.sponsor.report.pages.health;
  const states = (['late', 'risk', 'done', 'none'] as const).filter((state) => areas.some(({ checks }) => checks.some((check) => STONE[check.state] === state)));
  return (
    <Tile size="lead" name={name} under={layout === 'phone' ? undefined : healthHeadline(at, countAreas(areas)).lines.join(' ')} open={{ href: HEALTH, words: w.open.health }}>
      <Rows label={name}>
        {areas.map((area) => (
          <Row
            key={area.domain}
            name={<>{area.name}</>}
            note={<Words>{area.lead ? <Bits of={healthWhy(at, area.lead)} /> : lineOf(at, seen, area)}</Words>}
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
export function StagesTile({ stage, today, size }: { stage: Stage; today: string; size: 'beside' | 'full' }) {
  const { layout, locale, m } = useLook();
  const readiness = useReadiness();
  const checks = checksOf(readiness.data);
  const way = { now: stage, today, checks, pageOf, here: false };
  return (
    <Tile size={size} name={m.stagesPage.title} under={layout === 'phone' ? undefined : managementStage(locale, stage)} open={{ href: STAGES, words: reportHomeWords(locale).open.stages }}>
      {untilHere(readiness, 4) ?? (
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
