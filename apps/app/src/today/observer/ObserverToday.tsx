import { useQuery } from '@tanstack/react-query';
import { calendarDaysBetween, deliveredOf, finishOf } from '@almodeer/domain';
import { deliveryWords, dueDays, headlines, portfolioPageWords, slipWords, type OffDay } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { FigureLine, PageHead, PinGrid, Second, Tile, TilePage, useLook, useInFrame, Words, type PageHeadProps } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { WriteTo } from '../../matters/WriteTo';
import { goLiveHere, lateWork } from '../../portfolio/compose';
import { usePortfolioProject, type PortfolioProject } from '../../portfolio/data';
import { lateSaid } from '../../portfolio/Needs';
import { useAsk } from '../../shell/useAsk';
import { useSession } from '../../state/session';
import { HowWeKnow } from '../../status/HowWeKnow';
import type { StatusView } from '../../status/data';
import { DayProvider, useDayPage } from '../day';
import { useDay, type Day } from '../dayData';
import { faceOf } from '../faces';
import { Morning } from '../morning/Morning';
import { Panels } from '../Panels';
import { FootWays, NoDay, useOutWays, useSinceWay } from '../Parts';
import { Around } from '../party/Around';
import { managerOf } from '../party/party';
import { usePartyWords } from '../party/usePartyDay';
import { spoken } from '../says';
import { useSponsorWords } from '../sponsor/Decide';
import { stoodOf } from '../sponsor/sponsor';
import { StatusTile, useStanding } from '../sponsor/Standing';
import { GoLiveTile, Waits } from '../Stands';
import { goLiveOf } from '../standing';
import { useToCheckWay } from '../toCheck';

/** What someone who follows the project may read of it, each part waiting or failing by itself. */
function useFollowed(projectId: string) {
  const trpc = useTRPC();
  const { orgRole } = useSession();
  // The status stays on our side, so whoever follows from outside the organisation isn't asked about it and isn't told there is one.
  const told = orgRole !== 'guest';
  return {
    told,
    project: useQuery(trpc.projects.get.queryOptions({ projectId })),
    status: useQuery(trpc.status.read.queryOptions({ projectId }, { enabled: told })),
    papers: useQuery(trpc.projects.documents.queryOptions({ projectId })),
    people: useQuery(trpc.projects.people.queryOptions({ projectId })),
  };
}

type Followed = ReturnType<typeof useFollowed>;

/**
 * Today for whoever follows a project without working on it: an observer, from our side or from outside, and the
 * organisation's own leaders. Nothing here can need them, so the page is how the project stands and when it goes live, or for
 * an outsider the contract's date alone; then what was shared with them and who to ask. The leaders are given the status and
 * no reason, so beside it stands what the portfolio tells them of the same project: its late work, and the day it goes live.
 */
export function ObserverToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const read = useDay(projectId, { plan: false, matters: false });
  const project = useSession().projects.find((p) => p.id === projectId)!;
  const reads = useFollowed(projectId);
  const today = reads.project.data?.today;
  const leads = reads.status.data?.reader === 'leader';
  const folio = usePortfolioProject(leads ? projectId : '');
  // Their status names who to ask, and stands whole from the first moment.
  const waits = leads ? [folio, reads.people].find((one) => !one.data) : undefined;
  if (!today || (reads.told && reads.status.isPending) || waits) return <NoDay name={m.nav.spaces.today} read={waits ?? (today ? reads.status : reads.project)} />;
  const day: Day = { ...read, list: { project, role: 'observer', today, matters: [], later: [], comingUp: [], people: 0 } };
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <Morning />
      <TheDay reads={reads} folio={(leads && folio.data) || null} />
      <Panels />
    </DayProvider>
  );
}

/** How the project stands and why, and when it goes live. */
function TheDay({ reads, folio }: { reads: Followed; /** What the portfolio says of it, for the organisation's leaders. */ folio: PortfolioProject | null }) {
  const { layout, locale, m } = useLook();
  const { go, me, over, say, shut, today } = useDayPage();
  const words = usePartyWords();
  const sponsor = useSponsorWords();
  useInFrame({ name: m.nav.spaces.today });
  const { data: status, isError, error, refetch } = reads.status;
  const goLive = folio ? goLiveHere(folio.row) : goLiveOf(status?.forecast ? finishOf(status.forecast) : null);
  const contract = useContract(reads, !status || status.shown === 'finished');
  const stands = goLive || contract ? 'half' : 'full';
  const manager = managerOf(reads.people.data?.parties ?? []);
  const ask = manager?.email ? (
    <WriteTo to={faceOf({ name: manager.name, side: 'internal' }, me)} email={manager.email}>
      {(write) => <Second onPress={write}>{words.messageTo(manager.name)}</Second>}
    </WriteTo>
  ) : null;
  const told = folio ? (lateSaid(locale, lateWork([folio.row])) ?? portfolioPageWords(locale).open.late.none) : undefined;
  const date = say.day(today);
  const head = { on: today, line: layout === 'phone' ? date : say.under(say.greet(new Date().getHours(), me), date), onAsk: useAsk() };
  const foot = [useToCheckWay(), useSinceWay(), { words: words.stageIs(m.stages[reads.project.data!.phase]), ...go({ href: '/report/stages' }) }, ...useOutWays()];
  return (
    <>
      <TilePage head={status ? <StandsHead {...head} reads={reads} status={status} /> : <DateHead {...head} reads={reads} />}>
        {status ? <StatusTile home={stoodOf(status)} leads size={stands} {...(told ? { told } : null)} ask={folio ? ask : null} /> : isError ? <Waits size="full" name={sponsor.status.title} read={{ data: status, isLoading: false, isError, error, refetch }} /> : null}
        {goLive ? <GoLiveTile of={goLive} size="half" /> : contract ? <ContractTile of={contract} size={status ? 'half' : 'full'} /> : null}
        <Around reads={reads} />
        <FootWays ways={foot} />
      </TilePage>
      {status ? <HowWeKnow open={over === 'know'} onClose={shut} view={status} budget={null} talk={false} /> : null}
    </>
  );
}

