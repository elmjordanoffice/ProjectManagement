/**
 * What Today says of the thing in hand, of those that wait behind it, of what was done, and of the day when nothing is left
 * (docs/one-today.md section 5.3), filled by code from messages/handEn.ts and handAr.ts. A figure stands before its words, so
 * those never say the number again.
 */
import { bothDays } from './bothDays';
import { dueDays, ownDay, type DueDay } from './dayOff';
import { dayWords, figured, type Figured } from './dayWords';
import { formatNumber, interpolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { firstName, isolateName, joinList, names, personName } from './names';
import { daysPast } from './scopePageWords';

/** A record that waits as a line, by the kind it is of. */
export type LineKind = keyof typeof en.hand.kind;
/** What is put off under a short name of its own. */
export type PutOff = { of: 'questions'; who: string | null } | { of: 'unassigned' | 'past_contract' | 'unlinked' | 'replan' | 'late' } | { of: 'named'; name: string };

const ARABIC_LETTER = /[\u0600-\u06FF]/;
/** As many people as a line names before it counts the rest. */
const NAMED = 2;

interface NamedDay {
  name: string;
  on: string;
  /** The other day the contract gives for the same thing. */
  or?: string | null | undefined;
}

export function handWords(locale: Locale, today: string) {
  const { hand: w } = locale === 'ar' ? ar : en;
  const { date, late } = dayWords(locale, today);
  const plural = (forms: Parameters<typeof pluralise>[1], n: number, more?: Record<string, string>) => pluralise(locale, forms, n, more);
  const count = (n: number) => formatNumber(locale, n);
  const daysTo = (on: string) => daysPast(today, on);
  /** Someone by their first name, where the page's letters can say it. */
  const calls = (name: string | null) => (name !== null && (locale === 'en' || ARABIC_LETTER.test(name)) ? personName(locale, firstName(name)) : null);
  /** The whole of a line that is drawn, for whoever hears the page. */
  const lineSaid = (first: string, last: string, dates: readonly NamedDay[]) =>
    interpolate(w.calm.said, {
      first: date(first),
      last: date(last),
      today: date(today),
      dates: joinList(locale, dates.map((d) => interpolate(w.calm.dated, { name: isolateName(locale, d.name), date: bothDays(locale, d.on, d.or, { day: date }) }))),
    });
  return {
    ...w,
    date,
    more: (n: number) => interpolate(w.more, { count: count(n) }),
    moreTasks: (n: number) => plural(w.moreTasks, n),
    /** `label`: as its register numbers it; one that has no number yet goes without. */
    kindOf: (kind: LineKind, label: string | null = null) => interpolate(w.kind[kind], { label: label ?? '' }).replace(/\s+(?=[,،]|$)/, ''),
    /** The day something is due by, at the end of its line, and once that has passed, how late it is. `work`: it is a task, or anything else Arabic says "late" of as it does of one. */
    byDay: (on: string, work = false): { words: string; late: boolean } => {
      const days = daysTo(on);
      return { words: days < 0 ? late(-days, !work) : days === 0 ? w.today : interpolate(w.by, { date: date(on) }), late: days < 0 };
    },
    doneMore: (n: number) => plural(w.done.more, n),
    /** Put off, a thing is said by its name: the words of the press alone would name nothing. */
    putOff: (what: PutOff, daily: boolean) => {
      const { short } = w.done;
      const called = what.of === 'questions' ? (calls(what.who) === null ? short.questionsClient : interpolate(short.questions, { name: calls(what.who)! })) : what.of === 'named' ? what.name : short[what.of];
      return interpolate(daily ? w.done.notToday : w.done.notNow, { what: called });
    },
    markedMet: (name: string) => interpolate(w.done.marked, { name: isolateName(locale, name) }),
    /** Why what was asked can't be taken back: they have said. */
    haveAnswered: (people: readonly string[]) => plural(w.done.answered, people.length, { names: names(locale, people.map(firstName)) }),
    questionsFor: (n: number, who: string | null): Figured => {
      const words = plural(w.questions.of, n, { for: calls(who) === null ? w.questions.client : interpolate(w.questions.named, { name: calls(who)! }) });
      return n === 1 ? { words } : figured(locale, n, words);
    },
    planned: (n: number): Figured => figured(locale, n, plural(w.replan.planned, n)),
    /** Whose work gets new days: the first two by name, and how many more. */
    newDays: (people: readonly string[]) => {
      const few = people.length > NAMED + 1 ? people.slice(0, NAMED) : people;
      const said = names(locale, few.map(firstName));
      return interpolate(w.replan.people, { names: people.length > few.length ? plural(w.replan.peopleMore, people.length - few.length, { names: few.length === NAMED && locale === 'en' ? few.map((one) => personName(locale, firstName(one))).join(', ') : said }) : said });
    },
    /** How long there is for a decision. One that has no day, or whose day is past, is only named. */
    toDecide: (by: string | null): Figured => {
      const days = by === null ? null : daysTo(by);
      return days === null || days < 0 ? { words: w.decision.toMake } : days === 0 ? { words: w.decision.dueToday } : figured(locale, days, plural(w.decision.left, days));
    },
    asked: (people: readonly string[]) => interpolate(w.decision.asked, { names: names(locale, people) }),
    decided: (option: string) => interpolate(w.decision.decided, { option: isolateName(locale, option) }),
    deciding: (option: string) => interpolate(w.decision.choosing, { option: isolateName(locale, option) }),
    /** Who can read it, before it is made. */
    readers: (people: readonly string[]) => (people.length ? plural(w.decision.readers, people.length, { names: names(locale, people) }) : w.decision.managersOnly),
    setTo: (on: string) => interpolate(w.newDay.to, { date: date(on) }),
    /** A register's entry that is over, by what ended it. */
    ended: (how: keyof typeof w.entry.ended, name: string) => interpolate(w.entry.ended[how], { name: isolateName(locale, name) }),
    /** One that goes on, with the day it is looked at again or needed by. */
    goesOn: (kind: keyof typeof w.entry.next, on: string, name: string) => interpolate(w.entry.next[kind], { date: date(on), name: isolateName(locale, name) }),
    /** Whom a change request came from, and on which day. */
    cameFrom: (name: string | null, on: string) => (name ? interpolate(w.request.from, { name: personName(locale, name), date: date(on) }) : interpolate(w.request.came, { date: date(on) })),
    answerBy: (on: string, name: string) => interpolate(w.request.by, { date: date(on), name: isolateName(locale, name) }),
    noAnswer: (party: string) => interpolate(w.delivery.silent, { party: isolateName(locale, party) }),
    /** What was written down as the answer to a delivery, and that its payment request was drafted on it. */
    answeredFor: (how: keyof typeof w.delivery.said, name: string, drafted: boolean) => {
      const said = interpolate(w.delivery.said[how], { name: isolateName(locale, name) });
      return drafted ? interpolate(w.delivery.drafted, { said }) : said;
    },
    /** How far off the contract's next date is, and the day it falls on. */
    nextOn: (of: DueDay): Figured => {
      const days = daysTo(ownDay(of));
      const at = { date: dueDays(locale, of, date) };
      return days === 0 ? { words: interpolate(w.next.today, at) } : figured(locale, days, plural(w.next.left, days, at));
    },
    /** How far off the next date is, and whose: the contract's, the reader's own, or neither where it was first agreed or the reader can't read where the contract gives it. */
    calmUntil: (on: string, whose: 'contract' | 'yours' | 'next' = 'contract'): Figured => {
      const days = daysTo(on);
      const said = w.calm[whose];
      return days === 0 ? { words: said.today } : figured(locale, days, plural(said.until, days));
    },
    calmContract: (day: string) => interpolate(w.calm.contractDay, { date: day }),
    calmSaid: lineSaid,
    /** What a project that was just started says of itself: its two days, or the last where the first isn't set. */
    beganRuns: (from: string | null, to: string) => interpolate(from ? w.began.runs : w.began.until, { from: from ? date(from) : '', to: date(to) }),
    beganSaid: (first: string, last: string, dates: readonly NamedDay[] = []) => (dates.length ? lineSaid(first, last, dates) : interpolate(w.began.said, { first: date(first), last: date(last), today: date(today) })),
    beganOpen: (dates: number) => plural(w.began.open, dates),
    acceptedNamed: (name: string) => interpolate(w.accepted.named, { name }),
    has: (party: string) => interpolate(w.accepted.has, { party: isolateName(locale, party) }),
    acceptedHas: (party: string) => interpolate(w.accepted.acceptedHas, { party: isolateName(locale, party) }),
  };
}

export type HandWords = ReturnType<typeof handWords>;
