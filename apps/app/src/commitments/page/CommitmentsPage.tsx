import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { commitmentPageWords, interpolate } from '@almodeer/i18n';
import { Loading, Nothing, NotLoaded, Panel, useInFrame, useLook, useTell, Workbench, type Day } from '../../kit';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { useTRPC } from '../../lib/trpc';
import { usePersonSheet } from '../../people/PersonSheet';
import { usePlan, usePlanLive, useSeesPlan, type PlanSnapshot } from '../../plan/data';
import { useTaskSheet } from '../../plan/TaskSheet';
import { useSession } from '../../state/session';
import { initialsOf } from '../../ui/initials';
import { useManages } from '../../status/data';
import { ProjectTrend } from '../../status/Trend';
import { filterChoices } from '../../tasks/FilterBar';
import { activeCount, filterFacts, keeps, NO_FILTERS, type Filters } from '../../tasks/filters';
import { useFilters } from '../../tasks/useFilters';
import { useRefreshCommitments } from '../CheckIn';
import { lowersConfidence, useCommitments, usePartyCommitments, type CommitmentsData, type PartyCommitment, type PartyData } from '../data';
import { daysBetween } from '../party';
import type { Asks } from './asks';
import { CommitmentsView, VIEWS, type CommitmentsTab } from './CommitmentsView';
import { FilterPanel } from './FilterPanel';
import { PartyView } from './PartyView';
import { Say } from './Say';
import { SayHow } from './SayHow';
import { SayWhen, type LandingAsked } from './SayWhen';
import { piecesOf, SHOWN, standing, type Piece, type Shown } from './view';

const HERE = '/run/commitments';
/** How far ahead a landing day can be given. */
const YEAR = 366;

