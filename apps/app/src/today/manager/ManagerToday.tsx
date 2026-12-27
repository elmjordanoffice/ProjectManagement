import { useLocalSearchParams } from 'expo-router';
import type { TileSize } from '@almodeer/tokens';
import { partsWords } from '@almodeer/i18n';
import type { Matter } from '@almodeer/domain';
import { PageHead, TilePage, useLook, useTilesInFrame } from '../../kit';
import { usePrepareReviews } from '../../foresight/data';
import { usePrepareOnOpen } from '../../living/data';
import { usePrepareRegisters } from '../../registers/data';
import { useDocuments, useReadableContract } from '../../screens/hooks';
import { useAsk } from '../../shell/useAsk';
import { useSession } from '../../state/session';
import { Morning } from '../morning/Morning';
import { TodaySources } from '../TodaySources';
import { AsideTile } from '../AsideParts';
import { dateJustMet } from '../chain';
import { useDay } from '../dayData';
import { DayProvider, useDayPage, type Over } from '../day';
import { LateTile } from './Late';
import { FactsTile, LeadTile } from './Lead';
import { firstGroup, quietRoom } from './layout';
import { leadOf, leads, type Lead } from './leading';
import { LookBackTile } from './LookBack';
import { OthersTile } from './Others';
import { Panels } from '../Panels';
import { NoDay } from '../Parts';
import { QuestionsTile } from './Questions';
import { nextInContract } from './ready';
import { ReplanTile } from './Replan';
import { useRetrospective } from '../Retrospective';
import { ComingTile, Foot, GoesOnTile, SpareTile, useComing, useGoesOn, useSpareBeside } from './Rest';
import { comingBeside } from './rows';
import { Stands, useStands } from '../Stands';
import { AnnouncedTile, useMarks } from '../Talk';

/**
 * Today for the people who run a project (docs/design-system.md section 15): what needs them, the one thing that matters
 * most on the dark tile; then how the project stands; then what can wait. What was done stays in its place until the
 * page is left, and the page never has more than nine tiles.
 */
export function ManagerToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  // Opening Today keeps the registers and the contract's documents current for the managers, and makes ready the project manager's own reviews.
  usePrepareRegisters();
  usePrepareOnOpen();
  usePrepareReviews();
  const day = useDay(projectId);
  const { people, accept, brief, moves } = useLocalSearchParams<{ people?: string; accept?: string; brief?: string; moves?: string }>();
  const asked: Over | null = people === 'open' ? 'people' : accept === 'open' ? 'accept' : brief === 'new' ? 'meeting' : moves === 'open' ? 'moves' : null;
  if (!day.list) return <NoDay name={m.nav.spaces.today} read={day.read} />;
  return (
    <DayProvider key={projectId} day={day} asked={asked}>
      <Morning opens={asked !== null} />
      <TheDay />
      <Panels />
    </DayProvider>
  );
}

function useLead(): Lead | null {
  const { day, from, today, visit } = useDayPage();
  const { project } = useSession();
  const contract = useReadableContract();
  const { isError: unread } = useDocuments();
  const plan = day.plan.data;
  const met = from && plan ? dateJustMet(from, plan.links) : null;
  // From the matters the visit began with, so the page doesn't change under the hand that settled one of them.
  return leadOf({ matters: visit.shown, today, met, hasContract: contract !== undefined ? contract !== null : unread ? 'unread' : null, hasPlan: plan && !project?.archivedOn ? plan.tasks.length > 0 || plan.agile !== null : null });
}

