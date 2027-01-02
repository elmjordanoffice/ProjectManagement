/**
 * Every change to the plan goes through here: it is saved, the plan is fetched again, a refusal
 * reads as a plain sentence, and most changes can be undone (Ctrl+Z, the toolbar, or the toast of
 * that change) and then made again (Ctrl+Shift+Z or Ctrl+Y, or the toolbar). Saving a baseline and
 * changing the working days cannot be undone. An undo reverts a change only while the task or link is still as that
 * change left it, and a redo makes it again only while it is still as the undo left it (the app's
 * one history, in state/history.tsx and lib/instant/undo.ts). How far a task is, ticked or set, is on
 * screen in the press itself, before the server has answered (lib/instant), and so are the days a bar is
 * dragged to on the Schedule, and the names and days typed in its table.
 *
 * A change to a task is saved against the version the person saw, so the server refuses it when
 * someone else changed the task since. The person's own earlier changes are not someone else's:
 * changes to one task go one at a time, and each is saved past the ones made here (see versions.ts).
 * Replacing a task's people or the links into it works the same way, against the list the person
 * saw rather than a version.
 *
 * Changes to several rows at once (UX-60) are one change each: one undo puts every row back. Apart
 * from indenting, outdenting and moving, they are saved against the rows as the plan on screen
 * shows them.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { interpolate, pluralise, type Messages } from '@almodeer/i18n';
import { asItStood } from '../lib/asItStood';
import { progress as progressKind } from '../lib/instant/kinds/progress';
import { taskDates } from '../lib/instant/kinds/taskDates';
import { taskName } from '../lib/instant/kinds/taskName';
import { useChanges } from '../lib/instant/Provider';
import { lastingOf } from '../lib/instant/lasting';
import { goingOn, UndoRefused } from '../lib/instant/turn';
import type { Ref, Rows, UndoStep } from '../lib/instant/undo';
import { vibrate } from '../kit/vibrate';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useCanUndo, useInstant, useSteps } from '../state/history';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { calendarOf, recordedProgress, refreshFromPlan, type PlanLink, type PlanSnapshot, type PlanTask } from './data';
import { readPredecessors } from './format';
import { meets } from './recorded';
import { sequenceLinks, shiftedStarts, tasksIn, topMost } from './selection';
import type { ImportPlan } from './transferFiles';
import { useSaid } from './said';
import { OwnLists } from './versions';

type ConstraintType = PlanTask['constraint']['type'];
type LinkType = PlanLink['type'];
type LagUnit = PlanLink['lagUnit'];
type Status = PlanTask['status'];
type IncomingLink = Pick<PlanLink, 'predecessorId' | 'type' | 'lag' | 'lagUnit'>;
type Assignee = PlanTask['assignees'][number];
type Versioned = { taskId: string; version: number };
/** What a change of level took from the plan besides the row's own place: links between it and its summary tasks, and the rows that went along under it. */
type Took = { links: Pick<PlanLink, 'predecessorId' | 'successorId' | 'type' | 'lag' | 'lagUnit'>[]; below: string[] };
type Outlined = { version: number; removed?: Took['links']; below?: string[] };

/** What a predecessors cell holds on to from when its edit began. */
export interface PredecessorsEdit {
  /** The links into the task. */
  links: IncomingLink[];
  /** Row number to task id. */
  rows: ReadonlyMap<number, string>;
  /** When the plan on screen was fetched. */
  shownAt: number;
}

export interface TaskPatch {
  name?: string;
  duration?: number;
  start?: string;
  mode?: 'auto' | 'manual';
  constraint?: { type: ConstraintType; date: string | null };
  deadline?: string | null;
  /** Where the contract sets the deadline. */
  deadlineSource?: string | null;
  /** The day go-live had was copied wrongly. What both sides agreed is said where the project's own date is changed. */
  correction?: boolean;
  /** A second date the contract gives for the deadline, open with the client; null settles it. */
  altDeadline?: { date: string; source: string | null } | null;
  notes?: string | null;
  /** A party outside the team that is owed this commitment, or null for the team. */
  owedToPartyId?: string | null;
}

/** A saved change. `undo` reverts this change, not whatever was changed last (a toast's Undo). */
export interface Saved {
  undo: () => void;
}

