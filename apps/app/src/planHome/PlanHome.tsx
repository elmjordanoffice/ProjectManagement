/**
 * /plan (docs/spaces-and-registers.md section 3.1): when go-live lands and on what that rests, what a change would do to it,
 * the contract's next dates, and the one thing to know about each page the plan rests on. The managers read all of it. The team
 * and the sponsor read the same line without the changes and without what waits for the managers; a client, a vendor and an
 * observer, who read no Schedule, the one sentence that is theirs, and their pages.
 */
import { useMemo, useState } from 'react';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { finishOf } from '@almodeer/domain';
import { movedText, planHomeWords, type PlanHomeWords } from '@almodeer/i18n';
import { usePartyCommitments } from '../commitments/data';
import { methodOf } from '../health/compose';
import { Method } from '../health/Finish';
import { Loading, NotLoaded, PageHead, Tile, TilePage, useLook, useInFrame, type Way } from '../kit';
import { SLOW, useWaited } from '../kit/longWait';
import { useDatesView } from '../living/data';
import { guestPlanSentence, ownedPlanSentence, teamPlanSentence } from '../overview/answers';
import { usePlan, useSeesPlan, type PlanSnapshot } from '../plan/data';
import { useGoLiveWaits } from '../plan/waits';
import { useTaskSheet } from '../plan/TaskSheet';
import { useDraftingState, useGaps, usePrepareRegisters, useProposals } from '../registers/data';
import { DRAFTS_PART } from '../registers/registerHref';
import { usePeople, useProject } from '../screens/hooks';
import { LANDING, useNav, type PageItem } from '../shell/nav';
import { MovedPanel, useMoved } from '../since/MovedPanel';
import { useSession } from '../state/session';
import { useManages, useStatus } from '../status/data';
import { stillOn } from '../team/view';
import { useWhatIfDates, useWhatIfPlan } from '../whatIf/data';
import { landsIn } from '../whatIf/landings';
import { DraftsPanel, waitingIn } from './DraftsPanel';
import { GapsPanel } from './GapsPanel';
import { contractLine, landsFrom, phaseBefore } from './line';
import { triesFrom, type Tries } from './tries';
import { PlanView, Reader, type PlanViewProps } from './PlanView';
import { useRests } from './useRests';
import { firstAct, standsOf } from './view';

/** A space the person doesn't have opens Today; one with a single page opens that page. */
export function PlanHome() {
  const { spaces } = useNav();
  const plan = spaces.find(({ key }) => key === 'plan');
  if (!plan) return <Redirect href={LANDING as Href} />;
  if (!plan.home) return <Redirect href={plan.href as Href} />;
  return <Home pages={plan.pages} lines={plan.lines} />;
}

/** All the pages the person may read, and those of them with a line of their own: the others stand in one of these. */
interface OfPlan {
  pages: readonly PageItem[];
  lines: readonly PageItem[];
}

function Home(of: OfPlan) {
  const { m } = useLook();
  const { project } = useSession();
  const sees = useSeesPlan();
  // Opening Plan keeps the registers current, for the managers (docs/spaces-and-registers.md section 8).
  usePrepareRegisters();
  useInFrame({ name: m.nav.spaces.plan });
  return sees ? <Planned key={project?.id} {...of} /> : <Told key={project?.id} {...of} />;
}

/** The page before it is there, and the way to ask again where it couldn't come. */
function Waiting({ failed, retry }: { failed?: unknown; retry?: () => void }) {
  const { m } = useLook();
  return (
    <TilePage head={<PageHead title={m.nav.spaces.plan} />}>
      <Tile size="full">{failed && retry ? <NotLoaded error={failed} onRetry={retry} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'button' }, { kind: 'drawing', height: 340 }]} />}</Tile>
    </TilePage>
  );
}

/**
 * Whether the page stands. It waits until all of it is there, so that nothing moves away from a press, but not for ever: once
 * `main` is there, a part that is slow or never comes holds the rest back no longer than this, and has its place when it comes.
 * Once it stands it stays: a part that couldn't come is asked for again by the page itself, and that may not take the page away.
 */
