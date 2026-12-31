/**
 * What a task says when it is opened (docs/ui/pages/sheets-states.md sections 1 and 2). It builds on the Schedule's own
 * words, so that a late task, a day and a piece that waits read the same in both. In Arabic a task is feminine
 * throughout, a milestone and a date of the contract masculine, and nothing guesses a person's gender.
 */
import { dayOffText } from './dayOff';
import { formatNumber, formatPercent, interpolate, intlTag, isolate, pluralise, type Locale, type Plural } from './format';
import { taskPanelAr } from './messages/taskPanelAr';
import { taskPanelEn } from './messages/taskPanelEn';
import { isolateName, names as nameList, personName } from './names';
import { scheduleWords } from './scheduleWords';
import type { SlipDue } from './slipWords';

export type LinkKind = 'FS' | 'SS' | 'FF' | 'SF';

export function taskPanelWords(locale: Locale, today: string) {
  const w: typeof taskPanelEn = locale === 'ar' ? taskPanelAr : taskPanelEn;
  const s = scheduleWords(locale, today);
  const fill = (text: string, params: Record<string, string | number>) => interpolate(text, params);
  const percent = (n: number) => isolate(formatPercent(locale, n / 100));
  /** English has no plural of its own for two, so a phrase with words for it ("the two tasks") gives them. */
  const count = (message: Plural, n: number, params?: Record<string, string | number>) => pluralise(locale, n === 2 && message.two ? { ...message, other: message.two } : message, n, params);
  return {
    ...w,
    /** The words the Schedule has for the same work: how it stands, what it waits for. */
    schedule: s,
    comma: s.comma,
    day: s.day,
    long: s.long,
    /** The day it is due, or both while the contract gives two. One on a day off is said with its working day: "15 May (a Saturday, so by 13 May)". */
    due: (due: SlipDue) => (due.or ? s.dueDays(due) : due.off ? dayOffText(locale, due.off, { day: s.long }) : s.long(due.on)),
    /** From one day to another, with their month once where they share it: "18 to 31 January". */
    span: (from: string, to: string) => (from === to ? s.long(to) : fill(w.dates.span, { from: from.slice(0, 7) === to.slice(0, 7) ? formatNumber(locale, Number(from.slice(8))) : s.long(from), to: s.long(to) })),
    late: (days: number, or?: number, milestone = false) => s.past(days, or, milestone),
    fill,
    count,
    percent,
    number: (n: number) => formatNumber(locale, n),
    /** A task's, a phase's or a party's name inside a sentence. */
    named: (text: string, name: string, params: Record<string, string | number> = {}) => fill(text, { ...params, name: isolateName(locale, name) }),
    record: (name: string) => isolateName(locale, name),
    /** A person's, which also stays on one line in Arabic. */
    person: (text: string, name: string, params: Record<string, string | number> = {}) => fill(text, { ...params, name: personName(locale, name) }),
    names: (list: readonly string[]) => nameList(locale, list),
    /** Who deleted a task and when, by the reader's own clock, and until when it can come back: that is a day, so it was today or yesterday. */
    deletedBy: ({ by, mine, at, today }: { by: string | null; mine: boolean; at: string; today: boolean }): string => {
      const time = new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(at));
      const { mine: own, by: other, nobody } = w.deleted;
      const text = (mine ? own : by === null ? nobody : other)[today ? 'today' : 'yesterday'];
      return fill(text, { time, name: personName(locale, by ?? '') });
    },
    /** Where a task belongs and what rests on it. */
    belongs: ({ milestone, phase, party, holds }: { milestone: boolean; phase: string | null; party: string | null; holds: boolean }): string => {
      const inside = phase === null ? null : isolateName(locale, phase);
      if (milestone && party !== null) return fill(w.sub.promised, { party: isolateName(locale, party) });
      if (milestone) return inside === null ? w.sub.milestone : fill(w.sub.milestoneIn, { phase: inside });
      if (inside === null) return holds ? w.sub.holdsAlone : '';
      return fill(holds ? w.sub.holds : w.sub.in, { phase: inside });
    },
    /** How two pieces of work are tied, where the later one doesn't simply start once the other is done. */
    tie: (type: LinkKind, lag: number, unit: 'd' | '%'): string => {
      const by = w.order.lag[type];
      if (lag === 0) return by.none;
      const size = Math.abs(lag);
      const gap = unit === '%' ? fill(w.order.share, { percent: percent(size) }) : gapOf(locale, size);
      return fill(lag > 0 ? by.after : by.before, { gap });
    },
    /** What stands before it and after it, as its folded row says it. */
    between: (before: number, after: number): string => {
      const o = w.order;
      if (!before) return after ? count(o.onlyAfter, after) : o.none;
      // «وبعدها» already joins the two.
      return after ? `${count(o.before, before)}${locale === 'ar' ? ' ' : ', '}${count(o.after, after)}` : count(o.before, before);
    },
    /** The files are `null` while they load and `failed` once they didn't: then there is no saying that nothing is there. */
    notesLine: (note: boolean, files: number | null | 'failed'): string => {
      if (files === 'failed') return note ? w.notes.oneUnread : w.notes.unread;
      return [note ? w.notes.one : null, files ? count(w.notes.files, files) : null].filter(Boolean).join(s.comma) || (files === null ? '' : w.notes.none);
    },
    /** What waits on it, and on how many other late tasks as well. */
    waitOn: (n: number, others: number) => count(others === 0 ? w.waits.on : others === 1 ? w.waits.onOther : w.waits.onOthers, n),
  };
}

const GAP: Record<Locale, Plural> = {
  en: { one: '{count} working day', other: '{count} working days' },
  ar: { one: 'بيوم عمل واحد', two: 'بيومي عمل', few: 'بـ{count} أيام عمل', many: 'بـ{count} يوم عمل', other: 'بـ{count} يوم عمل' },
};
/** The room between two tasks, as it stands after "ends" or «انتهائها»: with its own joining letter in Arabic. */
const gapOf = (locale: Locale, days: number) => pluralise(locale, GAP[locale], days);

export type TaskPanelWords = ReturnType<typeof taskPanelWords>;
