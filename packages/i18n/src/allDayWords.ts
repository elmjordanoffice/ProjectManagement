/**
 * What Today over several projects says beside each matter's own words (docs/ui/house-style.md section 8), filled by code
 * from messages/allDayEn.ts and allDayAr.ts. Who waits is a number here and never a name: nothing on this page joins one
 * person's records on two projects (docs/one-today.md section 7).
 */
import { bothDays } from './bothDays';
import { secondCount } from './counts';
import { dayWords } from './dayWords';
import { formatDate, interpolate, intlTag, pluralise, type Locale, type Plural } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { isolateName, names, personName } from './names';

const DAY = 86_400_000;
const daysTo = (today: string, on: string) => Math.round((Date.parse(on) - Date.parse(today)) / DAY);
const capital = (words: string) => `${words[0]!.toUpperCase()}${words.slice(1)}`;

/** A moment of a sprint against today: "ends tomorrow", "starts on Sunday", "ended on 5 March". */
type Moment = { today: string; tomorrow: string; on: string; past: string };

export function allDayWords(locale: Locale, today: string) {
  const w = (locale === 'ar' ? ar : en).allDay;
  const { date } = dayWords(locale, today);
  const plural = (forms: Plural, n: number, more?: Record<string, string>) => pluralise(locale, forms, n, more);
  /** Within the week a day is called by its name; later, or once it has passed, by its date. */
  const named = (on: string) => {
    const days = daysTo(today, on);
    return days > 1 && days < 7 ? new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(on)) : date(on);
  };
  const moment = (forms: Moment, number: number, on: string) => {
    const days = daysTo(today, on);
    const day = locale === 'ar' ? (days > 1 && days < 7 ? `يوم ${named(on)}` : `في ${named(on)}`) : named(on);
    return interpolate(days === 0 ? forms.today : days === 1 ? forms.tomorrow : days < 0 ? forms.past : forms.on, { number: String(number), day });
  };
  return {
    ...w,
    /** The column of days: what is late, what is for today or was before it, and the rest by its date. */
    day: ({ state, on }: { state: 'late' | 'open'; on: string | null }): string =>
      state === 'late' ? w.when.late : on === null ? w.when.any : on <= today ? w.when.today : interpolate(w.when.by, { date: formatDate(locale, on, on.slice(0, 4) === today.slice(0, 4) ? 'short' : 'medium') }),
    /** The same behind the project's name, on a line of its own: "Qamar patient portal, by 15 March". */
    byDay: (on: string): string => (on <= today ? w.when.today : interpolate(w.when.byDay, { date: date(on) })),
    /** Which couldn't be loaded, where there is room for no more. */
    notLoaded: (list: readonly string[]) => interpolate(w.notLoaded, { names: names(locale, list) }),
    /** What couldn't be read, and what follows from it, a line each. */
    lostOf: (list: readonly string[]): string[] => plural(w.lost, list.length, { names: names(locale, list) }).split('\n'),
    projectsOf: (n: number) => plural(w.projects, n, { count: secondCount(locale, n) }),
    askedOf: (tasks: number) => plural(w.asked, tasks),
    dueOf: (on: string, or: string | null) => interpolate(w.due, { date: bothDays(locale, on, or, { day: date }) }),
    moreOf: (n: number) => plural(w.more, n),
    askedByOf: (name: string, on: string) => interpolate(on >= today ? w.askedBy.today : w.askedBy.on, { name: personName(locale, name), date: date(on) }),
    /** Where moving the unfinished work puts go-live. */
    movesOf: ({ before, after }: { before: string; after: string }) => interpolate(after === before ? w.moves.stays : w.moves.to, { date: date(after) }),
    ends: (number: number, on: string) => moment(w.sprint.ends, number, on),
    starts: (number: number, on: string) => moment(w.sprint.starts, number, on),
    overOf: (number: number) => interpolate(w.sprint.over, { number: String(number) }),
    aboutOf: (act: string, what: string) => interpolate(w.act.about, { act, what }),
    waiting: (n: number) => plural(w.waits.people, n),
    /** What hasn't been heard of a record, and since when. */
    silent: (of: 'checkIn' | 'word', since: string | null) => (since ? interpolate(w.silence[of].since, { date: date(since) }) : w.silence[of].never),
    sentOn: (on: string) => interpolate(w.silence.reply, { date: date(on) }),
    /** What needs the reader beyond the rows that stand on the page. */
    moreThings: (n: number) => plural(w.moreThings, n),
    /** "Two more". */
    moreLessons: (n: number) => plural(w.lesson.more, n, { count: locale === 'en' ? capital(secondCount(locale, n)) : String(n) }),
    fromFor: (from: string, to: string) => interpolate(w.lesson.from, { from: isolateName(locale, from), to: isolateName(locale, to) }),
  };
}

export type AllDayWords = ReturnType<typeof allDayWords>;
