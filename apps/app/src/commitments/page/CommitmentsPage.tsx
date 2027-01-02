import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { calendarDaysBetween, type Matter } from '@almodeer/domain';
import { allDayWords, commitmentPageWords, dayWords, interpolate, teamPageWords, waitWords } from '@almodeer/i18n';
import { Awaited, Loading, Nothing, NotLoaded, Tile, TilePage, useInFrame, useLook, useTell, Workbench } from '../../kit';
import { openFileLink } from '../../lib/files';
import { useLooked } from '../../lib/looked';
import { asksForFile } from '../../lib/query';
import { whyNotTaken } from '../../lib/readErrorText';
import { useTRPC } from '../../lib/trpc';
import { useMatters } from '../../matters/data';
import { usePersonSheet } from '../../people/PersonSheet';
import { usePlan, useSeesPlan, type PlanSnapshot } from '../../plan/data';
import { useTaskSheet } from '../../plan/TaskSheet';
import { useSession } from '../../state/session';
import { initialsOf } from '../../ui/initials';
import { useManages, useTrend } from '../../status/data';
import { activeCount, filterChoices, filterFacts, filterNames, filtersFrom, keeps, NO_FILTERS, type Filters } from '../../tasks/filters';
import { useFilters } from '../../tasks/useFilters';
import { lowersConfidence, useCommitments, usePartyCommitments, useRefreshCommitments, type CommitmentsData, type OwnCommitment, type PartyData } from '../data';
import { AllCommitments, useAllHead } from './AllCommitments';
import { WaitsHead } from './CommitmentsViews';
import { FilterPanel } from './FilterPanel';
import { waitsOf } from './lists';
import { PartyLists } from './PartyLists';
import { Say } from './Say';
import { SayHow } from './SayHow';
import { SayWhen } from './SayWhen';
import { TrendPanel, type TrendPanelProps } from './TrendPanel';
import { TwoLists, TwoListsComing } from './TwoLists';
import { askedOf } from './partyAsked';
import { useAskedForDate } from './useAsks';
import { useMoves } from './useMoves';
import { calendarOf, lastDay } from './useSayWhen';
import { piecesOf, SHOWN, type Pieces, type Shown } from './view';

const HERE = '/run/commitments';
const ALL = `${HERE}?view=list`;

/** Commitments: the team's two lists and the table of all of it, a client's or vendor's own, or why there is none. */
export function CommitmentsPage() {
  const { projectRole } = useSession();
  const sees = useSeesPlan();
  if (sees) return <Team />;
  if (projectRole === 'client_rep' || projectRole === 'vendor_rep') return <Party />;
  return <Hidden />;
}

function Hidden() {
  const { locale } = useLook();
  const w = commitmentPageWords(locale, '');
  useInFrame({ name: w.title });
  return (
    <Workbench name={w.title} flow>
      <Nothing words={`${w.hidden.title}. ${w.hidden.body}`} start={{ words: w.hidden.start, href: '/today' }} />
    </Workbench>
  );
}

/** The spreadsheet of what the reader may see; the server decides which from who asks. */
function useExport() {
  const trpc = useTRPC();
  const { locale, m } = useLook();
  const { project } = useSession();
  const tell = useTell();
  const [slow, setSlow] = useState(false);
  const notMade = (error: unknown) => whyNotTaken(m, m.transfer, 'failed', error);
  const link = useMutation(trpc.transfer.commitmentsExportLink.mutationOptions({ meta: asksForFile, onSuccess: ({ url }) => openFileLink(url), onError: (error) => tell(notMade(error)) }));
  const { isPending } = link;
  const preparing = m.transfer.preparing;
  useEffect(() => {
    if (!isPending) return;
    const wait = setTimeout(() => {
      setSlow(true);
      tell(preparing);
    }, 400);
    return () => {
      clearTimeout(wait);
      setSlow(false);
    };
  }, [isPending, tell, preparing]);
  return {
    exporting: isPending,
    /** It has taken long enough to say so. */
    slow,
    failed: link.isError ? notMade(link.error) : null,
    onExport: () => {
      if (project && !isPending) link.mutate({ projectId: project.id, language: locale });
    },
  };
}

const isOf = <T extends string>(all: readonly T[], id: unknown): id is T => all.includes(id as T);

