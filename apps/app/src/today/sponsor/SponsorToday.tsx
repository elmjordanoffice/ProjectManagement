import type { ReactNode } from 'react';
import { View } from 'react-native';
import { dueSince, finishOf, type Matter } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { BackTo, PageHead, Pictured, Tile, useLook, useInFrame } from '../../kit';
import { HowWeKnow } from '../../status/HowWeKnow';
import { useBenefits, useBenefitsDue } from '../../benefits/data';
import { useSponsorHome, type SponsorHome } from '../../status/data';
import { useNoteTile } from '../../status/WriteNote';
import { PAGE_HREF } from '../../shell/navOrder';
import { useAsk } from '../../shell/useAsk';
import { useSession } from '../../state/session';
import { domProps } from '../../ui/web';
import { AsideTile } from '../AsideParts';
import { DayProvider, useDayPage, useSays } from '../day';
import { useDay, type Day } from '../dayData';
import { Ends } from '../Ends';
import { Calm, CalmComes, type CalmOf } from '../hand/Calm';
import { useDone } from '../hand/done';
import { DoneLine } from '../hand/DoneLine';
import { HandPage, type Quiet, type Waiting } from '../hand/HandPage';
import { horizonOf } from '../hand/horizon';
import { inTurn } from '../hand/order';
import { ContractNext } from '../hand/Parts';
import { Kept } from '../hand/Passes';
import { Morning } from '../morning/Morning';
import { Panels } from '../Panels';
import { FootWays, NoDay, useOutWays, useSinceWay, useStandupWay } from '../Parts';
import { spoken } from '../says';
import { CostTile, GoLiveTile, Waits, type Standing } from '../Stands';
import { costOf, goLiveOf } from '../standing';
import { useToCheckWay } from '../toCheck';
import { AskFirst, DecideNext, DecideTile, useSponsorWords } from './Decide';
import { DatesTile, NewsTile, RisksTile, useNews, useRisks } from './Rest';
import { calmDates, dueOf, nextOf, otherDates, quietly, statusStands, valueDue } from './sponsor';
import { EndedTile, StatusTile, useStanding } from './Standing';

/**
 * Today for the sponsor: what waits for their decision, one in hand at a time, which leaves the page once it is answered
 * (docs/one-today.md section 5.3); how the project stands against what was promised; the contract's other dates and what
 * could move them; then their other projects.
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
    <DayProvider key={projectId} day={day} asked={null} leaves>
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
    <DayProvider key={projectId} day={day} asked={null} leaves>
      <TheDay home={home} preview={name} />
    </DayProvider>
  );
}

/** What is there to be read and not pressed: the sponsor's page as a picture, its buttons faded. */
const Inert = ({ children }: { children: ReactNode }) => (
  <Pictured.Provider value={true}>
    <View {...domProps({ inert: true })} pointerEvents="none" style={{ display: 'contents' }}>
      {children}
    </View>
  </Pictured.Provider>
);

type Home = ReturnType<typeof useSponsorHome>;

/** How the project stands against what was promised: its status and why, when it goes live, and what it costs. */
function useSponsorStands({ data, isError, error, refetch }: Home, { archived, leads, preview }: { archived: boolean; leads: boolean; preview: boolean }): Standing[] {
  const say = useSponsorWords();
  if (!data) return [{ key: 'status', tile: (size) => <Waits key="status" size={size} name={say.status.title} read={isError ? { data, isLoading: false, isError, error, refetch } : undefined} /> }];
  const finish = data.status.forecast ? finishOf(data.status.forecast) : null;
  const ended = finish?.finished;
  const goLive = ended ? null : goLiveOf(finish);
  const cost = costOf(data.budget);
  return [
    // Once it is live, that and how it stands are one thing, said once.
    ...(ended || statusStands(data.status, archived) ? [{ key: 'status', tile: (size: TileSize) => (ended ? <EndedTile key="status" size={size} home={data} of={ended} preview={preview} /> : <StatusTile key="status" size={size} home={data} leads={leads} preview={preview} />) }] : []),
    ...(goLive ? [{ key: 'goLive', tile: (size: TileSize) => <GoLiveTile key="goLive" size={size} of={goLive} /> }] : []),
    ...(cost ? [{ key: 'cost', tile: (size: TileSize) => <CostTile key="cost" size={size} of={cost} money={data.budget!.money} /> }] : []),
  ];
}

/** How high the thing in hand is on a phone, whatever they are asked. */
const HIGH = 452;

/** What waits for them, in turn (`hand/order.ts`): the decisions first, and then the values of the benefits they own. */
function useWaits(managerName: string | null): Waiting[] {
  const { hand, visit } = useDayPage();
  const says = useSays();
  return inTurn(visit.shown.filter((matter) => !visit.gone(matter.key))).flatMap((matter): Waiting[] => {
    const day = matter.on === null ? null : hand.byDay(matter.on);
    if (matter.kind === 'decide') return [{ key: matter.key, hand: () => <DecideTile matter={matter} managerName={managerName} />, tile: (size) => <DecideNext matter={matter} size={size} />, words: matter.ask.question, by: day?.words ?? null, late: day?.late ?? false }];
    if (matter.kind === 'value') return [{ key: matter.key, hand: () => <AsideTile matter={matter} lead />, tile: (size) => <AsideTile matter={matter} size={size} />, words: matter.value.title, by: spoken(says(matter)), late: false }];
    return [];
  });
}

