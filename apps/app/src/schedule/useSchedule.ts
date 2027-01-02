import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { GanttReading } from '@almodeer/charts';
import { interpolate, newDaysWords, scheduleWords, slipMoved, taskPanelWords, type NewDaysOf } from '@almodeer/i18n';
import { useTell } from '../kit/parts';
import { useLook } from '../kit/look';
import { withDates } from '../lib/instant/kinds/taskDates';
import { nameStep } from '../lib/instant/naming';
import { useLooked } from '../lib/looked';
import { useTRPC } from '../lib/trpc';
import { useKept } from '../lib/useKept';
import { incomingLinks, usePlanActions, type PredecessorsEdit } from '../plan/actions';
import { useCalendar, usePlan, type PlanSnapshot, type PlanTask, type Preview } from '../plan/data';
import { useGoLiveWaits } from '../plan/waits';
import { visibleRows, type PlanFilter } from '../plan/visibleRows';
import { useSaid } from '../plan/said';
import { tasksIn, toggled } from '../plan/selection';
import { laneSprints } from '../plan/sprintRows';
import { dayNumber } from '../plan/scale';
import { useTaskSheet } from '../plan/TaskSheet';
import { NONE, useChoosing } from '../plan/useChoosing';
import { usePlanFilter } from '../plan/usePlanFilter';
import { useHere } from '../shell/usePlaces';
import { useSession } from '../state/session';
import { sprintLabel } from '../sprints/words';
import { shortcutText } from '../ui/keys';
import { isWeb } from '../ui/web';
import type { Landing, Move } from './Bars';
import { changeOfCell, savedOver } from './cells';
import type { Told } from './DateBubble';
import { LARGE, type Zoom } from './layout';
import { canPull, changeOf, fixedBy, type Pull, type PulledOn } from './pull';
import type { Lane } from './SprintLane';
import { sprintDetail } from './sprintDetail';
import type { CellAt } from './Table';
import { useChanged } from './useChanged';
import { contractOf, newDays } from './newDays';
import type { Answer } from './NewDaysBar';
import { withNew } from './newRow';
import { useNaming } from './useNaming';
import { useNudge } from './useNudge';
import { conflictsOf, countsOf, daysOf, dueOf, endsLate, onlyToStart, rowsOf, sayingsOf, shownDays, standingToday, type Saying, type ScheduleRow } from './work';

export type View = 'timeline' | 'table';
export type PhoneView = 'date' | 'phase';
export type Opened = 'assign' | 'shift' | 'remove' | 'keys' | 'days' | 'export' | 'import' | 'quickAdd' | 'quickMilestone' | 'sprints' | 'moves' | 'newDays';
export interface Layers {
  path: boolean;
  links: boolean;
  names: boolean;
  baseline: boolean;
}

const NO_ROWS: ReadonlyMap<string, ScheduleRow> = new Map();
/** A bar that was put down goes on saying its days for this long after the server has them. */
const SAYS_ITS_DAYS = 1600;
const ZOOMS: readonly Zoom[] = ['fit', 'months', 'weeks'];

/** Where the project lands if the rest goes to plan, with no day while no work leads to go-live. Null once it has, once it was delivered and waits, and while nothing says. */
export function landingOf(snapshot: Pick<PlanSnapshot, 'keyDate' | 'planEnd' | 'counts' | 'contractFinish'>): Landing | null {
  const { keyDate: key, planEnd: end, counts } = snapshot;
  if (key?.doneOn || key?.delivered) return null;
  const [missed, more] = [counts.datesExpectedMissed, counts.datesMissed > 0];
  if (key?.unlinked) return { on: null, late: false, planned: null, missed, more };
  const on = key ? key.expected : end.expected;
  if (!on) return null;
  const contract = key?.deadline ?? snapshot.contractFinish;
  const planned = key?.planned ?? end.finish;
  return { on, late: !!contract && on > contract, planned: planned === on ? null : planned, missed, more };
}

export type SchedulePage = ReturnType<typeof useSchedule>;