/** What the address asks for: somebody's lists, or the table. The older addresses of the page's four views lead to whichever has their answer now. */
function useAsked() {
  const params = useLocalSearchParams<{ view?: string; who?: string; show?: string; status?: string }>();
  // Only the table shows some of it. A person's lists name the person, and the table says whose a piece is by its filter.
  const table = isOf(['list', 'parties'], params.view) || (!isOf(['people', 'chains'], params.view) && !!(params.show || filtersFrom(params)));
  // Which kinds the table shows, from its own address or from what an older link named.
  const show: Shown = isOf(SHOWN, params.show) ? params.show : params.status === 'done' ? 'kept' : 'all';
  return { table, show, who: table ? null : (params.who ?? null) };
}

/** Whoever runs the project, or pays for it, asks for whom they wait; everyone else can do something only about who waits for them. */
function useReads() {
  const manages = useManages();
  const { projectRole } = useSession();
  return manages || projectRole === 'sponsor' ? 'asks' : 'answers';
}

function Team() {
  const { locale } = useLook();
  const list = useCommitments();
  const plan = usePlan();
  const reads = useReads();
  const { table } = useAsked();
  // Whom the lists lead with follows from who was asked already. The table says nothing of it.
  const asked = useAskedForDate();
  const failed = [list, plan].find((q) => q.isError && !q.data);
  if (list.data && plan.data && (table || !asked.isLoading)) return <Loaded data={list.data} plan={plan.data} />;
  if (table) return <AllComing failed={failed?.error ?? null} onRetry={() => void failed?.refetch()} />;
  return (
    <Named>
      <TwoListsComing w={waitWords(locale, '')} reads={reads} failed={failed?.error ?? null} onRetry={() => void failed?.refetch()} />
    </Named>
  );
}

function Named({ children }: { children: ReactNode }) {
  const { locale, m } = useLook();
  useInFrame({ name: waitWords(locale, '').title, back: { words: m.nav.spaces.run, href: '/run' } });
  return children;
}

function AllComing({ failed, onRetry }: { failed: unknown; onRetry: () => void }) {
  const { locale } = useLook();
  const head = useAllHead(waitWords(locale, ''), HERE);
  return (
    <Workbench {...head} flow>
      {failed ? <NotLoaded error={failed} onRetry={onRetry} /> : <Loading blocks={[{ kind: 'rows', count: 8 }]} />}
    </Workbench>
  );
}

interface LoadedProps {
  data: CommitmentsData;
  plan: PlanSnapshot;
}

function Loaded({ data, plan }: LoadedProps) {
  const { locale } = useLook();
  const manages = useManages();
  const { projectRole } = useSession();
  const dated = projectRole === 'sponsor';
  const pieces = useMemo(() => piecesOf(data, plan.tasks, { manages, dated }, plan.links), [data, plan, manages, dated]);
  const { table, who } = useAsked();
  const reading = useCommitments();
  // Whoever is asked for is shown or nobody is: somebody else's lists would be read as theirs.
  const looked = useLooked(who, !!who && pieces.people.has(who), reading);
  if (data.commitments.length === 0 && pieces.unowned.length === 0) return <Empty />;
  if (table || looked === 'gone') return <All data={data} plan={plan} pieces={pieces} gone={looked === 'gone' ? teamPageWords(locale, data.today).person.gone : null} />;
  return (
    <Named>
      {looked === 'here' ? (
        <Lists data={data} plan={plan} pieces={pieces} asked={who} />
      ) : (
        <TilePage head={<WaitsHead />}>
          <Tile size="full">
            <Awaited looked={looked} reading={reading} blocks={[{ kind: 'rows', count: 3 }]} />
          </Tile>
        </TilePage>
      )}
    </Named>
  );
}

function Empty() {
  const { locale } = useLook();
  const { project } = useSession();
  const w = commitmentPageWords(locale, '');
  return (
    <Named>
      <TilePage head={<WaitsHead />}>
        <Tile size="full">
          {project?.archivedOn ? <Nothing words={w.noneEver} /> : <Nothing words={`${w.empty.title}. ${w.empty.body}`} start={{ words: w.empty.start, href: '/plan/schedule' }} />}
        </Tile>
      </TilePage>
    </Named>
  );
}