export interface PlanActions {
  /**
   * Saves against `task.version`: pass the version the edit started from, so a change someone else
   * made meanwhile is not overwritten. The person's own changes since are not counted against it.
   */
  updateTask: (task: PlanTask, patch: TaskPatch) => Promise<Saved | null>;
  /** `refused` hears why it wasn't added, for a page that says it beside the name as well; `added` hears that the server has it, before the plan is read again. */
  addTask: (
    input: {
      name: string;
      afterTaskId?: string | null;
      parentId?: string | null;
      milestone?: boolean;
      /** The quick add on a phone: starts no earlier than this day, with this agreed date and these people, in one change. */
      start?: string;
      deadline?: string;
      assignees?: Assignee[];
      /** The signed change whose work it is: it is done with the task, and waits again once the task is taken back. */
      changeId?: string;
    },
    refused?: (error: unknown) => void,
    added?: (id: string) => void,
  ) => Promise<string | null>;
  /** Deletes tasks, each with what is under it, in one change; says so in a toast with Undo. */
  deleteTasks: (tasks: PlanTask[]) => Promise<boolean>;
  /** Brings back what a deletion of the reader's own took away less than a day ago, found by the link of a task in it; says so with Undo. */
  bringBack: (trashId: string, name: string) => Promise<boolean>;
  /** Outline changes act on every task given, each moving with what is under it, as one change. */
  indent: (tasks: PlanTask[]) => Promise<boolean>;
  outdent: (tasks: PlanTask[]) => Promise<boolean>;
  move: (tasks: PlanTask[], direction: 'up' | 'down') => Promise<boolean>;
  /** `quiet`: where it was pressed says what it did, with the way back. */
  addLink: (input: { predecessorId: string; successorId: string; type?: LinkType; lag?: number; lagUnit?: LagUnit }, quiet?: boolean) => Promise<{ saved: Saved; words: string } | null>;
  updateLink: (link: PlanLink, change: { type: LinkType; lag: number; lagUnit: LagUnit }) => Promise<Saved | null>;
  removeLink: (link: PlanLink) => Promise<boolean>;
  /**
   * Sets a task's predecessors from MS Project notation, as of when the edit began: the row numbers
   * typed are read against the rows then, and nothing is saved when one of them holds another task
   * now. The message is null when the refusal has already been shown.
   */
  setPredecessors: (task: PlanTask, text: string, began: PredecessorsEdit) => Promise<{ ok: true } | { ok: false; message: string | null }>;
  /**
   * Puts a person on the task with an allocation, or takes them off with null, starting from
   * `task.assignees` as the person saw them.
   */
  assign: (task: PlanTask, personId: string, allocation: number | null) => Promise<boolean>;
  /** On screen in the press itself. Refused, it goes back in view and the reason is said in the place of any words said of it. */
  setProgress: (task: PlanTask, change: { status?: Status; percent?: number }) => Saved;
  /**
   * Moves a task's start or changes its length, on screen in the press itself with all that follows from it. `saved` says
   * whether the server has it, and that it hasn't been undone meanwhile: only then may any words say so. Refused, it goes
   * back in view and the reason is said.
   */
  setDates: (task: PlanTask, change: { start?: string; duration?: number }) => Saved & { saved: Promise<boolean> };
  /** On screen in the press itself, as `setProgress` is. */
  rename: (task: PlanTask, name: string) => Saved;
  saveBaseline: () => Promise<boolean>;
  /**
   * Moves unfinished work to after today, as the preview showed it (`expected`: the tasks it edits, at
   * the versions it saw), in one change that one undo puts back.
   */
  moveUnfinished: (expected: { taskId: string; version: number }[]) => Promise<{ saved: Saved; moved: number } | null>;
  /**
   * Applies a What if scenario's Schedule changes as one change (docs/foresight.md section 6.7),
   * kept in the Schedule's own undo as well as on the scenario, at the scenario's version the preview
   * showed. Answers what the server answered: the refusal names what changed since, and who changed it.
   */
  applyScenario: (scenarioId: string, version: number) => Promise<{ ok: true; saved: Saved } | { ok: false; changed: ScenarioChanged[] } | null>;
  /**
   * Adds a plan read from a Microsoft Project or Excel file after the plan's last task, as its
   * preview showed it, in one change that one undo takes back out (UX-41). Rows pasted from a
   * spreadsheet go right after `afterTaskId` (UX-60).
   */
  importPlan: (plan: ImportPlan, afterTaskId?: string | null) => Promise<{ saved: Saved; imported: number } | null>;
  /** The chosen rows: the tasks in them (and under chosen summaries) all get this person, added or instead of who is on them. */
  assignMany: (selected: ReadonlySet<string>, personId: string, how: 'add' | 'replace') => Promise<boolean>;
  /** The chosen rows' tasks start this many working days later (or earlier, when negative). */
  shiftDates: (selected: ReadonlySet<string>, days: number) => Promise<boolean>;
  /** The chosen rows' tasks all get this status. */
  setStatusMany: (selected: ReadonlySet<string>, status: Status) => Promise<boolean>;
  /** Each chosen task follows the one above it, finish to start. */
  linkInSequence: (selected: ReadonlySet<string>) => Promise<boolean>;
  /** Undoes the newest change, or the change with this id. */
  undo: (id?: number) => Promise<void>;
  /** Makes the change undone most recently again. */
  redo: () => Promise<void>;
}

const Ctx = createContext<PlanActions | null>(null);

const KNOWN = new Set([
  'changedElsewhere', 'wouldLoop', 'summaryLink', 'summaryRollsUp', 'cannotIndent', 'cannotOutdent',
  'cannotMoveUp', 'cannotMoveDown', 'duplicate', 'notAllowed', 'paymentRequested',
]);

/** Why a change of the plan wasn't kept: the refusals that have words of their own, and otherwise whether it left this device at all. */
const whyNot = (m: Messages, error: unknown): string => {
  const code = errorCode(error);
  return code && KNOWN.has(code) ? m.plan.errors[code as keyof Messages['plan']['errors']] : saveErrorText({ m }, error);
};

