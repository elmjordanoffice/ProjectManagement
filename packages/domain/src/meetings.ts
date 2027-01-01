/**
 * Finding times for a meeting (docs/meetings-and-minutes.md section 5): which times everybody needed can make, which of them
 * are best, and why. Pure functions, by code and never by Deputy.
 *
 * What they are given is already as little as it can be: when somebody is busy and never with what, and whether a time lies
 * inside somebody's hours and never what those are. What they answer with is facts about people by their id, which the app puts
 * into words in both languages.
 */
import { dayIn, dayStartIn } from './since';
import { addCalendarDays } from './workCalendar';

export const MEETING_WHERE = ['online', 'in_person'] as const;
export type MeetingWhere = (typeof MEETING_WHERE)[number];
export const PROPOSAL_STATUSES = ['collecting', 'agreed', 'booked', 'no_slot', 'cancelled'] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

/** The lengths offered first. Any from 15 to 240 minutes can be typed. */
export const MEETING_LENGTHS = [15, 30, 45, 60, 90] as const;
export const MEETING_MINUTES = { min: 15, max: 240 } as const;
/** How far the last day may lie from the first, which is as far as a calendar answers in one go. */
export const MEETING_DAYS_AHEAD = 60;
/** How many working days "Look further ahead" adds. */
export const LOOK_FURTHER_DAYS = 10;
export const PURPOSE_LIMIT = 500;
export const OFFERS_A_ROUND = 3;

/** Between two times offered on one day. */
const APART_MS = 2 * 60 * 60_000;
const QUARTER_MS = 15 * 60_000;

/** When somebody isn't free. `away` is out of the office. */
export interface BusyTime {
  status: 'busy' | 'tentative' | 'away';
  starts: Date;
  ends: Date;
}

export interface Times {
  starts: Date;
  ends: Date;
}

/** One of those asked, as the search sees them. */
export interface Asked {
  id: string;
  needed: boolean;
  /** Whether each start lies inside their hours, in the order of the starts. */
  fits: readonly boolean[];
  /** Null where no calendar of theirs was read. */
  busy: readonly BusyTime[] | null;
}

/** Why a time was offered, as the facts it was ranked by. Each list holds the ids of those asked. */
export interface OfferReason {
  /** Needed, and no calendar of theirs was read: their answer is awaited. */
  unread: string[];
  /** Needed, with something in their calendar that isn't settled yet. */
  tentative: string[];
  /** Optional, and busy then. */
  busy: string[];
  /** Optional, and it is outside the hours they work. */
  outside: string[];
  /**
   * Why no earlier time of that day comes before it: what somebody has then, or that an earlier one is offered too. Null where it is
   * the earliest that fits that day.
   */
  earlier: { because: 'tentative' | 'busy' | 'outside'; who: string } | { because: 'offered' } | null;
}

/** What keeps somebody needed from a time. Hours are never told apart further: not the days, nor the times of prayer. */
export type InTheWay = 'busy' | 'outside' | 'answered';

/** Where no time is left: who stands in the way, the one who does most first, and what would open some up, with how many times that gives. */
export interface Stuck {
  by: { inviteeId: string; because: InTheWay }[];
  ways: ({ is: 'further'; to: string; gives: number } | { is: 'shorter'; minutes: number; gives: number } | { is: 'optional'; inviteeId: string; gives: number })[];
}

export interface Candidate extends Times {
  /** The project's day it is on. */
  day: string;
  tentative: string[];
  busy: string[];
  outside: string[];
}

const meets = (a: Times, b: Times) => a.starts < b.ends && a.ends > b.starts;

/** Every quarter hour a meeting could start on and still be wholly inside the days given, on the project's own calendar. None on a holiday. */
export function startsBetween(timeZone: string, from: string, to: string, minutes: number, holidays: readonly string[]): Date[] {
  const starts: Date[] = [];
  const last = dayStartIn(timeZone, addCalendarDays(to, 1)).getTime() - minutes * 60_000;
  for (let day = from; day <= to; day = addCalendarDays(day, 1)) {
    if (holidays.includes(day)) continue;
    const until = Math.min(dayStartIn(timeZone, addCalendarDays(day, 1)).getTime() - QUARTER_MS, last);
    for (let at = Math.ceil(dayStartIn(timeZone, day).getTime() / QUARTER_MS) * QUARTER_MS; at <= until; at += QUARTER_MS) starts.push(new Date(at));
  }
  return starts;
}

export interface Search {
  timeZone: string;
  minutes: number;
  starts: readonly Date[];
  asked: readonly Asked[];
  /** Every time offered in an earlier round. None that runs into one of them is offered again. */
  offered: readonly Times[];
}

/** The times everybody needed can make, as far as is known, the best first. */
export function candidates({ timeZone, minutes, starts, asked, offered }: Search): Candidate[] {
  const found: Candidate[] = [];
  starts.forEach((start, n) => {
    const time: Times = { starts: start, ends: new Date(start.getTime() + minutes * 60_000) };
    if (offered.some((o) => meets(o, time))) return;
    const candidate: Candidate = { ...time, day: dayIn(timeZone, start), tentative: [], busy: [], outside: [] };
    for (const person of asked) {
      const then = (person.busy ?? []).filter((b) => meets(b, time));
      if (person.needed) {
        if (!person.fits[n] || then.some((b) => b.status !== 'tentative')) return;
        if (then.length) candidate.tentative.push(person.id);
      } else if (!person.fits[n]) candidate.outside.push(person.id);
      else if (then.length) candidate.busy.push(person.id);
    }
    found.push(candidate);
  });
  return found.sort(byRank);
}

