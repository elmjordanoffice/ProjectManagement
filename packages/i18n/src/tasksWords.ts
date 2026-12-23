/**
 * What Tasks says (docs/ui/pages/workbench.md section 2). It builds on the Schedule's words, so a late task, a day and a
 * piece that waits read the same on both pages. In Arabic a task is feminine throughout and nothing guesses a person's
 * gender.
 */
import { interpolate, pluralise, type Locale, type Plural } from './format';
import { tasksPageAr } from './messages/tasksPageAr';
import { tasksPageEn } from './messages/tasksPageEn';
import { isolateName, joinList, names as nameList, personName } from './names';
import { scheduleWords } from './scheduleWords';

export function tasksWords(locale: Locale, today: string) {
  const w: typeof tasksPageEn = locale === 'ar' ? tasksPageAr : tasksPageEn;
  const s = scheduleWords(locale, today);
  const count = (message: Plural, n: number, params?: Record<string, string | number>) => pluralise(locale, message, n, params);
  const named = (text: string, name: string, params: Record<string, string | number> = {}) => interpolate(text, { ...params, name: isolateName(locale, name) });
  return {
    ...w,
    schedule: s,
    comma: s.comma,
    day: s.day,
    long: s.long,
    percent: s.percent,
    fill: (text: string, params: Record<string, string | number>) => interpolate(text, params),
    count,
    /** A task's or a phase's name inside a sentence. */
    named,
    person: (text: string, name: string) => interpolate(text, { name: personName(locale, name) }),
    /** People beside their faces, where there is little room: their first names, one after another. */
    briefly: (list: readonly string[]) => (list.length === 1 ? nameList(locale, list) : list.map((name) => personName(locale, name.trim().split(/\s+/)[0]!)).join(s.comma)),
    names: (list: readonly string[], short = false) => nameList(locale, short ? list.map((name) => name.trim().split(/\s+/)[0]!) : list),
    join: (items: readonly string[]) => joinList(locale, items),
    /** One's own work beside the page's name: "1 late, 2 later", or how much is left while none of it is late. */
    ownCount: ({ late, later, waiting }: { late: number; later: number; waiting: number }): string => {
      const all = late + later + waiting;
      if (!late) return all ? count(w.own.open, all) : '';
      // «و» already joins the parts in Arabic, after its comma.
      return [count(w.own.late, late), later ? count(w.own.later, later) : '', waiting ? count(w.own.waiting, waiting) : ''].filter(Boolean).join(s.comma);
    },
    /** What could give, or the work that can't because it decides the end date. Where the names have lines of their own, as in Arabic since most are written the other way, they come apart. */
    gives: ({ canWait, decide }: { canWait: { name: string; until: string } | null; decide: readonly string[] }): { names: readonly string[]; words: string } => {
      const list = canWait ? [canWait.name] : decide;
      const by = w.load.allDecide;
      const text = canWait ? w.load.canWait : list.length === 1 ? by.one : list.length === 2 ? by.two : by.other;
      const inside = list.map((name) => isolateName(locale, name));
      const [whole, after] = text.split('\n') as [string, string?];
      return { names: after ? list : [], words: interpolate(after ?? whole, { name: inside[0] ?? '', names: joinList(locale, inside), date: canWait ? s.long(canWait.until) : '' }) };
    },
    /** Someone and how many others. */
    others: (name: string, more: number) => (more ? count(w.mine.others, more, { name: personName(locale, name) }) : personName(locale, name)),
    lineOf: (days: readonly number[]) => (days.some((d) => d !== days[0]) ? w.load.lineWeek : days[0] === 5 || days[0] === undefined ? w.load.line : count(w.load.lineOf, days[0])),
  };
}

export type TasksWords = ReturnType<typeof tasksWords>;
