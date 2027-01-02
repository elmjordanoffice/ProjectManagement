import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import type { Matter } from '@almodeer/domain';
import { ownDay } from '@almodeer/i18n';
import { useLook, useInFrame } from '../../kit';
import { usePrepareReviews } from '../../foresight/data';
import { usePrepareOnOpen } from '../../living/data';
import { useBegan } from '../../newProject/began';
import { useFinish } from '../../plan/finish';
import { usePrepareRegisters } from '../../registers/data';
import { ReportNow } from '../../reports/ReportNow';
import { useDocuments, useReadableContract } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { Morning } from '../morning/Morning';
import { TodaySources } from '../TodaySources';
import { dateJustMet } from '../chain';
import { useDay } from '../dayData';
import { DayProvider, useDayPage, type Over } from '../day';
import { dueDay } from '../due';
import { Calm, CalmComes, type CalmOf } from '../hand/Calm';
import { horizonOf } from '../hand/horizon';
import { useDone } from '../hand/done';
import { HandPage, type Quiet } from '../hand/HandPage';
import { ContractNext } from '../hand/Parts';
import { Kept } from '../hand/Passes';
import { Panels } from '../Panels';
import { NoDay } from '../Parts';
import { goLiveOf } from '../standing';
import { useStands } from '../Stands';
import { useRetrospective } from '../Retrospective';
import { AnnouncedTile, useMarks } from '../Talk';
import { BeganTile } from './BeganTile';
import { useWaits } from './Hand';
import { OpeningTile } from './Lead';
import { openingOf, opensWithFacts, type Opening } from './leading';
import { nextInContract } from './ready';
import { ComingTile, Foot, GoesOnTile, SpareTile, useComing, useGoesOn, useSpareBeside } from './Rest';
import { comingBeside } from './rows';

/** How high the thing in hand is on a phone, whatever it is: as high as the highest of them, which says what waits on late work in a line more in Arabic. */
const HIGH = { en: 531, ar: 547 } as const;

/**
 * Today for the people who run a project (docs/design-system.md section 15): what needs them, one thing in hand on the dark
 * tile and the others behind it; then how the project stands; then what can wait. What was dealt with leaves the page, and is
 * said under its title (docs/one-today.md section 5.3).
 */
export function ManagerToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  // Opening Today keeps the registers and the contract's documents current for the managers, and makes ready the project manager's own reviews.
  usePrepareRegisters();
  usePrepareOnOpen();
  usePrepareReviews();
  const day = useDay(projectId);
  const { people, accept, brief, moves, waits } = useLocalSearchParams<{ people?: string; accept?: string; brief?: string; moves?: string; waits?: string }>();
  const asked: Over | null = people === 'open' ? 'people' : accept === 'open' ? 'accept' : brief === 'new' ? 'meeting' : moves === 'open' ? 'moves' : waits === 'open' ? 'waits' : null;
  if (!day.list) return <NoDay name={m.nav.spaces.today} read={day.read} />;
  return (
    <DayProvider key={projectId} day={day} asked={asked} leaves>
      <TheDay asked={asked !== null} />
      <Panels />
    </DayProvider>
  );
}

/** What tells the client how the project stands, beside the heading of how it does. It comes once the clients are read, and has the height of the heading alone, so that nothing moves then. */
const Reports = () => (
  <View style={{ marginVertical: -10, alignItems: 'flex-end' }}>
    <ReportNow small />
  </View>
);

function useOpening(matters: readonly Matter[]): Opening | null {
  const { day, from, today } = useDayPage();
  const { project } = useSession();
  const contract = useReadableContract();
  const { isError: unread } = useDocuments();
  const plan = day.plan.data;
  const met = from && plan ? dateJustMet(from, plan.links) : null;
  return openingOf({ matters, today, met, hasContract: contract !== undefined ? contract !== null : unread ? 'unread' : null, hasPlan: plan && !project?.archivedOn ? plan.tasks.length > 0 || plan.agile !== null : null });
}

/** The project's own line with today on it, for a day on which nothing waits. Null where there is none to draw. */
function useCalm(): CalmOf | null {
  const { day, projectId, today } = useDayPage();
  const { finish } = useFinish(projectId);
  const work = day.work.data?.commitments;
  if (!work) return null;
  const goLive = goLiveOf(finish);
  const next = nextInContract(work, today);
  const dates = work.filter((c) => c.milestone && (c.dueSource === 'deadline' || c.kept)).map((c) => ({ id: c.taskId, on: ownDay(dueDay(c)), or: c.otherDue, name: c.name, done: c.kept }));
  const line = horizonOf(dates, goLive, today);
  return line && { line, dates, goLive, next: next && { due: dueDay(next), name: next.name }, ours: true };
}

