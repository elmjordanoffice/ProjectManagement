/**
 * What Today says to someone on the team about their own work (docs/ui/house-style.md section 8), filled by code from
 * messages/mineDayEn.ts and mineDayAr.ts. On an Arabic page the one who asks is «إدارة المشروع»: a Latin name never
 * stands inside a sentence that would need its gender.
 */
import { chainWords } from './chainWords';
import { secondCount } from './counts';
import { dueDays, type DueDay } from './dayOff';
import { dayWords, figured, type Figured, type TwoLines } from './dayWords';
import { formatPercent, interpolate, isolate, pluralise, type Locale, type Plural } from './format';
import type { HeadlineSaid } from './headlines';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { firstName, isolateName, names, personName } from './names';
import { piecesText } from './troubleWords';

const ARABIC_LETTER = /[\u0600-\u06FF]/;

export type Level = keyof typeof en.confidence;

/** What was last said about a piece of work. */
export interface LastSaid {
  percent: number;
  level: Level | null;
  /** When it was said; null where nothing was. */
  on: string | null;
  /** The day given for it. */
  day: string | null;
}

export function mineDayWords(locale: Locale, today: string) {
  const m = locale === 'ar' ? ar : en;
  const w = m.mineDay;
  const { date } = dayWords(locale, today);
  const { dueLine, late } = chainWords(locale, today);
  const due = (of: DueDay) => dueDays(locale, of, date);
  /** Pieces of work inside a sentence, set apart from its own words. */
  const pieces = (of: readonly string[]) => piecesText(locale, of);
  const plural = (forms: Plural, n: number, more?: Record<string, string>) => pluralise(locale, forms, n, more);
  const percent = (of: number) => interpolate(w.said.percent, { percent: isolate(formatPercent(locale, of / 100)) });
  /** A name in its own letters; anyone else is their part in the project. */
  const calls = (name: string | null) => (name !== null && (locale === 'en' || ARABIC_LETTER.test(name)) ? personName(locale, firstName(name)) : null);
  const to = (name: string | null, named: string, manager: string) => (calls(name) === null ? manager : interpolate(named, { name: calls(name)! }));
  return {
    ...w,
    date,
    levels: m.confidence,
    /** How late a piece is, a task or a milestone each in its own words. */
    late,
    /** "Due 18 March", both dates while the contract holds two, its own day where that is a day off. */
    dueOn: (of: DueDay) => dueLine(due(of)),
    allDone: (n: number) => plural(w.lead.allDone, n, { count: secondCount(locale, n, 'feminine') }),
    pastDate: (n: number): Figured => figured(locale, n, plural(w.lead.past, n)),
    /** How many days are left for a piece they were asked about, or that may miss its day. */
    left: (days: number, asked: boolean): Figured => (days > 0 ? figured(locale, days, plural(asked ? w.lead.leftAsked : w.lead.leftUnsure, days)) : { words: asked ? w.lead.askedToday : w.lead.unsureToday }),
    about: (act: string, name: string) => interpolate(w.row.about, { act, name: isolateName(locale, name) }),
    lines: ({ one, two }: TwoLines, on?: string): HeadlineSaid => ({ lines: [one, on ? interpolate(two, { date: date(on) }) : two] }),
    /** Both dates while the contract holds two. On a day off the question is about the working day before it, which is the day to be done by. */
    holds: (on: string, or: string | null) => interpolate(w.ask.holds, { date: due({ on, or }) }),
    askedBy: (name: string, on: string) => interpolate(on === today ? w.asked.today : w.asked.on, { name: calls(name) ?? w.manager, date: date(on) }),
    /** How far it is, and what was last said of it: two parts, so a line can break between them. */
    lastSaid: ({ percent: done, level: sure, on, day }: LastSaid): string[] => {
      if (done === 100) return [w.said.done];
      const last = on === null ? null : day !== null ? interpolate(on === today ? w.said.dayToday : w.said.day, { day: date(day), date: date(on) }) : sure !== null ? interpolate(on === today ? w.said.levelToday : w.said.level, { level: w.said.levels[sure], date: date(on) }) : null;
      // Where nothing stands before it, it begins the line.
      if (last !== null && done === 0) return [last[0]!.toUpperCase() + last.slice(1)];
      return [percent(done), ...(last ? [last] : [])];
    },
    percent,
    /** An answer to "How far is it?": the figure alone. */
    share: (of: number) => formatPercent(locale, of / 100),
    send: (name: string | null) => to(name, w.ask.send, w.ask.sendManager),
    sees: (name: string | null) => to(name, w.ask.sees, w.ask.seesManager),
    has: (name: string | null, done: boolean) => (done ? to(name, w.told.knows, w.told.knowsManager) : to(name, w.told.has, w.told.hasManager)),
    /** What can start after it, and what else that waits for. */
    then: (others: readonly string[]) => (others.length === 0 ? w.told.then : interpolate(others.length === 1 ? w.told.thenOnce : w.told.thenOnceAll, { names: pieces(others) })),
    /** The same as a sentence of its own, naming what starts. */
    nextStarts: (name: string, others: readonly string[]) => interpolate(others.length === 0 ? w.told.next : others.length === 1 ? w.told.nextOnce : w.told.nextOnceAll, { name: pieces([name]), names: pieces(others) }),
    /** The same in two lines of a phone, where a day is being chosen: what waits before there is one, and how many more it waits for after. */
    waitsForIt: (name: string) => interpolate(m.feel.waitsForIt, { name: pieces([name]) }),
    nextStartsShort: (name: string, others: number) => (others === 0 ? interpolate(w.told.next, { name: pieces([name]) }) : plural(m.feel.startsWithMore, others, { name: pieces([name]) })),
    /** "19 commitments wait on your late task". The second count is a word, so two figures never compete. */
    waitsOnYours: (held: number, late: number): Figured => figured(locale, held, plural(w.held.count, held, { on: plural(w.held.on, late, { count: secondCount(locale, late, 'feminine') }) })),
    allOf: (n: number) => plural(w.all, n),
    owedTo: (party: string, client: boolean) => (client && locale === 'ar' ? w.row.owedClient : interpolate(w.row.owed, { party: isolateName(locale, party) })),
    ends: (on: string) => interpolate(w.row.ends, { date: date(on) }),
    with: (people: readonly string[]) => interpolate(w.row.with, { names: names(locale, people) }),
    yoursWaits: (name: string) => interpolate(w.row.yoursWaits, { name: pieces([name]) }),
    others: (n: number) => plural(w.otherProjects, n, locale === 'en' ? { count: secondCount(locale, n) } : undefined),
  };
}

export type MineDayWords = ReturnType<typeof mineDayWords>;
