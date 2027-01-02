import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { headlines, ownDay } from '@almodeer/i18n';
import { useLook, useInFrame } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useCalendar } from '../../plan/data';
import { useSession } from '../../state/session';
import { isAside } from '../aside';
import { AsideTile } from '../AsideParts';
import { DayProvider, useDayPage, useSays } from '../day';
import { useDay, type Day } from '../dayData';
import { Calm, CalmComes, type CalmOf } from '../hand/Calm';
import { useDone } from '../hand/done';
import { HandPage, type Quiet, type Waiting } from '../hand/HandPage';
import { horizonOf } from '../hand/horizon';
import { inTurn } from '../hand/order';
import { Kept } from '../hand/Passes';
import { lastWord } from '../mine/mine';
import { Morning } from '../morning/Morning';
import { Panels } from '../Panels';
import { FootWays, NoDay, useOutWays, useSinceWay, useStandupWay } from '../Parts';
import { spoken } from '../says';
import type { GoLive } from '../standing';
import type { Standing } from '../Stands';
import { useToCheckWay } from '../toCheck';
import { Around, PapersTile, PeopleTile, useAround } from './Around';
import { DeliveryNext, DeliveryTile } from './Deliveries';
import { FirstTile, OursTile, PieceNext, PieceTile, SaidTile } from './Lead';
import { OwedTile } from './Owed';
import { dueFrom, hasContract, managerOf, marksOf, namedIn, nextDay, onlyOwes, partyLead, sidesOf, type Owe, type PartyLead } from './party';
import { ClauseCards, RightsTile } from './Rights';
import { PartyContext, useParty, usePartySides, usePartyWords, type PartySides } from './usePartyDay';

/**
 * Today for a client's or a vendor's representative: what waits for them, one thing in hand at a time, which leaves the page once
 * it is answered (docs/one-today.md section 5.3); then what each side owes the other. Whose our work is, how late it is and when it
 * is expected stay on our side: the server never sends them, and no word or mark here lets on that there is more to know.
 */
export function PartyToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const read = useDay(projectId, { plan: false });
  const reads = useParty(projectId);
  const between = reads.between.data;
  const calendar = useCalendar(between);
  const day: Day = useMemo(() => ({ ...read, calendar }), [read, calendar]);
  const { accept } = useLocalSearchParams<{ accept?: string }>();
  const { org } = useSession();
  if (!day.list || !between) return <NoDay name={m.nav.spaces.today} read={!day.list ? day.read : reads.between} />;
  const sides: PartySides = { between, sides: sidesOf(between), reads, manager: managerOf(reads.people.data?.parties ?? []), us: org.name, readsContract: hasContract(reads.papers.data ?? []) };
  return (
    <DayProvider key={projectId} day={day} asked={accept === 'open' ? 'accept' : null} leaves>
      <Morning opens={accept === 'open'} />
      <PartyContext value={sides}>
        <ClauseCards>
          <TheDay />
        </ClauseCards>
        <Panels />
      </PartyContext>
    </DayProvider>
  );
}

/** How high the thing in hand is on a phone, whatever they are asked. */
const HIGH = 412;

/** What waits for them, in turn (`hand/order.ts`): the deliveries to answer, then their own side's work, then the moments of the sprint and the values they own. */
function useWaits(): { waits: Waiting[]; /** The one piece of theirs that is all there is. */ only: Owe | null } {
  const { hand, visit } = useDayPage();
  const { between, sides } = usePartySides();
  const party = usePartyWords();
  const says = useSays();
  const pieceOf = (key: string) => sides.youOwe.find((p) => `own:${p.taskId}` === key) ?? null;
  const waits = inTurn(visit.shown.filter((matter) => !visit.gone(matter.key))).flatMap((matter): Waiting[] => {
    const { key } = matter;
    const day = matter.on === null ? null : hand.byDay(matter.on, matter.kind !== 'answer');
    const by = { by: day?.words ?? null, late: day?.late ?? false };
    if (matter.kind === 'answer') return [{ key, hand: () => <DeliveryTile matter={matter} />, tile: (size) => <DeliveryNext matter={matter} size={size} />, words: party.asked(matter.delivery), ...by }];
    if (matter.kind === 'own' || matter.kind === 'asked') {
      const piece = pieceOf(key);
      // Late work of somebody else on their side is shown to them, and only its own people are asked about it.
      const of = { name: matter.kind === 'own' ? matter.commitment.name : matter.taskName, piece, mine: piece !== null && lastWord(between, piece) !== null };
      return [{ key, hand: () => <PieceTile {...of} />, tile: (size) => <PieceNext of={key} size={size} {...of} />, words: of.name, ...by }];
    }
    return isAside(matter) ? [{ key, hand: () => <AsideTile matter={matter} lead />, tile: (size) => <AsideTile matter={matter} size={size} />, words: spoken(says(matter)), by: null, late: false }] : [];
  });
  return { waits, only: waits.length === 1 ? pieceOf(waits[0]!.key) : null };
}

