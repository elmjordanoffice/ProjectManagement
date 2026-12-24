/**
 * What a project's Today says to the people who run it (docs/ui/house-style.md section 8): every line that counts, names
 * or dates something, filled by code from messages/dayEn.ts and dayAr.ts. A date says its year only where it isn't the
 * project's own. On an Arabic page a Latin name never stands inside an address to the reader: the greeting goes without
 * it, and the client is «العميل».
 */
import { secondCount } from './counts';
import { formatDate, interpolate, intlTag, pluralise, type Locale } from './format';
import type { HeadlineSaid } from './headlines';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { isolateName, joinList, names, personName } from './names';

const NB = '\u00a0';
const ARABIC_LETTER = /[\u0600-\u06FF]/;
const inOwnLetters = (locale: Locale, name: string) => locale === 'en' || ARABIC_LETTER.test(name);
/** "Salma" of "Salma Rahman". */
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

export interface TwoLines {
  one: string;
  two: string;
}

/** A question to the client as its letter needs it. */
export interface LetterQuestion {
  text: string;
  /** Where its words stand, as the letter's own language says it. */
  clauses: readonly string[];
  neededBy: string | null;
  answer?: string | null;
}

export function dayWords(locale: Locale, today: string) {
  const messages = locale === 'ar' ? ar : en;
  const w = messages.day;
  const date = (on: string) => formatDate(locale, on, on.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'long').replaceAll(' ', NB);
  const whose = (list: readonly string[]) => names(locale, list);
  /** A company as a sentence names it. An Arabic one says «العميل» where the name is in Latin letters. */
  const party = (name: string | null, client: boolean) => (name !== null && (inOwnLetters(locale, name) || !client) ? isolateName(locale, name) : w.client);
  const plural = (forms: Parameters<typeof pluralise>[1], n: number, more?: Record<string, string>) => pluralise(locale, forms, n, more);
  return {
    ...w,
    comma: locale === 'ar' ? '، ' : ', ',
    /** Two answers the contract gives: "15 June or 22 June". */
    either: (list: readonly string[]) => joinList(locale, list.map((words) => (locale === 'en' && list[0] !== words && /^[A-Z][a-z]/.test(words) ? words[0]!.toLowerCase() + words.slice(1) : words)), 'or'),
    date,
    party,
    /** The two lines of a form, as `LargeThing` takes them. */
    lines: ({ one, two }: TwoLines): HeadlineSaid => ({ lines: [one, two] }),
    /** By the reader's own clock: morning from 4 until noon, afternoon until 5, so a late night is still evening. */
    greet: (hour: number, name: string): string => {
      const greeting = hour >= 4 && hour < 12 ? w.greeting.morning : hour >= 12 && hour < 17 ? w.greeting.afternoon : w.greeting.evening;
      const first = firstName(name);
      return first && inOwnLetters(locale, first) ? interpolate(w.greeting.named, { greeting, name: first }) : greeting;
    },
    /** "Wednesday 10 March", «الأربعاء 10 مارس». */
    day: (on: string) => `${new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(on))} ${date(on)}`,
    askFor: (people: readonly string[]) =>
      people.length === 2 ? w.ask.both : people.length === 1 ? interpolate(w.ask.one, { names: personName(locale, firstName(people[0]!)) }) : interpolate(w.ask.all, { count: String(people.length) }),
    askNote: (people: number) => (people === 2 ? w.ask.questionBoth : w.ask.question),
    asked: (people: readonly string[]) => interpolate(w.ask.asked, { names: whose(people.map(firstName)) }),
    askedInPerson: (people: readonly string[]) => interpolate(w.ask.askedInPerson, { names: whose(people.map(firstName)) }),
    noAccount: (people: readonly string[]) => interpolate(w.ask.noAccount, { names: whose(people) }),
    stands: (people: readonly string[], on: string) => interpolate(w.ask.stands, { names: whose(people), date: date(on) }),
    gives: (name: string, on: string) => interpolate(w.ask.gives, { name: personName(locale, name), date: date(on) }),
    openTasks: (n: number) => plural(w.ask.open, n),
    /** What was last recorded from another company. It follows the answers given on the page. */
    heard: ({ on, party: who, client, short }: { on: string | null; party: string; client: boolean; short?: boolean }) =>
      on === today ? w.questions.today : on === null ? interpolate(short ? w.questions.neverShort : w.questions.never, { party: party(who, client) }) : interpolate(short ? w.questions.sinceShort : w.questions.since, { party: party(who, client), date: date(on) }),
    messageTo: (person: string | null) => (person && inOwnLetters(locale, person) ? interpolate(w.questions.message, { name: firstName(person) }) : w.questions.messageClient),
    needed: (days: number) => (days === 0 ? w.questions.neededToday : days > 0 ? plural(w.questions.neededIn, days) : plural(w.questions.neededAgo, -days)),
    /** The days left to a date, or gone since it: the length, and the rest of the line. */
    left: (days: number, on: string) => ({ long: plural(w.questions.days, Math.abs(days)), words: interpolate(days < 0 ? w.questions.sinceNeeded : w.questions.untilNeeded, { date: date(on) }) }),
    waitsForIt: (things: readonly string[]) => interpolate(w.questions.stopsAll, { things: joinList(locale, things.map((t) => isolateName(locale, t.replace(/\.$/, '')))) }),
    answerOf: (who: string, client: boolean) => interpolate(w.questions.field, { party: party(who, client) }),
    allRecorded: (n: number) => plural(w.questions.allRecorded, n),
    moveTasks: (n: number) => plural(w.replan.move, n),
    tasksMoved: (n: number) => plural(w.replan.moved, n),
    seeAll: (n: number) => plural(w.replan.all, n),
    bringsBack: (on: string, short: boolean) => interpolate(short ? w.replan.backShort : w.replan.back, { date: date(on) }),
    decidedOn: (on: string, because: boolean) => interpolate(because ? w.look.because : w.look.decided, { date: date(on) }),
    turnedOut: (outcome: string) => interpolate(w.look.did, { outcome: locale === 'en' ? outcome.toLowerCase() : outcome }),
    fill: (text: string, values: Record<string, string>) => interpolate(text, values),
    person: (name: string) => personName(locale, name),
    unread: (n: number) => plural(w.foot.unread, n),
    toCheck: (kind: string, n: number) => interpolate(w.facts.toCheck, { kind, count: String(n) }),
    /** Undated work, after its own number. */
    laterOf: (kind: keyof typeof w.later, n: number, plan?: string) => plural(w.later[kind], n, plan ? { plan } : undefined),
    status: (name: string) => interpolate(w.coming.status, { status: name }),
    /** The next date by the name of what falls on it, which may be longer than its line. */
    dateOf: (name: string) => interpolate(w.clear.named, { name: isolateName(locale, name) }),
    inSchedule: (name: string) => interpolate(w.clear.schedule, { name: isolateName(locale, name) }),
    plannedFromDay: (on: string) => interpolate(w.plannedFrom, { date: date(on) }),
  };
}