function useStands(main: boolean, all: boolean): boolean {
  const slow = useWaited(SLOW);
  const [stands, setStands] = useState(false);
  const ready = main && (all || slow);
  if (ready && !stands) setStands(true);
  return ready || stands;
}

/** For whoever reads the Schedule. */
function Planned({ pages, lines }: OfPlan) {
  const { locale } = useLook();
  const { project } = useSession();
  const plan = usePlan();
  const status = useStatus();
  const { reads, coming } = useRests(pages);
  const kept = useWhatIfDates();
  const over = !!project?.archivedOn || !!kept.data?.finished;
  // What to try first is worked out on the plan What if… reads, and only where nothing has been tried.
  // While no work leads to go-live no change moves it, so none is offered.
  const unlinked = status.data?.forecast?.unlinked ?? null;
  const asks = !!kept.data && !kept.data.kept.length && !over && !!plan.data?.counts.tasks && !status.isLoading && !unlinked;
  const first = useWhatIfPlan(null, asks);
  const [drafting, proposals, moved] = [useDraftingState(), useProposals(), useMoved('plan')];
  const w = useMemo(() => planHomeWords(locale, plan.data?.today ?? '2027-01-01'), [locale, plan.data?.today]);
  const tries = useMemo(() => (kept.data && !unlinked ? triesFrom(locale, w, kept.data, asks ? (first.data?.plan ?? null) : null) : null), [locale, w, kept.data, unlinked, asks, first.data]);
  const stands = useStands(!!plan.data, !(status.isLoading || coming || kept.isLoading || drafting.isLoading || proposals.isLoading || (asks && first.isLoading)));
  if (plan.isError && !plan.data) return <Waiting failed={plan.error} retry={() => void plan.refetch()} />;
  if (!plan.data || !stands) return <Waiting />;
  return <Loaded w={w} plan={plan.data} status={status.data} reads={reads} pages={pages} lines={lines} tries={tries} failed={kept.isError && !kept.data ? { error: kept.error, retry: () => void kept.refetch() } : null} over={over} moved={moved} />;
}

interface LoadedProps extends OfPlan {
  w: PlanHomeWords;
  plan: PlanSnapshot;
  status: ReturnType<typeof useStatus>['data'];
  reads: ReturnType<typeof useRests>['reads'];
  tries: Tries | null;
  failed: { error: unknown; retry: () => void } | null;
  over: boolean;
  moved: ReturnType<typeof useMoved>;
}