/** One person's two lists: the reader's own, or whoever's they chose. */
function Lists({ data, plan, pieces, asked }: LoadedProps & { pieces: Pieces; asked: string | null }) {
  const { locale } = useLook();
  const router = useRouter();
  const reads = useReads();
  const { projectRole } = useSession();
  const w = commitmentPageWords(locale, data.today);
  const t = waitWords(locale, data.today);
  const task = useTaskSheet();
  const person = usePersonSheet();
  const { move, panels } = useMoves({ w, t, data, pieces, plan });
  const { me, cast } = pieces;
  // A sponsor owes nothing and waits for the whole of it, so theirs are the project manager's lists.
  const own = me && (projectRole !== 'sponsor' || cast.includes(me)) ? me : (data.managerPersonId ?? cast[0] ?? me);
  const who = asked ?? own ?? '';
  const waits = useMemo(() => waitsOf(data, pieces, plan.links, who), [data, pieces, plan.links, who]);
  return (
    <TwoLists
      w={t}
      waits={waits}
      reads={reads}
      whose={who === me ? null : (pieces.people.get(who) ?? null)}
      cast={cast.flatMap((id) => pieces.people.get(id) ?? [])}
      me={me}
      // Each person's lists are a place of their own, so Back returns to the ones before.
      onWhose={(id) => router.push((id === own ? HERE : `${HERE}?who=${id}`) as Href)}
      move={move}
      onOpen={task.open}
      onAbout={person.open}
      all={{ href: ALL }}
    >
      {panels}
    </TwoLists>
  );
}

/** Every commitment in one table, with its filters, its spreadsheet and the weeks' count of what is at risk. */
function All({ data, plan, pieces, gone }: LoadedProps & { pieces: Pieces; gone: string | null }) {
  const { locale, m } = useLook();
  const router = useRouter();
  const { projectRole } = useSession();
  const manages = useManages();
  const dated = projectRole === 'sponsor';
  const w = commitmentPageWords(locale, data.today);
  const t = waitWords(locale, data.today);
  const { show } = useAsked();
  const task = useTaskSheet();
  const saving = useExport();
  const state = useFilters('commitments', NO_FILTERS);
  // What the table's own words choose isn't counted as a filter over again.
  const filters: Filters = { ...state.filters, status: null };
  const choices = filterChoices(plan);
  const all = useMemo(() => [...pieces.all, ...pieces.unowned], [pieces]);
  const facts = useMemo(() => {
    const of = filterFacts(plan, new Set(), { today: data.today, dated });
    const nobodys = new Set(pieces.unowned.map((c) => c.id));
    return [...data.commitments.map((c) => [c.taskId, of.commitment(c)] as const), ...plan.tasks.flatMap((x) => (nobodys.has(x.id) ? [[x.id, of.task(x)] as const] : []))];
  }, [plan, data, dated, pieces]);
  const weekStart = plan.calendar.workingWeekdays.includes(0) ? 0 : 1;
  const left = new Set(facts.filter(([, fact]) => keeps(fact, filters, data.today, weekStart)).map(([id]) => id));
  const [filtering, setFiltering] = useState(false);
  const [trend, setTrend] = useState(false);
  return (
    <AllCommitments
      w={w}
      t={t}
      home={HERE}
      all={all}
      gone={gone}
      show={show}
      onShow={(show) => router.setParams({ view: 'list', show, status: undefined, who: undefined })}
      filtered={{ rows: all.filter((c) => left.has(c.id)), on: activeCount(filters), names: filterNames(filters, choices, { m, locale }), open: filtering, onOpen: () => setFiltering(true), onClear: () => state.set(NO_FILTERS) }}
      onOpen={task.open}
      fromToday="/plan/schedule"
      onExport={saving.onExport}
      exporting={saving.slow}
      exportFailed={saving.failed}
      onTrend={manages ? () => setTrend(true) : null}
    >
      <FilterPanel w={w} open={filtering} onClose={() => setFiltering(false)} choices={choices} filters={filters} onChange={state.set} saved={state.saved} onSave={state.save} onRemove={state.remove} />
      {trend ? <Trend w={w} onClose={() => setTrend(false)} /> : null}
    </AllCommitments>
  );
}

/** Read when it is opened, and not before. */
function Trend({ w, onClose }: Pick<TrendPanelProps, 'w' | 'onClose'>) {
  const { data, error, refetch } = useTrend();
  return <TrendPanel w={w} read={{ data, error, refetch: () => void refetch() }} onClose={onClose} />;
}

