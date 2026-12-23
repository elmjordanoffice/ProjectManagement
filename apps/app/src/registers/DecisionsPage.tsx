/**
 * Plan → Decisions and lessons (docs/spaces-and-registers.md section 3.3): the decision log, its first
 * view, Lessons, and for the managers lessons from other projects (docs/knowledge-and-archive.md section 14.2). Each view is offered as section 3.3 says: the decision log to the managers and to
 * a team member or the sponsor while a decision involves them, Lessons while it holds a lesson the
 * person may read. Someone offered neither is sent to Plan's home.
 */
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { DecisionLogScreen } from '../money/DecisionLogScreen';
import { PageSkeleton } from '../ui';
import { useDecisionsViews } from './data';
import { LessonsScreen } from './LessonsScreen';
import { OffersScreen } from '../knowledge/Offers';
import { viewFrom } from './views';

export default function DecisionsPage() {
  const params = useLocalSearchParams<{ view?: string }>();
  const { offered, loading } = useDecisionsViews();
  if (loading) return <PageSkeleton rows={4} />;
  const view = viewFrom('decisions', params.view, offered);
  if (!view) return <Redirect href={'/plan' as Href} />;
  if (view === 'from-others') return <OffersScreen offered={offered} />;
  return view === 'lessons' ? <LessonsScreen offered={offered} /> : <DecisionLogScreen offered={offered} />;
}
