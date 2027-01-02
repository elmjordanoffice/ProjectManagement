/** All that a task's panel shows and does, read once and handed to its parts: the plan, what its owners said, and what may be done here. */
import { createContext, useContext, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { taskPanelWords, type Locale, type Messages, type TaskPanelWords } from '@almodeer/i18n';
import type { StoneState } from '@almodeer/charts';
import type { Calendar } from '@almodeer/schedule';
import { useCommitments, type Commitment, type CommitmentsData } from '../commitments/data';
import { useLook } from '../kit/look';
import { useManages, type ForTask } from '../living/data';
import { useLooked } from '../lib/looked';
import { useTRPC } from '../lib/trpc';
import { calendarOf, usePlan, type PlanSnapshot, type PlanTask } from '../plan/data';
import { usePlanActions, type Saved } from '../plan/actions';
import { useHeard, type PlanSaid } from '../plan/said';
import { refreshFromPlan } from '../plan/refresh';
import { rowsOf, standingOf, type ScheduleRow } from '../schedule/work';
import { ReadOnlyContext } from '../ui';
import { withRoom } from '../ui/standing';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { useAsking, type Asking } from './asking';
import { useHand } from './hand';
import { leadOf, ownersOf, stoneOf, waiterOf, type Lead, type Owner } from './view';

export type Activity = AppRouterOutputs['tasks']['activity'];
export type ActivityItem = Activity['items'][number];

/** What the panel shows of itself: the task, or one thing about it that is filled in or read by itself. */
export type Step =
  | { at: 'task' }
  | { at: 'name' }
  | { at: 'who' }
  /** Somebody who isn't on the project yet, by the name they were looked for. */
  | { at: 'newPerson'; named: string }
  /** The invitation of whoever was added so. */
  | { at: 'invited'; id: string }
  /** Everything that waits on it. */
  | { at: 'list' }
  /** The day it lands, for one of its owners. */
  | { at: 'give'; owner: string }
  /** How sure one of its owners is, written down for them. */
  | { at: 'answer'; owner: string }
  /** The letter to whoever has a piece of late work and can't be asked here, by the piece's id. */
  | { at: 'letter'; id: string }
  | { at: 'link'; id: string }
  | { at: 'addLink' }
  /** The day it is to end on, as a decision gave it, before it is kept. */
  | { at: 'day'; on: string }
  | { at: 'deliver' | 'again' | 'record' | 'count' | 'undeliver' };

/** What is said in the panel, with when it was asked for: null where that wasn't noted, and nothing where it is the plan's word on the last change. */
export type TaskSaid = PlanSaid & { askedAt?: number | null };
/** Where a task can be opened at from elsewhere: `who`, to give it to somebody; `order`, to choose what comes before it; the party's answer to its delivery, or its silence counted as one; or the day a decision moves it to. */
export type TaskPart = 'who' | 'order' | 'record' | 'count' | { day: string };
/** What a party answered to a delivery, as it was written down, with the delivery's version since. */
export interface PartyAnswer {
  id: string;
  version: number;
  answer: AppRouterInputs['acceptance']['record']['answer'] | { kind: 'counted'; on: string };
}
/** For a page that says itself what was answered. `drafted`: a payment request was drafted on it. */
export type OnAnswered = (answered: PartyAnswer, drafted: boolean) => void;
export type FoldId = 'waits' | 'order' | 'dates' | 'sprints' | 'said' | 'conversation' | 'notes';

export interface TaskPage {
  w: TaskPanelWords;
  m: Messages;
  locale: Locale;
  today: string;
  projectId: string;
  snapshot: PlanSnapshot;
  calendar: Calendar;
  task: PlanTask;
  row: ScheduleRow;
  byId: ReadonlyMap<string, PlanTask>;
  data: CommitmentsData | null;
  c: CommitmentsData['commitments'][number] | null;
  owners: readonly Owner[];
  /** The reader, where they have it. */
  mine: Owner | null;
  /** The reader keeps the plan: they change it, ask for dates and write down answers. */
  canEdit: boolean;
  /** Its project is archived: it is read, and nothing in it changes. */
  readOnly: boolean;
  lead: Lead;
  stone: StoneState;
  /** How another piece of the plan stands. */
  stoneFor: (taskId: string) => StoneState;
  /** How its delivery and acceptance stand, for the managers of what a party is owed. */
  acceptance: { data: ForTask | null; error: unknown; retry: () => void } | null;
  /** The page it was opened from, which says what the party answered in its place. */
  onAnswered: OnAnswered | undefined;
  /** Asking the owners of late work for a date. */
  asking: Asking;
  activity: { data: Activity | null; error: unknown; retry: () => void };
  step: Step;
  go: (step: Step) => void;
  open: ReadonlySet<FoldId>;
  toggle: (id: FoldId, open?: boolean) => void;
  /** Opens another task in this one's place. */
  see: (taskId: string) => void;
  close: () => void;
  refresh: () => Promise<unknown>;
  /** What the last change to the plan did or why it couldn't be made, and the part it was made in. */
  said: TaskSaid | null;
  saidAt: string | null;
  /** All that is said there at once, the newest last, which is `said`: several only where each is about something of its own (`of`). */
  saids: readonly TaskSaid[];
  /** Makes a change to the plan from a part of the panel, so that what came of it is said there. */
  change: <R>(at: string, run: () => R) => R;
  /** Whether the person has gone on to something else since then, or since the last change in the panel was asked for. Null is for what nobody noted the time of: then they haven't. */
  goneOn: (since?: number | null) => boolean;
  /** Records how far it has come, from a part of the panel. */
  progress: (at: string, from: PlanTask, change: { status?: PlanTask['status']; percent?: number }) => void;
  /** Puts back what it stood at before it was marked done here. */
  notDone: (() => void) | null;
  /** The milestone was met just now, while the panel was open, by its acceptance or by being marked: how that is seen is on its way (`reached.ts`), until `reached` is told. */
  reaching: 'accepted' | 'marked' | null;
  reached: () => void;
  /** Takes the place of what was said last, unless both are `of` something of their own in the same part. */
  say: (at: string, said: PlanSaid, askedAt?: number) => void;
  hush: () => void;
}

const Page = createContext<TaskPage | null>(null);
export const TaskPageProvider = Page.Provider;
export function useTaskPage(): TaskPage {
  const page = useContext(Page);
  if (!page) throw new Error('useTaskPage outside a task');
  return page;
}

const NONE: ReadonlySet<FoldId> = new Set();
/** What stands open at each part: the way back from choosing leads to the order it is part of. */
const AT: Record<Exclude<TaskPart, object>, { step: Step; open: ReadonlySet<FoldId> }> = { who: { step: { at: 'who' }, open: NONE }, order: { step: { at: 'addLink' }, open: new Set(['order']) }, record: { step: { at: 'record' }, open: NONE }, count: { step: { at: 'count' }, open: NONE } };
const opensAt = (part: TaskPart | undefined) => (!part ? { step: { at: 'task' } as Step, open: NONE } : typeof part === 'object' ? { step: { at: 'day', on: part.day } as Step, open: new Set<FoldId>(['dates']) } : AT[part]);
/** What was said by the panel itself, and in which part of it. */
type Own = TaskSaid & { at: string };
const QUIET: readonly Own[] = [];

/** The task on its page, or null while the plan at hand doesn't have it, with how it is `looked` for. */
export function useTask(taskId: string, { see, close, part, onAnswered, hears = true }: { see: (taskId: string) => void; close: () => void; part?: TaskPart; onAnswered?: OnAnswered; /** What the plan says of a change is said in it, and not by the page it stands on. */ hears?: boolean }) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const plan = usePlan();
  const snapshot = plan.data;
  const commitments = useCommitments().data;
  const manages = useManages();
  const readOnly = useContext(ReadOnlyContext);
  const actions = usePlanActions();
  const [step, setStep] = useState<Step>(() => opensAt(part).step);
  const [open, setOpen] = useState(() => opensAt(part).open);
  const [heard, letGo] = useHeard(hears);
  const [own, setOwn] = useState(QUIET);
  const [saidAt, setSaidAt] = useState<string | null>(null);
  const [notDone, setNotDone] = useState<Saved | null>(null);
  const [{ met, now: reaching }, setMet] = useState<{ met: boolean | null; now: TaskPage['reaching'] }>({ met: null, now: null });
  const hand = useHand();
  const changed = useRef({ at: '', when: 0 });
  // Another task in this one's place opens as itself, with nothing of the last one's.
  const [shown, setShown] = useState(taskId);
  if (shown !== taskId) {
    setShown(taskId);
    setStep({ at: 'task' });
    setOpen(NONE);
    setOwn(QUIET);
    setSaidAt(null);
    setNotDone(null);
    setMet({ met: null, now: null });
  }
  const task = snapshot?.tasks.find((t) => t.id === taskId);
  const owed = !!task?.milestone && task.owedToPartyId !== null && manages;
  const acceptance = useQuery(trpc.acceptance.forTask.queryOptions({ taskId }, { enabled: owed }));
  const answer = acceptance.data?.delivery?.status;
  const accepted = answer === 'accepted' || answer === 'deemed';
  // As far as is known yet. A panel that opens on a milestone long met says so without a word more, and one that the plan
  // already reads as done because it was accepted (`recorded`) waits for the acceptance itself.
  const isMet = !task?.milestone || (owed && !acceptance.data) ? null : accepted || (task.status === 'done' && !(owed && task.recorded));
  if (isMet !== null && isMet !== met) setMet({ met: isMet, now: isMet && met === false ? (accepted ? 'accepted' : 'marked') : null });
  const activity = useQuery(trpc.tasks.activity.queryOptions({ taskId }));
  const asks = useQuery(trpc.notHeard.askedForDate.queryOptions({ projectId: snapshot?.projectId ?? '' }, { enabled: !!snapshot?.canEdit }));
  const today = snapshot?.today ?? '';
  const w = useMemo(() => taskPanelWords(locale, today), [locale, today]);
  const rows = useMemo(() => (snapshot ? rowsOf(snapshot) : null), [snapshot]);
  const calendar = useMemo(() => (snapshot ? calendarOf(snapshot) : null), [snapshot]);
  const byId = useMemo(() => new Map(snapshot?.tasks.map((t) => [t.id, t])), [snapshot]);
  const refresh = () => refreshFromPlan(qc, trpc);
  const asking = useAsking({ projectId: snapshot?.projectId ?? '', today, locale, w, standing: asks.data, refresh });

  const looked = useLooked(taskId, rows && rows.has(taskId), plan);

  const change: TaskPage['change'] = (at, run) => {
    setOwn(QUIET);
    letGo();
    setSaidAt(at);
    changed.current = { at, when: performance.now() };
    return run();
  };

  const row = rows?.get(taskId);
  if (!snapshot || !rows || !calendar || !task || !row) return { plan, w, page: null, looked, said: heard, change } as const;
  const c = commitments?.commitments.find((x) => x.taskId === taskId) ?? null;
  const owners = ownersOf(task, snapshot, c);
  const mine = owners.find((o) => o.me) ?? null;
  const canEdit = snapshot.canEdit && !readOnly;
  const saids = own.length ? own : heard ? [heard] : QUIET;
  const page: TaskPage = {
    w,
    m,
    locale,
    today,
    projectId: snapshot.projectId,
    snapshot,
    calendar,
    task,
    row: { ...row, folded: false },
    byId,
    data: commitments ?? null,
    c,
    owners,
    mine,
    canEdit,
    readOnly,
    lead: leadOf({ task, c, today, mine: mine !== null && !readOnly, manages: canEdit, path: owed }),
    stone: task.delivered ? 'open' : stoneOf(standingOf(row, today, w.schedule).stone, owners),
    stoneFor: (id) => {
      const its = rows.has(id) ? standingOf(rows.get(id)!, today, w.schedule).stone : 'open';
      const given = commitments?.commitments.find((x) => x.taskId === id);
      // Another company's work that only waits for ours is never told as late to that company itself.
      return its === 'late' && given && commitments && !waiterOf(given, commitments, w, snapshot.myPersonId).late ? 'open' : its;
    },
    acceptance: owed ? { data: acceptance.data ?? null, error: acceptance.error, retry: () => void acceptance.refetch() } : null,
    onAnswered,
    asking,
    activity: { data: activity.data ?? null, error: activity.error, retry: () => void activity.refetch() },
    step,
    go: setStep,
    open,
    toggle: (id, on) =>
      setOpen((was) => {
        const next = new Set(was);
        if (on ?? !was.has(id)) next.add(id);
        else next.delete(id);
        return next;
      }),
    see,
    close,
    refresh,
    said: saids.at(-1) ?? null,
    saidAt,
    saids,
    change,
    goneOn: (since = changed.current.when) => since !== null && hand.current > since,
    progress: (at, from, to) => {
      const saved = change(at, () => actions.setProgress(from, to));
      setNotDone(to.status === 'done' || to.percent === 100 ? saved : null);
    },
    notDone: task.status === 'done' ? (notDone?.undo ?? null) : null,
    reaching,
    reached: () => setMet((was) => ({ ...was, now: null })),
    say: (at, said, askedAt) => {
      letGo();
      setSaidAt(at);
      // Once it is undone, that is what there is to say of it.
      const { undo, of } = said;
      const next: Own = { ...said, at, askedAt: askedAt ?? (changed.current.at === at ? changed.current.when : null), ...(undo ? { undo: () => (setOwn((was) => was.filter((one) => one !== next)), undo()) } : null) };
      setOwn((was) => [...withRoom(of ? was.filter((one) => one.at === at && one.of && one.of !== of) : QUIET, (one) => !!one.undo || one.tone === 'error'), next]);
    },
    hush: () => {
      setOwn(QUIET);
      letGo();
    },
  };
  return { plan, w, page, looked, said: page.said, change } as const;
}

export type { Commitment };
