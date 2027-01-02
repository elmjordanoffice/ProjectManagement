/**
 * Which face of a decision a reader meets, and where each decision stands in the log. Free of components, so that it can
 * be checked on its own.
 */
import { addCalendarDays, ASK_CHOICES, calendarDaysBetween, type DecisionFilter, type WorkCalendar } from '@almodeer/domain';
import { headlines, type HeadlineAt, type HeadlineSaid } from '@almodeer/i18n';
import type { DecisionItem, DecisionOptionView, DecisionPage } from '../money/data';

/**
 * - `answer`: it was asked of the reader, who answers it here
 * - `waits`: it was asked of the sponsor, and someone else reads it
 * - `ready`: it is written for the sponsor, who has not been asked
 * - `own`: the reader decides it
 * - `reads`: it is open and the reader doesn't decide it
 * - `back`: its day to be looked back on has come, and the reader can say how it turned out
 * - `decided`, `turned`: decided, and looked back on
 * - `closed`: the late work it asked about is done, and nobody has anything to decide
 */
export type Stage = 'answer' | 'waits' | 'ready' | 'own' | 'reads' | 'back' | 'decided' | 'turned' | 'closed';

type Staged = Pick<DecisionPage, 'canManage' | 'canDecide'> & { ask: Pick<NonNullable<DecisionPage['ask']>, 'askedAt' | 'mine'> | null; decision: Pick<DecisionPage['decision'], 'status' | 'outcome' | 'toLookBack'> };

export function stageOf({ decision, ask, canManage, canDecide }: Staged): Stage {
  if (decision.status === 'decided') return decision.outcome ? 'turned' : decision.toLookBack && canManage ? 'back' : 'decided';
  if (decision.status === 'closed') return 'closed';
  if (ask?.askedAt) return ask.mine ? 'answer' : 'waits';
  if (ask && canManage) return 'ready';
  return canDecide ? 'own' : 'reads';
}

/** What stands under the question: how long is left, whose answer it is, or what became of it. */
export function headlineOf(at: HeadlineAt, stage: Stage, d: Pick<DecisionPage['decision'], 'decideBy' | 'decidedOn' | 'closedOn' | 'chosen' | 'outcome'>): HeadlineSaid {
  const say = headlines.decision;
  if (stage === 'back') return say.back(at);
  if (stage === 'turned') return say.turned(at, { how: d.outcome === 'as_expected' ? 'expected' : d.outcome! });
  if (stage === 'decided') {
    const on = d.decidedOn!;
    return d.chosen?.id === 'approve' ? say.approved(at, { on }) : d.chosen?.id === 'decline' ? say.declined(at, { on }) : say.decided(at, { on });
  }
  if (stage === 'closed') return d.closedOn ? say.closed(at, { on: d.closedOn }) : say.closedPlain(at);
  if (stage === 'ready') return say.ready(at);
  const theirs = stage === 'answer' || stage === 'own';
  if (!d.decideBy) return theirs ? say.needed(at) : say.open(at);
  const left = calendarDaysBetween(at.today, d.decideBy);
  if (left < 0) return say.past(at, { n: -left });
  if (left === 0) return say.today(at);
  return theirs ? say.yours(at, { by: d.decideBy }) : say.waits(at, { n: left });
}

/** What is left to do in the Schedule once a slip is decided: to move the work to its new day, or to change the plan around it. */
export type WorkLeft = { is: 'move'; to: string; from: string } | { is: 'plan' } | { is: 'moved' } | null;

/** `task`: as the Schedule has it now. Nothing is left of work that is done, or that a later change took past the day decided on. */
export function workLeft(d: Pick<DecisionPage['decision'], 'chosen' | 'newDueOn' | 'outcome'>, task: { finish: string; status: string; byDate: boolean } | null, calendar: Pick<WorkCalendar, 'isWorkday'>): WorkLeft {
  if (!task || task.status === 'done' || d.outcome) return null;
  if (d.chosen?.id === 'change_plan') return { is: 'plan' };
  if (d.chosen?.id !== 'move_date' || !d.newDueOn) return null;
  // Work that is to be there by a day off ends on the working day before it.
  let to = d.newDueOn;
  for (let back = 0; back < 31 && !calendar.isWorkday(to); back++) to = addCalendarDays(to, -1);
  if (task.finish >= to) return task.finish === to ? { is: 'moved' } : null;
  return task.byDate ? { is: 'move', to, from: task.finish } : { is: 'plan' };
}

/** The options written for the question itself: not the two answers an approval or an escalation comes with. */
export function ownOptions<O extends Pick<DecisionOptionView, 'id' | 'origin'>>(options: readonly O[]): O[] {
  const choices: readonly string[] = [...ASK_CHOICES.approve, ...ASK_CHOICES.escalate];
  return options.filter((o) => !(o.origin === 'code' && choices.includes(o.id)));
}

