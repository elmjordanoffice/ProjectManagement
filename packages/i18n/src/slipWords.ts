/**
 * What the drawings of dates and promises say (docs/ui/house-style.md sections 6.3 and 14): the slip line in its forms,
 * its list, go-live's small line, the post and the changes side by side. A date never stands without what it rests on,
 * dates that fall on one day are said once with every basis they have, and a date the contract gives twice is always
 * said as two. The dates come from the project's records; this only says them.
 */
import { bothDays } from './bothDays';
import { dayOffText, soBy, type OffDay } from './dayOff';
import { formatDate, formatNumber, interpolate, pluralise, type Locale } from './format';
import { slipAr } from './messages/slipAr';
import { slipEn } from './messages/slipEn';
import { arabicMillions, withCurrency } from './moneyFormat';
import { isolateName, joinList } from './names';

/** The same words, in the reader's language. */
export const slipWords = (locale: Locale): typeof slipEn => (locale === 'ar' ? slipAr : slipEn);

/** Who reads it, and the project's own today: a date says its year only when it isn't this one. */
export interface SlipReader {
  locale: Locale;
  today: string;
}

/** A date the contract gives, and the second one while the two aren't settled. */
export interface SlipDue {
  on: string;
  or?: string | null;
  /** The contract's own day, where that is a day off and `on` the working day before it. */
  off?: OffDay | null;
}

/** When something lands: if the rest goes to plan, and at the pace so far. */
export interface SlipLands {
  plan: string | null;
  pace: string | null;
  /** No work leads to go-live yet, so neither day is there (packages/domain `goLiveLands`). */
  unlinked?: boolean;
}

/** Why there is no day for go-live: no work leads to it yet, or it is too early to say. */
export const slipNoDay = (locale: Locale, lands: Pick<SlipLands, 'unlinked'> | null): string => slipWords(locale)[lands?.unlinked ? 'unlinked' : 'tooEarly'];

/** What is said of go-live beside a change that gives it no other day: that it doesn’t move, that no work leads to it yet, or that none would under the change. */
export const slipFixed = (locale: Locale, lands: Pick<SlipLands, 'unlinked'>, was?: Pick<SlipLands, 'unlinked'>): string => slipWords(locale)[!lands.unlinked ? 'fixed' : was && !was.unlinked ? 'cutOff' : 'fixedUnlinked'];

export type SlipBasis = 'due' | 'plan' | 'pace';

/** A part of a line. What is strong is what the line is for; what is late is past its date or over its budget. The rest is quiet. */
export interface SlipBit {
  words: string;
  strong?: boolean;
  late?: boolean;
}

/** A line's words alone. */
export const slipText = (bits: readonly SlipBit[]): string => bits.map((bit) => bit.words).join('');

/** A line read out as sentences: each ends with a full stop, or with the mark it has. A change can be a question. */
export const slipSentences = (said: readonly string[]): string => said.map((one) => (/[.!?؟][\u2069”»]*$/.test(one) ? one : `${one}.`)).join(' ');

