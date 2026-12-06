/**
 * Every change to the plan goes through here: it is saved, the plan is fetched again, a refusal
 * reads as a plain sentence, and most changes can be undone (Ctrl+Z or the toast's Undo).
 */
import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { interpolate, pluralise } from '@almodeer/i18n';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { useToast } from '../ui';
import type { PlanLink, PlanSnapshot, PlanTask } from './data';

type ConstraintType = PlanTask['constraint']['type'];
type LinkType = PlanLink['type'];
type LagUnit = PlanLink['lagUnit'];
type Status = PlanTask['status'];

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

interface UndoEntry {
  run: () => Promise<unknown>;
}

export interface PlanActions {
  updateTask: (task: PlanTask, patch: TaskPatch) => Promise<boolean>;
  addTask: (input: { name: string; afterTaskId?: string | null; parentId?: string | null; milestone?: boolean }) => Promise<string | null>;
  deleteTask: (task: PlanTask) => Promise<boolean>;
  indent: (task: PlanTask) => Promise<boolean>;
  outdent: (task: PlanTask) => Promise<boolean>;
  move: (task: PlanTask, direction: 'up' | 'down') => Promise<boolean>;
  addLink: (input: { predecessorId: string; successorId: string; type?: LinkType; lag?: number; lagUnit?: LagUnit }) => Promise<boolean>;
  updateLink: (link: PlanLink, change: { type: LinkType; lag: number; lagUnit: LagUnit }) => Promise<boolean>;
  removeLink: (link: PlanLink) => Promise<boolean>;
  setPredecessors: (task: PlanTask, text: string) => Promise<{ ok: true } | { ok: false; message: string }>;
  assign: (task: PlanTask, assignees: { personId: string; allocation: number }[]) => Promise<boolean>;
  setProgress: (task: PlanTask, change: { status?: Status; percent?: number }) => Promise<boolean>;
  saveBaseline: () => Promise<boolean>;
  setCalendar: (workingWeekdays: number[], holidays: string[]) => Promise<boolean>;
  undo: () => Promise<void>;
}

const Ctx = createContext<PlanActions | null>(null);

const KNOWN = new Set([
  'changedElsewhere', 'wouldLoop', 'summaryLink', 'summaryRollsUp', 'cannotIndent', 'cannotOutdent',
  'cannotMoveUp', 'cannotMoveDown', 'duplicate', 'notAllowed',
]);

