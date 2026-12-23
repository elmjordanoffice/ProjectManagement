/**
 * The words of the shared visuals: the values on their marks and the accessible names that state
 * their answers (docs/design-system.md section 14.5). Kept apart from the drawing so they can be
 * tested without a renderer.
 */
import type { Delivered } from '@almodeer/domain';
import { contractDateText, deliveredText, doneText, expectedText, formatNumber, interpolate, intlTag, pluralise, type DateLength, type Locale, type Messages } from '@almodeer/i18n';
import { workloadRing, type MilestoneState, type StageState, type WorkCounts } from '@almodeer/charts';
import { day, days } from '../plan/format';

export interface Words {
  m: Messages;
  locale: Locale;
}

const n = (w: Words, value: number) => formatNumber(w.locale, value);

export function todayRingWords(w: Words, handled: number, total: number): { value: string; name: string } {
  const params = { handled: n(w, handled), total: n(w, total) };
  return { value: interpolate(w.m.visuals.todayRing.value, params), name: interpolate(w.m.visuals.todayRing.name, params) };
}

export interface WorkBarWords {
  done: string;
  onTrack: string;
  /** The late and the at-risk parts together: "5 late, 3 at risk". */
  trouble: string;
  late: string;
  atRisk: string;
  later: string | null;
  /** "Done 4, on track 0, late 5, at risk 3. 16 start later." */
  summary: string;
}

export function workBarWords(w: Words, counts: WorkCounts): WorkBarWords {
  const v = w.m.visuals.workBar;
  const later = counts.later ?? 0;
  const main = interpolate(v.summary, {
    done: n(w, counts.done),
    onTrack: n(w, counts.onTrack),
    late: n(w, counts.late),
    atRisk: n(w, counts.atRisk),
  });
  return {
    done: interpolate(v.done, { count: n(w, counts.done) }),
    onTrack: interpolate(v.onTrack, { count: n(w, counts.onTrack) }),
    trouble: interpolate(v.trouble, { late: n(w, counts.late), atRisk: n(w, counts.atRisk) }),
    late: interpolate(v.latePart, { count: n(w, counts.late) }),
    atRisk: interpolate(v.atRiskPart, { count: n(w, counts.atRisk) }),
    later: later > 0 ? pluralise(w.locale, v.later, later) : null,
    summary: later > 0 ? `${main} ${pluralise(w.locale, v.summaryLater, later)}` : main,
  };
}

/** The dates of a milestone's row on a track that draws when things are expected (`expectedTrack` in src/plan/finishDates.ts). */
export interface MilestoneRowDates {
  done: boolean;
  /** Delivered and waiting for its party (E168): said in place of when it is expected. */
  delivered?: Delivered | null;
  /** The day it was done; for an open one, the day it is drawn on. */
  date: string | null;
  due?: string | null;
  other?: { date: string } | null;
  restToPlan?: string | null;
  atPace?: string | null;
}

/** When an open milestone is expected, each date with what it rests on: "26 Sep 2027 if the rest goes to plan, or 8 Dec 2027 at the pace so far"; null with no day to give. */
export const milestoneExpected = (w: Words, m: MilestoneRowDates, length: DateLength): string | null => expectedText(w.locale, { restToPlan: m.restToPlan ?? null, atPace: m.atPace ?? null }, length);

/**
 * A milestone's row on such a track: "Done 4 Feb", or "Expected 4 Apr if the rest goes to plan · due 7 Mar",
 * with both contract dates while the contract gives two. No date is said without what it rests on.
 */
export function milestoneRow(w: Words, m: MilestoneRowDates): string {
  if (m.done) return doneText(w.locale, m.date, 'short');
  if (m.delivered) return deliveredText(w.locale, m.delivered, { length: 'short' });
  const expected = milestoneExpected(w, m, 'short');
  const due = m.due ? contractDateText(w.locale, { due: m.due, other: m.other ?? null }, { length: 'short', start: !expected }) : null;
  const v = w.m.visuals.milestones;
  if (!expected) return due ?? '';
  return due ? interpolate(v.expectedDue, { expected, due }) : interpolate(v.expected, { expected });
}

/** A milestone read out: done on its date, or, still open, planned for its date or, on a track of expected dates, expected on it (`milestoneExpected`). */
export function milestoneName(w: Words, mark: { name: string; date: string; state: MilestoneState; late: boolean; delivered?: Delivered | null }, dates: 'planned' | 'expected' = 'planned'): string {
  const v = w.m.visuals.milestones;
  if (mark.delivered && mark.state !== 'done') return interpolate(w.m.visuals.withWord, { text: mark.name, word: deliveredText(w.locale, mark.delivered, { length: 'medium' }) });
  const expected = dates === 'expected';
  const template = mark.state === 'done' ? v.done : mark.late ? (expected ? v.lateExpected : v.lateMark) : mark.state === 'now' ? (expected ? v.nowExpected : v.now) : expected ? v.upcomingExpected : v.upcoming;
  return interpolate(template, { name: mark.name, date: mark.date });
}

