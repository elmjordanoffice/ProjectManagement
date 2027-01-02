import { dayNumber, type PostShare } from '@almodeer/charts';
import { ownDay } from '@almodeer/i18n';
import type { Lane } from './contract';

const between = (from: string, to: string) => dayNumber(to) - dayNumber(from);
/** A sum as a share of another. Both are exact; only their share is rounded, to draw it. */
const part = (sum: string, whole: string) => Number(BigInt(sum)) / Math.max(1, Number(BigInt(whole)));

/** A lane as shares of its own promise: days of the days there are, money of the budget, work of all the work. */
export function shareOf(lane: Lane): PostShare {
  if (lane.kind === 'work') return { used: part(lane.done, lane.whole), plan: null, pace: null };
  const { plan, pace } = lane.lands;
  if (lane.kind === 'money') {
    const of = (sum: string | null) => (sum === null ? null : part(sum, lane.budget));
    return { used: part(lane.spent, lane.budget), plan: of(plan), pace: of(pace) };
  }
  const whole = Math.max(1, between(lane.start, ownDay(lane.due)));
  const of = (on: string | null) => (on === null ? null : between(lane.start, on) / whole);
  return { used: Math.max(0, between(lane.start, lane.today)) / whole, plan: of(plan), pace: of(pace) };
}

/** What the person saw, lane by lane. A lane they haven't seen starts where it is. */
export const seenBefore = (lanes: readonly Lane[], before: readonly Lane[]): PostShare[] => lanes.map((lane) => shareOf(before.find(({ kind }) => kind === lane.kind) ?? lane));

/** On the way from one to the other. A landing that one of them doesn't have is simply there. */
export function blend(from: readonly PostShare[], to: readonly PostShare[], along: number): PostShare[] {
  const go = (a: number | null, b: number | null) => (a === null || b === null ? b : a + (b - a) * along);
  return to.map((lane, i) => ({ used: go(from[i]!.used, lane.used)!, plan: go(from[i]!.plan, lane.plan), pace: go(from[i]!.pace, lane.pace) }));
}