export function PlanActionsProvider({ children }: { children: ReactNode }) {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const undoStack = useRef<UndoEntry[]>([]);

  const latest = useCallback(
    () => qc.getQueryData<PlanSnapshot>(trpc.plan.get.queryKey({ projectId })),
    [qc, trpc, projectId],
  );
  const taskNow = useCallback((id: string) => latest()?.tasks.find((x) => x.id === id), [latest]);
  const linkNow = useCallback((id: string) => latest()?.links.find((x) => x.id === id), [latest]);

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

  const pushUndo = useCallback((run: () => Promise<unknown>) => {
    undoStack.current = [...undoStack.current.slice(-29), { run }];
  }, []);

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
    /** What to send to put a task's scheduling fields back as they are now. */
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

    const updateTask: PlanActions['updateTask'] = async (task, patch) => {
      const back = restoreOf(task, patch);
      const ok = await attempt(() => client.plan.updateTask.mutate({ taskId: task.id, version: task.version, ...patch }));
      if (ok) {
        pushUndo(async () => {
          const now = taskNow(task.id);
          if (now) await client.plan.updateTask.mutate({ taskId: task.id, version: now.version, ...back });
        });
      }
      return ok !== null;
    };

    return {
      updateTask,

      addTask: async (input) => {
        const result = await attempt(() => client.plan.addTask.mutate({ projectId, ...input }));
        if (!result) return null;
        if (result.removedLinks > 0) toast.success(pluralise(t.locale, t.m.plan.removedLinks, result.removedLinks));
        pushUndo(async () => {
          const now = taskNow(result.id);
          if (now) await client.plan.deleteTask.mutate({ taskId: now.id, version: now.version });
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
          pushUndo(async () => {
            const now = taskNow(task.id);
            if (now) await client.plan.outdent.mutate({ taskId: now.id, version: now.version });
          });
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
          pushUndo(async () => {
            const now = taskNow(task.id);
            if (now) await client.plan.indent.mutate({ taskId: now.id, version: now.version });
          });
        return true;
      },

      move: async (task, direction) => {
        const ok = await attempt(() => client.plan.move.mutate({ taskId: task.id, version: task.version, direction }));
        if (ok)
          pushUndo(async () => {
            const now = taskNow(task.id);
            if (now) await client.plan.move.mutate({ taskId: now.id, version: now.version, direction: direction === 'up' ? 'down' : 'up' });
          });
        return ok !== null;
      },

      addLink: async (input) => {
        const result = await attempt(() => client.plan.addLink.mutate({ type: 'FS', lag: 0, lagUnit: 'd', ...input }));
        if (!result) return false;
        const snap = latest();
        const name = (id: string) => snap?.tasks.find((x) => x.id === id)?.name ?? '';
        toast.success(interpolate(t.m.plan.linked, { before: name(input.predecessorId), after: name(input.successorId) }));
        pushUndo(() => client.plan.removeLink.mutate({ linkId: result.id }));
        return true;
      },

      updateLink: async (link, change) => {
        const ok = await attempt(() => client.plan.updateLink.mutate({ linkId: link.id, version: link.version, ...change }));
        if (ok)
          pushUndo(async () => {
            const now = linkNow(link.id);
            if (now) await client.plan.updateLink.mutate({ linkId: link.id, version: now.version, type: link.type, lag: link.lag, lagUnit: link.lagUnit });
          });
        return ok !== null;
      },

      removeLink: async (link) => {
        const ok = await attempt(() => client.plan.removeLink.mutate({ linkId: link.id }));
        if (ok) {
          toast.success(t.m.plan.linkRemoved);
          pushUndo(() =>
            client.plan.addLink.mutate({ predecessorId: link.predecessorId, successorId: link.successorId, type: link.type, lag: link.lag, lagUnit: link.lagUnit }),
          );
        }
        return ok !== null;
      },

      setPredecessors: async (task, text) => {
        const before = task.predecessors;
        const result = await attempt(() => client.plan.setPredecessors.mutate({ taskId: task.id, text }));
        if (!result) return { ok: false, message: t.m.plan.errors.generic };
        if (!result.ok) return { ok: false, message: interpolate(t.m.plan.predecessorErrors[result.error], { at: result.at }) };
        pushUndo(() => client.plan.setPredecessors.mutate({ taskId: task.id, text: before }));
        return { ok: true };
      },

      assign: async (task, assignees) => {
        const before = task.assignees;
        const ok = await attempt(() => client.plan.assign.mutate({ taskId: task.id, assignees }));
        if (ok) pushUndo(() => client.plan.assign.mutate({ taskId: task.id, assignees: before }));
        return ok !== null;
      },

      setProgress: async (task, change) => {
        const before = { status: task.status, percent: task.percentComplete };
        const ok = await attempt(() => client.tasks.updateProgress.mutate({ taskId: task.id, version: task.version, ...change }));
        if (ok)
          pushUndo(async () => {
            const now = taskNow(task.id);
            if (now) await client.tasks.updateProgress.mutate({ taskId: task.id, version: now.version, ...before });
          });
        return ok !== null;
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

      undo: async () => {
        const entry = undoStack.current.pop();
        if (!entry) {
          toast.success(t.m.plan.nothingToUndo);
          return;
        }
        const ok = await attempt(entry.run);
        if (ok !== null) toast.success(t.m.plan.undone);
      },
    };
  }, [attempt, client, projectId, pushUndo, taskNow, linkNow, latest, t, toast]);

  return <Ctx.Provider value={actions}>{children}</Ctx.Provider>;
}

export function usePlanActions(): PlanActions {
  const actions = useContext(Ctx);
  if (!actions) throw new Error('usePlanActions needs PlanActionsProvider');
  return actions;
}