/**
 * The milestone track's title while the Schedule has no milestone: those who edit the Schedule are
 * asked to add one; everyone else, who cannot, reads that there is none yet.
 */
export function milestoneTrackEmpty(w: Words, canAdd: boolean): string {
  return canAdd ? w.m.todayScreen.trackEmpty : w.m.todayScreen.trackNone;
}

export function milestoneSummary(w: Words, done: number, total: number, next?: { name: string; date: string } | null, dates: 'planned' | 'expected' = 'planned'): string {
  const v = w.m.visuals.milestones;
  const count = pluralise(w.locale, v.summary, total, { done: n(w, done) });
  return next ? `${count} ${interpolate(dates === 'expected' ? v.nextExpected : v.next, next)}` : count;
}

/** Days of work assigned in a week, against the days the person can work in it. */
export interface WeekDays {
  assigned: number;
  capacity: number;
}

/**
 * A week's work against its working days, in the one wording every page uses: "5 of 5 working days", and,
 * with more work than days, "10 days of work in a 5-day week". It never says free: the days a person can
 * work are not the days they have left.
 */
export function weekLoad(w: Words, week: WeekDays): string {
  const tasks = w.m.tasks;
  const phrase = week.assigned <= week.capacity ? tasks.capacity : week.capacity === 0 ? tasks.noWorkingDays : tasks.overCapacity;
  return pluralise(w.locale, phrase, week.assigned, { capacity: n(w, week.capacity) });
}

/**
 * The warning of a week with more work than days: `phrase` with the week's figures, then how much of the work
 * waits for earlier work, so nobody is asked about a load that cannot fall in that week.
 */
export function overloadText(w: Words, phrase: string, week: { start: string; assignedDays: number; capacityDays: number; waitingDays: number }, name = ''): string {
  const over = interpolate(phrase, { name, date: day(w.locale, week.start), days: days(w.locale, w.m, week.assignedDays), capacity: days(w.locale, w.m, week.capacityDays) });
  return week.waitingDays > 0 ? `${over} ${pluralise(w.locale, w.m.tasks.warningWaits, week.waitingDays)}` : over;
}

export interface PersonWeek {
  name: string;
  assigned?: number | null;
  capacity?: number | null;
  /** The week after, where the page shows both, as Health counts them. */
  next?: WeekDays | null;
  reason?: string | null;
}

/** Whether a person has more work than days this week, or next week where the page shows it. */
export const isOver = (p: Pick<PersonWeek, 'assigned' | 'capacity' | 'next'>): boolean =>
  (p.assigned != null && p.capacity != null && p.assigned > p.capacity) || (!!p.next && p.next.assigned > p.next.capacity);

/** The word under a person's ring, always with its week: "Full this week, over next week"; null while there is room. */
function weekWord(w: Words, state: string | null, nextOver: boolean): string | null {
  const v = w.m.visuals.people;
  if (state === 'over') return nextOver ? v.overBoth : v.over;
  if (state === 'full') return nextOver ? v.fullThenOver : v.full;
  return nextOver ? v.overNext : null;
}

/**
 * A person's name with their planned week, and a word when the week is full or over. What the
 * visual shows under the avatar (the name, that word and why they need the reader) comes first and
 * in that order, so the name read out contains the words on screen (WCAG 2.5.3); the week follows.
 */
export function personWords(w: Words, person: PersonWeek): { load: string | null; word: string | null; name: string } {
  const v = w.m.visuals.people;
  const week = person.assigned != null && person.capacity != null ? { assigned: person.assigned, capacity: person.capacity } : null;
  const said = (days: WeekDays) => (days.assigned === 0 ? v.noWork : weekLoad(w, days));
  let load: string | null = null;
  if (week && person.next && week.assigned + person.next.assigned > 0) load = interpolate(v.loadBoth, { load: said(week), next: said(person.next) });
  else if (week) load = week.assigned === 0 ? v.noLoad : interpolate(v.load, { load: said(week) });
  const word = weekWord(w, week ? workloadRing(week.assigned, week.capacity).state : null, !!person.next && person.next.assigned > person.next.capacity);
  const shown = [word, person.reason].reduce<string>((text, extra) => (extra ? interpolate(w.m.visuals.withWord, { text, word: extra }) : text), person.name);
  return { load, word, name: load ? interpolate(v.name, { name: shown, load }) : shown };
}