/** Fewer of those needed with something unsettled; then more of the optional free; then the earlier. */
function byRank(a: Candidate, b: Candidate): number {
  return a.tentative.length - b.tentative.length || unable(a) - unable(b) || a.starts.getTime() - b.starts.getTime();
}
const unable = (c: Candidate) => c.busy.length + c.outside.length;

/**
 * Up to three to offer: the best, the best on another day, and the best on a third. Where fewer days have any, a day gives another
 * that stands at least two hours clear of those it gave. They come in the order of their rank.
 */
export function pickTimes(ranked: readonly Candidate[]): Candidate[] {
  const picked: Candidate[] = [];
  for (const c of ranked) if (picked.length < OFFERS_A_ROUND && !picked.some((p) => p.day === c.day)) picked.push(c);
  const clear = (a: Times, b: Times) => a.starts.getTime() - b.ends.getTime() >= APART_MS || b.starts.getTime() - a.ends.getTime() >= APART_MS;
  for (const c of ranked) if (picked.length < OFFERS_A_ROUND && !picked.includes(c) && picked.every((p) => clear(p, c))) picked.push(c);
  return picked.sort(byRank);
}

/** The facts that a picked time was ranked by. */
export function reasonFor(time: Candidate, ranked: readonly Candidate[], picked: readonly Candidate[], asked: readonly Asked[]): OfferReason {
  const before = ranked.filter((c) => c.day === time.day && c.starts < time.starts).sort((a, b) => b.starts.getTime() - a.starts.getTime());
  const nearest = before.find((c) => byRank(time, c) < 0);
  const lost = (theirs: string[], ours: string[]) => theirs.find((id) => !ours.includes(id));
  let earlier: OfferReason['earlier'] = null;
  if (nearest) {
    const tentative = nearest.tentative.length > time.tentative.length ? lost(nearest.tentative, time.tentative) : undefined;
    const busy = lost(nearest.busy, [...time.busy, ...time.outside]);
    const outside = lost(nearest.outside, [...time.busy, ...time.outside]);
    if (tentative) earlier = { because: 'tentative', who: tentative };
    else if (busy) earlier = { because: 'busy', who: busy };
    else if (outside) earlier = { because: 'outside', who: outside };
  } else if (before.some((c) => picked.includes(c))) earlier = { because: 'offered' };
  return {
    unread: asked.filter((a) => a.needed && a.busy === null).map((a) => a.id),
    tentative: time.tentative,
    busy: time.busy,
    outside: time.outside,
    earlier,
  };
}

/** The next round: up to three times, each with why. */
export function nextOffers(search: Search): { starts: Date; reason: OfferReason }[] {
  const ranked = candidates(search);
  const picked = pickTimes(ranked);
  return picked.map((time) => ({ starts: time.starts, reason: reasonFor(time, ranked, picked, search.asked) }));
}

/** How many times a round would have under these terms. */
export const timesUnder = (search: Search): number => pickTimes(candidates(search)).length;

/**
 * Who of those needed stands in the way, where no time is left. Counted over the times inside the hours of whoever proposed, since
 * nobody would meet outside them: first those who alone keep the most times from fitting, then by how many they rule out. Each is
 * given with what mostly does it. `refused` holds the times each said don't suit them.
 */
export function inTheWay(search: Search, proposer: string, refused: Readonly<Record<string, readonly Times[]>>): Stuck['by'] {
  const needed = search.asked.filter((a) => a.needed);
  const theirs = needed.find((a) => a.id === proposer);
  const counts = new Map(needed.map((a) => [a.id, { alone: 0, outside: 0, busy: 0, answered: 0 }]));
  const open = theirs?.fits.some(Boolean);
  search.starts.forEach((start, n) => {
    if (open && !theirs!.fits[n]) return;
    const time: Times = { starts: start, ends: new Date(start.getTime() + search.minutes * 60_000) };
    const against = needed.flatMap((a) => {
      const because: InTheWay | null = !a.fits[n]
        ? 'outside'
        : (a.busy ?? []).some((b) => b.status !== 'tentative' && meets(b, time))
          ? 'busy'
          : (refused[a.id] ?? []).some((r) => meets(r, time))
            ? 'answered'
            : null;
      return because ? [{ id: a.id, because }] : [];
    });
    for (const { id, because } of against) counts.get(id)![because] += 1;
    if (against.length === 1) counts.get(against[0]!.id)!.alone += 1;
  });
  return needed
    .map((a) => {
      const { alone, ...by } = counts.get(a.id)!;
      const [because, most] = (Object.entries(by) as [InTheWay, number][]).reduce((best, next) => (next[1] > best[1] ? next : best));
      return { inviteeId: a.id, because, most, alone, all: by.busy + by.outside + by.answered };
    })
    .filter((a) => a.most > 0)
    .sort((a, b) => b.alone - a.alone || b.all - a.all)
    .map(({ inviteeId, because }) => ({ inviteeId, because }));
}

/** The next length down among those offered first. Null for the shortest. */
export const shorterLength = (minutes: number): number | null => [...MEETING_LENGTHS].reverse().find((m) => m < minutes) ?? null;
