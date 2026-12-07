/**
 * Every change to the plan goes through here: it is saved, the plan is fetched again, a refusal
 * reads as a plain sentence, and most changes can be undone (Ctrl+Z, the toolbar, or the toast of
 * that change). Deleting a task, saving a baseline and changing the working days cannot be undone,
 * nor can indenting or outdenting that removed links or took tasks below along. An undo reverts a
 * change only while the task or link is still as that change left it (see undo.ts).
 *
 * A change to a task is saved against the version the person saw, so the server refuses it when
 * someone else changed the task since. The person's own earlier changes are not someone else's:
 * changes to one task go one at a time, and each is saved past the ones made here (see versions.ts).
 * Replacing a task's people or the links into it works the same way, against the list the person
 * saw rather than a version.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { interpolate, pluralise } from '@almodeer/i18n';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { useToast } from '../ui';
import type { PlanLink, PlanSnapshot, PlanTask } from './data';
import { readPredecessors } from './format';
import { UndoHistory, type Ref, type UndoStep } from './undo';
import { OwnChanges, OwnLists } from './versions';

type ConstraintType = PlanTask['constraint']['type'];
type LinkType = PlanLink['type'];
type LagUnit = PlanLink['lagUnit'];
type Status = PlanTask['status'];
type IncomingLink = Pick<PlanLink, 'predecessorId' | 'type' | 'lag' | 'lagUnit'>;
type Assignee = PlanTask['assignees'][number];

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
  addTask: (input: { name: string; afterTaskId?: string | null; parentId?: string | null; milestone?: boolean }) => Promise<string | null>;
  deleteTask: (task: PlanTask) => Promise<boolean>;
  indent: (task: PlanTask) => Promise<boolean>;
  outdent: (task: PlanTask) => Promise<boolean>;
  move: (task: PlanTask, direction: 'up' | 'down') => Promise<boolean>;
  addLink: (input: { predecessorId: string; successorId: string; type?: LinkType; lag?: number; lagUnit?: LagUnit }) => Promise<boolean>;
  updateLink: (link: PlanLink, change: { type: LinkType; lag: number; lagUnit: LagUnit }) => Promise<boolean>;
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
  setProgress: (task: PlanTask, change: { status?: Status; percent?: number }) => Promise<Saved | null>;
  saveBaseline: () => Promise<boolean>;
  setCalendar: (workingWeekdays: number[], holidays: string[]) => Promise<boolean>;
  /** Undoes the newest change, or the change with this id. */
  undo: (id?: number) => Promise<void>;
}

const Ctx = createContext<PlanActions | null>(null);

const KNOWN = new Set([
  'changedElsewhere', 'wouldLoop', 'summaryLink', 'summaryRollsUp', 'cannotIndent', 'cannotOutdent',
  'cannotMoveUp', 'cannotMoveDown', 'duplicate', 'notAllowed',
]);

/** An undo the server refused, or that found the plan no longer as the change left it. */
const REFUSED = new Set(['changedElsewhere', 'notFound', 'duplicate', 'wouldLoop', 'summaryLink', 'summaryRollsUp', 'noLongerValid', 'invalid']);

class UndoRefused extends Error {}

/** The links into a task, as setPredecessors takes them. */
export function incomingLinks(links: readonly PlanLink[], taskId: string): IncomingLink[] {
  return links.filter((l) => l.successorId === taskId).map(({ predecessorId, type, lag, lagUnit }) => ({ predecessorId, type, lag, lagUnit }));
}

