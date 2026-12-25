import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { BenefitsTable } from '../../benefits/BenefitsTable';
import { BenefitsView } from '../../benefits/BenefitsView';
import { BenefitsWaiting } from '../../benefits/BenefitsWaiting';
import { benefitHref, BENEFITS_HREF } from '../../benefits/say';
import { useBenefitsActs, useBenefitsSeen } from '../../benefits/usePages';
import { stageOf } from '../../contract/reading';
import { Loading, NotLoaded } from '../../kit';
import { useDocuments, useProject, useReadingState } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { useChecks, useReadsRegisters, useRegisterReach } from '../data';
import { managesRegisters, viewFrom, viewHref, viewsOffered } from '../views';
import { ChangesTable } from './ChangesTable';
import { ChangesView } from './ChangesView';
import { ReaderChecks } from './ReaderChecks';
import type { ScopeActs, ScopeSeen } from './contract';
import { ScopeFrame, type ScopeViews } from './ScopeFrame';
import { ScopeTable } from './ScopeTable';
import { ScopeView } from './ScopeView';
import { useChangesActs, useChangesSeen, useScopeActs, useScopeSeen } from './useScope';

const HOME = '/plan/scope';

/** Scope and quality as it is opened: `?view=` names its view, and `&table=1` is every row of that view with everything it has. */
export default function Scope() {
  const { view: asked, table, entry } = useLocalSearchParams<{ view?: string; table?: string; entry?: string }>();
  const router = useRouter();
  const { project, projectRole } = useSession();
  const [reads, reach] = [useReadsRegisters(), useRegisterReach()];
  const offered = viewsOffered('scope', projectRole, reach.data?.views ?? null);
  const view = viewFrom('scope', asked, offered);
  const views: ScopeViews = { offered, view: view ?? 'deliverables', onView: (next) => router.push(viewHref('scope', next, offered) as Href) };
  // What a role never reads isn't asked for, so there is nothing to wait for.
  if (reads && !reach.data && !managesRegisters(projectRole)) return <Waiting views={views} failed={reach.error} onRetry={() => void reach.refetch()} />;
  if (!view) return <Redirect href={'/plan' as Href} />;
  const given = { views, table: !!table };
  if (view === 'benefits') return <Benefits key={project?.id} {...given} manages={managesRegisters(projectRole)} entry={entry ?? null} />;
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
  if (!seen.deliverables.length) return <Unlisted seen={seen} acts={acts} views={views} />;
  return table ? <ScopeTable seen={seen} acts={acts} back={HOME} /> : <ScopeView seen={seen} acts={acts} views={views} tableHref={`${HOME}?table=1`} />;
}

/** No deliverable is listed yet, which has to do with how far the contract is. */
function Unlisted({ seen, acts, views }: { seen: ScopeSeen; acts: ScopeActs; views: ScopeViews }) {
  const documents = useDocuments();
  const state = useReadingState();
  if (!documents.data || !state.data) return <Waiting views={views} failed={documents.error ?? state.error} onRetry={() => void Promise.all([documents.refetch(), state.refetch()])} />;
  const contract = stageOf(state.data, documents.data.some(({ kind }) => kind === 'contract'));
  return <ScopeView seen={seen} acts={acts} views={views} contract={contract} alone={!state.data.ai.available} tableHref={HOME} />;
}

function Changes({ views, table }: GivenProps) {
  const { seen, failed, retry } = useChangesSeen(true);
  const acts = useChangesActs();
  if (!seen) return <Waiting views={views} failed={failed} onRetry={retry} />;
  return table && seen.log.length ? <ChangesTable seen={seen} acts={acts} back={`${HOME}?view=changes`} /> : <ChangesView seen={seen} acts={acts} views={views} tableHref={`${HOME}?view=changes&table=1`} />;
}

/** `?entry=` is how the rest of the app names one benefit: a confirmed one has a page of its own, a drafted one is read here. */
function Benefits({ views, table, manages, entry }: GivenProps & { manages: boolean; entry: string | null }) {
  const router = useRouter();
  const { seen, failed, retry } = useBenefitsSeen(manages);
  const acts = useBenefitsActs();
  if (!seen) return <BenefitsWaiting views={views} failed={failed} onRetry={retry} />;
  if (entry && seen.benefits.some(({ id }) => id === entry)) return <Redirect href={benefitHref(entry) as Href} />;
  if (table && seen.benefits.length) return <BenefitsTable seen={seen} acts={acts} back={BENEFITS_HREF} onOpen={(id) => router.push(benefitHref(id) as Href)} />;
  return <BenefitsView seen={seen} acts={acts} views={views} tableHref={`${BENEFITS_HREF}&table=1`} opens={entry && seen.drafts.some(({ id }) => id === entry) ? { is: 'drafts', only: entry } : null} />;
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
