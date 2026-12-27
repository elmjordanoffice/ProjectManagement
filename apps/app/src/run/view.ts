/**
 * What Run's home shows, as plain data (docs/ui/pages/roles.md section 7), from the pieces Commitments reads: what is
 * past its date in the order of what it holds up, every commitment by its month, and what comes next. Which large thing
 * the page says is the first that is true, in the order `headlines.run` gives them.
 */
import type { StoneState } from '@almodeer/charts';
import { decisionCounts, inDecisionFilter, shouldHaveStarted, sponsorAsked, type Commitment, type LoggedDecision } from '@almodeer/domain';
import type { RunCounts } from '@almodeer/i18n';
import type { Day } from '../kit/hand';
import type { Piece, Pieces } from '../commitments/page/view';
import type { PlanTask } from '../plan/data';
import { rowState } from '../plan/todayState';

/** What was finished in the last seven days is this week's. */
const WEEK = 7;
const daysFrom = (from: Day, to: Day) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export interface PastTheirDates {
  /** Late by themselves, so a date for each would help. */
  first: readonly Piece[];
  /** Late because of earlier work, in the order it falls due, which is how one waits for the next. */
  behind: readonly Piece[];
}

/** By what each holds up, and by the plan's order where that is the same. Never by days: that would rank people. */
const byHold = (a: Piece, b: Piece) => b.downstream - a.downstream || a.row - b.row;
const byDue = (a: Piece, b: Piece) => a.due.localeCompare(b.due) || a.row - b.row;

export function pastTheirDates({ all }: Pick<Pieces, 'all'>): PastTheirDates {
  const late = all.filter((c) => c.state === 'late');
  return { first: late.filter((c) => c.group === 'own').sort(byHold), behind: late.filter((c) => c.group !== 'own').sort(byDue) };
}

/**
 * What is late in the order it is read, each with the late work it waits for: straight away, or through work between them
 * that isn't late itself.
 */
export function lateChain(pieces: Pick<Pieces, 'all' | 'byId'>): { piece: Piece; before: string[] }[] {
  const { first, behind } = pastTheirDates(pieces);
  return [...first, ...behind].map((piece) => {
    const seen = new Set<string>([piece.id]);
    const before: string[] = [];
    const look = (ids: readonly string[]) => {
      for (const id of ids) {
        const c = pieces.byId.get(id);
        if (!c || seen.has(id)) continue;
        seen.add(id);
        if (c.state === 'late') before.push(id);
        else if (c.state !== 'done') look(c.before);
      }
    };
    look(piece.before);
    return { piece, before };
  });
}

export type RunLead =
  | { kind: 'late'; n: number }
  | { kind: 'unheard'; n: number }
  | { kind: 'kept'; n: number; pieces: readonly Piece[] }
  | { kind: 'first'; piece: Piece }
  | { kind: 'none' }
  | { kind: 'clear' };

/** `unheard`: how many commitments due within a week nobody has said anything of; for the managers, who alone are told. */
export function leadOf({ all, today }: Pick<Pieces, 'all' | 'today'>, unheard: number): RunLead {
  if (all.length === 0) return { kind: 'none' };
  const late = all.filter((c) => c.state === 'late').length;
  if (late > 0) return { kind: 'late', n: late };
  if (unheard > 0) return { kind: 'unheard', n: unheard };
  const kept = all.filter((c) => c.doneOn && c.doneOn <= today && daysFrom(c.doneOn, today) < WEEK).sort((a, b) => b.doneOn!.localeCompare(a.doneOn!) || a.row - b.row);
  if (kept.length > 0) return { kind: 'kept', n: kept.length, pieces: kept };
  const dated = all.filter((c) => !c.owesNoDay).sort(byDue);
  if (dated[0] && dated[0].due > today && !dated.some((c) => c.doneOn || c.delivered)) return { kind: 'first', piece: dated[0] };
  return { kind: 'clear' };
}

/** The next dates still to be met, the soonest first. A tile holds three days. */
export function nextDates({ all, today }: Pick<Pieces, 'all' | 'today'>, most = 3): Piece[] {
  return all.filter((c) => c.state !== 'done' && !c.delivered && !c.owesNoDay && c.due > today).sort(byDue).slice(0, most);
}

/** A decision as Run's tile reads it, from the project's log. */
export interface RunDecision extends LoggedDecision {
  question: string;
  /** What was chosen, in the reader's words. */
  chosen: string | null;
  askedOf: { name: string; me: boolean } | null;
}

export interface DecisionDay {
  id: string;
  on: Day;
  /** What was chosen, or the question while nothing is. */
  name: string;
  is: 'lookBack' | 'make' | 'open' | 'asked';
  of: RunDecision['askedOf'];
  late: boolean;
}

