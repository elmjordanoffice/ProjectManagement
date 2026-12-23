import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Loading, NotLoaded } from '../../kit';
import { useProject } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { useChecks, useRegisterReach } from '../data';
import { managesRegisters, viewFrom, viewHref, viewsOffered } from '../views';
import { BenefitsScreen } from '../BenefitsScreen';
import { ChangesTable } from './ChangesTable';
import { ChangesView } from './ChangesView';
import { ReaderChecks } from './ReaderChecks';
import { ScopeFrame, type ScopeViews } from './ScopeFrame';
import { ScopeTable } from './ScopeTable';
import { ScopeView } from './ScopeView';
import { useChangesActs, useChangesSeen, useScopeActs, useScopeSeen } from './useScope';

const HOME = '/plan/scope';

/** Scope and quality as it is opened: `?view=` names its view, and `&table=1` is every row of that view with everything it has. */
export default function Scope() {
  const { view: asked, table } = useLocalSearchParams<{ view?: string; table?: string }>();
  const router = useRouter();
  const { project, projectRole } = useSession();
  const reach = useRegisterReach();
  const offered = viewsOffered('scope', projectRole, reach.data?.views ?? null);
  const view = viewFrom('scope', asked, offered);
  const views: ScopeViews = { offered, view: view ?? 'deliverables', onView: (next) => router.push(viewHref('scope', next, offered) as Href) };
  if (!reach.data && !managesRegisters(projectRole)) return <Waiting views={views} failed={reach.error} onRetry={() => void reach.refetch()} />;
  if (!view) return <Redirect href={'/plan' as Href} />;
  const given = { views, table: !!table };
  if (view === 'benefits') return <BenefitsScreen />;
  if (view === 'changes') return <Changes key={project?.id} {...given} />;
  return managesRegisters(projectRole) ? <Deliverables key={project?.id} {...given} /> : <Checks {...given} />;
}

interface GivenProps {
  views: ScopeViews;
  table: boolean;
}

function Deliverables({ views, table }: GivenProps) {
  const { seen, failed, retry } = useScopeSeen(true);
  const acts = useScopeActs();
  if (!seen) return <Waiting views={views} failed={failed} onRetry={retry} />;
  return table && seen.deliverables.length ? <ScopeTable seen={seen} acts={acts} back={HOME} /> : <ScopeView seen={seen} acts={acts} views={views} tableHref={`${HOME}?table=1`} />;
}

function Changes({ views, table }: GivenProps) {
  const { seen, failed, retry } = useChangesSeen(true);
  const acts = useChangesActs();
  if (!seen) return <Waiting views={views} failed={failed} onRetry={retry} />;
  return table && seen.log.length ? <ChangesTable seen={seen} acts={acts} back={`${HOME}?view=changes`} /> : <ChangesView seen={seen} acts={acts} views={views} tableHref={`${HOME}?view=changes&table=1`} />;
}

/** The checks alone, for a team member or the sponsor. */
function Checks({ views }: GivenProps) {
  const checks = useChecks();
  const project = useProject();
  const { exportLink } = useScopeActs();
  const failed = [checks, project].find(({ isError }) => isError);
  if (!checks.data || !project.data) return <Waiting views={views} failed={failed?.error} onRetry={() => void failed?.refetch()} />;
  return <ReaderChecks checks={checks.data.checks} views={views} exportLink={exportLink} today={project.data.today} />;
}

function Waiting({ views, failed, onRetry }: { views: ScopeViews; failed: unknown; onRetry: () => void }) {
  return <ScopeFrame views={views} top={failed ? <NotLoaded error={failed} onRetry={onRetry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'button' }, { kind: 'rows', count: 5 }]} />} />;
}
