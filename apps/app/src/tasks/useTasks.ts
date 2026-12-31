import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { isLateOrAtRisk } from '@almodeer/domain';
import { tasksWords } from '@almodeer/i18n';
import { useCommitments } from '../commitments/data';
import { useLanding, useTell } from '../kit/parts';
import { nextSort, sorted, type Sort } from '../kit/parts/sort';
import { useLook } from '../kit/look';
import { kept as device } from '../lib/kept';
import { useKeptKey } from '../lib/useKept';
import { usePlanActions } from '../plan/actions';
import { addNamed } from '../plan/addNamed';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { useSaid } from '../plan/said';
import { useTaskSheet } from '../plan/TaskSheet';
import { NONE, useChoosing } from '../plan/useChoosing';
import { toggled } from '../plan/selection';
import { keptRows, rowsOf, standingOf } from '../schedule/work';
import { useHere } from '../shell/usePlaces';
import { canUpdateProgress } from '../task/view';
import { behindEach, boardOf, heldBy, type Column, type Row } from './board';
import { activeCount, filterFacts, keeps, NOBODY, NO_FILTERS, sameFilters, type Filters } from './filters';
import { foldedAtFirst, groupsOf, valueOf, type ListColumn, type PhaseGroup } from './list';
import { mineOf, myTasks } from './mine';
import { useFilters } from './useFilters';

export const VIEWS = ['mine', 'list', 'board', 'workload'] as const;
export type View = (typeof VIEWS)[number];
/** The words over the list and the board, each with how many it leaves. */
export type Word = 'all' | 'late' | 'toStart' | 'can';
export type Opened = 'filter' | 'add' | 'assign' | 'shift' | 'remove';

/** Where the keyboard lands in one's own work: on what is in hand, or on the words that say nothing is. */
export const LEAD = 'mine-lead';
const isView = (at: string | null | undefined): at is View => VIEWS.some((view) => view === at);

export const wordOf = (f: Filters): Word => (f.start ? ({ should: 'toStart', can: 'can' } as const)[f.start] : f.switches.includes('late') ? 'late' : 'all');
/** The filter with another of its words, and the rest of it as it was. */
export const withWord = (f: Filters, word: Word): Filters => ({
  ...f,
  switches: word === 'late' ? [...f.switches.filter((s) => s !== 'late'), 'late'] : f.switches.filter((s) => s !== 'late'),
  start: word === 'toStart' ? 'should' : word === 'can' ? 'can' : null,
});

export type TasksPage = ReturnType<typeof useTasks>;