/** All that the Schedule holds and does, for whichever way it is drawn. */
export function useSchedule(snapshot: PlanSnapshot) {
  const { locale, m, layout, scale } = useLook();
  const { today, canEdit } = snapshot;
  const w = useMemo(() => scheduleWords(locale, today), [locale, today]);
  const tell = useTell();
  const actions = usePlanActions();
  const say = useSaid();
  const sheet = useTaskSheet();
  const calendar = useCalendar(snapshot)!;
  const router = useRouter();
  const phone = layout === 'phone';

  const [view, setView] = useKept<View>('scheduleView', ['timeline', 'table'], 'timeline');
  const [phoneView, setPhoneView] = useKept<PhoneView>('schedulePhone', ['date', 'phase'], 'date');
  const [zoom, setZoom] = useKept<Zoom>('scheduleZoom', ZOOMS, 'fit');
  const [layers, setLayers] = useState<Layers>({ path: false, links: false, names: true, baseline: false });
  const [reading, setReadingTo] = useHere<GanttReading>('reading', 'plan');
  const [filter, setFilterTo] = usePlanFilter();
  const [open, setOpen] = useState<Opened | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [paste, setPaste] = useState<{ text: string; afterTaskId: string | null } | null>(null);

  /* ---- the rows ---- */

  const conflicts = useMemo(() => conflictsOf(snapshot), [snapshot]);
  const broken = useMemo<ReadonlySet<string>>(() => new Set(conflicts.keys()), [conflicts]);
  const counts = useMemo(() => countsOf(snapshot, broken), [snapshot, broken]);
  const all = useMemo(() => rowsOf(snapshot), [snapshot]);
  // A phase that is finished opens folded: nothing in it waits for anyone.
  const finished = useMemo<ReadonlySet<string>>(() => new Set([...all.values()].filter((row) => row.holds && row.phase!.done === row.phase!.all && row.task.parentId === null).map((row) => row.task.id)), [all]);
  const [turned, setTurned] = useHere<ReadonlySet<string>>('turned', NONE);
  const folded = useMemo<ReadonlySet<string>>(() => new Set([...all.keys()].filter((id) => finished.has(id) !== turned.has(id))), [all, finished, turned]);
  const every = useMemo<ScheduleRow[]>(() => snapshot.tasks.map((x) => ({ ...all.get(x.id)!, folded: filter === 'all' && folded.has(x.id) })), [snapshot.tasks, all, folded, filter]);
  const rows = useMemo<ScheduleRow[]>(() => {
    const shown = new Set(visibleRows(snapshot.tasks, folded, filter, snapshot.myPersonId, broken).map((x) => x.id));
    return every.filter((row) => shown.has(row.task.id));
  }, [snapshot.tasks, snapshot.myPersonId, folded, filter, broken, every]);
  const byDate = phone && phoneView === 'date';
  // A phone's list by date has nothing to fold, so they keep every row that the filter does.
  const kept = useMemo<ScheduleRow[]>(() => {
    const shown = new Set(visibleRows(snapshot.tasks, NONE, filter, snapshot.myPersonId, broken).map((x) => x.id));
    return every.filter((row) => shown.has(row.task.id));
  }, [snapshot.tasks, snapshot.myPersonId, filter, broken, every]);
  const order = useMemo(() => (byDate ? kept : rows).map((row) => row.task.id), [byDate, kept, rows]);
  const fold = useCallback((id: string) => setTurned((was) => toggled(new Set(was), id)), []);

  /* ---- what is chosen, and the row the keyboard is on ---- */

  const { current, setCurrent, chosen, several, chooseSeveral, choose, extendTo, chooseAll, chooseNone, stand, now: rowsNow } = useChoosing(order, canEdit);
  const hold = useCallback(
    (id: string) => {
      if (canEdit) setStarting(id);
    },
    [canEdit],
  );

  /* ---- how it is read ---- */

  const landing = useMemo(() => landingOf(snapshot), [snapshot]);
  const goLiveWaits = useGoLiveWaits(snapshot);
  const waitsSaid = goLiveWaits && `${goLiveWaits.title}. ${goLiveWaits.dates}`;
  const setReading = useCallback(
    (next: GanttReading) => {
      setReadingTo(next);
      setMoved(null);
      setMade(null);
      tell(next === 'plan' ? w.readingTold.plan : [w.readingTold.today, landing?.on ? `${w.foot.lands}${w.long(landing.on)} ${w.foot.basis}.` : waitsSaid].filter(Boolean).join(' '));
    },
    [tell, w, landing, waitsSaid],
  );
  const setFilter = useCallback(
    (next: PlanFilter) => {
      setFilterTo(next);
      tell(w.count(w.shown, counts[next]));
    },
    [setFilterTo, tell, w, counts],
  );
  const toggleLayer = useCallback((which: keyof Layers) => setLayers((was) => ({ ...was, [which]: !was[which] })), []);
  const names = layers.names && layout === 'desktop';
  const detailOf = useMemo(() => (snapshot.agile ? (row: ScheduleRow) => sprintDetail(locale, m, snapshot, row.task) : null), [snapshot, locale, m]);
  const sayings = useCallback((row: ScheduleRow) => sayingsOf(row, reading, today, w, { names, detail: detailOf?.(row) ?? null }), [reading, today, w, names, detailOf]);
  const saidOf = useCallback(
    (row: ScheduleRow) => {
      const { task, phase } = row;
      const [from, to] = daysOf(row, reading);
      const stands = phase ? w.phase(phase.done, phase.all) : standingToday(row, today, w);
      const why = conflicts.get(task.id);
      const due = phase || task.delivered ? null : dueOf(task);
      return [
        task.milestone ? w.milestone : null,
        w.between(from, to),
        due ? w.fill(w.dueStart, { date: w.dueDays(due, true) }) : null,
        endsLate(row, reading, w),
        ...(typeof stands === 'string' ? [stands] : [[stands.words, stands.why].filter(Boolean).join(w.comma), stands.also]),
        why ? w.conflict[why.why] : null,
        detailOf?.(row) ?? null,
        row.owners.length ? w.names(row.owners) : null,
        task.commentCount ? w.count(w.comments, task.commentCount) : null,
      ]
        .filter(Boolean)
        .join('. ');
    },
    [reading, today, w, conflicts, detailOf],
  );

  /* ---- dragging ---- */

  const on = useMemo<PulledOn>(() => ({ snapshot, calendar, reading }), [snapshot, calendar, reading]);
  /** `asks`: it has come to another day, so the answer stands until it is let go, also on the way back over the day it began on. */
  const [held, setHeld] = useState<{ pull: Pull; asks: boolean } | null>(null);
  /** The change that was just made, and what it does to the rest of the plan. */
  const [made, setMade] = useState<{ of: NewDaysOf; undo: () => void; saved: boolean } | null>(null);
  const forgetMade = useCallback(() => setMade(null), []);
  const setPull = useCallback((next: Pull | null) => {
    if (next) setMade(null);
    setHeld((was) => next && { pull: next, asks: 'days' in next && (next.days !== 0 || (was?.asks === true && was.pull.id === next.id)) });
  }, []);
  /** The plan with a pull in it, and the change that makes it: none where the days that are seen stay as they are. */
  const tried = useCallback(
    (pull: Pull) => {
      const daysIn = (plan: PlanSnapshot) => shownDays(plan.tasks.find((x) => x.id === pull.id)!, reading, today, calendar);
      const change = changeOf(on, pull);
      const next = change ? withDates(snapshot, change) : snapshot;
      const [was, now] = [daysIn(snapshot), daysIn(next)];
      const same = was.join() === now.join();
      return { asked: change?.start ?? null, change: same ? null : change, was, now, next: same ? snapshot : next };
    },
    [on, snapshot, reading, today, calendar],
  );
  const does = useCallback((taskId: string, next: PlanSnapshot) => newDays({ was: snapshot, now: next, taskId, reading, calendar }), [snapshot, reading, calendar]);
  const said = useMemo(() => newDaysWords(locale, today).said, [locale, today]);
  const pulling = useMemo<{ pull: Pull; says: Saying[]; told: Told | null; moved: ReadonlyMap<string, ScheduleRow>; of: NewDaysOf | null } | null>(() => {
    const pull = held?.pull;
    const task = pull && snapshot.tasks.find((x) => x.id === pull.id);
    if (!task) return null;
    const only = (words: string): Saying[] => [{ parts: [{ words, tone: 'ink', weight: '600' }], state: true }];
    const none = { told: null, moved: NO_ROWS, of: null };
    if (pull.kind === 'fixed') return { pull, says: only(fixedBy(task) === 'phase' ? m.feel.phaseMoves : m.feel.sprintMoves), ...none };
    if (pull.kind === 'link') return { pull, says: pull.to ? only(w.named(w.dragged.from, task.name)) : [], ...none };
    const { asked, was, now, next } = tried(pull);
    const days = w.between(...now);
    const end = pull.kind === 'start' ? 0 : 1;
    // Pulled to before the day it can start, it says what holds it. That it can't start before today is seen.
    const stays = asked && asked < now[0] && now[0] > today ? w.fill(w.start.sooner, { date: w.day(now[0]) }) : null;
    const told: Told | null = pull.keys ? null : { id: task.id, days, by: stays ?? slipMoved(locale, dayNumber(now[end]) - dayNumber(was[end])) ?? w.dragged.same };
    // Only the rows that would stand on other days are drawn again.
    const others = new Set(next.tasks.filter((x, i) => x !== snapshot.tasks[i]).map((x) => x.id));
    const moved = new Map([...(others.size ? rowsOf(next) : [])].flatMap(([id, row]) => (others.has(id) ? [[id, { ...row, folded: folded.has(id) }]] : [])));
    return { pull, says: only(days), told, moved, of: held.asks ? does(task.id, next) : null };
  }, [held, tried, does, snapshot, today, folded, locale, m, w]);
  const answer = useMemo<Answer | null>(() => {
    const of = pulling ? pulling.of : made?.of;
    // A phone has room for one of the contract's dates while a row is held, and with large text.
    const most = phone && (pulling || scale >= LARGE) ? 1 : undefined;
    return of ? { of, said: said(of, most), made: pulling ? null : made } : null;
  }, [pulling, made, said, phone, scale]);
  /** The days a bar is drawn on, as the bubble over the hand says them, also where the work began on another day. */
  const drawnOn = useCallback(({ task }: ScheduleRow) => w.between(...shownDays(task, reading, today, calendar)), [w, reading, today, calendar]);
  /** The bar that was just put down says the days it was put on, before anything else it has to say. */
  const [put, setPut] = useState<{ id: string } | null>(null);
  const daysSaid = useCallback((row: ScheduleRow): Saying[] => [{ parts: [{ words: drawnOn(row), tone: 'ink', weight: '600' }], state: true }], [drawnOn]);
  // A change can still be on its way when the page is left: what it did is then said wherever the person is.
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);

  /** Makes a change of days. It is drawn in the press itself, and the bar at the foot says what it does and holds the way back. */
  const make = useCallback(
    (task: PlanTask, change: Preview, next: PlanSnapshot, quietly = false) => {
      const words = change.start ? interpolate(m.plan.moved, { name: task.name, date: w.day(change.start) }) : w.named(w.lengthened, task.name);
      const { undo, saved } = actions.setDates(task, change);
      const [row, now] = [{ id: task.id }, { of: does(task.id, next), undo, saved: false }];
      setPut(row);
      setMade(now);
      void saved.then((end) => {
        // The bar at the foot says the day from here on.
        setTimeout(() => setPut((at) => (at === row ? null : at)), end ? SAYS_ITS_DAYS : 0);
        setMade((at) => (at !== now ? at : end ? { ...now, saved: true } : null));
        if (!end) return;
        const heard = quietly ? words : `${words} ${said(now.of).heard}`;
        if (!here.current) return say.success(heard, { label: m.plan.undo, run: undo, name: words });
        nameStep(undo, words);
        tell(heard);
      });
    },
    [does, actions, say, tell, said, m, w],
  );
  const drop = useCallback(
    (done: Pull) => {
      // The bar stays where it was put: the change is drawn in the same moment that the hand lets go of it.
      setPull(null);
      const nameOf = (id: string) => snapshot.tasks.find((x) => x.id === id);
      if (done.kind === 'link') {
        const to = done.to ? nameOf(done.to) : undefined;
        if (!to || to.id === done.id) return;
        if (to.summary) return say.error(m.plan.errors.summaryLink);
        void actions.addLink({ predecessorId: done.id, successorId: to.id });
        return;
      }
      const task = nameOf(done.id);
      if (!task || done.kind === 'fixed') return;
      const { change, next } = tried(done);
      // What the keyboard moved has said what it does when the keys rested.
      if (change) make(task, change, next, done.keys);
    },
    [tried, make, setPull, snapshot.tasks, actions, say, m],
  );
  const { nudge, giveUp } = useNudge({
    on,
    onPull: setPull,
    onDrop: drop,
    onRest: ({ id }) => {
      const row = pulling?.moved.get(id);
      if (row) tell([`${row.task.name}.`, `${drawnOn(row)}.`, answer?.said.heard].filter(Boolean).join(' '));
    },
  });
  /** Moves a row's start, or its end, to the next working day or the one before it. */
  const step = useCallback(
    (task: PlanTask, kind: 'start' | 'length', by: 1 | -1) => {
      if (canPull(task)) return nudge(task.id, kind, by);
      const fixed = fixedBy(task);
      if (fixed) say.error(fixed === 'phase' ? m.feel.phaseMoves : m.feel.sprintMoves);
    },
    [nudge, say, m],
  );

  /* ---- a cell of the table ---- */

  const [editing, setEditing] = useState<CellAt | null>(null);
  // The row, the links into it and the rows' numbers as they were when the cell was opened, so that what someone else
  // changed meanwhile isn't written over.
  const plan = usePlan();
  const { dataUpdatedAt } = plan;
  const began = useRef<{ task: PlanTask; edit: PredecessorsEdit } | null>(null);
  const edit = useCallback(
    (at: CellAt | null) => {
      const task = at ? snapshot.tasks.find((x) => x.id === at.id) : undefined;
      if (task) began.current = { task, edit: { links: incomingLinks(snapshot.links, task.id), rows: new Map(snapshot.tasks.map((x) => [x.row, x.id])), shownAt: dataUpdatedAt } };
      setEditing(task ? at : null);
    },
    [snapshot, dataUpdatedAt],
  );
  const save = useCallback(
    async (at: CellAt, text: string) => {
      const from = began.current;
      const now = snapshot.tasks.find((x) => x.id === at.id);
      const was = from && now ? savedOver(from.task, now, at.cell, text, locale) : null;
      if (!from || !now || !was) return;
      const change = changeOfCell(was, now, at.cell, text, calendar);
      const task = { ...now, version: was.version };
      if (!change) return;
      if ('bad' in change) return say.error(m.plan.errors[change.bad]);
      if ('percent' in change) return void actions.setProgress(task, { percent: change.percent });
      // What was typed stays in its cell from the press on; only the order of the work, which a loop refuses, waits for the server.
      if ('name' in change) return void actions.rename(task, change.name);
      if ('dates' in change) return void actions.setDates(task, change.dates);
      const result = await actions.setPredecessors(task, change.after, from.edit);
      if (!result.ok && result.message) say.error(result.message);
    },
    [snapshot, calendar, actions, say, m, locale],
  );

  /* ---- moving what is unfinished to start from today ---- */

  const trpc = useTRPC();
  const { project } = useSession();
  const [moved, setMoved] = useState<{ count: number; undo: () => void } | null>(null);
  const [going, setGoing] = useState(false);
  const preview = useQuery(trpc.plan.moveUnfinishedPreview.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && canEdit && reading === 'today' }));
  const makeMove = async () => {
    if (!preview.data) return;
    setGoing(true);
    const done = await actions.moveUnfinished(preview.data.updates);
    setGoing(false);
    if (!done) return;
    setReadingTo('plan');
    setMoved({ count: done.moved, undo: done.saved.undo });
    tell(w.count(w.foot.moved, done.moved));
  };
  const what = canEdit ? preview.data : undefined;
  const move: Move | null = what
    ? {
        count: what.moved.length,
        kept: what.kept.length,
        closeFirst: what.closeFirst.map((s) => sprintLabel(locale, s)),
        waiting: going,
        go: () => void makeMove(),
        see: what.moved.length || what.missed.length || what.kept.length ? () => setOpen('moves') : null,
      }
    : null;

  /* ---- adding ---- */

  // The row the keyboard goes to once whatever is open has closed: the one just added, or the one after those deleted.
  const [returnTo, setReturnTo] = useState<string | null>(null);
  // What the keyboard was on when the row for a new name was opened, for where there is no row to go back to.
  const opener = useRef<Element | null>(null);
  const { naming, start: startNaming, stop: stopNaming, put: putName, lines } = useNaming({
    snapshot,
    actions,
    w,
    onAdded: setCurrent,
    onStop: () => {
      if (current) setReturnTo(current);
      else if (opener.current instanceof HTMLElement) opener.current.focus();
    },
  });
  const drawn = useMemo(() => (naming && !phone ? withNew(rows, naming, snapshot, calendar) : rows), [naming, phone, rows, snapshot, calendar]);
  /** Whatever hides a row gives way: the filter, and the phases folded over it. */
  const reveal = useCallback(
    (task: Pick<PlanTask, 'parentId'>) => {
      setFilterTo('all');
      const over = new Set<string>();
      for (let up = task.parentId; up; up = snapshot.tasks.find((x) => x.id === up)?.parentId ?? null) over.add(up);
      setTurned((was) => new Set([...was, ...over].filter((x) => (over.has(x) ? finished.has(x) : true))));
    },
    [snapshot.tasks, finished, setFilterTo, setTurned],
  );
  const add = useCallback(
    (milestone = false) => {
      if (phone) return setOpen(milestone ? 'quickMilestone' : 'quickAdd');
      if (isWeb) opener.current = document.activeElement;
      // What is added stands in none of the filters by itself.
      const after = snapshot.tasks.find((x) => x.id === rowsNow.current.current);
      if (after) reveal(after);
      else setFilterTo('all');
      startNaming(milestone, after?.id ?? null);
    },
    [phone, rowsNow, setFilterTo, reveal, startNaming, snapshot.tasks],
  );

  // "Go to today" and "Add a task" from search, and a task's own "Show it in the Schedule", arrive in the address, also while the Schedule is open.
  const params = useLocalSearchParams<{ at?: string; add?: string; row?: string; change?: string }>();
  const [atToday, setAtToday] = useState(0);
  useEffect(() => {
    if (params.at !== 'today') return;
    setAtToday((n) => n + 1);
    router.setParams({ at: undefined });
  }, [params.at, router]);
  useEffect(() => {
    if (params.add !== 'task' && params.add !== 'milestone') return;
    router.setParams({ add: undefined });
    if (canEdit) add(params.add === 'milestone');
  }, [params.add, canEdit, router, add]);

  /** The signed change whose work is being added: its words are read while the task is named, so it opens in a panel on every screen. */
  const [carrying, setCarrying] = useState<string | null>(null);
  useEffect(() => {
    if (!params.change) return;
    router.setParams({ change: undefined });
    if (!canEdit) return;
    setCarrying(params.change);
    setOpen('quickAdd');
  }, [params.change, canEdit, router]);

  const [atRow, setAtRow] = useState<string | null>(null);
  /** It keeps a ground of its own until another row is gone to, as a row that has just changed has. */
  const [named, setNamed] = useState<string | null>(null);
  const justChanged = useChanged(snapshot);
  const changed = useMemo<ReadonlySet<string>>(() => (named && current === named ? new Set([...justChanged, named]) : justChanged), [justChanged, named, current]);
  const looked = useLooked(params.row ?? null, snapshot.tasks.some((x) => x.id === params.row), plan);
  useEffect(() => {
    const id = params.row;
    // One that isn't in the plan at hand is gone to once it has come.
    if (!id || looked === 'coming' || looked === 'unread') return;
    router.setParams({ row: undefined });
    const task = snapshot.tasks.find((x) => x.id === id);
    if (!task) {
      say.error(taskPanelWords(locale, today).gone);
      return;
    }
    if (!order.includes(id)) reveal(task);
    setCurrent(id);
    setReturnTo(id);
    setAtRow(id);
    setNamed(id);
  }, [params.row, looked, router, snapshot.tasks, order, reveal, say, locale, today]);

  const lane = useMemo<Lane | null>(() => {
    const sprints = laneSprints(snapshot);
    const { agile } = snapshot;
    const adds = agile?.approach === 'agile' && agile.runsSprints;
    return sprints.length || adds ? { sprints, onAdd: adds ? () => setOpen('sprints') : null } : null;
  }, [snapshot]);

  const contract = useMemo(() => contractOf(snapshot), [snapshot]);
  const acting = useMemo<ReadonlySet<string>>(() => (chosen.size ? chosen : current ? new Set([current]) : NONE), [chosen, current]);

  return {
    snapshot,
    w,
    canEdit,
    phone,
    view,
    setView,
    phoneView,
    setPhoneView,
    zoom,
    setZoom,
    layers,
    toggleLayer,
    showBaseline: () => setLayers((was) => ({ ...was, baseline: true })),
    reading,
    setReading,
    filter,
    setFilter,
    counts,
    toStartOnly: useMemo(() => onlyToStart(snapshot), [snapshot]),
    conflicts,
    rows: byDate ? kept : rows,
    /** The rows with the one that a new name is written in, while there is one. */
    drawn,
    every,
    fold,
    contract,
    lane,
    sayings,
    saidOf,
    detailOf,
    chosen,
    changed,
    several,
    chooseSeveral,
    choose,
    extendTo,
    chooseAll,
    chooseNone,
    current,
    stand,
    acting,
    holds: tasksIn(snapshot.tasks, chosen).length > 0,
    hold,
    starting: starting ? (every.find((row) => row.task.id === starting) ?? null) : null,
    stopStarting: () => setStarting(null),
    /** Gives a piece of work the day it starts. */
    startOn: (task: PlanTask, start: string) => {
      const change = { taskId: task.id, start };
      make(task, change, withDates(snapshot, change));
    },
    pulling,
    /** What the change in the hand does to the rest of the plan, or the one that was just made. */
    answer,
    forgetMade,
    put: put?.id ?? null,
    daysSaid,
    setPull,
    drop,
    step,
    /** Puts back a bar that the keyboard has moved and that isn't saved yet; false where there is none. */
    giveUp,
    editing,
    edit,
    save,
    landing: reading === 'today' ? landing : null,
    lands: landing,
    /** What stands in the place of go-live's day while no work leads to it. */
    goLiveWaits,
    move,
    /** What the move would do, task by task. */
    preview: what,
    moved,
    forgetMoved: () => setMoved(null),
    add,
    naming,
    putName,
    stopNaming,
    /** Names on their way, and those that weren't added. */
    lines,
    atToday,
    /** The row the page was opened at, until its days have been brought into sight. */
    atRow,
    seenRow: () => setAtRow(null),
    open,
    setOpen,
    carrying,
    close: () => {
      setOpen(null);
      setCarrying(null);
    },
    paste,
    setPaste,
    /** Rows copied in a spreadsheet, asked of the browser itself: it may ask the person first. */
    pasteNow: () => {
      const read = typeof navigator === 'undefined' ? undefined : navigator.clipboard?.readText?.();
      if (!read) return setOpen('import');
      read.then((text) => (text.trim() ? setPaste({ text, afterTaskId: current }) : say.error(w.fill(w.nothingCopied, { keys: shortcutText('Control+V Meta+V') })))).catch(() => say.error(w.fill(w.nothingCopied, { keys: shortcutText('Control+V Meta+V') })));
    },
    openTask: sheet.open,
    taskOpen: sheet.openId !== null,
    returnTo,
    setReturnTo,
    actions,
  };
}

/** What the drawing shows, for someone who can't see it. */
export function sentenceOf(page: Pick<SchedulePage, 'w' | 'reading' | 'snapshot' | 'lands' | 'goLiveWaits'>): string {
  const { w, reading, snapshot, lands, goLiveWaits } = page;
  const head = reading === 'today' ? w.drawing.today : w.fill(w.drawing.plan, { from: w.long(snapshot.projectStart), to: w.long(snapshot.projectFinish) });
  return `${head}${lands?.on ? w.fill(w.drawing.lands, { date: w.long(lands.on) }) : ''}.${goLiveWaits ? ` ${goLiveWaits.title}.` : ''}`;
}