/** `asked`: the address asks for something that opens over the page. */
function TheDay({ asked }: { asked: boolean }) {
  const { layout, locale, m } = useLook();
  const { day, me, projectId, say, today, visit } = useDayPage();
  const began = useBegan(projectId);
  useInFrame({ name: m.nav.spaces.today });
  const { matters, waits } = useWaits();
  const done = useDone();
  const opening = useOpening(matters);
  const goesOn = useGoesOn(opening);
  const stands = useStands();
  const calm = useCalm();
  const retrospective = useRetrospective();
  const announced = useMarks()?.announcements ?? [];
  const comes = useComing();
  const spares = useSpareBeside(opening);
  const phone = layout === 'phone';
  const n = waits.length;
  const quiet = n === 0;
  // A project's first days have nothing that comes or waits yet, and say nothing of it.
  const unplanned = opening?.kind === 'contract' || opening?.kind === 'plan';
  // With what was answered on this visit, so that no tile is named otherwise while the reader goes on.
  const begun = !unplanned && !opensWithFacts(visit.shown, today);
  const waiting = spares.length > 0;
  const next = day.work.data ? nextInContract(day.work.data.commitments, today) : null;
  const awaits = stands.some((one) => one.waits);
  // What waits to be marked met says itself that its milestone was accepted, and its date that was met is said once it is marked.
  const beside = opening && !(opening.kind === 'met' && matters.some((matter) => matter.kind === 'accepted' && matter.milestone.taskId === opening.met.taskId)) ? opening : null;

  let instead: Quiet | null = null;
  if (quiet && opening) instead = { id: opening.kind, alone: unplanned, tile: <OpeningTile of={opening} dark /> };
  else if (quiet && awaits) instead = { id: 'calm', alone: true, tile: <CalmComes /> };
  else if (quiet && calm) instead = { id: 'calm', alone: true, tile: <Calm of={calm} /> };
  const drawn = quiet && !opening && !awaits ? calm : null;
  // The calm tile says when it goes live, and what comes next.
  const group = drawn?.goLive ? stands.filter((one) => one.key !== 'goLive') : stands;
  const dated = next && (quiet ? drawn !== null || opening?.kind === 'met' : !phone && n <= 2) ? next : null;

  // A quiet day has the time for what is next. What goes on has the place of an empty list.
  const free = quiet && begun;
  const goes = free && goesOn && !waiting;
  const spare = !goes && (begun || waiting);
  const coming = begun || comes.length > 0 ? comingBeside(comes, dated && `task:${dated.taskId}`) : null;
  // One thing to come needs less room than the list beside it.
  const one = coming?.length === 1;
  const after = !coming ? 'full' : one ? 'lead' : 'beside';
  const date = say.day(today);
  const greeting = say.greet(new Date().getHours(), me);
  const rest: [string, ReactNode][] = [
    ['coming', coming && <ComingTile size={spare || goes ? (one ? 'beside' : 'lead') : 'full'} of={coming} every={comes.length} />],
    ['goesOn', goes ? <GoesOnTile opening={opening} size={after} /> : null],
    ['spare', spare ? <SpareTile size={after} name={begun ? say.parts.spare : say.parts.after} of={spares} /> : null],
    ['goesOnToo', free && goesOn && !goes ? <GoesOnTile opening={opening} size="full" /> : null],
    ['retrospective', retrospective],
  ];
  return (
    <TodaySources questions={visit.questions} today={today}>
      <Morning opens={asked || began !== null} />
      <HandPage
        waits={waits}
        done={done}
        quiet={instead}
        // The one tile of a project that hasn't begun says what is needed, so the head doesn't say that nothing is.
        title={unplanned && quiet ? greeting : undefined}
        line={phone || (unplanned && quiet) ? date : say.under(greeting, date)}
        height={HIGH[locale]}
        first={began ? <BeganTile of={began} /> : announced.length ? <AnnouncedTile of={announced} /> : null}
        beside={stands.find((one) => one.key === 'goLive') ?? null}
        next={dated && !drawn ? <ContractNext name={dated.name} due={dueDay(dated)} /> : null}
        also={!quiet && beside ? [{ key: 'opening', tile: () => <OpeningTile of={beside} dark={false} /> }] : []}
        stands={{ name: awaits ? null : say.tiles.stands, end: phone ? null : <Reports />, of: group }}
      >
        {rest.map(([id, tile]) =>
          tile ? (
            <Kept key={id} id={id}>
              {tile}
            </Kept>
          ) : null,
        )}
        <Kept key="foot" id="foot" as="plain">
          <Foot />
        </Kept>
      </HandPage>
    </TodaySources>
  );
}