const NBSP = '\u00A0';
const days = (from: string, to: string) => Math.round((Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / 86_400_000);

/* ---------------------------------------------------------------- dates */

/** "8 December", or "8 Dec" where it is narrow; with its year when that isn't this year's. */
export function slipDay({ locale, today }: SlipReader, on: string, brief = false): string {
  const near = on.slice(0, 4) === today.slice(0, 4);
  return formatDate(locale, on, near ? (brief ? 'short' : 'dayMonth') : brief ? 'medium' : 'long').replaceAll(' ', NBSP);
}

/** What follows a contract's day that is off, on a line of its own: "a Saturday, so by 13 May". */
export const slipSoBy = (at: SlipReader, off: OffDay, brief = false): string => soBy(at.locale, off, (on) => slipDay(at, on, brief));

/** Whether a contract's date is said with two days, because it gives two or because its day is a day off. No landing is joined to one of them then. */
export const slipTwice = (due: SlipDue): boolean => !!(due.or || due.off);

/** The contract's date: "30 April", both while it gives two, "15 or 22 June", or "15 May (a Saturday, so by 13 May)" on a day off. */
export function slipDue(at: SlipReader, due: SlipDue, brief = false): string {
  if (due.off && !due.or) return dayOffText(at.locale, due.off, { day: (on) => slipDay(at, on, brief) });
  const said = bothDays(at.locale, due.on, due.or, { day: (on) => slipDay(at, on, brief) });
  // Two days of one month stay in one piece.
  return due.or && due.on.slice(0, 7) === due.or.slice(0, 7) ? said.replaceAll(' ', NBSP) : said;
}

/** How many days a landing is past its date: "37 days late", "7 days early", "on its date". Against two dates it gives both counts, because neither is settled. */
export function slipLateness(locale: Locale, count: number, second?: number): string {
  const w = slipWords(locale);
  if (second !== undefined && second !== count) {
    const [less, more] = [Math.min(count, second), Math.max(count, second)];
    if (more <= 0) return w.meetsBoth;
    if (less <= 0) return pluralise(locale, w.lateUpTo, more);
    const first = locale === 'ar' && less <= 2 ? (less === 1 ? 'يومًا واحدًا' : 'يومين') : formatNumber(locale, less);
    return pluralise(locale, w.lateEither, more, { first });
  }
  return count === 0 ? w.onDate : pluralise(locale, count > 0 ? w.late : w.early, Math.abs(count));
}

/** How the day that something was done stands to its date, after the verb and its day: "Delivered 9 March, 3 days late". */
export const slipDone = (locale: Locale, count: number): string => (count > 0 ? pluralise(locale, slipWords(locale).doneLate, count) : slipLateness(locale, count));

/** The same as a number, for a page that sets it in large digits. */
export const daysLate = (due: string, on: string): number => days(due, on);

/** How a landing stands to its date in the contract. */
export const landedLateness = (locale: Locale, on: string, due: SlipDue): string => slipLateness(locale, days(due.on, on), due.or ? days(due.or, on) : undefined);

/** The room between a landing and go-live: whole weeks from two weeks on, days below that. */
export function slipRoom(locale: Locale, count: number): string {
  const w = slipWords(locale).room;
  if (count === 0) return w.none;
  const weeks = Math.floor(Math.abs(count) / 7);
  if (weeks >= 2) return pluralise(locale, count > 0 ? w.weeks : w.weeksAfter, weeks);
  return pluralise(locale, count > 0 ? w.days : w.daysAfter, Math.abs(count));
}

/** What a date rests on, every basis of it, in the order contract, plan, pace. */
export function slipBasis(locale: Locale, of: readonly SlipBasis[], brief = false): string {
  const w = slipWords(locale);
  const key = (['due', 'plan', 'pace'] as const).filter((basis) => of.includes(basis)).join(' ') as keyof typeof slipEn.basis;
  return (brief ? w.brief : w.basis)[key];
}

/** A date with its basis: "8 December at the pace so far". */
export function slipDated(at: SlipReader, on: string, of: readonly SlipBasis[], { brief = false, late = false }: { brief?: boolean; late?: boolean } = {}): SlipBit[] {
  return [{ words: slipDay(at, on, brief), strong: true, ...(late ? { late } : {}) }, { words: ` ${slipBasis(at.locale, of, brief)}` }];
}

/** A date with how it stands to its own: "13 Apr 37 days late". Where the line is short it parts between the two, never inside the count. Go-live's own date (`live`) is as red as its lateness. */
export function slipLanded(at: SlipReader, on: string, due: SlipDue, live = false): SlipBit[] {
  const late = days(due.on, on) > 0;
  return [{ words: slipDay(at, on, true), strong: true, ...(late && live ? { late } : {}) }, { words: ` ${landedLateness(at.locale, on, due).replaceAll(' ', NBSP)}`, ...(late ? { late } : {}) }];
}

/** The day it went live: "Live since 2 September". */
export function slipLive(at: SlipReader, on: string, brief = false): SlipBit[] {
  return [{ words: `${slipWords(at.locale).live} ` }, { words: slipDay(at, on, brief), strong: true }];
}

/**
 * Go-live's days wherever they are said in short, under its small line, in a phone's bar and in the list of projects:
 * the contract's first, then the pace so far. Without `lands` the reader reads no forecast, so nothing says there is one;
 * and to one who can't read the clause that gives the day (`unread`) it is go-live's, and not the contract's.
 */
export function goLiveDays(at: SlipReader, due: SlipDue, lands: SlipLands | null, metOn?: string | null, unread = false): SlipBit[][] {
  const day = slipDue(at, due, true);
  const contract: SlipBit[] = unread ? [{ words: interpolate(slipWords(at.locale).goLiveOn, { date: day }) }] : [{ words: day }, { words: ` ${slipBasis(at.locale, ['due'], true)}` }];
  if (metOn) return [contract, slipLive(at, metOn, true)];
  if (!lands) return [contract];
  if (!lands.pace) return [contract, [{ words: slipNoDay(at.locale, lands) }]];
  if (!slipTwice(due) && lands.pace === due.on) return slipByDay(due.on, { plan: null, pace: lands.pace }).map((day) => slipDated(at, day.on, day.of, { brief: true }));
  return [contract, slipDated(at, lands.pace, ['pace'], { brief: true, late: lands.pace > due.on })];
}

/** Dates that fall on one day are one entry, with every basis of it, in the calendar's order. */
export function slipByDay(due: string, { plan, pace }: SlipLands): { on: string; of: SlipBasis[] }[] {
  const on = new Map<string, SlipBasis[]>([[due, ['due']]]);
  if (plan) on.set(plan, [...(on.get(plan) ?? []), 'plan']);
  if (pace) on.set(pace, [...(on.get(pace) ?? []), 'pace']);
  return [...on].map(([day, of]) => ({ on: day, of })).sort((a, b) => a.on.localeCompare(b.on));
}

/* ---------------------------------------------------------------- go-live in a sentence */

/** What a screen reader hears for the drawing: "Go-live: 31 August in the contract, 26 September if the rest goes to plan, 8 December at the pace so far." */
export function goLiveSaid(at: SlipReader, due: SlipDue, lands: SlipLands, metOn?: string | null): string {
  const w = slipWords(at.locale);
  const contract = `${slipDue(at, due)} ${w.basis.due}`;
  if (metOn) return `${interpolate(w.said.goLive, { dates: contract })} ${slipText(slipLive(at, metOn))}.`;
  // A date the contract gives twice, or on a day off, is said with both its days, so no landing is joined to one of them.
  const entries = slipTwice(due) ? [contract, ...slipByDay('', lands).filter((e) => e.on).map((e) => slipText(slipDated(at, e.on, e.of)))] : slipByDay(due.on, lands).map((e) => slipText(slipDated(at, e.on, e.of)));
  const said = interpolate(w.said.goLive, { dates: entries.join(w.then) });
  return lands.pace ? said : `${said} ${slipNoDay(at.locale, lands)}.`;
}

/** The result of a change, as the drawing's caption gives it. A narrow drawing gives one of its two dates, because its own words give the other. */
export function slipResult(at: SlipReader, due: SlipDue, lands: SlipLands, show: 'both' | 'plan' | 'pace' = 'both'): SlipBit[] {
  const w = slipWords(at.locale);
  const late = (on: string) => on > due.on;
  const brief = show === 'plan';
  const given = slipByDay('', { plan: show === 'pace' && lands.pace ? null : lands.plan, pace: show === 'plan' && lands.plan ? null : lands.pace }).filter((e) => e.on);
  return given.flatMap((e, i) => [...(i ? [{ words: w.then }] : []), ...slipDated(at, e.on, e.of, { brief, late: late(e.on) })]);
}

/** What a screen reader hears for a date that go-live waits for: it never says that go-live doesn't wait for it. */
export function slipRoomSaid(locale: Locale, name: string, room: number | null, moves: boolean): string {
  const w = slipWords(locale).said;
  return `${interpolate(room !== null && room > 0 ? w.room : w.noRoom, { name: isolateName(locale, name) })}${moves ? ` ${w.moves}` : ''}`;
}

/** What a change does to a date: "26 days sooner", "7 days later"; nothing when it stays. */
export function slipMoved(locale: Locale, count: number): string | null {
  const w = slipWords(locale).changes;
  return count === 0 ? null : pluralise(locale, count < 0 ? w.sooner : w.later, Math.abs(count));
}

/** A day of go-live beside the plan as it is: what the change did to it, the day, and how that stands to the contract. */
export function slipChanged(at: SlipReader, due: SlipDue, was: string | null, on: string): { moved: string | null; date: string; against: SlipBit } {
  const { locale } = at;
  const against = on === due.on && !slipTwice(due) ? slipWords(locale).changes.onDate : landedLateness(locale, on, due);
  return { moved: was === null ? null : slipMoved(locale, days(was, on)), date: slipDay(at, on), against: { words: against, ...(on > due.on ? { late: true } : {}) } };
}

/** Go-live's days beside the plan as it is, each a sentence: the day with what it rests on, what the change did to it, and how it stands to the contract. */
export function slipTold(at: SlipReader, due: SlipDue, was: SlipLands | null, gives: SlipLands): string[] {
  const { comma } = slipWords(at.locale);
  return (['plan', 'pace'] as const).flatMap((basis) => {
    const on = gives[basis];
    if (!on) return [];
    const { moved, against } = slipChanged(at, due, was?.[basis] ?? null, on);
    return [[slipText(slipDated(at, on, [basis])), moved, against.words].filter(Boolean).join(comma)];
  });
}

/** What a change moves when go-live stays, with how far it moves standing out: "14 days later production environment ready". */
export function slipMoves(locale: Locale, { by, what }: { by: string; what: string }): SlipBit[] {
  const far = { words: by, strong: true };
  return locale === 'ar' ? [{ words: `${what} ` }, far] : [far, { words: ` ${what}` }];
}

/** How many dates the drawing leaves for the list, and what a screen reader hears for the line that opens it. */
export function slipMore(locale: Locale, count: number): { words: string; said: string } {
  const { more, moreSaid } = slipWords(locale).list;
  const words = pluralise(locale, more, count);
  return { words, said: interpolate(moreSaid, { more: words }) };
}

/* ---------------------------------------------------------------- the post */

const unitsOf = (minor: bigint | string, digits: number) => Math.round(Number(BigInt(minor)) / 10 ** digits);

/** A sum to the whole unit, with its currency: "SAR 406,500", «406,500 ريال». */
export function slipSum(locale: Locale, minor: bigint | string, digits: number, currency: string): string {
  return withCurrency(locale, formatNumber(locale, unitsOf(minor, digits)), currency);
}

/** The same rounded where it is a million or more: "SAR 3.91M", «3.91 مليون ريال». `against` is what it is read beside: two sums that differ are never written alike. */
export function slipLargeSum(locale: Locale, minor: bigint | string, digits: number, currency: string, against?: bigint | string): string {
  const round = (sum: bigint | string) => Math.round(unitsOf(sum, digits) / 10_000) / 100;
  if (Math.abs(unitsOf(minor, digits)) < 1_000_000) return slipSum(locale, minor, digits, currency);
  if (against !== undefined && round(minor) === round(against) && unitsOf(minor, digits) !== unitsOf(against, digits)) return slipSum(locale, minor, digits, currency);
  const figure = formatNumber(locale, round(minor));
  return locale === 'en' ? `${currency}${NBSP}${figure}M` : arabicMillions(figure, currency);
}

/**
 * A share in whole hundredths. The sign keeps to the figure's right in both languages. A share that is still under `limit` is never
 * rounded up to it, or a sentence would say that it waits for what it has already reached: what isn't whole is never all of it.
 */
export function slipShare(locale: Locale, share: number, limit = 1): string {
  const [rounded, whole] = [Math.round(share * 100), Math.round(limit * 100)];
  const figure = `${formatNumber(locale, rounded >= whole && share < limit ? whole - 1 : rounded)}%`;
  return locale === 'ar' ? `\u2066${figure}\u2069` : figure;
}

/** One promise and what became of it so far, as `Post` takes it. */
export type PostLane =
  | { kind: 'time'; start: string; today: string; due: SlipDue; lands: SlipLands }
  | { kind: 'money'; currency: string; digits: number; budget: string; spent: string; spentTo: string; lands: { plan: string | null; pace: string | null } }
  | { kind: 'work'; currency: string; digits: number; whole: string; done: string };

export interface PostLaneWords {
  name: string;
  /** What was promised, written where the lane meets the post. */
  promise: string;
  /** What is used, and the same for a phone. */
  used: string;
  usedBrief: string;
  /** Where it lands, large, with how that stands to the promise, then the other forecast. Only how late or how far over it is has the colour of trouble, never the day or the sum itself. */
  large: SlipBit;
  says: SlipBit[];
  /** On a phone the work's worth says it already. */
  saysBrief: SlipBit[];
  also: SlipBit[];
  alsoBrief: SlipBit[];
}

/** The words of one lane of the post. */
export function postLaneWords(locale: Locale, lane: PostLane): PostLaneWords {
  const w = slipWords(locale).post;
  const base = { name: w.lanes[lane.kind], also: [], alsoBrief: [] };
  if (lane.kind === 'time') {
    const at: SlipReader = { locale, today: lane.today };
    const [whole, used] = [days(lane.start, lane.due.on), days(lane.start, lane.today)];
    const { plan, pace, unlinked } = lane.lands;
    const counted = pluralise(locale, w.usedDays, Math.max(0, used), { whole: formatNumber(locale, whole) });
    const first = pace ?? plan;
    const time = { ...base, promise: slipDue(at, lane.due) };
    const none = [{ words: unlinked ? w.unlinked : w.starts }];
    if (!first) return { ...time, used: counted, usedBrief: counted, large: { words: w.noForecast }, says: none, saysBrief: none };
    const share = interpolate(w.used, { percent: slipShare(locale, whole > 0 ? used / whole : 1) });
    const late = (on: string) => on > lane.due.on;
    const says = (on: string, of: SlipBasis[]): SlipBit[] => [{ words: landedLateness(locale, on, lane.due), strong: true, ...(late(on) ? { late: true } : {}) }, { words: ` ${slipBasis(locale, of)}` }];
    const also = (on: string, brief: boolean): SlipBit[] => {
      const by = late(on) ? `${locale === 'ar' ? '، ' : ', '}${landedLateness(locale, on, lane.due)}` : '';
      return [{ words: slipDay(at, on, brief), strong: true }, ...(by ? [{ words: by, strong: true, late: true }] : []), { words: ` ${slipBasis(locale, ['plan'], brief)}` }];
    };
    const second = pace && plan && plan !== pace ? plan : null;
    const against = says(first, pace ? (plan === pace ? ['plan', 'pace'] : ['pace']) : ['plan']);
    return {
      ...time,
      used: share,
      usedBrief: share,
      large: { words: slipDay(at, first) },
      says: against,
      saysBrief: against,
      also: second ? also(second, false) : [],
      alsoBrief: second ? also(second, true) : [],
    };
  }
  const { currency, digits } = lane;
  const sum = (minor: bigint | string) => slipSum(locale, minor, digits, currency);
  if (lane.kind === 'work') {
    const share = Number(BigInt(lane.done)) / Math.max(1, Number(BigInt(lane.whole)));
    const worth = interpolate(w.worth, { amount: sum(lane.done) });
    return { ...base, promise: w.all, used: worth, usedBrief: worth, large: { words: interpolate(w.done, { percent: slipShare(locale, share) }) }, says: [{ words: w.atBudget }], saysBrief: [] };
  }
  const budget = BigInt(lane.budget);
  const spentTo = interpolate(w.spent, { amount: sum(lane.spent), date: formatDate(locale, lane.spentTo, 'dayMonth').replaceAll(' ', NBSP) });
  const share = Number(BigInt(lane.spent)) / Math.max(1, Number(budget));
  const { plan, pace } = lane.lands;
  const first = pace ?? plan;
  const money = { ...base, promise: slipLargeSum(locale, budget, digits, currency), used: `${slipShare(locale, share)} · ${spentTo}`, usedBrief: spentTo };
  if (first === null) return { ...money, large: { words: w.noForecast }, says: [{ words: w.starts }], saysBrief: [{ words: w.starts }] };
  const over = (minor: string) => BigInt(minor) > budget;
  const by = BigInt(first) - budget;
  const amount = by === 0n ? w.onIt : interpolate(by > 0n ? w.over : w.under, { amount: sum(by < 0n ? -by : by) });
  const second = pace !== null && plan !== null && plan !== pace ? plan : null;
  /** How far a sum lands from the budget it has just named the currency of. */
  const moreBy = (minor: string) => {
    const apart = BigInt(minor) - budget;
    return apart === 0n ? '' : `${locale === 'ar' ? '، ' : ', '}${interpolate(apart > 0n ? w.over : w.under, { amount: formatNumber(locale, Math.round(Math.abs(unitsOf(apart, digits)))) })}`;
  };
  const also: SlipBit[] = second === null ? [] : [{ words: slipLargeSum(locale, second, digits, currency, budget), strong: true }, ...(moreBy(second) ? [{ words: moreBy(second), strong: true, ...(over(second) ? { late: true } : {}) }] : []), { words: ` ${w.plan}` }];
  const says: SlipBit[] = [{ words: amount, strong: true, ...(over(first) ? { late: true } : {}) }, { words: ` ${pace === null ? w.plan : plan === pace ? w.both : w.pace}` }];
  return {
    ...money,
    // With large text on a phone its currency may take a line of its own.
    large: { words: slipLargeSum(locale, first, digits, currency, budget).replace(/\u00A0(?=[^\d\u00A0]+$)/, ' ') },
    says,
    saysBrief: says,
    also,
    alsoBrief: also,
  };
}

/** One lane as a screen reader hears it: the promise, what is used of it, and where it lands. */
export function postLaneSaid(locale: Locale, { name, promise, used, large, says, also }: PostLaneWords): string {
  const w = slipWords(locale);
  const lands = [`${large.words}${locale === 'ar' ? '، ' : ', '}${slipText(says)}`, ...(also.length ? [slipText(also)] : [])].join('. ');
  return interpolate(w.post.said, { name, promise, used, lands });
}

/** What a screen reader hears for the post: what is measured. Each lane's own words follow it. */
export function postSaid(locale: Locale, lanes: readonly PostLane[]): string {
  const w = slipWords(locale);
  const names = lanes.map(({ kind }, i) => (locale === 'en' && i > 0 ? w.post.lanes[kind].toLowerCase() : w.post.lanes[kind]));
  return interpolate(w.said.post, { lanes: joinList(locale, names) });
}
