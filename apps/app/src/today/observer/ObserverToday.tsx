import { useQuery } from '@tanstack/react-query';
import { calendarDaysBetween, deliveredOf, finishOf } from '@almodeer/domain';
import { deliveryWords, headlines, slipWords } from '@almodeer/i18n';
import { FigureLine, PageHead, PinGrid, Tile, TilePage, useLook, useTilesInFrame, Words, type PageHeadProps } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useAsk } from '../../shell/useAsk';
import { useSession } from '../../state/session';
import { HowWeKnow } from '../../status/HowWeKnow';
import type { StatusView } from '../../status/data';
import { DayProvider, useDayPage } from '../day';
import { useDay, type Day } from '../dayData';
import { Morning } from '../morning/Morning';
import { Panels } from '../Panels';
import { FootWays, NoDay, useOutWays, useSinceWay } from '../Parts';
import { Around } from '../party/Around';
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
 * organisation's own leaders. Nothing here can need them, so the page is how the project stands, or for an outsider the
 * contract's date; then what was shared with them and who to ask.
 */
export function ObserverToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const read = useDay(projectId, { plan: false, matters: false });
  const project = useSession().projects.find((p) => p.id === projectId)!;
  const reads = useFollowed(projectId);
  const today = reads.project.data?.today;
  if (!today || (reads.told && reads.status.isPending)) return <NoDay name={m.nav.spaces.today} read={today ? reads.status : reads.project} />;
  const day: Day = { ...read, list: { project, role: 'observer', today, matters: [], later: [], comingUp: [], people: 0 } };
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <Morning />
      <TheDay reads={reads} />
      <Panels />
    </DayProvider>
  );
}

/** How the project stands and why, and when it goes live; or for an outsider the contract's date alone. */
function TheDay({ reads }: { reads: Followed }) {
  const { layout, m } = useLook();
  const { go, me, over, say, shut, today } = useDayPage();
  const words = usePartyWords();
  const sponsor = useSponsorWords();
  useTilesInFrame({ name: m.nav.spaces.today });
  const { data: status, isError, error, refetch } = reads.status;
  const goLive = goLiveOf(status?.forecast ? finishOf(status.forecast) : null);
  const stands = goLive ? 'half' : 'full';
  const date = say.day(today);
  const head = { on: today, line: layout === 'phone' ? date : say.under(say.greet(new Date().getHours(), me), date), onAsk: useAsk() };
  const foot = [useToCheckWay(), useSinceWay(), { words: words.stageIs(m.stages[reads.project.data!.phase]), ...go({ href: '/report/stages' }) }, ...useOutWays()];
  return (
    <>
      <TilePage head={status ? <StandsHead {...head} status={status} /> : <DateHead {...head} reads={reads} />}>
        {status ? <StatusTile home={stoodOf(status)} leads size={stands} /> : isError ? <Waits size="full" name={sponsor.status.title} read={{ data: status, isLoading: false, isError, error, refetch }} /> : null}
        {goLive ? <GoLiveTile of={goLive} size="half" /> : null}
        {status ? null : <ContractTile reads={reads} />}
        <Around reads={reads} />
        <FootWays ways={foot} />
      </TilePage>
      {status ? <HowWeKnow open={over === 'know'} onClose={shut} view={status} budget={null} talk={false} /> : null}
    </>
  );
}

type Head = Omit<PageHeadProps, 'title'>;

function StandsHead({ status, ...head }: Head & { status: StatusView }) {
  return <PageHead {...head} title={spoken(useStanding(stoodOf(status)))} />;
}

/** The contract's date for go-live, or the day it went live. */
function useGoLive(reads: Followed) {
  const { today } = useDayPage();
  const { finishesOn, keyDate } = reads.project.data!;
  const live = keyDate?.done ? (keyDate.doneOn ?? finishesOn) : null;
  const waits = !live && keyDate?.deliveredOn ? deliveredOf({ status: 'not_started', deliveredOn: keyDate.deliveredOn, deliveredTo: keyDate.deliveredTo, dates: finishesOn ? [finishesOn] : [] }) : null;
  return { finishesOn, live, waits, days: finishesOn && !live && !waits ? calendarDaysBetween(today, finishesOn) : 0 };
}

/** What the page says to an outsider. That there is a forecast isn't said. */
function DateHead({ reads, ...head }: Head & { reads: Followed }) {
  const { locale } = useLook();
  const at = { locale, today: useDayPage().today };
  const { finishesOn, live, waits } = useGoLive(reads);
  return <PageHead {...head} title={spoken(live ? headlines.project.live(at, { on: live }) : waits ? headlines.project.delivered(at, { on: waits.on }) : finishesOn ? headlines.project.goLive(at, { on: finishesOn }) : headlines.project.undated(at))} />;
}

/** The days until the contract's date, or what a delivered go-live waits for. A page whose own line says all of it has no such tile. */
function ContractTile({ reads }: { reads: Followed }) {
  const { locale } = useLook();
  const { say, today } = useDayPage();
  const { finishesOn, waits, days } = useGoLive(reads);
  const delivery = waits && deliveryWords(locale, today, waits);
  const told = delivery ? [delivery.after, delivery.waits].filter((bit) => bit !== null).join(slipWords(locale).comma) : null;
  if (told)
    return (
      <Tile size="full" name={say.tiles.goLive}>
        <Words tone="mute" style={{ marginTop: 6 }}>
          {told}
        </Words>
      </Tile>
    );
  if (!finishesOn || days <= 0) return null;
  return (
    <Tile size="full" name={say.tiles.goLive}>
      <FigureLine {...say.daysLeft(days)} />
      <PinGrid today={today} pins={[{ id: 'contract', on: finishesOn, words: say.pinContract(finishesOn) }]} said={`${say.clear.contract}: ${say.date(finishesOn)}.`} />
    </Tile>
  );
}
