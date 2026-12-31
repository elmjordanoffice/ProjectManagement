import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { calendarDaysBetween } from '@almodeer/domain';
import { commitmentPageWords, interpolate, teamPageWords } from '@almodeer/i18n';
import { Awaited, Loading, Nothing, NotLoaded, useInFrame, useLook, useTell, Workbench } from '../../kit';
import { openFileLink } from '../../lib/files';
import { useLooked } from '../../lib/looked';
import { asksForFile } from '../../lib/query';
import { useTRPC } from '../../lib/trpc';
import { usePersonSheet } from '../../people/PersonSheet';
import { usePlan, usePlanLive, useSeesPlan, type PlanSnapshot } from '../../plan/data';
import { useTaskSheet } from '../../plan/TaskSheet';
import { useSession } from '../../state/session';
import { initialsOf } from '../../ui/initials';
import { useManages, useTrend } from '../../status/data';
import { activeCount, filterChoices, filterFacts, filterNames, keeps, NO_FILTERS, type Filters } from '../../tasks/filters';
import { useFilters } from '../../tasks/useFilters';
import { lowersConfidence, useCommitments, usePartyCommitments, useRefreshCommitments, type CommitmentsData, type OwnCommitment, type PartyData } from '../data';
import { CommitmentsView, VIEWS, type CommitmentsTab } from './CommitmentsView';
import { FilterPanel } from './FilterPanel';
import { PartyView } from './PartyView';
import { Say } from './Say';
import { SayHow } from './SayHow';
import { SayWhen } from './SayWhen';
import { TrendPanel, type TrendPanelProps } from './TrendPanel';
import { useAsks } from './useAsks';
import { calendarOf, lastDay, useSayWhen } from './useSayWhen';
import { piecesOf, SHOWN, type Shown } from './view';

const HERE = '/run/commitments';
/** Commitments: the team's page, a client's or vendor's own, or why there is none. */
export function CommitmentsPage() {
  const { locale } = useLook();
  const w = commitmentPageWords(locale, '');
  const { projectRole } = useSession();
  const sees = useSeesPlan();
  useInFrame({ name: w.title });
  if (sees) return <Team />;
  if (projectRole === 'client_rep' || projectRole === 'vendor_rep') return <Party />;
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
  const link = useMutation(trpc.transfer.commitmentsExportLink.mutationOptions({ meta: asksForFile, onSuccess: ({ url }) => openFileLink(url), onError: () => tell(m.transfer.failed) }));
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
    failed: link.isError ? m.transfer.failed : null,
    onExport: () => {
      if (project && !isPending) link.mutate({ projectId: project.id, language: locale });
    },
  };
}

function Team() {
  const { locale } = useLook();
  const list = useCommitments();
  const plan = usePlan();
  usePlanLive();
  const w = commitmentPageWords(locale, list.data?.today ?? '');
  const failed = [list, plan].find((q) => q.isError && !q.data);
  if (failed)
    return (
      <Workbench name={w.title}>
        <NotLoaded error={failed.error} onRetry={() => void failed.refetch()} />
      </Workbench>
    );
  if (!list.data || !plan.data)
    return (
      <Workbench name={w.title} flow>
        <Loading blocks={[{ kind: 'rows', count: 1 }, { kind: 'drawing', height: 420 }]} />
      </Workbench>
    );
  return <Loaded data={list.data} plan={plan.data} />;
}

const isOf = <T extends string>(all: readonly T[], id: unknown): id is T => all.includes(id as T);

/** Which kinds the list shows, from its own address or from what an older link named: a part of the work bar, or a status. */
function shownFrom(params: { show?: string; status?: string }): Shown {
  if (isOf(SHOWN, params.show)) return params.show;
  return params.status === 'done' ? 'kept' : 'all';
}