const later = (day: Day, days: number): Day => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const calendarOf = (working: readonly number[], holidays: readonly string[]) => ({ isWorkday: (day: Day) => working.includes(new Date(`${day}T00:00:00Z`).getUTCDay()) && !holidays.includes(day) });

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
  const link = useMutation(trpc.transfer.commitmentsExportLink.mutationOptions({ meta: asksForFile, onSuccess: ({ url }) => openFileLink(url), onError: () => tell(m.transfer.failed) }));
  return {
    exporting: link.isPending,
    failed: link.isError ? m.transfer.failed : null,
    onExport: () => {
      if (project && !link.isPending) link.mutate({ projectId: project.id, language: locale });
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
  const { locale } = useLook();
  const router = useRouter();
  const trpc = useTRPC();
  const tell = useTell();
  const params = useLocalSearchParams<{ view?: string; who?: string; show?: string; work?: string; status?: string }>();
  const { project, projectRole } = useSession();
  const manages = useManages();
  const dated = projectRole === 'sponsor';
  const w = commitmentPageWords(locale, data.today);
  const pieces = useMemo(() => piecesOf(data, plan.tasks, { manages, dated }), [data, plan.tasks, manages, dated]);
  const view: CommitmentsTab = isOf(VIEWS, params.view) ? params.view : params.show || params.work ? 'list' : 'people';
  const who = params.who && pieces.people.has(params.who) ? params.who : (pieces.cast[0] ?? null);
  const task = useTaskSheet();
  const person = usePersonSheet();
  const refresh = useRefreshCommitments();
  const saving = useExport();

  const state = useFilters('commitments', NO_FILTERS);
  // What the list's own words choose isn't counted as a filter over again.
  const filters: Filters = { ...state.filters, status: null };
  const on = activeCount(filters);
  const facts = useMemo(() => filterFacts(plan, new Set(), { today: data.today, dated }), [plan, data.today, dated]);
  const weekStart = plan.calendar.workingWeekdays.includes(0) ? 0 : 1;
  const left = new Set(data.commitments.filter((c) => keeps(facts.commitment(c), filters, data.today, weekStart)).map((c) => c.taskId));
  const [filtering, setFiltering] = useState(false);
  const [trend, setTrend] = useState(false);

  const askedFor = useQuery(trpc.notHeard.askedForDate.queryOptions({ projectId: project?.id ?? '' }, { enabled: manages && !!project }));
  const ask = useMutation(
    trpc.notHeard.askForDate.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: async (answer, sent) => {
        await askedFor.refetch();
        const c = pieces.byId.get(sent.taskIds[0]!);
        if (answer.asked.length && c) tell(`${w.asked.today}: ${w.names(c.owners.map((o) => o.name))}`);
      },
    }),
  );
  const asks: Asks | null = manages
    ? {
        askedOn: new Map((askedFor.data ?? []).map((a) => [a.taskId, a.askedOn])),
        waiting: ask.isPending ? ask.variables.taskIds[0]! : null,
        failed: ask.isError ? { id: ask.variables.taskIds[0]!, error: ask.error } : null,
        ask: (id, inPerson) => {
          if (project && !ask.isPending) ask.mutate({ projectId: project.id, taskIds: [id], inPerson });
        },
      }
    : null;

  // A late piece's owner says when it lands; the project manager says it for an owner who has no account.
  const sayFor = (c: Piece): string | null => {
    if (c.state !== 'late' || c.group !== 'own') return null;
    if (c.owners.some((p) => p.id === data.myPersonId)) return data.myPersonId;
    return manages ? (c.owners.find((p) => !p.account)?.id ?? null) : null;
  };
  const [saying, setSaying] = useState<string | null>(null);
  const said = saying ? pieces.byId.get(saying) : undefined;
  const land = useMutation(
    trpc.commitments.expectLanding.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: async (_kept, sent) => {
        await refresh();
        setSaying(null);
        tell(interpolate(w.land.expected, { date: w.longDay(sent.expectedOn) }));
      },
    }),
  );
  const about: LandingAsked | null = said
    ? { id: said.id, name: said.name, who: said.owners.find((p) => p.id === sayFor(said)) ?? null, state: <Say of={standing(w, said)} />, first: said.lands, expected: said.word?.expected ?? null }
    : null;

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
      onWho={(id) => set({ view: 'people', who: id })}
      show={shownFrom(params)}
      onShow={(show) => router.setParams({ view: 'list', show, status: undefined })}
      filtered={{ rows: pieces.all.filter((c) => left.has(c.id)), on, open: filtering, onOpen: () => setFiltering(true), onClear: () => state.set(NO_FILTERS) }}
      asks={asks}
      sayFor={sayFor}
      onSay={setSaying}
      onPerson={person.open}
      onOpen={task.open}
      partyHref={(id) => `/plan/team/${id}`}
      fromToday="/plan/schedule"
      contract={plan.contractFinish}
      links={plan.links.map((l) => ({ from: l.predecessorId, to: l.successorId, ends: l.type }))}
      onExport={saving.onExport}
      exporting={saving.exporting}
      exportFailed={saving.failed}
      onTrend={manages ? () => setTrend(true) : null}
    >
      <FilterPanel w={w} open={filtering} onClose={() => setFiltering(false)} choices={filterChoices(plan, { nobody: false, status: false, group: false })} filters={filters} onChange={state.set} saved={state.saved} onSave={state.save} onRemove={state.remove} />
      <SayWhen
        w={w}
        about={about}
        today={data.today}
        last={later(data.today, YEAR)}
        calendar={calendarOf(plan.calendar.workingWeekdays, plan.calendar.holidays)}
        saving={land.isPending}
        error={land.error}
        onSay={({ on: day, note }) => {
          const owner = said && sayFor(said);
          if (project && said && owner) land.mutate({ projectId: project.id, taskId: said.id, personId: owner, expectedOn: day, percent: null, note, draftId: null });
        }}
        onClose={() => {
          setSaying(null);
          land.reset();
        }}
      />
      {trend ? (
        <Panel open onClose={() => setTrend(false)} title={w.tools.trend}>
          <ProjectTrend />
        </Panel>
      ) : null}
    </CommitmentsView>
  );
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
  const [asked, setAsked] = useState<PartyCommitment | null>(null);
  const [said, setSaid] = useState<ReadonlyMap<string, string>>(new Map());
  const mine = asked?.owners.find((o) => o.personId === data.myPersonId);
  const done = async (id: string, words: string) => {
    await refresh();
    setSaid((all) => new Map(all).set(id, words));
    setAsked(null);
    tell(words);
  };
  const how = useMutation(
    trpc.commitments.checkIn.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: (_kept, sent) => {
        const low = lowersConfidence(mine?.confidence ?? null, sent.confidence);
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
        onSay={(given) => target && how.mutate({ ...target, ...given })}
        onClose={close}
      />
      <SayWhen
        w={w}
        about={asked && mine && asked.overdue ? { id: asked.taskId, name: asked.name, who: { name: mine.name, initials: initialsOf(mine.name), side: 'you' }, state: asked.due ? <Say of={[{ words: w.lateBy(daysBetween(asked.due, data.today)), tone: 'late', strong: true }]} /> : null, first: null, expected: mine.expectedOn, percent: asked.percentComplete } : null}
        today={data.today}
        last={later(data.today, YEAR)}
        calendar={calendarOf(data.calendar.workingWeekdays, data.calendar.holidays)}
        saving={when.isPending}
        error={when.error}
        onSay={({ on: expectedOn, ...rest }) => target && when.mutate({ ...target, expectedOn, ...rest })}
        onClose={close}
      />
    </PartyView>
  );
}