function Loaded({ w, plan, status, reads, pages, lines, tries, failed, over, moved }: LoadedProps) {
  const { layout, locale, m } = useLook();
  const manages = useManages();
  const { project } = useSession();
  const router = useRouter();
  const sheet = useTaskSheet();
  const goLiveWaits = useGoLiveWaits(plan);
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const people = usePeople();
  const [open, setOpen] = useState<'gaps' | 'drafts' | 'moved' | 'method' | null>(null);
  const [drafting, gaps, proposals, dates] = [useDraftingState(), useGaps(), useProposals(), useDatesView()];
  const state = drafting.data?.visible ? drafting.data : null;
  const forecast = status?.forecast ?? null;
  const finish = useMemo(() => (forecast ? finishOf(forecast) : null), [forecast]);
  // Without work that leads to them the contract's dates say nothing of when they land.
  const contract = useMemo(() => contractLine(plan, !plan.counts.tasks ? {} : tries ? landsIn(tries.asIs) : landsFrom(plan, finish, forecast)), [plan, tries, finish, forecast]);
  const method = manages && forecast ? methodOf({ locale }, { forecast }) : { finish: null, chances: null };
  const client = people.data?.parties.find(({ kind }) => kind === 'client') ?? null;
  const unlinked = finish?.unlinked ?? null;
  const act = firstAct({ manages, over, tasks: plan.counts.tasks, unlinked, contract: reads.documents ? reads.documents.some(({ kind }) => kind === 'contract') : null, toCheck: reads.contract?.proposed ?? 0 });

  // Today's "drafts to confirm" and Deputy's panel open the page at them.
  const atDrafts = focus === DRAFTS_PART && !!state?.started;
  const close = () => {
    setOpen(null);
    if (atDrafts) router.replace('/plan');
  };
  const waits: Way[] = [];
  if (state?.started) {
    const drafts = waitingIn(state);
    if (gaps.data && (gaps.data.open.length || gaps.data.dismissed.length)) waits.push({ words: w.gaps(gaps.data.open.length, layout === 'phone'), onPress: () => setOpen('gaps') });
    if (drafts || state.deputy.running || state.deputy.failed) waits.push({ words: drafts ? w.drafts(drafts) : m.drafting.waitingTitle, onPress: () => setOpen('drafts') });
    if (proposals.data?.proposals.length) waits.push({ words: w.proposals(proposals.data.proposals.length), onPress: () => setOpen('drafts') });
  }
  const lost = [
    { name: m.gapChecks.title, of: [gaps] },
    { name: m.drafting.waitingTitle, of: [drafting, proposals] },
  ].flatMap(({ name, of }) => {
    const gone = of.filter((query) => query.isError && !query.data);
    return gone.length ? [{ name, error: gone[0]!.error, retry: () => gone.forEach((query) => void query.refetch()) }] : [];
  });
  const view: PlanViewProps = {
    w,
    plan,
    contract,
    stands: standsOf(finish, project?.finishesOn ?? null),
    finish,
    // Before anything is planned nobody knows yet what is owed.
    owed: plan.counts.tasks ? ownedPlanSentence(m, locale, { client, tasks: plan.tasks }) : null,
    act: act === 'order' ? (finish?.key ? { is: act, onPress: () => sheet.open(finish.key!.taskId, undefined, 'order') } : null) : act && { is: act },
    wait: act === 'order' ? (goLiveWaits?.wait ?? null) : null,
    phaseBefore: act === 'order' && phaseBefore(plan, finish?.key?.taskId),
    tries,
    failed,
    dates: manages ? { view: dates.data, error: dates.isError ? dates.error : null, retry: () => void dates.refetch() } : null,
    start: manages && state && (!state.started || state.offered) && !over ? { deputy: state.deputy.available, begun: state.started } : null,
    waits,
    lost,
    pages,
    lines,
    reads,
    onMethod: method.finish || method.chances ? () => setOpen('method') : null,
    moved: moved ? { words: movedText(locale, 'plan', moved.count, moved.since), onPress: () => setOpen('moved') } : null,
  };
  return (
    <PlanView {...view}>
      <Method open={open === 'method'} onClose={close} {...method} />
      <GapsPanel open={open === 'gaps'} onClose={close} />
      {state?.started ? <DraftsPanel open={open === 'drafts' || (atDrafts && open === null)} state={state} proposals={proposals.data?.proposals ?? []} onClose={close} /> : null}
      {open === 'moved' && moved ? <MovedPanel space="plan" view={moved.view} onClose={close} /> : null}
    </PlanView>
  );
}

/** For whoever reads no Schedule: what is owed between a guest's side and ours, or for an observer when it is due and who is on it. */
function Told({ pages, lines }: OfPlan) {
  const { locale, m } = useLook();
  const { projectRole } = useSession();
  const guest = projectRole === 'client_rep' || projectRole === 'vendor_rep';
  const party = usePartyCommitments(guest);
  const [project, people] = [useProject(), usePeople()];
  const { reads, coming } = useRests(pages);
  const needed = guest ? [party] : [project, people];
  const failed = needed.find((query) => query.isError && !query.data);
  const there = !failed && !needed.some((query) => query.isLoading);
  const stands = useStands(there, !coming);
  if (failed) return <Waiting failed={failed.error} retry={() => needed.forEach((query) => void query.refetch())} />;
  if (!there || !stands) return <Waiting />;
  const parties = people.data?.parties.map(stillOn).filter((on) => on.length > 0) ?? [];
  const said = guest
    ? party.data && guestPlanSentence(m, locale, party.data)
    : project.data && people.data && teamPlanSentence(m, locale, project.data.finishesOn, parties.flat().length, parties.length);
  return <Reader w={planHomeWords(locale, party.data?.today ?? '2027-01-01')} said={said || null} pages={pages} lines={lines} reads={reads} />;
}