function Party() {
  const { locale } = useLook();
  const { project } = useSession();
  const party = usePartyCommitments(true);
  const [matters] = useMatters(project ? [project.id] : []);
  const today = matters?.read;
  const error = (party.isError && !party.data && party.error) || (today?.isError && !today.data && today.error) || null;
  const w = commitmentPageWords(locale, party.data?.today ?? '');
  useInFrame({ name: w.title });
  if (error)
    return (
      <Workbench name={w.title}>
        <NotLoaded error={error} onRetry={() => void Promise.all([party.refetch(), today?.refetch()])} />
      </Workbench>
    );
  if (!party.data || !today?.data)
    return (
      <Workbench name={w.title} flow>
        <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 4 }]} />
      </Workbench>
    );
  return <PartyLoaded data={party.data} matters={today.data.matters} />;
}

function PartyLoaded({ data, matters }: { data: PartyData; matters: readonly Matter[] }) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const tell = useTell();
  const refresh = useRefreshCommitments();
  const { project, projectRole } = useSession();
  const w = commitmentPageWords(locale, data.today);
  const waiting = askedOf(matters, { locale, m, say: dayWords(locale, data.today), today: data.today, all: allDayWords(locale, data.today) }, projectRole);
  const saving = useExport();
  const [asked, setAsked] = useState<OwnCommitment | null>(null);
  const [said, setSaid] = useState<ReadonlyMap<string, string>>(new Map());
  const mine = asked?.owners.find((o) => o.personId === data.myPersonId);
  const done = async (id: string, words: string) => {
    await refresh();
    setSaid((all) => new Map(all).set(id, words));
    // Another may be asked about by now.
    setAsked((at) => (at?.taskId === id ? null : at));
    tell(words);
  };
  const how = useMutation(
    trpc.commitments.checkIn.mutationOptions({
      meta: { saysWhy: true },
      onMutate: () => mine?.confidence ?? null,
      onSuccess: (_kept, sent, was) => {
        const low = lowersConfidence(was, sent.confidence);
        return done(sent.taskId, low ? (data.managerName ? interpolate(m.commitments.thanks, { name: data.managerName }) : m.commitments.thanksManager) : interpolate(m.commitments.saved, { level: m.confidence[sent.confidence] }));
      },
    }),
  );
  const when = useMutation(
    trpc.commitments.expectLanding.mutationOptions({ meta: { saysWhy: true }, onSuccess: (_kept, sent) => done(sent.taskId, interpolate(data.managerName ? m.commitments.expectedSaved : m.commitments.expectedSavedManager, { date: w.day(sent.expectedOn), name: data.managerName ?? '' })) }),
  );
  const close = () => {
    setAsked(null);
    how.reset();
    when.reset();
  };
  const target = project && asked && mine ? { projectId: project.id, taskId: asked.taskId, personId: mine.personId, draftId: null } : null;
  return (
    <PartyLists w={w} t={waitWords(locale, data.today)} data={data} asked={waiting} said={said} onSay={setAsked} onExport={saving.onExport} exportFailed={saving.failed}>
      <SayHow
        about={asked && mine && !asked.overdue ? { id: asked.taskId, name: asked.name, due: asked.due, otherDue: asked.otherDue, percent: asked.percentComplete, confidence: mine.confidence, note: mine.note } : null}
        managerName={data.managerName}
        saving={how.isPending}
        error={how.error}
        onSay={(given, sent) => target && void how.mutateAsync({ ...target, ...given }).then(sent, () => undefined)}
        onClose={close}
      />
      <SayWhen
        w={w}
        about={asked && mine && asked.overdue ? { id: asked.taskId, name: asked.name, who: { name: mine.name, initials: initialsOf(mine.name), side: 'you' }, state: asked.due ? <Say of={[{ words: w.lateBy(calendarDaysBetween(asked.due, data.today), false), tone: 'late', strong: true }]} /> : null, first: null, expected: mine.expectedOn, percent: asked.percentComplete } : null}
        today={data.today}
        last={lastDay(data.today)}
        calendar={calendarOf(data.calendar.workingWeekdays, data.calendar.holidays)}
        saving={when.isPending}
        error={when.error}
        onSay={({ on: expectedOn, ...rest }, sent) => target && void when.mutateAsync({ ...target, expectedOn, ...rest }).then(sent, () => undefined)}
        onClose={close}
      />
    </PartyLists>
  );
}
