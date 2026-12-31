import type { ReactNode } from 'react';
import { useQueries } from '@tanstack/react-query';
import type { Matter } from '@almodeer/domain';
import type { TileSize } from '@almodeer/tokens';
import { useTRPC } from '../../lib/trpc';
import { AsideTile } from '../AsideParts';
import { isAside } from '../aside';
import { useDayPage, useSays } from '../day';
import { reminding } from '../hand/done';
import type { Waiting } from '../hand/HandPage';
import { inOrder } from '../hand/order';
import { recordOf } from '../hand/record';
import { spoken } from '../says';
import { DecisionLead, DecisionTile } from './Decision';
import { LateTile } from './Late';
import { FactsLead, FactsTile } from './Lead';
import { LookBackLead, LookBackTile } from './LookBack';
import { QuestionsLead, QuestionsTile, useWaiting } from './Questions';
import { ReplanLead, ReplanTile } from './Replan';
import { UnlinkedLead, UnlinkedTile } from './Unlinked';

/** Any matter of a manager's as the thing in hand: on the dark tile, with all it needs to be dealt with there. */
function inHand(matter: Matter): ReactNode {
  switch (matter.kind) {
    case 'chain':
    case 'late':
      return <LateTile matter={matter} lead />;
    case 'questions':
      return <QuestionsLead matter={matter} />;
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
    default:
      return isAside(matter) ? <AsideTile matter={matter} size={size} /> : null;
  }
}

/** What waits for whoever runs the project, in the order it comes into hand. */
export function useWaits(): { matters: Matter[]; waits: Waiting[] } {
  const { hand, projectId, say, today, visit } = useDayPage();
  const says = useSays();
  const questions = useWaiting();
  const matters = inOrder(visit.shown.filter((matter) => !visit.gone(matter.key) && (matter.kind !== 'questions' || questions.length > 0)), today);
  // What a tile says of a decision is read while it still waits as a line, so that it comes with all its words.
  const { get } = useTRPC().decisions;
  useQueries({ queries: matters.flatMap((m) => (m.kind === 'decision' || m.kind === 'look_back' ? [get.queryOptions({ projectId, id: m.decision.decisionId })] : [])) });
  const waits = matters.map((matter): Waiting => {
    const record = recordOf(matter);
    // How late late work is stands on its own rows, and the day it is looked back on is no day to be late for.
    const day = matter.on === null || matter.kind === 'chain' || matter.kind === 'late' || matter.kind === 'look_back' ? null : hand.byDay(matter.on, matter.kind === 'will_miss' || (matter.kind === 'entry' && matter.entry.kind !== 'risk'));
    // A decision that is looked back on is read by what was decided, and under it by what is asked of it now.
    const kind = matter.kind === 'look_back' ? say.tiles.look : record?.kind && hand.kindOf(record.kind, record.label);
    return {
      key: matter.key,
      ...(matter.kind === 'questions' ? { part: questions[0]!.key } : {}),
      rests: matter.kind === 'questions' ? questions.every((q) => visit.of(q.key).still) : visit.of(reminding(matter.key)).did !== null,
      hand: () => inHand(matter),
      tile: (size) => behind(matter, size),
      high: matter.kind === 'questions' || matter.kind === 'replan' || matter.kind === 'facts',
      words: record?.name ?? spoken(says(matter)),
      by: [kind, day?.words].filter(Boolean).join(' · ') || null,
      late: day?.late ?? false,
    };
  });
  return { matters, waits };
}