/** All that Tasks holds and does, for whichever way it is looked at. */
export function useTasks(snapshot: PlanSnapshot) {
  const { locale, layout } = useLook();
  const { today, canEdit } = snapshot;
  const w = useMemo(() => tasksWords(locale, today), [locale, today]);
  const tell = useTell();
  const land = useLanding();
  const say = useSaid();
  const actions = usePlanActions();
  const sheet = useTaskSheet();
  const router = useRouter();
  const [open, setOpen] = useState<Opened | null>(null);

  /* ---- the views: each its own entry of the browser's history, so Back returns to the one before ---- */

  const params = useLocalSearchParams<{ view?: string }>();
  // Weeks of work are offered only to those the server gives them to.
  const views: readonly View[] = snapshot.workload ? VIEWS : VIEWS.filter((view) => view !== 'workload');
  const usual: View = !canEdit && myTasks(snapshot).length ? 'mine' : 'board';
  const lastView = useKeptKey('tasks.view');
  const view = [params.view, device.get(lastView), usual].find((at): at is View => isView(at) && views.includes(at)) ?? usual;
  const go = useCallback(
    (next: View, more: Record<string, string> = {}) => {
      device.set(lastView, next);
      router.push({ pathname: '/run/tasks', params: { view: next, ...more } });
    },
    [lastView, router],
  );

  /* ---- the pieces, and what the filter leaves of them ---- */

  const said = useCommitments();
  const commitments = said.data ?? null;
  const had = useRef<ReadonlyMap<string, Row>>(new Map());
  const every = useMemo(() => (had.current = keptRows(had.current, rowsOf(snapshot))), [snapshot]);
  const pieces = useMemo(() => snapshot.tasks.filter((task) => !task.summary), [snapshot.tasks]);
  const held = useMemo(() => heldBy(snapshot.tasks), [snapshot.tasks]);
  const behind = useMemo(() => behindEach(held), [held]);
  const phaseIds = useMemo(() => {
    const top = new Map<string, string | null>();
    // The plan's order has every phase before what is in it.
    for (const { id, parentId } of snapshot.tasks) top.set(id, parentId === null ? null : (top.get(parentId) ?? parentId));
    return top;
  }, [snapshot.tasks]);
  const phaseOf = useCallback((id: string) => phaseIds.get(id) ?? null, [phaseIds]);
  const atRisk = useMemo(() => new Set(commitments?.commitments.filter(isLateOrAtRisk).map((c) => c.taskId)), [commitments]);
  const facts = useMemo(() => {
    const of = filterFacts(snapshot, atRisk);
    return new Map(pieces.map((task) => [task.id, of.task(task)]));
  }, [snapshot, pieces, atRisk]);
  const weekStart = snapshot.calendar.workingWeekdays.includes(0) ? 0 : 1;
  const leaves = useCallback((f: Filters) => pieces.filter((task) => keeps(facts.get(task.id)!, f, today, weekStart)), [pieces, facts, today, weekStart]);

  const { filters, set, saved, save, remove } = useFilters('tasks');
  const kept = useMemo(() => leaves(filters), [leaves, filters]);
  const setFilters = useCallback(
    (next: Filters) => {
      set(next);
      tell(w.count(w.shown, leaves(next).length));
    },
    [set, tell, w, leaves],
  );
  const counts = useMemo(() => {
    const of = (word: Word) => leaves(withWord(filters, word)).length;
    return { all: of('all'), late: of('late'), toStart: of('toStart'), can: of('can') };
  }, [leaves, filters]);
  const narrowed = activeCount(filters) > 0;
  /** What the filter's own panel holds besides the words and the faces beside it. */
  const more = activeCount({ ...withWord(filters, 'all'), people: filters.people.filter((id) => id === NOBODY) });
  const allGiven = !kept.length && sameFilters(filters, { ...NO_FILTERS, people: [NOBODY], group: filters.group });

  /* ---- one's own ---- */

  // The piece in hand stays there once it is answered, until another is taken up.
  const [inHand, takeUp] = useState<string | null>(null);
  const mine = useMemo(() => mineOf(snapshot, commitments, inHand), [snapshot, commitments, inHand]);
  const leads = mine.lead?.id ?? null;
  if (leads && !inHand) takeUp(leads);

  /* ---- the board ---- */

  const rows = useMemo(() => kept.map((task) => every.get(task.id)!), [kept, every]);
  const board = useMemo(() => boardOf(rows, every, held, today), [rows, every, held, today]);
  // A phone holds one column at a time: what is under way first, where anything is.
  const [columnChosen, setColumn] = useState<Column | null>(null);
  const [doneShown, showDone] = useHere('doneShown', false);

  /* ---- the list ---- */

  const stoneOf = useCallback((row: Row) => standingOf(row, today, w.schedule).stone, [today, w]);
  const [first] = useHere('foldedAtFirst', () => foldedAtFirst(groupsOf({ tasks: snapshot.tasks, every, kept: new Set(every.keys()), phaseOf, stoneOf }), today));
  const [turned, setTurned] = useHere<{ all: ReadonlySet<string>; some: ReadonlySet<string> }>('turned', { all: NONE, some: NONE });
  const [sort, setSort] = useHere<Sort | null>('sort', null);
  const groups = useMemo<(PhaseGroup & { folded: boolean })[]>(
    () =>
      groupsOf({ tasks: snapshot.tasks, every, kept: new Set(kept.map((task) => task.id)), phaseOf, stoneOf }).map((group) => ({
        ...group,
        rows: sort ? [...sorted(group.rows, valueOf(sort.id as ListColumn, stoneOf), sort.down, locale)] : group.rows,
        // What a filter found is never behind a fold until somebody folds it.
        folded: narrowed ? turned.some.has(group.id) : first.has(group.id) !== turned.all.has(group.id),
      })),
    [snapshot.tasks, every, kept, phaseOf, stoneOf, sort, locale, narrowed, first, turned],
  );
  const fold = useCallback((id: string) => setTurned((was) => (narrowed ? { ...was, some: toggled(was.some, id) } : { ...was, all: toggled(was.all, id) })), [narrowed]);
  const order = useMemo(() => groups.flatMap((group) => (group.folded ? [] : group.rows.map((row) => row.task.id))), [groups]);
  const choosing = useChoosing(order, canEdit && view === 'list');
  const { chooseSeveral, chooseNone, setCurrent } = choosing;
  useEffect(() => {
    if (view !== 'list') chooseNone();
  }, [view, chooseNone]);

  /* ---- what is done with a piece ---- */

  /** The piece last changed: the keyboard goes back to it from the bar that says so. */
  const last = useRef<string | null>(null);
  const may = useCallback((task: PlanTask) => canUpdateProgress(snapshot, task), [snapshot]);
  const move = useCallback(
    (task: PlanTask, status: Column) => {
      last.current = task.id;
      const { undo } = actions.setProgress(task, { status });
      say.success(w.named(w.moved[status], task.name), { label: w.schedule.undo, run: undo });
    },
    [actions, say, w],
  );
  // Work that reads as done because its party accepted it holds what was last recorded: ticking it records that it is done.
  const tick = useCallback((task: PlanTask) => move(task, task.status === 'done' && !task.recorded ? 'not_started' : 'done'), [move]);
  /** Adds a piece at the end of a phase, by its name alone. */
  const [adding, setAdding] = useState<string | null>(null);
  const add = useCallback(
    async (phaseId: string, name: string) => {
      // A project under way gets its new work from today, rather than on its first day and late at once.
      await addNamed(actions, { name, parentId: phaseId === 'none' ? null : phaseId, ...(snapshot.projectStart < today ? { start: today } : {}) });
      tell(w.named(w.list.added, name));
    },
    [actions, snapshot.projectStart, today, tell, w],
  );

  return {
    snapshot,
    today,
    canEdit,
    w,
    phone: layout === 'phone',
    view,
    views,
    go,
    commitments,
    /** What was asked of one's own work is still on its way, or couldn't be read. */
    asking: { waits: said.isPending, error: said.error, retry: () => void said.refetch() },
    mine,
    takeUp,
    every,
    pieces,
    held,
    behind,
    phaseOf,
    kept,
    rows,
    board,
    column: columnChosen ?? (board.doing.length ? 'in_progress' : 'not_started'),
    setColumn,
    doneShown,
    showDone,
    filters,
    setFilters,
    word: wordOf(filters),
    setWord: (word: Word) => setFilters(withWord(filters, word)),
    counts,
    narrowed,
    more,
    allGiven,
    showAll: () => setFilters({ ...NO_FILTERS, group: filters.group }),
    saved,
    save,
    forget: remove,
    leaves,
    groups,
    /** What the list shows, in its order. */
    listed: order.map((id) => every.get(id)!.task),
    fold,
    sort,
    sortBy: (id: ListColumn) => setSort((was) => nextSort(was, id)),
    ...choosing,
    chooseSeveral: () => {
      if (view !== 'list') go('list');
      chooseSeveral();
    },
    chooseNone,
    letGo: () => {
      const back = choosing.current;
      chooseNone();
      if (back) land(`row:${back}`);
    },
    setCurrent,
    may,
    move,
    tick,
    toLast: () => {
      const id = choosing.chosen.size ? choosing.current : last.current;
      if (id) land(view === 'mine' ? LEAD : `task:${id}`);
    },
    adding,
    setAdding,
    add,
    open,
    setOpen,
    close: () => setOpen(null),
    openTask: sheet.open,
    taskOpen: sheet.openId !== null,
    actions,
    land,
    tell,
  };
}
