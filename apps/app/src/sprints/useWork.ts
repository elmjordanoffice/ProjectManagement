/** What the board, the burndown and the stand-up share, for a sprint and for work in flow: the words, the items, and what may be done with one. */
import { useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { moveAsks, openingColumn, type Confidence } from '@almodeer/domain';
import type { StoneState } from '@almodeer/charts';
import { sprintPageWords, type CountUnitWord, type SprintPageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useCommitments } from '../commitments/data';
import type { Side } from '../drawings/marks';
import type { FlowChartsPage } from '../flow/data';
import { useLook } from '../kit/look';
import { flowColumn, sprintColumn } from '../lib/instant/kinds/column';
import { httpStatus } from '../lib/trpc';
import { useManagesProject } from '../money/data';
import { useSaid } from '../plan/said';
import { useShut } from '../state/goOn';
import { useInstant } from '../state/history';
import { useSession } from '../state/session';
import { STONE_OF } from '../task/Voices';
import { sideOf } from '../task/view';
import { sprintsErrorText, useRefreshSprints } from './data';

export type Board = Pick<AppRouterOutputs['sprints']['board'], 'today' | 'columns' | 'definitionOfDone' | 'acceptance'> & { can: { moveAny: boolean; columns: boolean } };
export type Column = Board['columns'][number];
export type BoardItem = Column['items'][number];
export type Item = Omit<BoardItem, 'movable'>;

export const waitsForAnswer = (item: { status: Item['status']; answer: { outcome: 'accepted' | 'returned' } | null }): boolean => item.status === 'done' && item.answer?.outcome !== 'accepted';

/** The words of the page, for the project's own day. */
export function useSprintWords(today: string): SprintPageWords {
  const { locale } = useLook();
  return useMemo(() => sprintPageWords(locale, today), [locale, today]);
}

/** Whose side somebody on an item stands on, and what they last said of it: the server decides who reads that. */
export function useVoices(today: string) {
  const { locale } = useLook();
  const { data } = useCommitments();
  return useMemo(() => {
    const w = sprintPageWords(locale, today);
    const people = new Map((data?.people ?? []).map((p) => [p.name, sideOf(p, data!.myPersonId)] as const));
    const said = new Map(
      (data?.commitments ?? []).flatMap((c) => {
        const order: readonly Confidence[] = ['will_miss', 'at_risk', 'likely', 'sure'];
        const fresh = c.owners.filter((o) => !o.stale && o.confidence);
        const level = order.find((l) => fresh.some((o) => o.confidence === l));
        if (!level) return [];
        const whose = data!.people.find((p) => p.id === fresh.find((o) => o.confidence === level)!.personId)?.name;
        const words = w.board.said[level];
        return [[c.taskId, { state: STONE_OF[level], words: whose ? w.first(w.fill(w.board.word, { said: words }), whose) : words }] as const];
      }),
    );
    const owners = new Map((data?.commitments ?? []).flatMap((c) => c.owners.map((o) => [`${c.taskId} ${o.personId}`, o] as const)));
    return {
      side: (name: string): Side => people.get(name) ?? 'us',
      said: (id: string): { state: StoneState; words: string } | null => said.get(id) ?? null,
      nameOf: (personId: string): string | null => data?.people.find((p) => p.id === personId)?.name ?? null,
      /** One person's own last word on one item. */
      of: (id: string, personId: string) => owners.get(`${id} ${personId}`) ?? null,
    };
  }, [data, locale, today]);
}

/** What is said once it is done; with `back`, the way back is offered beside it, from what was kept. */
type Said<T> = string | { words: string; back: (kept: T) => Promise<unknown> };

/** A change that waits for the server. It is said once it is there, and a refusal says why in the panel that asked for it. */
export function useSave(says: typeof sprintsErrorText = sprintsErrorText) {
  const refresh = useRefreshSprints();
  const say = useSaid();
  const { m } = useLook();
  const save = useMutation({
    mutationFn: async ({ run, older }: { run: () => Promise<unknown>; done?: string | undefined; back?: ((kept: unknown) => Promise<unknown>) | undefined; then?: (() => void) | undefined; older?: (() => void) | undefined }) => {
      let kept: unknown;
      try {
        kept = await run();
      } catch (error) {
        // Somebody else changed it first: the page shows theirs before it says so.
        if (httpStatus(error) === 409) {
          await refresh();
          older?.();
        }
        throw error;
      }
      await refresh();
      return kept;
    },
    meta: { saysWhy: true },
    onSuccess: (kept, { done, back, then }) => {
      then?.();
      if (!done) return;
      // The notice outlives what was pressed, so its way back does its own asking, reading again and saying how it went.
      const undo = async () => {
        try {
          await back!(kept);
        } catch (error) {
          return say.error(says({ m }, error));
        }
        await refresh();
        say.success(m.plan.undone);
      };
      say.success(done, back && { label: m.plan.undo, run: () => void undo() });
    },
  });
  return {
    /** `older` is called where somebody else's change came first and has been read. */
    run: <T,>(run: () => Promise<T>, done?: Said<T>, then?: () => void, older?: () => void) =>
      save.mutate({ run, then, older, ...(typeof done === 'object' ? { done: done.words, back: done.back as (kept: unknown) => Promise<unknown> } : { done }) }),
    busy: save.isPending,
    error: save.error,
    /** Why it was refused, in a person's words. */
    why: save.error ? says({ m }, save.error) : undefined,
    reset: save.reset,
  };
}

export type Save = ReturnType<typeof useSave>;

export type Open =
  | { kind: 'full'; item: BoardItem; to: Column }
  | { kind: 'give'; item: BoardItem }
  | { kind: 'answers' | 'owner' | 'means' | 'columns' | 'close' | 'cancel' | 'past' | 'retrospectives' }
  | { kind: 'add'; bug: boolean }
  | null;

export function useWork(board: Board, { flow, unit, ages }: { flow: boolean; unit: CountUnitWord; /** How long what is in progress has been, where the work is in flow. */ ages?: FlowChartsPage['age'] | undefined }) {
  const { m, layout } = useLook();
  const { project, projectRole } = useSession();
  const router = useRouter();
  const params = useLocalSearchParams<{ item?: string }>();
  const w = useSprintWords(board.today);
  const voices = useVoices(board.today);
  const instant = useInstant();
  const say = useSaid();
  const gives = useManagesProject();
  const [open, setOpen] = useState<Open>(null);
  const close = useShut(open, setOpen);
  const { columns } = board;
  const items = useMemo(() => columns.flatMap((c) => c.items), [columns]);
  const first = useMemo(() => {
    const at = openingColumn(columns.map((c) => ({ id: c.id, name: '', category: c.category, limit: c.limit })), new Map(columns.map((c) => [c.id, c.count])));
    return columns.find((c) => c.id === at?.id && c.count) ?? columns.find((c) => c.count) ?? columns[0];
  }, [columns]);
  const [picked, pick] = useState<string | null>(null);
  const shown = columns.find((c) => c.id === picked && c.count) ?? first;

  const put = (item: BoardItem, to: Column) => {
    const input = { projectId: project!.id, taskId: item.id, columnId: to.id };
    const { undo } = flow ? instant(flowColumn, input, item.version) : instant(sprintColumn, input, item.version);
    say.success(w.named(w.fill(w.board.moved, { column: w.column(to) }), item.name), { label: w.schedule.undo, run: undo });
  };
  /** Moves an item, at once; into a column that holds its limit already it asks first, and is never refused. */
  const move = (item: BoardItem, to: Column) => {
    if (to.id === item.columnId || !item.movable) return;
    if (moveAsks(to, to.count)) setOpen({ kind: 'full', item, to });
    else put(item, to);
  };
  return {
    w,
    m,
    board,
    flow,
    unit,
    phone: layout === 'phone',
    today: board.today,
    projectId: project?.id ?? '',
    columns,
    items,
    shown,
    pick,
    voices,
    ages,
    /** Whether the reader may give an item to someone. */
    gives,
    /** Whether the reader may name the product owner. */
    names: projectRole === 'manager',
    say,
    move,
    put,
    open,
    setOpen,
    close,
    itemOpen: params.item ?? null,
    openItem: (id: string | null) => router.setParams({ item: id ?? undefined }),
    waiting: items.filter(waitsForAnswer),
  };
}

export type Work = ReturnType<typeof useWork>;