type Head = Omit<PageHeadProps, 'title'>;

function StandsHead({ reads, status, ...head }: Head & { reads: Followed; status: StatusView }) {
  return <PageHead {...head} title={spoken(useStanding(stoodOf(status, useGoLive(reads).live)))} />;
}

/** The contract's date for go-live, which is the day it gives where that is a day off, or the day it went live. */
function useGoLive(reads: Followed) {
  const { today } = useDayPage();
  const { keyDate, off, ...project } = reads.project.data!;
  const finishesOn = off?.on ?? project.finishesOn;
  const live = keyDate?.done ? (keyDate.doneOn ?? finishesOn) : null;
  const waits = !live && keyDate?.deliveredOn ? deliveredOf({ status: 'not_started', deliveredOn: keyDate.deliveredOn, deliveredTo: keyDate.deliveredTo, dates: finishesOn ? [finishesOn] : [] }) : null;
  return { finishesOn, off, live, waits, days: finishesOn && !live && !waits ? calendarDaysBetween(today, finishesOn) : 0 };
}

/** The contract's date in a sentence, or what became of it. */
function useDateSaid(reads: Followed) {
  const { locale } = useLook();
  const at = { locale, today: useDayPage().today };
  const { finishesOn, live, waits } = useGoLive(reads);
  return spoken(live ? headlines.project.live(at, { on: live }) : waits ? headlines.project.delivered(at, { on: waits.on }) : finishesOn ? headlines.project.goLive(at, { on: finishesOn }) : headlines.project.undated(at));
}

/** What the page says to an outsider. That there is a forecast isn't said. */
const DateHead = ({ reads, ...head }: Head & { reads: Followed }) => <PageHead {...head} title={useDateSaid(reads)} />;

/** What the tile of the contract's date holds: the days until it, or in words what became of it. */
type Contract = { on: string; off?: OffDay; days: number } | { words?: string; note?: string };

/** `said`: the page's own line says the date already, and a tile that would only say it again isn't there. */
function useContract(reads: Followed, said: boolean): Contract | null {
  const { locale } = useLook();
  const { say, today } = useDayPage();
  const words = useDateSaid(reads);
  const { finishesOn, off, live, waits, days } = useGoLive(reads);
  if (finishesOn && days > 0) return { on: finishesOn, off, days };
  // Its day has come or gone by. What that means is the status's to say.
  if (finishesOn && !live && !waits) return said ? null : { words: dueDays(locale, { on: finishesOn, off }, say.date), note: say.clear.contract };
  const delivery = waits && deliveryWords(locale, today, waits);
  const note = delivery ? [delivery.after, delivery.waits].filter((bit) => bit !== null).join(slipWords(locale).comma) : '';
  const told = said || (!live && !waits) ? null : words;
  return told || note ? { ...(told ? { words: told } : null), ...(note ? { note } : null) } : null;
}

/** Go-live as the contract has it. */
function ContractTile({ of, size }: { of: Contract; size: TileSize }) {
  const { locale } = useLook();
  const { say, today } = useDayPage();
  return (
    <Tile size={size} name={say.tiles.goLive}>
      {'on' in of ? (
        <>
          <FigureLine {...say.daysLeft(of.days)} />
          {of.off ? <Words tone="mute">{dueDays(locale, of, say.date)}</Words> : null}
          <PinGrid today={today} pins={[{ id: 'contract', on: of.on, words: say.pinContract(of.on) }]} said={`${say.clear.contract}: ${dueDays(locale, of, say.date)}.`} />
        </>
      ) : (
        <>
          {of.words ? (
            <Words as="title" heading={3} style={{ marginTop: 6 }}>
              {of.words}
            </Words>
          ) : null}
          {of.note ? (
            <Words tone="mute" style={{ marginTop: 6 }}>
              {of.note}
            </Words>
          ) : null}
        </>
      )}
    </Tile>
  );
}
