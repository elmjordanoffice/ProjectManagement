import type { ReactNode } from 'react';
import { View } from 'react-native';
import { partsWords } from '@almodeer/i18n';
import { dueSince, finishOf, type Matter } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { BackTo, PageHead, Pictured, Tile, TilePage, useLook, useTilesInFrame } from '../../kit';
import { HowWeKnow } from '../../status/HowWeKnow';
import { useBenefits, useBenefitsDue } from '../../benefits/data';
import { useSponsorHome, type SponsorHome } from '../../status/data';
import { useNoteTile } from '../../status/WriteNote';
import { SPACE_HOME } from '../../shell/navOrder';
import { useAsk } from '../../shell/useAsk';
import { useSession } from '../../state/session';
import { domProps } from '../../ui/web';
import { AsideTile } from '../AsideParts';
import { DayProvider, useDayPage } from '../day';
import { useDay, type Day } from '../dayData';
import { Ends } from '../Ends';
import { firstGroup } from '../manager/layout';
import { OthersTile } from '../manager/Others';
import { Morning } from '../morning/Morning';
import { Panels } from '../Panels';
import { FootWays, NoDay, useOutWays, useSinceWay, useStandupWay } from '../Parts';
import { spoken } from '../says';
import { CostTile, GoLiveTile, Stands, Waits, type Standing } from '../Stands';
import { costOf, goLiveOf } from '../standing';
import { useToCheckWay } from '../toCheck';
import { AskFirst, BesidesTile, DecideTile, hasBesides, useDecisions, useSponsorWords } from './Decide';
import { DatesTile, NewsTile, RisksTile, useNews, useRisks } from './Rest';
import { otherDates, valueDue, type DecideMatter, type ValueMatter } from './sponsor';
import { EndedTile, StatusTile, useStanding } from './Standing';

/**
 * Today for the sponsor: what waits for their decision, one asked at a time and answered under it; how the project
 * stands against what was promised; the contract's other dates and what could move them; then their other projects.
 */
export function SponsorToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const project = useSession().projects.find((p) => p.id === projectId);
  const archived = !!project?.archivedOn;
  const read = useDay(projectId, { plan: false, matters: !archived });
  const home = useSponsorHome(projectId);
  const due = useBenefitsDue(projectId, archived).data?.lines;
  // An archived project has no matters. How it ended can still be read, and what its benefits came to is still asked for.
  const day: Day = archived && home.data && due ? { ...read, list: { project: project!, role: 'sponsor', today: home.data.today, matters: due.map(valueDue), later: [], comingUp: [], people: 0 } } : read;
  // The decisions come first and stand by themselves. Without one, how the project stands is what the page says.
  const waits = day.list?.matters.some((matter) => matter.kind === 'decide' || matter.kind === 'value');
  if (!day.list || (!waits && !home.data)) return <NoDay name={m.nav.spaces.today} read={!day.list && !archived ? day.read : home} />;
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <Morning />
      <TheDay home={home} />
      <Panels />
    </DayProvider>
  );
}

/**
 * The same page as the managers read it from Report, before the sponsor does: what waits is the sponsor's, so its buttons are
 * there and do nothing, and the one thing to change is the note beside the status.
 */
export function SponsorPreview({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const read = useDay(projectId, { plan: false });
  const home = useSponsorHome(projectId);
  const benefits = useBenefits();
  const name = m.sponsor.report.pages.sponsorView;
  if (!read.list || !home.data) return <NoDay name={name} read={read.list ? home : read.read} />;
  const matters = home.data.asks.map((ask): Matter => ({ kind: 'decide', key: `decide:${ask.id}`, parts: [`decide:${ask.id}`], state: ask.late ? 'late' : 'open', on: ask.decideBy, ask }));
  // A sponsor is asked for the values of the benefits they own.
  const values = (benefits.data?.benefits ?? []).flatMap((b) => (b.owner && b.owner.name === home.data.sponsorName && b.due.length && b.measure ? [valueDue({ benefitId: b.id, label: b.label, title: b.title, every: b.measure.every, period: b.due[0]!, since: dueSince(b.due[0]!), periods: b.due.length })] : []));
  const day: Day = { ...read, list: { ...read.list, role: 'sponsor', matters: [...matters, ...values] } };
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <TheDay home={home} preview={name} />
    </DayProvider>
  );
}

/** What is there to be read and not pressed: the sponsor's page as a picture, its buttons faded. */
const Inert = ({ on, children }: { on: boolean; children: ReactNode }) =>
  on ? (
    <Pictured.Provider value={true}>
      <View {...domProps({ inert: true })} pointerEvents="none" style={{ display: 'contents' }}>
        {children}
      </View>
    </Pictured.Provider>
  ) : (
    children
  );

type Home = ReturnType<typeof useSponsorHome>;