/** The project's own line for them, with the days of both sides on it up to go-live: nothing where there is none to draw, or it has gone live. */
function useCalm(own: Owe | null): { calm: CalmOf | null; comes: boolean } {
  const { projectId, say, today } = useDayPage();
  const { reads, readsContract, sides, us } = usePartySides();
  const party = usePartyWords();
  const read = useQuery(useTRPC().status.finishes.queryOptions());
  const project = read.data?.find((p) => p.projectId === projectId);
  // The papers say whether they can read the contract, and so whether a day may be said to be the contract's.
  const comes = read.isPending || reads.project.isPending || reads.papers.isPending;
  if (comes || project?.live?.done) return { calm: null, comes };
  const goLive: GoLive | null = project?.contract ? { is: 'asked', contract: project.contract } : null;
  const dates = marksOf(sides, project?.contract ?? null);
  const line = horizonOf(dates, goLive, today, reads.project.data?.startsOn);
  if (!line) return { calm: null, comes: false };
  const next = nextDay(sides, own, today);
  // Neither side owes the other a day that is still to come: what the line goes to is go-live itself.
  if (!next) return { calm: { line, dates, goLive: null, next: goLive && { due: { on: goLive.contract }, name: say.tiles.goLive, ...(readsContract ? {} : { whose: 'next' as const }) }, ours: false }, comes: false };
  const { piece, mine } = next;
  const due = dueFrom(piece, today);
  const whose = namedIn(piece, readsContract) ? {} : { whose: mine && !piece.agreed ? ('yours' as const) : ('next' as const) };
  return {
    calm: { line, dates, goLive, named: readsContract, next: { due, name: piece.name, note: mine ? party.owed.you : party.them(us), ...(piece.agreed ? { agreed: party.mine(due, true) } : {}), ...whose }, ours: false },
    comes: false,
  };
}

/** What was done on this visit, as whoever did it is told: that it has reached us. */
function usePartyDone() {
  const { layout } = useLook();
  const { hand } = useDayPage();
  const { us } = usePartySides();
  const party = usePartyWords();
  return useDone((matter, { did }) => {
    if (matter.kind !== 'answer') return {};
    const thing = party.thing(matter.delivery);
    // A list of what is wrong says itself who has it.
    if (did!.words !== party.delivery.accepted) return { about: thing };
    return layout === 'phone' ? { words: thing, kept: hand.acceptedHas(us) } : { words: hand.acceptedNamed(thing), kept: hand.has(us) };
  });
}

/** What the page says of itself once nothing needs them. */
function useQuietTitle(lead: PartyLead | null, calm: boolean): string | undefined {
  const { locale } = useLook();
  const { today } = useDayPage();
  const at = { locale, today };
  switch (lead?.kind) {
    case 'first':
    case 'next':
      return calm ? undefined : spoken(headlines.client[lead.kind](at, { on: ownDay(dueFrom(lead.next, today)) }));
    case 'clear':
      return calm ? undefined : spoken(headlines.client.clear(at));
    case 'done':
    case 'rest':
      return spoken(headlines.client[lead.kind](at));
    default:
      return undefined;
  }
}

function TheDay() {
  const { layout, m } = useLook();
  const { go, me, say, today } = useDayPage();
  const { between, reads, sides, us } = usePartySides();
  const party = usePartyWords();
  const phone = layout === 'phone';
  useInFrame({ name: m.nav.spaces.today });
  const { waits, only } = useWaits();
  const done = usePartyDone();
  const lead = waits.length ? null : partyLead(sides, today);
  const ours = lead?.kind === 'ours' ? lead.next : null;
  const next = lead?.kind === 'first' || lead?.kind === 'next' ? lead.next : null;
  const { calm, comes } = useCalm(next);
  const quiet: Quiet | null = ours ? { id: 'ours', alone: false, tile: <OursTile next={ours} leads /> } : !lead || (!calm && !comes) ? null : { id: 'calm', alone: true, tile: calm ? <Calm of={calm} /> : <CalmComes /> };
  // Their review can't start yet: a day for it is given beside the days the contract allows, or beside what they last said.
  const told = ours && !between.terms.some((t) => t.term === 'answer' && t.days !== null) && lastWord(between, ours) !== null ? ours : null;
  const rights: Standing | null = between.terms.length ? { key: 'rights', tile: () => <RightsTile size="full" give={told ? null : ours} /> } : null;
  // Beside the first tile, where nothing else that waits stands there: the days the contract gives them, or else who to ask.
  const around = useAround(reads);
  const nearby = rights && !told ? null : around.people ? 'people' : around.papers ? 'papers' : null;
  const near: Standing | null = nearby === 'people' ? { key: 'people', tile: (size) => <PeopleTile reads={reads} size={size} /> } : nearby ? { key: 'papers', tile: (size) => <PapersTile reads={reads} size={size} /> } : rights;
  const besides = !phone && (waits.length === 1 || ours !== null);
  const owes = between.youOwe.length + between.youAreOwed.length > 0 && !onlyOwes(sides, only ?? ours ?? (calm ? next : null));
  // Only whoever is on the piece is asked about it; to somebody else of their side the question would stand there with no way to answer.
  const said = told ?? (next && lastWord(between, next) !== null ? next : null);
  const also: Standing[] = [...(said ? [{ key: 'said', tile: (size) => <SaidTile next={said} size={size} /> } satisfies Standing] : []), ...(next?.needs ? [{ key: 'first', tile: (size) => <FirstTile next={next} size={size} /> } satisfies Standing] : [])];
  const stage = reads.project.data?.phase;
  const date = say.day(today);
  const foot = [useToCheckWay(), useSinceWay(), useStandupWay(), stage ? { words: party.stageIs(m.stages[stage]), ...go({ href: '/report/stages' }) } : null, ...useOutWays()];
  return (
    <HandPage
      waits={waits}
      done={done}
      quiet={quiet}
      line={phone ? date : say.under(say.greet(new Date().getHours(), me), date)}
      title={useQuietTitle(lead, calm !== null || comes)}
      height={HIGH}
      beside={near}
      also={also}
      stands={{ name: owes ? party.between(us) : null, of: [...(owes ? [{ key: 'owed', tile: () => <OwedTile /> }] : []), ...(rights ? [rights] : [])] }}
    >
      <Around reads={reads} placed={besides ? nearby : null} />
      <Kept key="foot" id="foot" as="plain">
        <FootWays ways={foot} />
      </Kept>
    </HandPage>
  );
}