function TheDay() {
  const { layout, locale, m } = useLook();
  const { day, me, say, today, visit } = useDayPage();
  const lead = useLead();
  const goesOn = useGoesOn(lead);
  const stands = useStands();
  const retrospective = useRetrospective();
  const ask = useAsk();
  useTilesInFrame({ name: m.nav.spaces.today });
  const leading = visit.shown.find((matter) => leads(lead, matter));
  const questions = visit.shown.find((matter) => matter.kind === 'questions');
  const taken = Number(lead !== null) + Number(questions !== undefined);
  const announced = useMarks()?.announcements ?? [];
  const besides = Number(retrospective !== null) + Number(announced.length > 0);
  const { own, stacked } = firstGroup(visit.shown.filter((matter) => matter !== leading && matter !== questions), taken + besides, today);
  const first = taken + own.length + Number(stacked.length > 0);
  // A project's first days have nothing that comes or waits yet, and say nothing of it.
  const unplanned = lead?.kind === 'contract' || lead?.kind === 'plan';
  const begun = lead?.kind !== 'facts' && !unplanned;
  const comes = useComing();
  const spares = useSpareBeside(lead);
  const waiting = spares.length > 0;
  const ahead = begun || comes.length > 0;
  // A day with nothing late has the time for what is next, where the page has the room. What goes on has the place of an empty list.
  const calm = begun && (!lead || lead.kind === 'met');
  const instead = calm && goesOn && !waiting;
  const spare = !instead && (begun || waiting);
  const next = calm && day.work.data ? nextInContract(day.work.data.commitments, today) : null;
  const room = quietRoom(first + stands.length + Number(ahead) + 1 + besides, { date: next !== null, goesOn: calm && goesOn && !instead });
  const nextDate = room.date ? next : null;
  const coming = ahead ? comingBeside(comes, nextDate && `task:${nextDate.taskId}`) : null;
  // One thing to come needs less room than the list beside it.
  const one = coming?.length === 1;
  const after = !coming ? 'full' : one ? 'lead' : 'beside';
  const date = say.day(today);
  const greeting = say.greet(new Date().getHours(), me);
  const n = visit.open.length;
  // The first two tiles share their row as seven and five, whatever they are.
  const second = taken === 1 ? 'beside' : undefined;
  return (
    <TodaySources questions={visit.questions} today={today}>
      <TilePage
        head={
          unplanned && !n ? (
            // Its one tile says what is needed, so the head doesn't say that nothing is.
            <PageHead on={today} title={greeting} line={date} onAsk={ask} />
          ) : (
            <PageHead on={today} title={n ? partsWords(locale).needs(n) : say.tiles.clear} line={layout === 'phone' ? date : say.under(greeting, date)} onAsk={ask} />
          )
        }
      >
        {announced.length ? <AnnouncedTile of={announced} /> : null}
        {lead ? <LeadTile lead={lead} matter={leading} /> : null}
        {questions?.kind === 'questions' ? <QuestionsTile matter={questions} first={!lead} /> : null}
        {own.map((matter, i) => (
          <OwnTile key={matter.key} matter={matter} size={i === 0 ? second : undefined} />
        ))}
        {stacked.length ? <OthersTile matters={stacked} size={own.length ? undefined : second} /> : null}
        <Stands of={stands} beside={nextDate && { of: nextDate, name: say.tiles.nextDate }} first={first === 0} />
        {coming ? <ComingTile size={spare || instead ? (one ? 'beside' : 'lead') : 'full'} of={coming} every={comes.length} /> : null}
        {instead ? <GoesOnTile lead={lead} size={after} /> : null}
        {spare ? <SpareTile size={after} name={begun ? say.parts.spare : say.parts.after} of={spares} /> : null}
        {room.goesOn ? <GoesOnTile lead={lead} size="half" /> : null}
        {retrospective}
        <Foot />
      </TilePage>
    </TodaySources>
  );
}

/** A matter in a tile of its own, by the form its kind has. */
function OwnTile({ matter, size }: { matter: Matter; size: TileSize | undefined }) {
  switch (matter.kind) {
    case 'chain':
    case 'late':
      return <LateTile matter={matter} lead={false} size={size} />;
    case 'replan':
      return <ReplanTile matter={matter} size={size} />;
    case 'facts':
      return <FactsTile matter={matter} size={size} />;
    case 'look_back':
      return <LookBackTile matter={matter} size={size} />;
    // The questions for a call have their tile beside the lead, and the rest is never a manager's.
    case 'questions':
    case 'own':
    case 'asked':
    case 'decide':
    case 'answer':
      return null;
    default:
      return <AsideTile matter={matter} size={size} />;
  }
}