/** How long the reading after a refusal is waited for. */
const READ_AGAIN_MS = 2_000;

/** What a scenario touches that changed since it was worked out, and who changed it (app.apply_scenario; whatIf.applyToSchedule). */
export interface ScenarioChanged {
  taskId: string | null;
  name: string | null;
  by: string | null;
  link?: boolean;
  calendar?: boolean;
  entry?: boolean;
  entryId?: string;
  reason?: 'gone' | 'summary' | 'kind' | 'link' | 'entry';
}

/** The links into a task, as setPredecessors takes them. */
export function incomingLinks(links: readonly PlanLink[], taskId: string): IncomingLink[] {
  return links.filter((l) => l.successorId === taskId).map(({ predecessorId, type, lag, lagUnit }) => ({ predecessorId, type, lag, lagUnit }));
}

/** The step of a change that brought rows into the plan: they go out together, and only while nobody has changed one since. */
const broughtIn = (client: ReturnType<typeof useTRPCClient>, projectId: string, rows: () => Rows): UndoStep => ({
  before: null,
  after: null,
  rows,
  revert: async () => {
    await client.transfer.undoImport.mutate({ projectId, tasks: rows() });
    return null;
  },
});

export function PlanActionsProvider({ children }: { children: ReactNode }) {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useSaid();
  const { me, project } = useSession();
  const projectId = project?.id ?? '';
  const { keep, undoOf, undo, redo } = useSteps();
  const instant = useInstant();
  const changes = useChanges();
  const { own } = changes;
  const [people] = useState(() => new OwnLists<Assignee>((a) => `${a.personId}|${a.allocation}`));
  const [predecessors] = useState(() => new OwnLists<IncomingLink>((l) => `${l.predecessorId}|${l.type}|${l.lag}|${l.lagUnit}`));

  // The page was loaded again after an import: it is still the last change, and can still be undone.
  const { undo: undoable } = useCanUndo();
  useEffect(() => {
    const last = undoable ? null : lastingOf(me.user.id, projectId);
    if (last) keep({ ...broughtIn(client, projectId, () => last.rows), words: last.words, page: last.page });
  }, [undoable, client, keep, me.user.id, projectId]);

  // The plan as it is on screen, with the changes the server hasn't answered yet.
  const latest = useCallback(() => {
    const plan = qc.getQueryData<PlanSnapshot>(trpc.plan.get.queryKey({ projectId }));
    return plan && changes.draw('plan.get', plan);
  }, [qc, trpc, projectId, changes]);
  // When the plan on screen was fetched.
  const shownAt = useCallback(() => qc.getQueryState(trpc.plan.get.queryKey({ projectId }))?.dataUpdatedAt ?? 0, [qc, trpc, projectId]);

  // The task sheet also opens from screens that don't follow the plan live, such as the Overview,
  // whose next step must not keep asking for a milestone the person has just marked done.
  const refresh = useCallback(() => refreshFromPlan(qc, trpc), [qc, trpc]);
  /** After a refusal. With no connection a reading only ends when it is back, and what was refused is given back before that. */
  const readAgain = useCallback(() => Promise.race([refresh(), new Promise((done) => setTimeout(done, READ_AGAIN_MS))]), [refresh]);

  /**
   * Runs a change, then fetches the plan again; on refusal says why in words and shows the latest
   * plan. A change keeps its undo step inside `fn`, as soon as the server has answered, so Undo
   * works at once rather than only after the plan has been fetched again.
   */
  const attempt = useCallback(
    async <T,>(fn: () => Promise<T>, refused?: (error: unknown) => void): Promise<T | null> => {
      try {
        const result = await fn();
        await refresh();
        return result;
      } catch (error) {
        toast.error(whyNot(t.m, error));
        refused?.(error);
        await readAgain();
        return null;
      }
    },
    [readAgain, refresh, t, toast],
  );

  const actions = useMemo<PlanActions>(() => {
    // A change that finished after the person moved to another project kept no step.
    const saved = (id: number | null): Saved => ({ undo: undoOf(id) });

    /** What to send to put a task's fields back as they are now. */
    const restoreOf = (task: PlanTask, patch: TaskPatch): TaskPatch => {
      const back: TaskPatch = {};
      if (patch.name !== undefined) back.name = task.name;
      if (patch.duration !== undefined) back.duration = task.duration;
      if (patch.deadline !== undefined) back.deadline = task.deadline;
      if (patch.correction) back.correction = true;
      // A deadline taken away takes its source and second date with it, so undoing puts them back.
      if (patch.deadline !== undefined || patch.deadlineSource !== undefined || patch.altDeadline !== undefined) {
        if (task.deadline) {
          back.deadline = task.deadline;
          back.deadlineSource = task.deadlineSource;
          back.altDeadline = task.altDeadline;
        }
      }
      if (patch.notes !== undefined) back.notes = task.notes;
      if (patch.owedToPartyId !== undefined) back.owedToPartyId = task.owedToPartyId;
      if (patch.mode !== undefined) back.mode = task.mode;
      if (patch.start !== undefined || patch.constraint !== undefined || patch.mode !== undefined) {
        if (task.mode === 'manual') back.start = task.manualStart ?? task.start;
        back.constraint = task.constraint;
      }
      return back;
    };

    /**
     * A step for a change that moved one task from `before` to `after`: `back` reverts it and
     * `forth` makes it again, each at the version the task has then and noting the version it leaves
     * the task at as one of the person's own.
     */
    const taskStep = (
      before: Ref,
      after: Ref,
      back: (version: number) => Promise<{ version: number }>,
      forth: (version: number) => Promise<{ version: number }>,
    ): UndoStep => ({
      before,
      after,
      revert: async (expected) => {
        const { version } = await back(expected!.version);
        own.record(before.id, version);
        return { id: before.id, version };
      },
      reapply: async (from) => {
        const { version } = await forth(from!.version);
        own.record(before.id, version);
        return { id: before.id, version };
      },
    });

    /**
     * A step for a change to several tasks at once. It keeps no single version: it holds what undoing
     * needs (`done`, as the change left the tasks), and undoing gives what redoing needs, and back.
     * Each server call checks every task's version and refuses the whole undo (or redo) when any has
     * changed since.
     */
    const manyStep = <Done, Undone>(done: Done, back: (done: Done) => Promise<Undone>, forth: (undone: Undone) => Promise<Done>): UndoStep => {
      let now = done;
      let then: Undone | null = null;
      return {
        before: null,
        after: null,
        revert: async () => {
          then = await back(now);
          return null;
        },
        reapply: async () => {
          now = await forth(then as Undone);
          return null;
        },
      };
    };

    /** Tasks at the versions to change several of them against: past the changes to them made here, once those have landed. */
    const asTheyAre = async (tasks: readonly PlanTask[]): Promise<Versioned[]> => {
      await Promise.all(tasks.map((x) => own.inTurn(x.id, async () => undefined)));
      return tasks.map((x) => ({ taskId: x.id, version: own.rebase(x.id, x.version) }));
    };

    /** What puts these tasks back on the page with the Undo, and with what makes it again, at the versions either left them at. */
    const standing = (ids: readonly string[]) => {
      const stands = asItStood(qc, ids);
      return <T extends readonly Versioned[]>(now: T): T => {
        stands(now.map(({ taskId, version }) => ({ id: taskId, version })));
        return now;
      };
    };

    const versionsOf = (list: readonly Versioned[]) => new Map(list.map((v) => [v.taskId, v.version]));
    const say = (message: string, id: number | null) => toast.success(message, { label: t.m.plan.undo, run: saved(id).undo });

    /**
     * Saves a change to a task made from `task` as the person saw it: once any change to it still on
     * its way has landed, and against the version past the changes made here since. `step` makes
     * its undo step from that version, the task as it stood then (when the plan on screen has it)
     * and what the server answered. Answers with what the server answered and the step's id.
     */
    const change = <R extends { version: number }>(
      task: PlanTask,
      send: (version: number) => Promise<R>,
      step: (done: { from: number; was: PlanTask; result: R }) => UndoStep | null,
    ) =>
      attempt(() =>
        own.inTurn(task.id, async () => {
          const from = own.rebase(task.id, task.version);
          // Saved past a change made here that the plan on screen does not show yet: the undo must put
          // the task back as that change left it, so it is read from the server.
          const at = (snapshot?: PlanSnapshot) => snapshot?.tasks.find((x) => x.id === task.id && x.version === from);
          const was =
            from === task.version ? task : (at(latest()) ?? at(await client.plan.get.query({ projectId })) ?? task);
          const result = await send(from);
          own.record(task.id, result.version);
          const made = step({ from, was, result });
          return { result, id: made ? keep(made) : null };
        }),
      );

    /**
     * Runs one change on several tasks. Its undo step is kept as soon as the server has answered, before
     * the plan is fetched again: what is undone at once is this change, never the one before it.
     */
    const sent = <R,>(send: () => Promise<R>, step: (result: R) => UndoStep | null) =>
      attempt(async () => {
        const result = await send();
        const made = step(result);
        return { result, id: made ? keep(made) : null };
      });

    /**
     * Runs one outline change (indent, outdent, move) on each task in turn, then keeps one step that
     * runs the opposite change on each in reverse order, with what each took from the plan to put back:
     * links that made no sense any more, and rows below that went along. A refusal part way stops
     * there: what was done is kept as one step. Like `change`, each task's change waits for the changes to it still on their way
     * and is saved past the ones made here.
     */
    const outline = async (
      tasks: PlanTask[],
      forward: (at: Versioned) => Promise<Outlined>,
      backward: (at: Versioned & Took) => Promise<{ version: number }>,
    ): Promise<boolean> => {
      // Every call notes the version it left the task at as one of the person's own.
      const ahead = async (taskId: string, version: number): Promise<Versioned & Took> => {
        const { version: now, removed = [], below = [] } = await forward({ taskId, version });
        own.record(taskId, now);
        return { taskId, version: now, links: removed, below };
      };
      const behind = async (at: Versioned & Took): Promise<Versioned> => {
        const { version } = await backward(at);
        own.record(at.taskId, version);
        return { taskId: at.taskId, version };
      };
      const done: (Versioned & Took)[] = [];
      let failed: unknown = null;
      for (const task of tasks) {
        try {
          done.push(await own.inTurn(task.id, () => ahead(task.id, own.rebase(task.id, task.version))));
        } catch (error) {
          failed = error;
          break;
        }
      }
      if (failed !== null) toast.error(whyNot(t.m, failed));
      await (failed === null ? refresh() : readAgain());
      if (done.length > 0) {
        const allBack = goingOn(behind);
        const allAgain = goingOn((at: Versioned) => ahead(at.taskId, at.version));
        const id = keep(manyStep(done, async (now) => (await allBack([...now].reverse())).reverse(), allAgain));
        const removed = done.reduce((n, v) => n + v.links.length, 0);
        if (removed > 0) say(pluralise(t.locale, t.m.plan.removedLinks, removed), id);
      }
      return failed === null;
    };

    const snapshotTasks = () => latest()?.tasks ?? [];

    return {
      updateTask: async (task, patch) => {
        const done = await change(
          task,
          (version) => client.plan.updateTask.mutate({ taskId: task.id, version, ...patch }),
          ({ from, was, result }) => {
            const back = restoreOf(was, patch);
            return taskStep(
              { id: task.id, version: from },
              { id: task.id, version: result.version },
              (version) => client.plan.updateTask.mutate({ taskId: task.id, version, ...back }),
              (version) => client.plan.updateTask.mutate({ taskId: task.id, version, ...patch }),
            );
          },
        );
        return done ? saved(done.id) : null;
      },

      addTask: async (input, refused, added) => {
        const result = await attempt(async () => {
          const one = await client.plan.addTask.mutate({ projectId, ...input });
          // Undoing keeps the task aside for a day, so a redo brings back the same task with what was added to it since.
          let trashId = '';
          let back: Versioned | null = null;
          const ofChange = async (as: 'done' | null) => input.changeId && (await client.changes.carry.mutate({ projectId, id: input.changeId, part: 'work', as }));
          keep({
            before: null,
            after: { id: one.id, version: one.version },
            // Pressed again after the second request got no answer, neither sends the first once more.
            revert: async (expected) => {
              trashId ||= (await client.plan.deleteTasks.mutate({ projectId, tasks: [{ taskId: expected!.id, version: expected!.version }] })).trashId;
              await ofChange(null);
              return null;
            },
            reapply: async () => {
              back ??= (await client.plan.restoreTasks.mutate({ trashId })).tasks[0]!;
              await ofChange('done');
              const now = { id: back.taskId, version: back.version };
              [trashId, back] = ['', null];
              return now;
            },
          });
          added?.(one.id);
          return one;
        }, refused);
        if (!result) return null;
        if (result.removedLinks > 0) toast.success(pluralise(t.locale, t.m.plan.removedLinks, result.removedLinks));
        return result.id;
      },

      deleteTasks: async (tasks) => {
        const done = await sent(
          async () => {
            const given = await asTheyAre(tasks);
            return { ...(await client.plan.deleteTasks.mutate({ projectId, tasks: given })), given };
          },
          (result) =>
            manyStep(
              { trashId: result.trashId, tasks: result.given },
              async (now) => ({ trashId: now.trashId, tasks: (await client.plan.restoreTasks.mutate({ trashId: now.trashId })).tasks }),
              async (now) => ({ trashId: (await client.plan.deleteTasks.mutate({ projectId, tasks: now.tasks })).trashId, tasks: now.tasks }),
            ),
        );
        if (!done) return false;
        const { result, id } = done;
        say(tasks.length === 1 && result.deleted === 1 ? interpolate(t.m.plan.deleted, { name: tasks[0]!.name }) : pluralise(t.locale, t.m.plan.deletedMany, result.deleted), id);
        return true;
      },

      bringBack: async (trashId, name) => {
        const done = await sent(
          () => client.plan.restoreTasks.mutate({ trashId }),
          (result) =>
            manyStep(
              result,
              async (now) => client.plan.deleteTasks.mutate({ projectId, tasks: now.tasks }),
              async (now) => client.plan.restoreTasks.mutate({ trashId: now.trashId }),
            ),
        );
        if (!done) return false;
        const { result, id } = done;
        say(result.tasks.length === 1 ? interpolate(t.m.plan.broughtBack, { name }) : pluralise(t.locale, t.m.plan.broughtBackMany, result.tasks.length), id);
        return true;
      },

      // Indenting makes each the last task under the one above, so outdenting in reverse order puts them back exactly.
      indent: (tasks) =>
        outline(
          topMost(snapshotTasks(), new Set(tasks.map((x) => x.id))),
          (at) => client.plan.indent.mutate(at),
          ({ taskId, version, links }) => client.plan.outdent.mutate({ taskId, version, links }),
        ),

      // From the bottom up, so a task's own chosen rows below it have gone before it moves.
      outdent: (tasks) =>
        outline(
          topMost(snapshotTasks(), new Set(tasks.map((x) => x.id))).reverse(),
          (at) => client.plan.outdent.mutate(at),
          (at) => client.plan.indent.mutate(at),
        ),

      // Moving up goes from the top so a run of rows keeps its order; moving down goes from the bottom.
      move: (tasks, direction) => {
        const tops = topMost(snapshotTasks(), new Set(tasks.map((x) => x.id)));
        const other = direction === 'up' ? 'down' : 'up';
        return outline(
          direction === 'up' ? tops : [...tops].reverse(),
          (at) => client.plan.move.mutate({ ...at, direction }),
          ({ taskId, version }) => client.plan.move.mutate({ taskId, version, direction: other }),
        );
      },

      addLink: async (input, quiet) => {
        let id: number | null = null;
        const result = await attempt(async () => {
          const added = await client.plan.addLink.mutate({ type: 'FS', lag: 0, lagUnit: 'd', ...input });
          id = keep({
            before: null,
            after: { id: added.id, version: added.version },
            revert: async (expected) => {
              await client.plan.removeLink.mutate({ linkId: expected!.id, version: expected!.version });
              return null;
            },
            // The link comes back with a new id; steps that expected the old one are pointed at it.
            reapply: async () => client.plan.addLink.mutate({ type: 'FS', lag: 0, lagUnit: 'd', ...input }),
          });
          return added;
        });
        if (!result) return null;
        const snap = latest();
        const name = (id: string) => snap?.tasks.find((x) => x.id === id)?.name ?? '';
        const words = interpolate(t.m.plan.linked, { before: name(input.predecessorId), after: name(input.successorId) });
        if (!quiet) say(words, id);
        return { saved: saved(id), words };
      },

      updateLink: async (link, change) => {
        let id: number | null = null;
        const stands = asItStood(qc, [link.id]);
        const result = await attempt(async () => {
          const updated = await client.plan.updateLink.mutate({ linkId: link.id, version: link.version, ...change });
          id = keep({
            before: { id: link.id, version: link.version },
            after: { id: link.id, version: updated.version },
            revert: async (expected) => {
              const back = await client.plan.updateLink.mutate({ linkId: expected!.id, version: expected!.version, type: link.type, lag: link.lag, lagUnit: link.lagUnit });
              stands([{ id: link.id, version: back.version }]);
              return { id: expected!.id, version: back.version };
            },
            reapply: async (from) => {
              const again = await client.plan.updateLink.mutate({ linkId: from!.id, version: from!.version, ...change });
              stands([{ id: link.id, version: again.version }]);
              return { id: from!.id, version: again.version };
            },
          });
          return updated;
        });
        return result ? saved(id) : null;
      },

      removeLink: async (link) => {
        let id: number | null = null;
        const ok = await attempt(async () => {
          const removed = await client.plan.removeLink.mutate({ linkId: link.id, version: link.version });
          id = keep({
            before: { id: link.id, version: link.version },
            after: null,
            // The link comes back with a new id; steps that expected the old one are pointed at it.
            revert: async () =>
              client.plan.addLink.mutate({ predecessorId: link.predecessorId, successorId: link.successorId, type: link.type, lag: link.lag, lagUnit: link.lagUnit }),
            reapply: async (from) => {
              await client.plan.removeLink.mutate({ linkId: from!.id, version: from!.version });
              return null;
            },
          });
          return removed;
        });
        if (!ok) return false;
        say(t.m.plan.linkRemoved, id);
        return true;
      },

      setPredecessors: async (task, text, began) => {
        const now = new Map((latest()?.tasks ?? []).map((x) => [x.row, x.id]));
        const rowOf = new Map([...began.rows].map(([row, id]) => [id, row]));
        const parsed = readPredecessors(text, began.rows, now);
        const messages = t.m.plan.predecessorErrors;
        if (!parsed.ok) {
          const { code, at } = parsed.error;
          return { ok: false, message: interpolate(code === 'moved' ? t.m.plan.rowsMoved : messages[code], { at }) };
        }
        const links = parsed.links.map((l) => ({ predecessorId: l.predecessorId, type: l.type, lag: l.lag.value, lagUnit: l.lag.unit }));
        const result = await attempt(() =>
          own.inTurn(task.id, async () => {
            // Past the links this app set since the plan on screen was fetched, which it may not show yet.
            const expected = predecessors.rebase(task.id, began.links, began.shownAt);
            const set = await client.plan.setPredecessors.mutate({ taskId: task.id, links, expected: [...expected] });
            if (set.ok) {
              predecessors.record(task.id, expected, links);
              const swap = async (to: readonly IncomingLink[], from: readonly IncomingLink[]) => {
                const done = await client.plan.setPredecessors.mutate({ taskId: task.id, links: [...to], expected: [...from] });
                if (!done.ok) throw new UndoRefused();
                predecessors.record(task.id, from, to);
                return null;
              };
              keep({ before: null, after: null, revert: () => swap(expected, links), reapply: () => swap(links, expected) });
            }
            return set;
          }),
        );
        // Refused, and attempt has already said why.
        if (!result) return { ok: false, message: null };
        if (!result.ok) {
          const at = result.predecessorId ? String(rowOf.get(result.predecessorId) ?? '') : text.trim();
          return { ok: false, message: interpolate(messages[result.error], { at }) };
        }
        return { ok: true };
      },

      assign: async (task, personId, allocation) => {
        const seen = task.assignees.map((a) => ({ personId: a.personId, allocation: a.allocation }));
        const since = shownAt();
        const ok = await attempt(() =>
          own.inTurn(task.id, async () => {
            // Past the people this app set since the plan on screen was fetched, which it may not show yet.
            const before = people.rebase(task.id, seen, since);
            const after = [...before.filter((a) => a.personId !== personId), ...(allocation === null ? [] : [{ personId, allocation }])];
            // Already so, by a change made here a moment ago (a second click before the plan caught up).
            if (people.same(before, after)) return true;
            await client.plan.assign.mutate({ taskId: task.id, assignees: after, expected: [...before] });
            people.record(task.id, before, after);
            const swap = async (to: readonly Assignee[], from: readonly Assignee[]) => {
              await client.plan.assign.mutate({ taskId: task.id, assignees: [...to], expected: [...from] });
              people.record(task.id, from, to);
              return null;
            };
            keep({ before: null, after: null, revert: () => swap(before, after), reapply: () => swap(after, before) });
            return true;
          }),
        );
        return ok !== null;
      },

      setProgress: (task, change) => {
        const { undo, done } = instant(progressKind, { taskId: task.id, ...change }, task.version);
        if (meets(task, change)) void done.then(({ standing }) => standing === 'saved' && vibrate('met'));
        return { undo };
      },

      setDates: (task, { start, duration }) => {
        const { undo, done, stands } = instant(taskDates, { taskId: task.id, ...(start === undefined ? {} : { start }), ...(duration === undefined ? {} : { duration }) }, task.version);
        return { undo, saved: done.then((end) => end.standing === 'saved' && stands()) };
      },

      rename: (task, name) => ({ undo: instant(taskName, { taskId: task.id, name }, task.version).undo }),

      saveBaseline: async () => {
        const ok = await attempt(() => client.plan.saveBaseline.mutate({ projectId }));
        if (ok) toast.success(t.m.plan.baselineSaved);
        return ok !== null;
      },

      moveUnfinished: async (expected) => {
        // Undo puts back what each task held before; redo sets again what the move gave it.
        const now = standing(expected.map(({ taskId }) => taskId));
        // So does what moving them would do: with the Undo it is there to be done again, and not as a move of nothing.
        const preview = trpc.plan.moveUnfinishedPreview.queryKey({ projectId });
        let shown = qc.getQueryData(preview);
        const show = (versions: ReadonlyMap<string, number>) => {
          const instead = qc.getQueryData(preview);
          if (shown) qc.setQueryData(preview, { ...shown, updates: shown.updates.map((u) => ({ ...u, version: versions.get(u.taskId) ?? u.version })) }, { updatedAt: qc.getQueryState(preview)?.dataUpdatedAt });
          shown = instead;
          return versions;
        };
        const done = await sent(
          () => client.plan.moveUnfinished.mutate({ projectId, expected }),
          (result) =>
            manyStep(
              result.restore,
              async (restore) => {
                const v = show(versionsOf(now((await client.plan.restoreMovedWork.mutate({ projectId, tasks: restore })).versions)));
                return result.applied.map((a) => ({ ...a, version: v.get(a.taskId)! }));
              },
              async (again) => {
                const v = show(versionsOf(now((await client.plan.restoreMovedWork.mutate({ projectId, tasks: again })).versions)));
                return result.restore.map((r) => ({ ...r, version: v.get(r.taskId)! }));
              },
            ),
        );
        if (!done) return null;
        return { saved: saved(done.id), moved: done.result.moved };
      },

      applyScenario: async (scenarioId, version) => {
        // Undo puts every task back while nobody has changed one since. It has no redo: applying again
        // needs the scenario worked out again, on the plan as the undo left it.
        const done = await sent(
          () => client.whatIf.applyToSchedule.mutate({ projectId, id: scenarioId, version }),
          (result) =>
            result.ok
              ? {
                  before: null,
                  after: null,
                  revert: async () => {
                    const back = await client.whatIf.undo.mutate({ projectId, id: scenarioId });
                    if (!back.ok) throw new UndoRefused();
                    return null;
                  },
                }
              : null,
        );
        if (!done) return null;
        if (!done.result.ok) return done.result;
        return { ok: true, saved: saved(done.id) };
      },

      importPlan: async (plan, afterTaskId = null) => {
        // The new tasks go together: the server takes them out only while nobody has changed them since. A redo adds them again.
        const done = await sent(
          () => client.transfer.applyImport.mutate({ projectId, plan, afterTaskId }),
          (result) => {
            let rows = result.tasks;
            return {
              ...broughtIn(client, projectId, () => rows),
              reapply: async () => {
                rows = (await client.transfer.applyImport.mutate({ projectId, plan, afterTaskId })).tasks;
                return null;
              },
            };
          },
        );
        if (!done) return null;
        return { saved: saved(done.id), imported: done.result.imported };
      },

      assignMany: async (selected, personId, how) => {
        const tasks = tasksIn(snapshotTasks(), selected);
        // Tasks the person is already on (alone, when replacing) are left as they are.
        const changes = tasks.flatMap((task) => {
          const has = task.assignees.some((a) => a.personId === personId);
          if (how === 'add' ? has : has && task.assignees.length === 1) return [];
          const after = how === 'add' ? [...task.assignees, { personId, allocation: 100 }] : [{ personId, allocation: 100 }];
          return [{ taskId: task.id, before: task.assignees, after }];
        });
        if (changes.length === 0) {
          toast.success(t.m.plan.bulk.nothingChanged);
          return true;
        }
        const stands = asItStood(qc, changes.map(({ taskId }) => taskId));
        const send = (list: typeof changes, to: 'before' | 'after') =>
          client.plan.assignMany.mutate({ projectId, tasks: list.map((c) => ({ taskId: c.taskId, assignees: c[to], expected: c[to === 'after' ? 'before' : 'after'] })) });
        const done = await sent(
          () => send(changes, 'after'),
          () =>
            manyStep(
              changes,
              async (list) => {
                await send(list, 'before');
                stands(list.map(({ taskId }) => ({ id: taskId })));
                return list;
              },
              async (list) => {
                await send(list, 'after');
                stands(list.map(({ taskId }) => ({ id: taskId })));
                return list;
              },
            ),
        );
        if (!done) return false;
        const name = latest()?.people.find((p) => p.id === personId)?.name ?? '';
        say(pluralise(t.locale, how === 'add' ? t.m.plan.bulk.assignedAdd : t.m.plan.bulk.assignedReplace, changes.length, { name }), done.id);
        return true;
      },

      shiftDates: async (selected, days) => {
        const snap = latest();
        if (!snap || days === 0) return false;
        const starts = shiftedStarts(tasksIn(snap.tasks, selected), days, calendarOf(snap));
        if (starts.length === 0) return false;
        const now = standing(starts.map(({ taskId }) => taskId));
        const done = await sent(
          () => client.plan.setStarts.mutate({ projectId, tasks: starts }),
          (result) =>
            manyStep(
              result.restore,
              async (restore) => {
                const v = versionsOf(now((await client.plan.restoreMovedWork.mutate({ projectId, tasks: restore })).versions));
                return starts.map((s) => ({ ...s, version: v.get(s.taskId)! }));
              },
              async (again) => now((await client.plan.setStarts.mutate({ projectId, tasks: again })).restore),
            ),
        );
        if (!done) return false;
        say(pluralise(t.locale, days > 0 ? t.m.plan.bulk.shiftedLater : t.m.plan.bulk.shiftedEarlier, starts.length, { days: pluralise(t.locale, t.m.plan.days, Math.abs(days)) }), done.id);
        return true;
      },

      setStatusMany: async (selected, status) => {
        const tasks = tasksIn(snapshotTasks(), selected).filter((x) => recordedProgress(x).status !== status);
        if (tasks.length === 0) {
          toast.success(t.m.plan.bulk.nothingChanged);
          return true;
        }
        const before = new Map(tasks.map((x) => [x.id, recordedProgress(x)]));
        const stands = standing(tasks.map((x) => x.id));
        const done = await sent(
          async () => client.plan.setProgressMany.mutate({ projectId, tasks: (await asTheyAre(tasks)).map((x) => ({ ...x, status })) }),
          (result) =>
            manyStep(
              result.versions,
              async (now) => stands((await client.plan.setProgressMany.mutate({ projectId, tasks: now.map((v) => ({ ...v, ...before.get(v.taskId)! })) })).versions),
              async (now) => stands((await client.plan.setProgressMany.mutate({ projectId, tasks: now.map((v) => ({ ...v, status })) })).versions),
            ),
        );
        if (!done) return false;
        if (tasks.some((x) => meets(x, { status }))) vibrate('met');
        say(pluralise(t.locale, t.m.plan.bulk.statusSet, tasks.length, { status: t.m.plan.bulk.statuses[status] }), done.id);
        return true;
      },

      linkInSequence: async (selected) => {
        const snap = latest();
        const wanted = sequenceLinks(snap?.tasks ?? [], selected, snap?.links ?? []);
        if (wanted.length === 0) {
          toast.success(t.m.plan.bulk.nothingChanged);
          return true;
        }
        const add = async () => (await client.plan.addLinks.mutate({ projectId, links: wanted.map((w) => ({ ...w, type: 'FS' as const, lag: 0, lagUnit: 'd' as const })) })).links;
        const done = await sent(
          add,
          (result) =>
            manyStep(
              result,
              async (links) => {
                await client.plan.removeLinks.mutate({ projectId, links: links.map((l) => ({ linkId: l.id, version: l.version })) });
                return links;
              },
              add,
            ),
        );
        if (!done) return false;
        say(pluralise(t.locale, t.m.plan.bulk.linked, wanted.length), done.id);
        return true;
      },

      undo,
      redo,
    };
  }, [attempt, client, instant, keep, own, people, predecessors, projectId, readAgain, redo, refresh, latest, shownAt, t, toast, undo, undoOf]);

  return <Ctx.Provider value={actions}>{children}</Ctx.Provider>;
}

export { useCanUndo } from '../state/history';

export function usePlanActions(): PlanActions {
  const actions = useContext(Ctx);
  if (!actions) throw new Error('usePlanActions needs PlanActionsProvider');
  return actions;
}