/** How the project stands against what was promised: its status and why, when it goes live, and what it costs. */
function useSponsorStands({ data, isError, error, refetch }: Home, { leads, preview }: { leads: boolean; preview: boolean }): Standing[] {
  const say = useSponsorWords();
  if (!data) return [{ key: 'status', tile: (size) => <Waits key="status" size={size} name={say.status.title} read={isError ? { data, isLoading: false, isError, error, refetch } : undefined} /> }];
  const finish = data.status.forecast ? finishOf(data.status.forecast) : null;
  const ended = finish?.finished;
  const goLive = ended ? null : goLiveOf(finish);
  const cost = costOf(data.budget);
  return [
    // Once it is live, that and how it stands are one thing, said once.
    { key: 'status', tile: (size) => (ended ? <EndedTile key="status" size={size} home={data} of={ended} preview={preview} /> : <StatusTile key="status" size={size} home={data} leads={leads} preview={preview} />) },
    ...(goLive ? [{ key: 'goLive', tile: (size: TileSize) => <GoLiveTile key="goLive" size={size} of={goLive} /> }] : []),
    ...(cost ? [{ key: 'cost', tile: (size: TileSize) => <CostTile key="cost" size={size} of={cost} money={data.budget!.money} /> }] : []),
  ];
}

function TheDay({ home, preview }: { home: Home; /** What the managers' view of it is called. */ preview?: string }) {
  const { layout, locale, m } = useLook();
  const { me, over, projectId, say: words, shut, today, visit } = useDayPage();
  const { held, projectRole, projects } = useSession();
  const say = useSponsorWords();
  const { data } = home;
  const read = preview !== undefined;
  const back = read ? { words: m.nav.spaces.report, href: SPACE_HOME.report! } : null;
  useTilesInFrame({ name: preview ?? m.nav.spaces.today, back });
  const ask = useAsk();
  const decisions = useDecisions(visit.shown.filter((matter): matter is DecideMatter => matter.kind === 'decide'));
  const values = visit.shown.filter((matter): matter is ValueMatter => matter.kind === 'value');
  // A benefit of their own whose value is due has a tile of its own only where no decision waits.
  const [value, ...more] = decisions ? [] : values;
  const { own, stacked } = firstGroup(more, 1, today);
  const n = visit.open.length;
  const stands = useSponsorStands(home, { leads: !read && !n && data !== undefined, preview: read });
  const note = useNoteTile(projectId, { shown: read, canWrite: projectRole === 'manager' });
  const risks = useRisks(data);
  const news = useNews(read);
  const others = read ? [] : held.projects.filter((p) => p.id !== projectId);
  const since = useSinceWay();
  const ways = [useToCheckWay(), news.length ? null : since, useStandupWay(), ...useOutWays(false)];
  const half: TileSize = risks.length && news.length ? 'half' : 'full';
  const date = words.day(today);
  const archived = !!projects.find((p) => p.id === projectId)?.archivedOn;
  const line = archived && n ? m.archive.archiving.onlyValues : layout === 'phone' ? date : words.under(words.greet(new Date().getHours(), me), date);
  return (
    <>
      <TilePage
        head={
          preview !== undefined ? (
            <PageHead title={preview} line={decisions || value ? say.preview.inert : undefined} back={<BackTo {...back!} />} onAsk={ask} />
          ) : n || !data ? (
            <PageHead on={today} title={n ? partsWords(locale).needs(n) : words.tiles.clear} line={line} onAsk={ask} />
          ) : (
            <StandsHead home={data} on={today} line={line} onAsk={ask} />
          )
        }
      >
        <Inert on={read}>
          {decisions ? (
            <>
              <DecideTile of={decisions} alone={!hasBesides(decisions, values)} managerName={data?.managerName ?? null} />
              <BesidesTile of={decisions} values={values} />
            </>
          ) : value ? (
            <>
              <AsideTile matter={value} lead />
              {own.map((matter, i) => (matter.kind === 'value' ? <AsideTile key={matter.key} matter={matter} size={i ? undefined : 'beside'} /> : null))}
              {stacked.length ? <OthersTile matters={stacked} size={own.length ? undefined : 'beside'} /> : null}
            </>
          ) : null}
        </Inert>
        <Stands of={stands} beside={null} first={!decisions && !value} />
        {note}
        {data && otherDates(data.milestones, '', '').length ? <DatesTile home={data} /> : null}
        {risks.length ? <RisksTile of={risks} size={half} /> : null}
        {news.length ? <NewsTile of={news} size={half} /> : null}
        {others.length ? (
          <Tile size="full" name={say.otherProjects(others.length)}>
            <View style={{ marginTop: 12 }}>
              <Ends of={others} today={today} label={say.otherProjects(others.length)} />
            </View>
          </Tile>
        ) : null}
        {read ? null : <FootWays ways={ways} />}
      </TilePage>
      {data ? <HowWeKnow open={over === 'know'} onClose={shut} view={data.status} budget={data.budget} /> : null}
      {decisions ? <AskFirst asks={[decisions.one, ...decisions.others].map((matter) => matter.ask)} /> : null}
    </>
  );
}

/** With nothing that needs them, how the project stands is what the page says. */
function StandsHead({ home, ...head }: { home: SponsorHome; on: string; line: string; onAsk?: () => void }) {
  return <PageHead {...head} title={spoken(useStanding(home))} />;
}