export const SHOWS = ['all', 'open', 'lookback', 'decided'] as const satisfies readonly (DecisionFilter | 'all')[];
export type Shown = (typeof SHOWS)[number];
export const showFrom = (asked: string | undefined): Shown => SHOWS.find((s) => s === asked) ?? 'all';

type Listed = Pick<DecisionItem, 'id' | 'replacesId' | 'status' | 'decideBy' | 'raisedOn' | 'decidedOn' | 'closedOn' | 'lookBackOn' | 'toLookBack' | 'outcome' | 'late'>;

/** The group a decision stands in: to decide, to look back on, or decided, where one that closed by itself stands too. */
export const groupOf = (d: Pick<Listed, 'status' | 'toLookBack'>): Exclude<Shown, 'all'> => (d.status === 'open' ? 'open' : d.toLookBack ? 'lookback' : 'decided');

/** The day a decision stands at in its group: when it is wanted, when it is looked back on, or when it was made. */
export const dayOf = (d: Listed): string | null => ({ open: d.decideBy, lookback: d.lookBackOn, decided: d.decidedOn ?? d.closedOn })[groupOf(d)];

/**
 * A decision made again leaves the one before it standing no longer: `after` says that a later one took its place, or that
 * it is still being decided again, and `before` is the one that this one stands in place of.
 */
export function replacedOf<D extends Pick<Listed, 'id' | 'replacesId' | 'status'>>(d: D, all: readonly D[]): { after: 'later' | 'again' | null; before: D | null } {
  const next = all.find((other) => other.replacesId === d.id);
  return { after: next ? (next.status !== 'open' ? 'later' : 'again') : null, before: (d.replacesId && all.find((other) => other.id === d.replacesId)) || null };
}

/** The log in the order of its dates: what comes first stands first, and what is decided latest first. One with no date to decide by comes last. */
export function groupsOf<D extends Listed>(decisions: readonly D[], show: Shown): { id: Exclude<Shown, 'all'>; decisions: D[] }[] {
  return (['open', 'lookback', 'decided'] as const)
    .filter((id) => show === 'all' || show === id)
    .map((id) => ({
      id,
      decisions: decisions
        .filter((d) => groupOf(d) === id)
        .sort((a, b) => {
          const [one, two] = [dayOf(a), dayOf(b)];
          if (one === two) return a.raisedOn.localeCompare(b.raisedOn);
          if (one === null || two === null) return one === null ? 1 : -1;
          return id === 'decided' ? two.localeCompare(one) : one.localeCompare(two);
        }),
    }))
    .filter((g) => g.decisions.length > 0);
}

/** The most days a line of them is worth drawing for. */
const FAR = 45;

/** The days ahead on which an answer is wanted, with what is wanted on each, where there is more than one of them and all are near. */
export function aheadOf<D extends Pick<Listed, 'status' | 'decideBy'>>(decisions: readonly D[], today: string): { on: string; decisions: D[] }[] | null {
  const days = [...new Set(decisions.filter((d) => d.status === 'open' && d.decideBy && d.decideBy > today).map((d) => d.decideBy!))].sort();
  if (days.length < 2 || calendarDaysBetween(today, days[days.length - 1]!) > FAR) return null;
  return days.map((on) => ({ on, decisions: decisions.filter((d) => d.status === 'open' && d.decideBy === on) }));
}

/** How near a date to decide by has to be to lead the page. */
const SOON = 14;

/** What the log says first: the one furthest past its date, those wanted in two weeks, those to look back on, or how the last one turned out. */
export function logHeadline(at: HeadlineAt, decisions: readonly Listed[], archived = false): HeadlineSaid {
  const say = headlines.decisions;
  if (!decisions.length) return archived ? say.noneEver(at) : say.none(at);
  const open = decisions.filter((d) => d.status === 'open' && d.decideBy !== null).map((d) => d.decideBy!).sort();
  if (open[0] && open[0] < at.today) return say.past(at, { n: calendarDaysBetween(open[0], at.today) });
  const soon = open.filter((day) => day <= addCalendarDays(at.today, SOON));
  if (soon.length) return say.due(at, { n: soon.length, by: soon[soon.length - 1]! });
  const back = decisions.filter((d) => d.toLookBack).length;
  if (back) return say.back(at, { n: back });
  if (decisions.some((d) => d.status === 'open')) return say.waiting(at, { n: decisions.filter((d) => d.status === 'open').length });
  const last = decisions.filter((d) => d.outcome !== null).sort((a, b) => (b.decidedOn ?? '').localeCompare(a.decidedOn ?? ''))[0];
  return last?.outcome === 'better' || last?.outcome === 'as_expected' ? say.better(at, { better: last.outcome === 'better' }) : say.clear(at);
}

/** The same of what still waits alone, for the page of the space: where every decision is made, none is waiting. */
export function waitingHeadline(at: HeadlineAt, decisions: readonly Listed[], archived = false): HeadlineSaid {
  const waiting = decisions.filter((d) => groupOf(d) !== 'decided');
  return decisions.length && !waiting.length ? headlines.decisions.clear(at) : logHeadline(at, waiting, archived);
}
