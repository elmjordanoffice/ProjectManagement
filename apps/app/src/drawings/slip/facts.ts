import { useMemo, useState } from 'react';
import { dayNumber, slipDays, type SlipFacts, type SlipLanding, type SlipSet } from '@almodeer/charts';
import { ownDay, type SlipReader } from '@almodeer/i18n';
import type { Day, Due, Landing } from '../../kit/hand';
import { useLook } from '../../kit/look';
import type { Landings, Milestone, SlipProps, Tried } from './contract';

/** Go-live is the last of the contract's dates that doesn't have a lane of its own. */
export const goLiveIn = (milestones: readonly Milestone[]): Milestone => milestones.filter((one) => !one.apart).at(-1)!;

/** A date stands on the contract's own day, a day off or not. Two dates that are one aren't in question. */
const dated = ({ on, or, off }: Due) => ({ on: dayNumber(ownDay({ on, off })), or: or && or !== on ? dayNumber(or) : null });
const day = (on: Day | null | undefined) => (on ? dayNumber(on) : null);
const both = ({ plan, pace }: Landing): SlipLanding => [day(plan), day(pace)];
export const landingOf = (lands: Landings, { id }: Milestone): Landing => lands[id] ?? { plan: null, pace: null };

/** Whether a change gives go-live the days the plan as it is gives it, or none because no work leads to it then. */
export const leavesGoLive = (milestones: readonly Milestone[], lands: Landings, change: Tried): boolean => {
  const [was, is] = [landingOf(lands, goLiveIn(milestones)), landingOf(change.lands, goLiveIn(milestones))];
  return !!is.unlinked || (was.plan === is.plan && was.pace === is.pace);
};

const NONE: readonly Tried[] = [];

export interface SlipHand {
  at: SlipReader;
  facts: SlipFacts;
  /** The dates of every plan the page can show, and which of them is chosen. */
  days: (number | null)[][];
  shown: number;
  /** The records behind the numbers: the contract's open dates (go-live alone once it is live), those that were met, and those with a lane of their own. */
  open: readonly Milestone[];
  met: readonly Milestone[];
  apart: readonly Milestone[];
  goLive: Milestone;
  /** The plans themselves, the plan as it is first. */
  plans: readonly { change: Tried | null; lands: Landings }[];
  /** Everything the words are written from, so that a size is measured again only when they change. */
  key: string;
}

/** The same thing for as long as it says the same, so that a page may write its records out anew each time it draws. */
function useSame<T>(value: T): T {
  const [kept, setKept] = useState(value);
  if (kept === value || JSON.stringify(kept) === JSON.stringify(value)) return kept;
  setKept(value);
  return value;
}

/** Puts what a page hands over into the days that the drawings are worked out from. */
export function useSlip({ today, start, tried = null, ...given }: Omit<SlipProps, 'start'> & { start?: Day }): SlipHand {
  const { locale } = useLook();
  const milestones = useSame(given.milestones);
  const lands = useSame(given.lands);
  const listed = useSame(given.changes ?? NONE);
  // A change that isn't in the page's list stays among the plans after it is taken away, for its marks to travel back from.
  const [own, setOwn] = useState<Tried | null>(null);
  const beside = tried && !listed.some(({ id }) => id === tried.id) ? tried : null;
  if (beside && JSON.stringify(beside) !== JSON.stringify(own)) setOwn(beside);
  const changes = useMemo(() => (own && !listed.some(({ id }) => id === own.id) ? [...listed, own] : listed), [listed, own]);
  const shown = tried ? Math.max(0, changes.findIndex(({ id }) => id === tried.id) + 1) : 0;
  const key = JSON.stringify([locale, today, milestones, [lands, ...changes.map((change) => change.lands)].map((of) => !!landingOf(of, goLiveIn(milestones)).unlinked)]);
  const hand = useMemo(() => {
    const goLive = goLiveIn(milestones);
    const [line, apart] = [milestones.filter((one) => !one.apart), milestones.filter((one) => one.apart && !one.metOn)];
    const byDate = (a: Milestone, b: Milestone) => a.due.on.localeCompare(b.due.on);
    const waiting = goLive.metOn ? [] : [...line.filter((one) => one !== goLive && !one.metOn).sort(byDate), goLive];
    const met = line.filter((one) => one !== goLive && one.metOn).sort((a, b) => a.metOn!.localeCompare(b.metOn!));
    const plans = [{ change: null, lands }, ...changes.map((change) => ({ change, lands: change.lands }))];
    const set = (of: Landings): SlipSet => ({
      open: waiting.map((one) => both(landingOf(of, one))),
      apart: apart.map((one) => both(landingOf(of, one))),
    });
    const sets = plans.map((plan) => set(plan.lands));
    const facts: SlipFacts = {
      start: dayNumber(start ?? today),
      today: dayNumber(today),
      met: met.map((one) => dayNumber(one.metOn!)),
      open: waiting.map((one) => dated(one.due)),
      live: goLive.metOn ? { due: dated(goLive.due), on: dayNumber(goLive.metOn) } : null,
      apart: apart.map((one) => dated(one.due)),
      sets,
    };
    return { at: { locale, today }, facts, days: sets.map(slipDays), open: goLive.metOn ? [goLive] : waiting, met, apart, goLive, plans, key };
  }, [locale, today, start, milestones, lands, changes, key]);
  return useMemo(() => ({ ...hand, shown }), [hand, shown]);
}
