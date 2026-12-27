import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { BenefitsTable } from '../../benefits/BenefitsTable';
import { BenefitsView } from '../../benefits/BenefitsView';
import { BenefitsWaiting } from '../../benefits/BenefitsWaiting';
import { useBenefits } from '../../benefits/data';
import { benefitHref, BENEFITS_HREF } from '../../benefits/say';
import { useBenefitsActs, useBenefitsSeen } from '../../benefits/usePages';
import { useFindClause } from '../../contract/byHand/useFindClause';
import { stageOf } from '../../contract/reading';
import { AwaitedPanel, Loading, NotLoaded, useLook } from '../../kit';
import { together, useLooked } from '../../lib/looked';
import { useDocuments, useProject, useReadingState } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { useChecks, useEntries, useReadsRegisters, useRegisterReach } from '../data';
import { managesRegisters, viewFrom, viewHref, viewsOffered } from '../views';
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
  const find = useFindClause();
  const [documents, state] = [useDocuments(), useReadingState()];
  if (!seen) return <Waiting views={views} failed={failed} onRetry={retry} />;
  // That no deliverable is listed has to do with how far the contract is.
  const none = !seen.deliverables.length;
  if (none && !(documents.data && state.data)) return <Waiting views={views} failed={documents.error ?? state.error} onRetry={() => void Promise.all([documents.refetch(), state.refetch()])} />;
  if (table && !none) return <ScopeTable seen={seen} acts={acts} find={find} back={HOME} />;
  const contract = !none ? null : documents.data!.some(({ kind }) => kind === 'contract') ? stageOf(state.data!, true) : 'none';
  // The list and the page before it are one, so what was just added or taken off stays said, with its Undo.
  return <ScopeView seen={seen} acts={acts} views={views} contract={contract} alone={none && !state.data!.ai.available} find={find} tableHref={`${HOME}?table=1`} />;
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
  const { m } = useLook();
  const reading = together(useBenefits(), useEntries('benefits'));
  const looked = useLooked(entry, seen && [...seen.benefits, ...seen.drafts].some(({ id }) => id === entry), reading, true);
  if (!seen) return <BenefitsWaiting views={views} failed={failed} onRetry={retry} />;
  if (entry && seen.benefits.some(({ id }) => id === entry)) return <Redirect href={benefitHref(entry) as Href} />;
  if (table && seen.benefits.length) return <BenefitsTable seen={seen} acts={acts} back={BENEFITS_HREF} onOpen={(id) => router.push(benefitHref(id) as Href)} />;
  // It opens what the address names as it is drawn, so it is drawn anew once that has come, and not again when it is let go.
  const here = looked === 'here' ? entry : null;
  return (
    <>
      <BenefitsView key={here ?? ''} seen={seen} acts={acts} views={views} tableHref={`${BENEFITS_HREF}&table=1`} opens={here && seen.drafts.some(({ id }) => id === here) ? { is: 'drafts', only: here } : null} />
      {looked === 'here' ? null : (
        <AwaitedPanel looked={looked} reading={reading} title={m.registerPages.names.benefits} gone={m.common.notFound} blocks={[{ kind: 'title' }, { kind: 'rows', count: 4 }]} onClose={() => router.setParams({ entry: undefined })} />
      )}
    </>
  );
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