/** The decisions that wait and the day of each, the soonest first; and whether one of them waits for the reader. Looking back is asked of whoever decides. */
export function decisionDays(decisions: readonly RunDecision[], today: Day, decides: boolean, most = 3): { days: DecisionDay[]; asks: boolean } {
  const counts = decisionCounts(decisions, today);
  const days = decisions.flatMap((d): DecisionDay[] => {
    if (d.status === 'open') return d.decideBy ? [{ id: d.id, on: d.decideBy, name: d.question, is: d.askedOfSponsor ? 'asked' : decides ? 'make' : 'open', of: d.askedOf, late: d.decideBy < today }] : [];
    return decides && d.lookBackOn && inDecisionFilter(d, 'lookback', today) ? [{ id: d.id, on: d.lookBackOn, name: d.chosen ?? d.question, is: 'lookBack', of: null, late: false }] : [];
  });
  return {
    days: days.sort((a, b) => a.on.localeCompare(b.on)).slice(0, most),
    asks: (decides && counts.toMake + counts.toLookBack > 0) || !!sponsorAsked(decisions)?.me,
  };
}

/** The stones of a page of months, and how many of each there are. What was delivered and waits is open work like what is to come, and is counted apart from it. `held`: all that is at risk is only waiting for earlier work. */
export function byMonth({ all }: Pick<Pieces, 'all'>): { stones: { on: Day; state: StoneState }[]; count: Record<'done' | 'late' | 'risk' | 'open' | 'delivered', number>; held: boolean } {
  const dated = all.filter((c) => !c.owesNoDay);
  const of = (state: StoneState) => dated.filter((c) => c.state === state);
  return {
    stones: dated.map((c) => ({ on: c.due, state: c.state })),
    count: { done: of('done').length, late: of('late').length, risk: of('risk').length, open: of('open').filter((c) => !c.delivered).length, delivered: dated.filter((c) => c.delivered).length },
    held: of('risk').every((c) => c.group === 'behind'),
  };
}

/** What the plan alone says of a task that nobody has yet, by the rule its row on the Schedule and on Tasks goes by. */
function unownedStands(task: PlanTask, today: Day): keyof RunCounts | null {
  if (task.status === 'done') return 'done';
  if (task.late) return 'late';
  if (task.start > today && task.percentComplete === 0) return null;
  const how = rowState(task, today);
  if (how === 'waiting') return 'held';
  return how === 'shouldHaveStarted' || how === 'behind' || how === 'pastPlannedDay' ? 'risk' : 'onTrack';
}

function owedStands(c: Commitment, piece: Piece, today: Day): keyof RunCounts | null {
  if (piece.state === 'done' || piece.state === 'late') return piece.state;
  if (c.start > today && c.percentComplete === 0) return null;
  if (piece.group === 'behind') return 'held';
  return piece.state === 'risk' || shouldHaveStarted(c, piece.underway, today) ? 'risk' : 'onTrack';
}

/**
 * How the tasks planned to have started by now stand: all that Tasks holds, whether somebody has them or nobody yet. What
 * waits for earlier work is told apart from what is at risk by itself.
 */
export function startedCounts(tasks: readonly PlanTask[], commitments: readonly Commitment[], { byId, today }: Pick<Pieces, 'byId' | 'today'>): RunCounts {
  const counts: RunCounts = { done: 0, onTrack: 0, late: 0, risk: 0, held: 0 };
  const owed = new Map(commitments.map((c) => [c.taskId, c]));
  for (const task of tasks) {
    if (task.summary) continue;
    const [c, piece] = [owed.get(task.id), byId.get(task.id)];
    const stands = c && piece ? owedStands(c, piece, today) : unownedStands(task, today);
    if (stands) counts[stands] += 1;
  }
  return counts;
}

/** The days the contract gives, by their month. A date given twice stays one date with two days. */
export function contractDays(tasks: readonly { deadlines: readonly { date: Day }[] }[]): Map<string, { on: Day; or: Day | null }[]> {
  const given = new Map<string, { on: Day; or: Day | null }>();
  for (const { deadlines } of tasks) {
    const [first, ...rest] = deadlines;
    if (first) given.set(`${first.date}|${rest.at(-1)?.date ?? ''}`, { on: first.date, or: rest.at(-1)?.date ?? null });
  }
  const months = new Map<string, { on: Day; or: Day | null }[]>();
  for (const day of [...given.values()].sort((a, b) => a.on.localeCompare(b.on))) months.set(day.on.slice(0, 7), [...(months.get(day.on.slice(0, 7)) ?? []), day]);
  return months;
}