/** The contract's next date for the sponsor, and the project's own line with today on it: nothing where there is none to draw, or the project has ended or is archived. */
function useAhead({ data }: Home, archived: boolean): { next: SponsorHome['milestones'][number] | null; calm: CalmOf | null } {
  const { today } = useDayPage();
  const finish = data?.status.forecast ? finishOf(data.status.forecast) : null;
  if (!data || archived || finish?.finished) return { next: null, calm: null };
  const goLive = goLiveOf(finish);
  const next = nextOf(data.milestones, today);
  const dates = calmDates(data.milestones);
  const line = horizonOf(dates, goLive, today);
  return { next, calm: line && { line, dates, goLive, next: next && { due: dueOf(next), name: next.name }, ours: true } };
}

function TheDay({ home, preview }: { home: Home; /** What the managers' view of it is called. */ preview?: string }) {
  const { layout, m } = useLook();
  const { me, over, projectId, say: words, shut, today, visit } = useDayPage();
  const { held, projectRole, projects } = useSession();
  const say = useSponsorWords();
  const { data } = home;
  const read = preview !== undefined;
  const back = read ? { words: m.reports.page.title, href: PAGE_HREF.reports } : null;
  useInFrame({ name: preview ?? m.nav.spaces.today, back });
  const ask = useAsk();
  const waits = useWaits(data?.managerName ?? null);
  const done = useDone();
  const archived = !!projects.find((p) => p.id === projectId)?.archivedOn;
  const { next, calm } = useAhead(home, archived);
  const n = waits.length;
  const calmly = quietly({ waits: n, line: calm !== null, loaded: data !== undefined });
  // Once nothing waits and there is no line to draw, how the project stands is what the page says. The managers' view keeps its own name.
  const leads = !read && !n && !calmly;
  const stands = useSponsorStands(home, { archived, leads, preview: read });
  const quiet: Quiet | null = calmly && { id: 'calm', alone: true, tile: calm ? <Calm of={calm} /> : <CalmComes /> };
  const note = useNoteTile(projectId, { shown: read, canWrite: projectRole === 'manager' });
  const risks = useRisks(data);
  const news = useNews(read);
  const others = read ? [] : held.projects.filter((p) => p.id !== projectId);
  const since = useSinceWay();
  const ways = [useToCheckWay(), news.length ? null : since, useStandupWay(), ...useOutWays(false)];
  const half: TileSize = risks.length && news.length ? 'half' : 'full';
  const date = words.day(today);
  const line = archived && n ? m.archive.archiving.onlyValues : layout === 'phone' ? date : words.under(words.greet(new Date().getHours(), me), date);
  const rest: [string, ReactNode][] = [
    ['note', note],
    ['dates', data && otherDates(data.milestones, '', '').length ? <DatesTile home={data} /> : null],
    ['risks', risks.length ? <RisksTile of={risks} size={half} /> : null],
    ['news', news.length ? <NewsTile of={news} size={half} /> : null],
    [
      'others',
      others.length ? (
        <Tile size="full" name={say.otherProjects(others.length)}>
          <View style={{ marginTop: 12 }}>
            <Ends of={others} today={today} label={say.otherProjects(others.length)} />
          </View>
        </Tile>
      ) : null,
    ],
  ];
  return (
    <>
      <HandPage
        waits={waits}
        done={done}
        quiet={quiet}
        head={preview !== undefined ? <PageHead title={preview} line={n ? say.preview.inert : undefined} back={<BackTo {...back!} />} onAsk={ask} /> : leads && data ? <StandsHead home={data} on={today} below={<DoneLine first={line} done={done} />} onAsk={ask} /> : undefined}
        shows={read ? (tile) => <Inert>{tile}</Inert> : undefined}
        line={line}
        height={HIGH}
        beside={stands.find((one) => one.key === 'goLive') ?? null}
        next={next && n ? <ContractNext name={next.name} due={dueOf(next)} /> : null}
        // The calm tile says when it goes live.
        stands={{ name: leads ? null : words.tiles.stands, of: quiet && calm?.goLive ? stands.filter((one) => one.key !== 'goLive') : stands }}
      >
        {rest.map(([id, tile]) =>
          tile ? (
            <Kept key={id} id={id}>
              {tile}
            </Kept>
          ) : null,
        )}
        {read ? null : (
          <Kept key="foot" id="foot" as="plain">
            <FootWays ways={ways} />
          </Kept>
        )}
      </HandPage>
      {data ? <HowWeKnow open={over === 'know'} onClose={shut} view={data.status} budget={data.budget} /> : null}
      <AskFirst asks={visit.shown.flatMap((matter) => (matter.kind === 'decide' && !visit.gone(matter.key) ? [matter.ask] : []))} />
    </>
  );
}

/** With nothing that needs them and no line to draw, how the project stands is what the page says. */
function StandsHead({ home, ...head }: { home: SponsorHome; on: string; below: ReactNode; onAsk?: () => void }) {
  return <PageHead {...head} title={spoken(useStanding(home))} />;
}
