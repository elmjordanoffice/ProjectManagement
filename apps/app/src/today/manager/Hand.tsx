import type { ReactNode } from 'react';
import { useQueries } from '@tanstack/react-query';
import type { Matter } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { useTRPC } from '../../lib/trpc';
import { AsideTile } from '../AsideParts';
import { isAside } from '../aside';
import { useDayPage, useSays } from '../day';
import { dating, reminding } from '../hand/done';
import type { Waiting } from '../hand/HandPage';
import { inOrder } from '../hand/order';
import { recordOf } from '../hand/record';
import { spoken } from '../says';
import { DecisionLead, DecisionTile } from './Decision';
import { DeliveryTile } from './Delivery';
import { EntryTile } from './Entry';
import { LateTile } from './Late';
import { FactsLead, FactsTile } from './Lead';
import { LookBackLead, LookBackTile } from './LookBack';
import { PastContractLead, PastContractTile } from './PastContract';
import { QuestionsLead, QuestionsTile, useWaiting } from './Questions';
import { ReplanLead, ReplanTile } from './Replan';
import { RequestTile } from './Request';
import { SponsorTile } from './Sponsor';
import { UnassignedLead, UnassignedTile } from './Unassigned';
import { UnlinkedLead, UnlinkedTile } from './Unlinked';

const IN_HAND = { lead: true } as const;
/** As many are read before they have a tile: those that have one, and those that come next. */
const READY = 8;

/** Any matter of a manager's as the thing in hand: on the dark tile, with all it needs to be dealt with there. */
function inHand(matter: Matter): ReactNode {
  switch (matter.kind) {
    case 'chain':
    case 'late':
      return <LateTile matter={matter} lead />;
    case 'questions':
      return <QuestionsLead matter={matter} />;
    case 'unassigned':
      return <UnassignedLead matter={matter} />;
    case 'past_contract':
      return <PastContractLead matter={matter} />;
    case 'unlinked':
      return <UnlinkedLead matter={matter} />;
    case 'replan':
      return <ReplanLead matter={matter} />;
    case 'facts':
      return <FactsLead matter={matter} />;
    case 'look_back':
      return <LookBackLead matter={matter} />;
    case 'decision':
      return <DecisionLead matter={matter} />;
    case 'entry':
      return <EntryTile matter={matter} place={IN_HAND} />;
    case 'request':
      return <RequestTile matter={matter} place={IN_HAND} />;
    case 'delivery':
      return <DeliveryTile matter={matter} place={IN_HAND} />;
    case 'sponsor':
      return <SponsorTile matter={matter} place={IN_HAND} />;
    default:
      return isAside(matter) ? <AsideTile matter={matter} lead /> : null;
  }
}

/** The same behind it, in a tile of its own by the form its kind has. */
function behind(matter: Matter, size: TileSize): ReactNode {
  switch (matter.kind) {
    case 'chain':
    case 'late':
      return <LateTile matter={matter} lead={false} size={size} />;
    case 'questions':
      return <QuestionsTile matter={matter} size={size} />;
    case 'unassigned':
      return <UnassignedTile matter={matter} size={size} />;
    case 'past_contract':
      return <PastContractTile matter={matter} size={size} />;
    case 'unlinked':
      return <UnlinkedTile matter={matter} size={size} />;
    case 'replan':
      return <ReplanTile matter={matter} size={size} />;
    case 'facts':
      return <FactsTile matter={matter} size={size} />;
    case 'look_back':
      return <LookBackTile matter={matter} size={size} />;
    case 'decision':
      return <DecisionTile matter={matter} size={size} />;
    case 'entry':
      return <EntryTile matter={matter} place={{ lead: false, size }} />;
    case 'request':
      return <RequestTile matter={matter} place={{ lead: false, size }} />;
    case 'delivery':
      return <DeliveryTile matter={matter} place={{ lead: false, size }} />;
    case 'sponsor':
      return <SponsorTile matter={matter} place={{ lead: false, size }} />;
    default:
      return isAside(matter) ? <AsideTile matter={matter} size={size} /> : null;
  }
}

/** Reads what the tiles say of their records, beside the list itself. */
function useReads(matters: readonly Matter[]): void {
  const { projectId } = useDayPage();
  const { acceptance, changes, decisions, registers } = useTRPC();
  useQueries({ queries: matters.flatMap((m) => (m.kind === 'decision' || m.kind === 'look_back' || m.kind === 'sponsor' ? [decisions.get.queryOptions({ projectId, id: m.decision.decisionId })] : [])) });
  useQueries({ queries: matters.flatMap((m) => (m.kind === 'entry' ? [registers.entry.queryOptions({ entryId: m.entry.entryId })] : [])) });
  useQueries({ queries: matters.flatMap((m) => (m.kind === 'request' ? [changes.get.queryOptions({ projectId, id: m.request.changeId })] : [])) });
  useQueries({ queries: matters.flatMap((m) => (m.kind === 'delivery' ? [acceptance.forTask.queryOptions({ taskId: m.delivery.taskId })] : [])) });
}

/** What waits for whoever runs the project, in the order it comes into hand. */
export function useWaits(): { matters: Matter[]; waits: Waiting[] } {
  const { hand, say, today, visit } = useDayPage();
  const says = useSays();
  const questions = useWaiting();
  const matters = inOrder(visit.shown.filter((matter) => !visit.gone(matter.key) && (matter.kind !== 'questions' || questions.length > 0)), today);
  // What a tile says of its record is read while it still waits as a line, so that it comes with all its words.
  useReads(matters.slice(0, READY));
  const waits = matters.map((matter): Waiting => {
    const record = recordOf(matter);
    // How late late work is stands on its own rows, and the day it is looked back on is no day to be late for.
    const day = matter.on === null || matter.kind === 'chain' || matter.kind === 'late' || matter.kind === 'unassigned' || matter.kind === 'look_back' ? null : hand.byDay(matter.on, matter.kind === 'will_miss' || (matter.kind === 'entry' && matter.entry.kind !== 'risk'));
    // A decision that is looked back on is read by what was decided, and under it by what is asked of it now.
    const kind = matter.kind === 'look_back' ? say.tiles.look : record?.kind && hand.kindOf(record.kind, record.label);
    return {
      key: matter.key,
      ...(matter.kind === 'questions' ? { part: questions[0]!.key } : {}),
      rests: matter.kind === 'questions' ? questions.every((q) => visit.of(q.key).still) : visit.of(reminding(matter.key)).did !== null || visit.of(dating(matter.key)).did !== null,
      hand: () => inHand(matter),
      tile: (size) => behind(matter, size),
      high: matter.kind === 'questions' || matter.kind === 'replan' || matter.kind === 'facts',
      short: isAside(matter) || matter.kind === 'look_back',
      words: record?.name ?? spoken(says(matter)),
      by: [kind, day?.words].filter(Boolean).join(' · ') || null,
      late: day?.late ?? false,
    };
  });
  return { matters, waits };
}