export function PlanActionsProvider({ children }: { children: ReactNode }) {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const { org, project } = useSession();
  const projectId = project?.id ?? '';
  // One history per project in one organisation: switching either starts a new one.
  const scope = `${org.id}:${projectId}`;
  const [history] = useState(() => new UndoHistory());
  const [own] = useState(() => new OwnChanges());
  const [people] = useState(() => new OwnLists<Assignee>((a) => `${a.personId}|${a.allocation}`));
  const [predecessors] = useState(() => new OwnLists<IncomingLink>((l) => `${l.predecessorId}|${l.type}|${l.lag}|${l.lagUnit}`));
  history.enter(scope);

  const latest = useCallback(
    () => qc.getQueryData<PlanSnapshot>(trpc.plan.get.queryKey({ projectId })),
    [qc, trpc, projectId],
  );
  // When the plan on screen was fetched.
  const shownAt = useCallback(() => qc.getQueryState(trpc.plan.get.queryKey({ projectId }))?.dataUpdatedAt ?? 0, [qc, trpc, projectId]);

  const refresh = useCallback(async () => {
    // Commitments, people prompts and briefs are composed from the plan, so they change with it.
    await Promise.all([
      qc.invalidateQueries(trpc.plan.pathFilter()),
      qc.invalidateQueries(trpc.tasks.pathFilter()),
      qc.invalidateQueries(trpc.commitments.pathFilter()),
      qc.invalidateQueries(trpc.people.pathFilter()),
      qc.invalidateQueries(trpc.briefs.pathFilter()),
    ]);
  }, [qc, trpc]);

  /**
   * Runs a change, then fetches the plan again; on refusal says why in words and shows the latest
   * plan. A change keeps its undo step inside `fn`, as soon as the server has answered, so Undo
   * works at once rather than only after the plan has been fetched again.
   */
  const attempt = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T | null> => {
      try {
        const result = await fn();
        await refresh();
        return result;
      } catch (error) {
        const code = errorCode(error);
        const errors = t.m.plan.errors;
        toast.error(code && KNOWN.has(code) ? errors[code as keyof typeof errors] : errors.generic);
        await refresh();
        return null;
      }
    },
    [refresh, t, toast],
  );

  const actions = useMemo<PlanActions>(() => {
    const keep = (step: UndoStep): number | null => history.push(scope, step);

    const undo: PlanActions['undo'] = async (id) => {
      const step = history.take(scope, id);
      if (!step) {
        toast.success(t.m.plan.nothingToUndo);
        return;
      }
      try {
        const now = await step.revert(step.after);
        history.settle(step.before, now);
        toast.success(t.m.plan.undone);
      } catch (error) {
        const code = errorCode(error);
        if (error instanceof UndoRefused || (code && REFUSED.has(code))) toast.error(t.m.plan.cannotUndo);
        else toast.error(t.m.plan.errors.generic);
      }
      await refresh();
    };

    // A change that finished after the person moved to another project kept no step.
    const saved = (id: number | null): Saved => ({ undo: () => void (id === null ? toast.success(t.m.plan.nothingToUndo) : undo(id)) });

    /** What to send to put a task's fields back as they are now. */
    const restoreOf = (task: PlanTask, patch: TaskPatch): TaskPatch => {
      const back: TaskPatch = {};
      if (patch.name !== undefined) back.name = task.name;
      if (patch.duration !== undefined) back.duration = task.duration;
      if (patch.deadline !== undefined) back.deadline = task.deadline;
      if (patch.notes !== undefined) back.notes = task.notes;
      if (patch.owedToPartyId !== undefined) back.owedToPartyId = task.owedToPartyId;
      if (patch.mode !== undefined) back.mode = task.mode;
      if (patch.start !== undefined || patch.constraint !== undefined || patch.mode !== undefined) {
        if (task.mode === 'manual') back.start = task.manualStart ?? task.start;
        back.constraint = task.constraint;
      }
      return back;
    };

    /** A step for a change that moved one task from `before` to `after`, reverted by `back` at a version. */
    const taskStep = (before: Ref, after: Ref, back: (version: number) => Promise<{ version: number }>): UndoStep => ({
      before,
      after,
      revert: async (expected) => {
        const { version } = await back(expected!.version);
        own.record(before.id, version);
        return { id: before.id, version };
      },
    });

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

    return {
      updateTask: async (task, patch) => {
        const done = await change(
          task,
          (version) => client.plan.updateTask.mutate({ taskId: task.id, version, ...patch }),
          ({ from, was, result }) => {
            const back = restoreOf(was, patch);
            return taskStep({ id: task.id, version: from }, { id: task.id, version: result.version }, (version) =>
              client.plan.updateTask.mutate({ taskId: task.id, version, ...back }),
            );
          },
        );
        return done ? saved(done.id) : null;
      },

      addTask: async (input) => {
        const result = await attempt(async () => {
          const added = await client.plan.addTask.mutate({ projectId, ...input });
          keep({
            before: null,
            after: { id: added.id, version: added.version },
            revert: async (expected) => {
              await client.plan.deleteTask.mutate({ taskId: added.id, version: expected!.version });
              return null;
            },
          });
          return added;
        });
        if (!result) return null;
        if (result.removedLinks > 0) toast.success(pluralise(t.locale, t.m.plan.removedLinks, result.removedLinks));
        return result.id;
      },

      deleteTask: async (task) => {
        const ok = await attempt(() => client.plan.deleteTask.mutate({ taskId: task.id, version: task.version }));
        if (ok) toast.success(interpolate(t.m.plan.deleted, { name: task.name }));
        return ok !== null;
      },

      indent: async (task) => {
        const done = await change(
          task,
          (version) => client.plan.indent.mutate({ taskId: task.id, version }),
          // Indenting makes it the last task under the one above, so outdenting puts it back exactly,
          // unless links had to go.
          ({ from, result }) =>
            result.removedLinks > 0
              ? null
              : taskStep({ id: task.id, version: from }, { id: task.id, version: result.version }, (version) =>
                  client.plan.outdent.mutate({ taskId: task.id, version }),
                ),
        );
        if (!done) return false;
        if (done.result.removedLinks > 0) toast.success(pluralise(t.locale, t.m.plan.removedLinks, done.result.removedLinks));
        return true;
      },

      outdent: async (task) => {
        const before = latest();
        const takesAlong = before?.tasks.some((x) => x.parentId === task.parentId && x.row > task.row) ?? false;
        const done = await change(
          task,
          (version) => client.plan.outdent.mutate({ taskId: task.id, version }),
          // Undo is exact only when no tasks below came along with it and no links had to go.
          ({ from, result }) =>
            result.removedLinks > 0 || takesAlong
              ? null
              : taskStep({ id: task.id, version: from }, { id: task.id, version: result.version }, (version) =>
                  client.plan.indent.mutate({ taskId: task.id, version }),
                ),
        );
        if (!done) return false;
        if (done.result.removedLinks > 0) toast.success(pluralise(t.locale, t.m.plan.removedLinks, done.result.removedLinks));
        return true;
      },

      move: async (task, direction) => {
        const done = await change(
          task,
          (version) => client.plan.move.mutate({ taskId: task.id, version, direction }),
          ({ from, result }) =>
            taskStep({ id: task.id, version: from }, { id: task.id, version: result.version }, (version) =>
              client.plan.move.mutate({ taskId: task.id, version, direction: direction === 'up' ? 'down' : 'up' }),
            ),
        );
        return done !== null;
      },

      addLink: async (input) => {
        const result = await attempt(async () => {
          const added = await client.plan.addLink.mutate({ type: 'FS', lag: 0, lagUnit: 'd', ...input });
          keep({
            before: null,
            after: { id: added.id, version: added.version },
            revert: async (expected) => {
              await client.plan.removeLink.mutate({ linkId: expected!.id, version: expected!.version });
              return null;
            },
          });
          return added;
        });
        if (!result) return false;
        const snap = latest();
        const name = (id: string) => snap?.tasks.find((x) => x.id === id)?.name ?? '';
        toast.success(interpolate(t.m.plan.linked, { before: name(input.predecessorId), after: name(input.successorId) }));
        return true;
      },

      updateLink: async (link, change) => {
        const result = await attempt(async () => {
          const updated = await client.plan.updateLink.mutate({ linkId: link.id, version: link.version, ...change });
          keep({
            before: { id: link.id, version: link.version },
            after: { id: link.id, version: updated.version },
            revert: async (expected) => {
              const back = await client.plan.updateLink.mutate({ linkId: expected!.id, version: expected!.version, type: link.type, lag: link.lag, lagUnit: link.lagUnit });
              return { id: expected!.id, version: back.version };
            },
          });
          return updated;
        });
        return result !== null;
      },

      removeLink: async (link) => {
        const ok = await attempt(async () => {
          const removed = await client.plan.removeLink.mutate({ linkId: link.id, version: link.version });
          keep({
            before: { id: link.id, version: link.version },
            after: null,
            // The link comes back with a new id; steps that expected the old one are pointed at it.
            revert: async () =>
              client.plan.addLink.mutate({ predecessorId: link.predecessorId, successorId: link.successorId, type: link.type, lag: link.lag, lagUnit: link.lagUnit }),
          });
          return removed;
        });
        if (!ok) return false;
        toast.success(t.m.plan.linkRemoved);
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
              keep({
                before: null,
                after: null,
                revert: async () => {
                  const back = await client.plan.setPredecessors.mutate({ taskId: task.id, links: [...expected], expected: links });
                  if (!back.ok) throw new UndoRefused();
                  predecessors.record(task.id, links, expected);
                  return null;
                },
              });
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
            keep({
              before: null,
              after: null,
              revert: async () => {
                await client.plan.assign.mutate({ taskId: task.id, assignees: [...before], expected: after });
                people.record(task.id, after, before);
                return null;
              },
            });
            return true;
          }),
        );
        return ok !== null;
      },

      setProgress: async (task, progress) => {
        const done = await change(
          task,
          (version) => client.tasks.updateProgress.mutate({ taskId: task.id, version, ...progress }),
          ({ from, was, result }) => {
            const before = { status: was.status, percent: was.percentComplete };
            return taskStep({ id: task.id, version: from }, { id: task.id, version: result.version }, (version) =>
              client.tasks.updateProgress.mutate({ taskId: task.id, version, ...before }),
            );
          },
        );
        return done ? saved(done.id) : null;
      },

      saveBaseline: async () => {
        const ok = await attempt(() => client.plan.saveBaseline.mutate({ projectId }));
        if (ok) toast.success(t.m.plan.baselineSaved);
        return ok !== null;
      },

      setCalendar: async (workingWeekdays, holidays) => {
        const snap = latest();
        if (!snap) return false;
        const ok = await attempt(() => client.plan.setCalendar.mutate({ projectId, version: snap.calendar.version, workingWeekdays, holidays }));
        if (ok) toast.success(t.m.plan.calendarSaved);
        return ok !== null;
      },

      undo,
    };
  }, [attempt, client, history, own, people, predecessors, projectId, refresh, scope, latest, shownAt, t, toast]);

  return <Ctx.Provider value={actions}>{children}</Ctx.Provider>;
}

export function usePlanActions(): PlanActions {
  const actions = useContext(Ctx);
  if (!actions) throw new Error('usePlanActions needs PlanActionsProvider');
  return actions;
}