/** The people card's title: who waits on the reader and whom to talk to, each set with its own count. */
export function peopleTitle(w: Words, waiting: number, talk: number): string {
  const s = w.m.todayScreen;
  if (waiting === 0) return pluralise(w.locale, w.m.today.people, talk);
  const wait = pluralise(w.locale, s.peopleWaiting, waiting);
  return talk === 0 ? wait : interpolate(s.peopleBoth, { waiting: wait, talk: pluralise(w.locale, s.peopleTalk, talk) });
}

export function chainItemName(w: Words, item: { name: string; owner: string; date?: string | null; told?: 'late' | 'waiting' }): string {
  const v = w.m.visuals.chain;
  if (!item.date) return interpolate(v.itemNoDate, { name: item.name, owner: item.owner });
  const template = item.told === 'late' ? v.itemLate : item.told === 'waiting' ? v.itemWaiting : v.item;
  return interpolate(template, { name: item.name, owner: item.owner, date: item.date });
}

/** "Stage 2 of 4, with Delivering next." `current` counts from 0. */
export function lifecycleTitle(w: Words, current: number, names: readonly string[]): string {
  const v = w.m.visuals.lifecycle;
  const index = Math.min(Math.max(current, 0), names.length - 1);
  const next = names[index + 1];
  const params = { index: n(w, index + 1), total: n(w, names.length) };
  return next ? interpolate(v.title, { ...params, next }) : interpolate(v.titleLast, params);
}

export function stageWords(w: Words, stage: { name: string; state: StageState; readiness?: string | null }): string {
  const state = { done: w.m.stagesPage.done, current: w.m.stagesPage.now, ahead: w.m.stagesPage.ahead }[stage.state];
  return stage.readiness
    ? interpolate(w.m.visuals.lifecycle.stageReadiness, { stage: stage.name, state, readiness: stage.readiness })
    : interpolate(w.m.visuals.lifecycle.stage, { stage: stage.name, state });
}

/** The words for a step of the risk map's scales: low, medium and high on 3 by 3, the step's number on 5 by 5. */
export function riskStep(w: Words, step: number, grid: 3 | 5): string {
  if (grid === 5) return n(w, step);
  const bands = w.m.visuals.riskMap.bands;
  return step === 1 ? bands.low : step === 2 ? bands.medium : bands.high;
}

export function riskCellName(w: Words, cell: { likelihood: string; impact: string; count: number; attention: 'overdue' | 'incomplete' | null }): string {
  const v = w.m.visuals.riskMap;
  const text = pluralise(w.locale, v.cell, cell.count, { likelihood: cell.likelihood, impact: cell.impact });
  return cell.attention ? interpolate(w.m.visuals.withWord, { text, word: v[cell.attention] }) : text;
}

export function riskSummary(w: Words, count: number): string {
  return count === 0 ? w.m.visuals.riskMap.empty : pluralise(w.locale, w.m.visuals.riskMap.summary, count);
}

export function thumbnailName(w: Words, tile: { title: string; kind: string; state?: string | null }): string {
  const v = w.m.visuals.thumbnails;
  return tile.state ? interpolate(v.tile, { title: tile.title, kind: tile.kind, state: tile.state }) : interpolate(v.tileNoState, { title: tile.title, kind: tile.kind });
}

/** A time of day as the person reads it ("09:30"), from minutes after midnight. */
export function clock(locale: Locale, minutes: number): string {
  const date = new Date(Date.UTC(2000, 0, 1, Math.floor(minutes / 60), minutes % 60));
  return new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' }).format(date);
}

/** A day's short name ("Mon", «الاثنين»), for the heading of its column. */
export function weekday(locale: Locale, iso: string): string {
  return new Intl.DateTimeFormat(intlTag(locale), { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
}

export function timeBlockName(w: Words, item: { title: string; start?: number | null; end?: number | null }): string {
  const v = w.m.visuals.timeBlocks;
  const time =
    item.start == null
      ? v.allDay
      : item.end != null && item.end > item.start
        ? interpolate(v.span, { start: clock(w.locale, item.start), end: clock(w.locale, item.end) })
        : clock(w.locale, item.start);
  return interpolate(v.block, { time, title: item.title });
}

/** The cards a stack shows: the first `max` until it is opened, then all of them. */
export function stackWindow<T>(items: readonly T[], max: number, open: boolean): { shown: T[]; hidden: number } {
  const shown = open ? [...items] : items.slice(0, Math.max(0, max));
  return { shown, hidden: items.length - shown.length };
}