function Loaded({ data, plan }: { data: CommitmentsData; plan: PlanSnapshot }) {
  const { locale, m } = useLook();
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string; who?: string; show?: string; work?: string; status?: string }>();
  const { projectRole } = useSession();
  const manages = useManages();
  const dated = projectRole === 'sponsor';
  const w = commitmentPageWords(locale, data.today);
  const pieces = useMemo(() => piecesOf(data, plan.tasks, { manages, dated }), [data, plan.tasks, manages, dated]);
  const asked: CommitmentsTab = isOf(VIEWS, params.view) ? params.view : params.show || params.work ? 'list' : 'people';
  // Whoever is asked for is shown or nobody is: somebody else's promises would be read as theirs.
  const named = asked === 'people' ? (params.who ?? null) : null;
  const reading = useCommitments();
  const looked = useLooked(named, !!named && pieces.people.has(named), reading);
  const view = looked === 'gone' ? 'list' : asked;
  const who = looked !== 'here' ? null : (named ?? pieces.cast[0] ?? null);
  const task = useTaskSheet();
  const person = usePersonSheet();
  const saving = useExport();

  const state = useFilters('commitments', NO_FILTERS);
  // What the list's own words choose isn't counted as a filter over again.
  const filters: Filters = { ...state.filters, status: null };
  const on = activeCount(filters);
  const choices = filterChoices(plan);
  const facts = useMemo(() => filterFacts(plan, new Set(), { today: data.today, dated }), [plan, data.today, dated]);
  const weekStart = plan.calendar.workingWeekdays.includes(0) ? 0 : 1;
  const left = new Set(data.commitments.filter((c) => keeps(facts.commitment(c), filters, data.today, weekStart)).map((c) => c.taskId));
  const [filtering, setFiltering] = useState(false);
  const [trend, setTrend] = useState(false);

  const asks = useAsks(w, pieces);
  const say = useSayWhen(w, pieces, plan);

  const set = (next: Partial<Record<'view' | 'who' | 'show', string>>) => {
    const query = new URLSearchParams({ view: next.view ?? view, ...(next.who ? { who: next.who } : null) });
    // Each view and each person is a place of its own, so Back returns to the one before.
    router.push(`${HERE}?${query}` as never);
  };
  if (data.commitments.length === 0 && pieces.parties.length === 0)
    return (
      <Workbench name={w.title} flow>
        <Nothing words={`${w.empty.title}. ${w.empty.body}`} start={{ words: w.empty.start, href: '/plan/schedule' }} />
      </Workbench>
    );
  return (
    <CommitmentsView
      w={w}
      pieces={pieces}
      view={view}
      onView={(next) => set({ view: next })}
      who={who}
      awaited={looked === 'coming' || looked === 'unread' ? <Awaited looked={looked} reading={reading} blocks={[{ kind: 'drawing', height: 420 }]} /> : null}
      gone={looked === 'gone' ? teamPageWords(locale, data.today).person.gone : null}
      onWho={(id) => set({ view: 'people', who: id })}
      show={shownFrom(params)}
      onShow={(show) => router.setParams({ view: 'list', show, status: undefined })}
      filtered={{ rows: pieces.all.filter((c) => left.has(c.id)), on, names: filterNames(filters, choices, { m, locale }), open: filtering, onOpen: () => setFiltering(true), onClear: () => state.set(NO_FILTERS) }}
      asks={asks}
      sayFor={say.sayFor}
      onSay={say.onSay}
      onPerson={person.open}
      onOpen={task.open}
      partyHref={(id) => `/plan/team/${id}`}
      fromToday="/plan/schedule"
      contract={plan.contractFinish}
      links={plan.links.map((l) => ({ from: l.predecessorId, to: l.successorId, ends: l.type }))}
      onExport={saving.onExport}
      exporting={saving.slow}
      exportFailed={saving.failed}
      onTrend={manages ? () => setTrend(true) : null}
    >
      <FilterPanel w={w} open={filtering} onClose={() => setFiltering(false)} choices={choices} filters={filters} onChange={state.set} saved={state.saved} onSave={state.save} onRemove={state.remove} />
      {say.panel}
      {trend ? <Trend w={w} onClose={() => setTrend(false)} /> : null}
    </CommitmentsView>
  );
}

/** Read when it is opened, and not before. */
function Trend({ w, onClose }: Pick<TrendPanelProps, 'w' | 'onClose'>) {
  const { data, error, refetch } = useTrend();
  return <TrendPanel w={w} read={{ data, error, refetch: () => void refetch() }} onClose={onClose} />;
}

function Party() {
  const { locale } = useLook();
  const party = usePartyCommitments(true);
  const w = commitmentPageWords(locale, party.data?.today ?? '');
  if (party.isError && !party.data)
    return (
      <Workbench name={w.title}>
        <NotLoaded error={party.error} onRetry={() => void party.refetch()} />
      </Workbench>
    );
  if (!party.data)
    return (
      <Workbench name={w.title} flow>
        <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 4 }]} />
      </Workbench>
    );
  return <PartyLoaded data={party.data} />;
}

function PartyLoaded({ data }: { data: PartyData }) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const tell = useTell();
  const refresh = useRefreshCommitments();
  const { project, projectRole } = useSession();
  const w = commitmentPageWords(locale, data.today);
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
    <PartyView w={w} data={data} side={projectRole === 'vendor_rep' ? 'vendor' : 'client'} said={said} onSay={setAsked} onExport={saving.onExport} exporting={saving.exporting} exportFailed={saving.failed}>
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
        about={asked && mine && asked.overdue ? { id: asked.taskId, name: asked.name, who: { name: mine.name, initials: initialsOf(mine.name), side: 'you' }, state: asked.due ? <Say of={[{ words: w.lateBy(calendarDaysBetween(asked.due, data.today)), tone: 'late', strong: true }]} /> : null, first: null, expected: mine.expectedOn, percent: asked.percentComplete } : null}
        today={data.today}
        last={lastDay(data.today)}
        calendar={calendarOf(data.calendar.workingWeekdays, data.calendar.holidays)}
        saving={when.isPending}
        error={when.error}
        onSay={({ on: expectedOn, ...rest }, sent) => target && void when.mutateAsync({ ...target, expectedOn, ...rest }).then(sent, () => undefined)}
        onClose={close}
      />
    </PartyView>
  );
}
