/** The list by phase: how each phase stands, which of them open folded, and the order of the rows in them. Apart from React, so that it can be tested. */
import type { StoneState } from '@almodeer/charts';
import type { PlanTask } from '../plan/data';
import type { Row } from './board';

export interface PhaseGroup {
  /** The phase's own id, or none for the work outside every phase. */
  id: string;
  phase: PlanTask | null;
  /** The pieces that the filter leaves, in order. */
  rows: Row[];
  /** Everything in it, whatever is shown: how it stands is said of the whole of it. */
  all: Row[];
  /** A stone for each piece: the done first, then the late, those that should have started, and the rest. */
  stones: StoneState[];
  done: number;
  late: number;
  risk: number;
  /** Its days: those it really took where they are over. */
  days: readonly [string, string];
  /** The milestone it ends with. */
  closes: Row | null;
}

export type ListColumn = 'name' | 'state' | 'due' | 'person' | 'waits';

const STONES: StoneState[] = ['done', 'late', 'risk', 'open'];

const firstOf = (days: readonly string[]) => days.reduce((a, b) => (a < b ? a : b));
const lastOf = (days: readonly string[]) => days.reduce((a, b) => (a > b ? a : b));

/** The one it ends with: its last milestone, and the first of two on one day. */
function closing(all: readonly Row[]): Row | null {
  return all.filter(({ task }) => task.milestone).reduce<Row | null>((last, row) => (last && last.task.finish >= row.task.finish ? last : row), null);
}

export function groupsOf({ tasks, every, kept, phaseOf, stoneOf }: { tasks: readonly PlanTask[]; every: ReadonlyMap<string, Row>; kept: ReadonlySet<string>; phaseOf: (id: string) => string | null; stoneOf: (row: Row) => StoneState }): PhaseGroup[] {
  const under = new Map<string, Row[]>();
  for (const task of tasks) {
    if (task.summary) continue;
    const id = phaseOf(task.id) ?? 'none';
    under.set(id, [...(under.get(id) ?? []), every.get(task.id)!]);
  }
  const phases = tasks.filter((task) => task.summary && task.parentId === null);
  return [...phases, null].flatMap((phase): PhaseGroup[] => {
    const id = phase?.id ?? 'none';
    const all = under.get(id) ?? [];
    const rows = all.filter(({ task }) => kept.has(task.id));
    if (!rows.length) return [];
    const stones = all.map(stoneOf).sort((a, b) => STONES.indexOf(a) - STONES.indexOf(b));
    const how = (state: StoneState) => stones.filter((x) => x === state).length;
    const done = how('done');
    const over = done === all.length;
    return [
      {
        id,
        phase,
        rows,
        all,
        stones,
        done,
        late: how('late'),
        risk: how('risk'),
        days: [firstOf(all.map(({ task }) => (over && task.actualStartOn) || task.start)), lastOf(all.map(({ task }) => (over && (task.actualFinishOn ?? task.doneOn)) || task.finish))],
        closes: closing(all),
      },
    ];
  });
}

/** A phase opens folded once it is done, and while its work is still ahead: what is open is what somebody has to look at now. */
export function foldedAtFirst(groups: readonly PhaseGroup[], today: string): Set<string> {
  const now = groups.filter(({ all }) => all.some(({ task }) => task.status !== 'done' && !task.delivered && (task.status === 'in_progress' || task.late || task.start <= today)));
  const open = new Set((now.length ? now : groups.filter((group) => group.done < group.all.length).slice(0, 1)).map((group) => group.id));
  return new Set(groups.filter((group) => group.phase && !open.has(group.id)).map((group) => group.id));
}

const RANK: Record<StoneState, number> = { late: 0, risk: 1, forecast: 2, open: 2, none: 2, done: 3 };

/** What a row counts as under a heading, for `sorted`. Nothing there stands last. */
export const valueOf =
  (by: ListColumn, stoneOf: (row: Row) => StoneState) =>
  (row: Row): string | number | null => {
    const { task } = row;
    const due = task.due ?? task.finish;
    if (by === 'name') return task.name;
    if (by === 'due') return due;
    if (by === 'person') return row.owners[0] ?? null;
    if (by === 'waits') return (task.status !== 'done' && row.waits[0]) || null;
    return `${RANK[stoneOf(row)]}${due}`;
  };
