/**
 * What Run's home shows, as plain data (docs/ui/pages/roles.md section 7), from the pieces Commitments reads: what is
 * past its date in Today's order, every commitment by its month, and what comes next. Which large thing
 * the page says is the first that is true, in the order `headlines.run` gives them.
 */
import type { StoneState } from '@almodeer/charts';
import { canBeAsked, decisionCounts, inDecisionFilter, shouldHaveStarted, sponsorAsked, type Commitment, type DayOff, type LoggedDecision } from '@almodeer/domain';
import { ownDay, type RunCounts } from '@almodeer/i18n';
import type { Day } from '../kit/hand';
import type { Asks, SayFor } from '../commitments/page/asks';
import type { Piece, Pieces } from '../commitments/page/view';
import type { PlanTask } from '../plan/data';
import { rowState } from '../plan/todayState';
import { dueDay } from '../today/due';

/** What was finished in the last seven days is this week's. */
const WEEK = 7;
const daysFrom = (from: Day, to: Day) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export interface PastTheirDates {
  /** Late by themselves, so a date for each would help; named in the order that Today and the two lists name them. */
  first: readonly Piece[];
  /** Late because of earlier work, in the order it falls due, which is how one waits for the next. */
  behind: readonly Piece[];
}

const byDue = (a: Piece, b: Piece) => a.due.localeCompare(b.due) || a.row - b.row;

export function pastTheirDates({ all, lateOrder }: Pick<Pieces, 'all' | 'lateOrder'>): PastTheirDates {
  const late = all.filter((c) => c.state === 'late');
  return { first: late.filter((c) => c.group === 'own').sort(lateOrder), behind: late.filter((c) => c.group !== 'own').sort(byDue) };
}

/** What the tile of late work can do about it, and what was done today. Each list in the order of the page. */
export interface Asking {
  /** Whoever has it can be asked here, all of them with one press. */
  here: readonly Piece[];
  /** The app can't reach whoever has it, so they are written to, or asked in person. */
  away: readonly Piece[];
  /** Asked today, in the app or in person. Those in the app are said once nobody there is left to ask. */
  asked: readonly Piece[];
  wrote: readonly Piece[];
  /** The first of the reader's own that they can say a day for. */
  mine: Piece | undefined;
}

const reached = (c: Piece) => c.owners.some(canBeAsked);

export function askingOf(first: readonly Piece[], { me, today }: Pick<Pieces, 'me' | 'today'>, asks: Pick<Asks, 'asked'> | null, sayFor: SayFor): Asking {
  const isMine = (c: Piece) => c.owners.some((p) => p.id === me);
  // A day that was given and is still to come leaves nothing to ask.
  const others = asks ? first.filter((c) => !isMine(c) && c.owners.length > 0 && !(c.word?.expected && c.word.expected >= today)) : [];
  const left = others.filter((c) => !asks!.asked.has(c.id));
  const here = left.filter(reached);
  const said = others.filter((c) => asks!.asked.get(c.id)?.on === today);
  const wrote = said.filter((c) => asks!.asked.get(c.id)!.wrote);
  return { here, away: left.filter((c) => !reached(c)), asked: said.filter((c) => !wrote.includes(c) && (here.length === 0 || !reached(c))), wrote, mine: first.find((c) => isMine(c) && sayFor(c) !== null) };
}

/** Whoever each piece is asked of: the first who can be asked here, or else its first owner, each once. */
export const askedOf = (list: readonly Piece[]): string[] => [...new Set(list.map((c) => (c.owners.find(canBeAsked) ?? c.owners[0]!).name))];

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

/** What its owner says will miss its date, while the date is still to come: the soonest first. */
export const willMiss = ({ all }: Pick<Pieces, 'all'>): Piece[] => all.filter((c) => c.word?.confidence === 'will_miss' && c.state !== 'late' && c.state !== 'done' && !c.delivered).sort(byDue);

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
    stones: dated.map((c) => ({ on: ownDay(dueDay(c)), state: c.state })),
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

/** The days the contract gives, by their month, each its own where that is a day off. A date given twice stays one date with two days. */
export function contractDays(tasks: readonly { deadlines: readonly { date: Day }[]; off?: DayOff | null }[]): Map<string, { on: Day; or: Day | null }[]> {
  const given = new Map<string, { on: Day; or: Day | null }>();
  for (const { deadlines, off } of tasks) {
    const [first, ...rest] = deadlines;
    if (!first) continue;
    const [on, or] = [off?.on ?? first.date, rest.at(-1)?.date ?? null];
    given.set(`${on}|${or ?? ''}`, { on, or });
  }
  const months = new Map<string, { on: Day; or: Day | null }[]>();
  for (const day of [...given.values()].sort((a, b) => a.on.localeCompare(b.on))) months.set(day.on.slice(0, 7), [...(months.get(day.on.slice(0, 7)) ?? []), day]);
  return months;
}
