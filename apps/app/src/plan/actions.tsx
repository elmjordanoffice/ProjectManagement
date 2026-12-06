/**
 * Every change to the plan goes through here: it is saved, the plan is fetched again, a refusal
 * reads as a plain sentence, and most changes can be undone (Ctrl+Z, the toolbar, or the toast of
 * that change). Deleting a task, saving a baseline and changing the working days cannot be undone,
 * nor can indenting or outdenting that removed links or took tasks below along. An undo reverts a
 * change only while the task or link is still as that change left it (see undo.ts).
 */
import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { interpolate, pluralise } from '@almodeer/i18n';
import { parsePredecessors } from '@almodeer/schedule';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { useToast } from '../ui';
import type { PlanLink, PlanSnapshot, PlanTask } from './data';
import { UndoHistory, type Ref, type UndoStep } from './undo';

type ConstraintType = PlanTask['constraint']['type'];
type LinkType = PlanLink['type'];
type LagUnit = PlanLink['lagUnit'];
type Status = PlanTask['status'];
type IncomingLink = Pick<PlanLink, 'predecessorId' | 'type' | 'lag' | 'lagUnit'>;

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
  /** Saves against `task.version`: pass the version the edit started from, so a change made meanwhile is not overwritten. */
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
   * Sets a task's predecessors from MS Project notation. Row numbers are read against the plan on
   * screen; `seen` is the links into the task when the edit started.
   */
  setPredecessors: (task: PlanTask, text: string, seen: IncomingLink[]) => Promise<{ ok: true } | { ok: false; message: string }>;
  /** Sets who works on the task, replacing `task.assignees` as the person saw them. */
  assign: (task: PlanTask, assignees: { personId: string; allocation: number }[]) => Promise<boolean>;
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
  const history = useRef(new UndoHistory()).current;
  history.enter(scope);

  const latest = useCallback(
    () => qc.getQueryData<PlanSnapshot>(trpc.plan.get.queryKey({ projectId })),
    [qc, trpc, projectId],
  );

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

  /** Runs a change; on refusal says why in words and shows the latest plan. */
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
      revert: async (expected) => ({ id: before.id, version: (await back(expected!.version)).version }),
    });

    return {
      updateTask: async (task, patch) => {
        const back = restoreOf(task, patch);
        const result = await attempt(() => client.plan.updateTask.mutate({ taskId: task.id, version: task.version, ...patch }));
        if (!result) return null;
        return saved(
          keep(
            taskStep({ id: task.id, version: task.version }, { id: task.id, version: result.version }, (version) =>
              client.plan.updateTask.mutate({ taskId: task.id, version, ...back }),
            ),
          ),
        );
      },

      addTask: async (input) => {
        const result = await attempt(() => client.plan.addTask.mutate({ projectId, ...input }));
        if (!result) return null;
        if (result.removedLinks > 0) toast.success(pluralise(t.locale, t.m.plan.removedLinks, result.removedLinks));
        keep({
          before: null,
          after: { id: result.id, version: result.version },
          revert: async (expected) => {
            await client.plan.deleteTask.mutate({ taskId: result.id, version: expected!.version });
            return null;
          },
        });
        return result.id;
      },

      deleteTask: async (task) => {
        const ok = await attempt(() => client.plan.deleteTask.mutate({ taskId: task.id, version: task.version }));
        if (ok) toast.success(interpolate(t.m.plan.deleted, { name: task.name }));
        return ok !== null;
      },

      indent: async (task) => {
        const result = await attempt(() => client.plan.indent.mutate({ taskId: task.id, version: task.version }));
        if (!result) return false;
        if (result.removedLinks > 0) toast.success(pluralise(t.locale, t.m.plan.removedLinks, result.removedLinks));
        // Indenting makes it the last task under the one above, so outdenting puts it back exactly.
        else
          keep(
            taskStep({ id: task.id, version: task.version }, { id: task.id, version: result.version }, (version) =>
              client.plan.outdent.mutate({ taskId: task.id, version }),
            ),
          );
        return true;
      },

      outdent: async (task) => {
        const before = latest();
        const takesAlong = before?.tasks.some((x) => x.parentId === task.parentId && x.row > task.row) ?? false;
        const result = await attempt(() => client.plan.outdent.mutate({ taskId: task.id, version: task.version }));
        if (!result) return false;
        if (result.removedLinks > 0) toast.success(pluralise(t.locale, t.m.plan.removedLinks, result.removedLinks));
        // Undo is exact only when no tasks below came along with it.
        else if (!takesAlong)
          keep(
            taskStep({ id: task.id, version: task.version }, { id: task.id, version: result.version }, (version) =>
              client.plan.indent.mutate({ taskId: task.id, version }),
            ),
          );
        return true;
      },

      move: async (task, direction) => {
        const result = await attempt(() => client.plan.move.mutate({ taskId: task.id, version: task.version, direction }));
        if (!result) return false;
        keep(
          taskStep({ id: task.id, version: task.version }, { id: task.id, version: result.version }, (version) =>
            client.plan.move.mutate({ taskId: task.id, version, direction: direction === 'up' ? 'down' : 'up' }),
          ),
        );
        return true;
      },

      addLink: async (input) => {
        const result = await attempt(() => client.plan.addLink.mutate({ type: 'FS', lag: 0, lagUnit: 'd', ...input }));
        if (!result) return false;
        const snap = latest();
        const name = (id: string) => snap?.tasks.find((x) => x.id === id)?.name ?? '';
        toast.success(interpolate(t.m.plan.linked, { before: name(input.predecessorId), after: name(input.successorId) }));
        keep({
          before: null,
          after: { id: result.id, version: result.version },
          revert: async (expected) => {
            await client.plan.removeLink.mutate({ linkId: expected!.id, version: expected!.version });
            return null;
          },
        });
        return true;
      },

      updateLink: async (link, change) => {
        const result = await attempt(() => client.plan.updateLink.mutate({ linkId: link.id, version: link.version, ...change }));
        if (!result) return false;
        keep({
          before: { id: link.id, version: link.version },
          after: { id: link.id, version: result.version },
          revert: async (expected) => {
            const back = await client.plan.updateLink.mutate({ linkId: expected!.id, version: expected!.version, type: link.type, lag: link.lag, lagUnit: link.lagUnit });
            return { id: expected!.id, version: back.version };
          },
        });
        return true;
      },

      removeLink: async (link) => {
        const ok = await attempt(() => client.plan.removeLink.mutate({ linkId: link.id, version: link.version }));
        if (!ok) return false;
        toast.success(t.m.plan.linkRemoved);
        keep({
          before: { id: link.id, version: link.version },
          after: null,
          // The link comes back with a new id; steps that expected the old one are pointed at it.
          revert: async () =>
            client.plan.addLink.mutate({ predecessorId: link.predecessorId, successorId: link.successorId, type: link.type, lag: link.lag, lagUnit: link.lagUnit }),
        });
        return true;
      },

      setPredecessors: async (task, text, seen) => {
        const snap = latest();
        const byRow = new Map((snap?.tasks ?? []).map((x) => [x.row, x.id]));
        const rowOf = new Map((snap?.tasks ?? []).map((x) => [x.id, x.row]));
        const parsed = parsePredecessors(text, (row) => byRow.get(row));
        const messages = t.m.plan.predecessorErrors;
        if (!parsed.ok) return { ok: false, message: interpolate(messages[parsed.error.code], { at: parsed.error.at }) };
        const links = parsed.links.map((l) => ({ predecessorId: l.predecessorId, type: l.type, lag: l.lag.value, lagUnit: l.lag.unit }));
        const result = await attempt(() => client.plan.setPredecessors.mutate({ taskId: task.id, links, expected: seen }));
        if (!result) return { ok: false, message: t.m.plan.errors.generic };
        if (!result.ok) {
          const at = result.predecessorId ? String(rowOf.get(result.predecessorId) ?? '') : text.trim();
          return { ok: false, message: interpolate(messages[result.error], { at }) };
        }
        keep({
          before: null,
          after: null,
          revert: async () => {
            const back = await client.plan.setPredecessors.mutate({ taskId: task.id, links: seen, expected: links });
            if (!back.ok) throw new UndoRefused();
            return null;
          },
        });
        return { ok: true };
      },

      assign: async (task, assignees) => {
        const before = task.assignees;
        const ok = await attempt(() => client.plan.assign.mutate({ taskId: task.id, assignees, expected: before }));
        if (!ok) return false;
        keep({
          before: null,
          after: null,
          revert: async () => {
            await client.plan.assign.mutate({ taskId: task.id, assignees: before, expected: assignees });
            return null;
          },
        });
        return true;
      },

      setProgress: async (task, change) => {
        const before = { status: task.status, percent: task.percentComplete };
        const result = await attempt(() => client.tasks.updateProgress.mutate({ taskId: task.id, version: task.version, ...change }));
        if (!result) return null;
        return saved(
          keep(
            taskStep({ id: task.id, version: task.version }, { id: task.id, version: result.version }, (version) =>
              client.tasks.updateProgress.mutate({ taskId: task.id, version, ...before }),
            ),
          ),
        );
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
  }, [attempt, client, history, projectId, refresh, scope, latest, t, toast]);

  return <Ctx.Provider value={actions}>{children}</Ctx.Provider>;
}

export function usePlanActions(): PlanActions {
  const actions = useContext(Ctx);
  if (!actions) throw new Error('usePlanActions needs PlanActionsProvider');
  return actions;
}