export type DayWords = ReturnType<typeof dayWords>;

/**
 * The letter that asks the client what the contract leaves open, or writes back what was answered. It is written in the
 * contract's language, whichever the reader's is, and each question brings its clauses, so whoever reads it can look.
 */
export function clientLetter(locale: Locale, today: string, { project, party, to, from, questions }: { project: string; party: string; to: string | null; from: string; questions: readonly LetterQuestion[] }): { subject: string; body: string } {
  const say = dayWords(locale, today);
  const back = questions.length > 0 && questions.every((q) => q.answer);
  const w = back ? say.letter.back : say.letter.ask;
  const n = questions.length;
  const lines = questions.map((q, i) => {
    const asked = q.clauses.length ? interpolate(say.letter.ask.from, { question: q.text, clauses: joinList(locale, q.clauses) }) : q.text;
    const more = back ? q.answer! : q.neededBy ? interpolate(say.letter.ask.needed, { date: say.date(q.neededBy) }) : '';
    return `${i + 1}. ${more ? interpolate(say.letter.back.answer, { question: asked, answer: more }) : asked}`;
  });
  const counted = secondCount(locale, n, back ? 'feminine' : 'masculine');
  const count = `${counted[0]!.toUpperCase()}${counted.slice(1)}`;
  const subject = back ? interpolate(say.letter.back.subject, { date: say.date(today), project }) : pluralise(locale, say.letter.ask.subject, n, { project, count });
  const body = [...(to ? [interpolate(say.letter.dear, { name: firstName(to) })] : []), pluralise(locale, w.opens, n, { party, count: back ? counted : locale === 'ar' ? secondCount(locale, n, 'feminine') : count }), lines.join('\n\n'), from].join('\n\n');
  return { subject: subject.replaceAll(NB, ' '), body: body.replaceAll(NB, ' ') };
}
