/**
 * What a project's Today says to the people who run it (docs/ui/house-style.md section 8): every line that counts, names
 * or dates something, filled by code from messages/dayEn.ts and dayAr.ts. A date says its year only where it isn't the
 * project's own. On an Arabic page a Latin name never stands inside an address to the reader: the greeting goes without
 * it, and the client is «العميل».
 */
import { askDateWords } from './askDateWords';
import { chainWords } from './chainWords';
import { secondCount } from './counts';
import { soBy, type OffDay } from './dayOff';
import { formatDate, formatNumber, interpolate, intlTag, pluralise, type Locale } from './format';
import type { HeadlineSaid } from './headlines';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { currencyName } from './moneyFormat';
import { firstName, isolateName, joinList, names, personName } from './names';

const NB = '\u00a0';
const ARABIC_LETTER = /[\u0600-\u06FF]/;
const inOwnLetters = (locale: Locale, name: string) => locale === 'en' || ARABIC_LETTER.test(name);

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
  const weekday = (on: string) => new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(on));
  const { askedOn: askedBefore, ...asks } = askDateWords(locale);
  const { late } = chainWords(locale, today);
  /** A company as a sentence names it. An Arabic one says «العميل» where the name is in Latin letters. */
  const party = (name: string | null, client: boolean) => (name !== null && (inOwnLetters(locale, name) || !client) ? isolateName(locale, name) : w.client);
  const plural = (forms: Parameters<typeof pluralise>[1], n: number, more?: Record<string, string>) => pluralise(locale, forms, n, more);
  return {
    ...w,
    comma: locale === 'ar' ? '، ' : ', ',
    /** Two answers the contract gives: "15 June or 22 June". */
    either: (list: readonly string[]) => joinList(locale, list.map((words) => (locale === 'en' && list[0] !== words && /^[A-Z][a-z]/.test(words) ? words[0]!.toLowerCase() + words.slice(1) : words)), 'or'),
    date,
    /** How late a piece of work is; a milestone is a date of the contract, and in Arabic has a form of its own. */
    late,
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
    day: (on: string) => `${weekday(on)} ${date(on)}`,
    /** Beside the round day, which has said the date. */
    weekday,
    /** Asking whoever has late work for a date. */
    ...asks,
    askNote: (people: number) => (people === 2 ? w.ask.questionBoth : w.ask.question),
    /** What is known of late work, beside whoever has it: the day they gave, or that they were asked for one before today. */
    known: ({ expectedOn, askedOn }: { expectedOn: string | null; askedOn: string | null }): string | undefined =>
      expectedOn ? interpolate(w.ask.expected, { date: date(expectedOn) }) : askedOn && askedOn < today ? askedBefore(date(askedOn)) : undefined,
    /** That it was asked about today; `wrote` where it went in a letter. */
    askedToday: (wrote: boolean) => askedBefore(null, wrote),
    openTasks: (n: number) => plural(w.ask.open, n),
    /** The way to give work that nobody has to somebody: the first of it, where there is more. */
    giveOne: (n: number) => plural(w.nobody.give, n),
    /** Whose it was: it is theirs by name until somebody else has it. */
    wasWith: (people: readonly string[]) => interpolate(w.nobody.had, { names: joinList(locale, people.map((name) => personName(locale, name))) }),
    /** The day the plan has for a milestone, past the contract's own: "Planned for 3 August, 49 days late". */
    plannedPast: (on: string, days: number) => interpolate(w.past.planned, { date: date(on), late: late(days, true) }),
    /** The way to such a milestone in the Schedule: the first of them, where there is more. */
    showPast: (n: number) => plural(w.past.show, n),
    /** What was last recorded from another company. It follows the answers given on the page. */
    heard: ({ on, party: who, client, short }: { on: string | null; party: string; client: boolean; short?: boolean }) =>
      on === today ? w.questions.today : on === null ? interpolate(short ? w.questions.neverShort : w.questions.never, { party: party(who, client) }) : interpolate(short ? w.questions.sinceShort : w.questions.since, { party: party(who, client), date: date(on) }),
    /** The same under a tile's name, which is a line and no sentence. */
    lastHeard: (on: string | null) => (on === today ? w.questions.today : on === null ? w.questions.neverShort : interpolate(w.questions.sinceShort, { date: date(on) })).replace(/\.$/, ''),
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
    /** So many of a kind, "3 milestones", and the same as it is heard. */
    factsOf: (kind: keyof typeof w.facts.kinds, n: number): Figured & { heard: string } => {
      const said = figured(locale, n, plural(w.facts.kinds[kind], n));
      return { ...said, heard: interpolate(w.facts.toCheck, { kind: [said.figure, said.words].filter(Boolean).join(' ') }) };
    },
    /** Undated work, after its own number: of a plan, or for a milestone or a stage, where it is one's own. */
    laterOf: (kind: keyof typeof w.later, n: number, { plan, milestone, stage }: { plan?: string | undefined; milestone?: string | undefined; stage?: string | undefined } = {}) =>
      plural(w.later[kind], n, { ...(plan ? { plan } : {}), ...(milestone ? { milestone: isolateName(locale, milestone) } : {}), ...(stage ? { stage } : {}) }),
    status: (name: string) => interpolate(w.coming.status, { status: name }),
    /** The next date by the name of what falls on it, which may be longer than its line. */
    plannedFromDay: (on: string) => interpolate(w.plannedFrom, { date: date(on) }),
    ...tiled(locale, w.tiles, date),
  };
}

/** A tile's figure, and the words that make one sentence with it. Arabic says one and two in the noun itself, so no figure stands beside it. */
export interface Figured {
  figure?: string;
  words: string;
}

export const figured = (locale: Locale, n: number, words: string): Figured => (locale === 'ar' && (n === 1 || n === 2) ? { words } : { figure: formatNumber(locale, n), words });

/** What the page says of itself as tiles. A count whose words stand beside its figure never says the number twice. */
function tiled(locale: Locale, t: typeof en.day.tiles, date: (on: string) => string) {
  const plural = (forms: Parameters<typeof pluralise>[1], n: number, more?: Record<string, string>) => pluralise(locale, forms, n, more);
  const key = (n: number, forms: Parameters<typeof pluralise>[1]) => interpolate(t.key, { count: formatNumber(locale, n), is: plural(forms, n) });
  return {
    /** The line under the page's own: the greeting and the day. */
    under: (greeting: string, day: string) => interpolate(t.line, { greeting, day }),
    /** "19 commitments wait on two late tasks". The second count is a word, so two figures never compete. */
    waitsOn: (held: number, late: number): Figured => figured(locale, held, plural(t.waits, held, { on: plural(t.on, late, { count: secondCount(locale, late, 'feminine') }) })),
    lateTasks: (n: number): Figured => figured(locale, n, plural(t.late, n)),
    factsToCheck: (n: number): Figured => figured(locale, n, plural(t.facts, n)),
    dateMet: (early: number): Figured => (early > 0 ? figured(locale, early, plural(t.met, early)) : { words: t.metOnDay }),
    /** What stands behind late work: the first of it by name, and how much more. English names would tear an Arabic sentence apart, so there each has a line of its own over what is said of them. */
    behind: (late: number, named: readonly string[], more: number): string | string[] => {
      const rest = more ? plural(t.more, more) : null;
      if (!named.length || named.every((name) => inOwnLetters(locale, name))) return plural(t.behind, late, { what: joinList(locale, [...named.map((name) => isolateName(locale, name)), ...(rest ? [rest] : [])]) });
      const waiting = plural(t.behindUnder, late);
      return [...named, rest ? interpolate(t.behindMore, { more: rest, waiting }) : waiting];
    },
    workOf: (people: readonly string[]) => interpolate(t.worked, { names: names(locale, people.map(firstName)) }),
    othersNeed: (n: number) => plural(t.others, n),
    recordedAs: (answer: string) => interpolate(t.recorded, { answer }),
    /** "Needed by 15 March, in 5 days". */
    neededBy: (days: number, on: string) => plural(days < 0 ? t.neededAgo : t.neededIn, Math.abs(days), { date: date(on) }),
    /** What moving the work does to go-live, before the day it takes it to and after it. */
    movingTakes: (n: number, from: string): [before: string, after: string] => {
      const [before = '', after = ''] = plural(t.moving, n, { from: date(from), to: '\n' }).split('\n');
      return [before, after];
    },
    movingSaid: (n: number) => plural(t.movingSaid, n),
    daysOff: (days: number) => ({ value: formatNumber(locale, Math.abs(days)), words: plural(days > 0 ? t.daysLate : t.daysEarly, Math.abs(days)) }),
    daysLeft: (days: number) => ({ value: formatNumber(locale, days), words: days === 0 ? t.isToday : plural(t.daysLeft, days) }),
    orOn: (on: string) => interpolate(t.or, { date: date(on) }),
    /** Under the contract's own day, where that is a day off: "a Saturday, so by 13 May". */
    soBy: (off: OffDay) => soBy(locale, off, date),
    /** A sum in whole units, and its currency small before it. */
    amount: (minor: bigint, digits: number) => formatNumber(locale, Math.round(Number(minor) / 10 ** digits)),
    currency: (code: string, figure?: string) => currencyName(locale, code, figure),
    pinContract: (on: string) => interpolate(t.pinContract, { date: formatDate(locale, on, 'short').replaceAll(' ', NB) }),
    /** The commitments by how each stands: the one that leads, the key's words, and all of it in a sentence. */
    commitmentsAre: ({ done, late, risk, due }: { done: number; late: number; risk: number; due: number }) => {
      const all = done + late + risk + due;
      const [n, forms, tone] = late ? ([late, t.lateOf, 'late'] as const) : risk ? ([risk, t.riskOf, 'risk'] as const) : ([done, t.doneOf, 'ink'] as const);
      const parts = { done: key(done, t.doneOf), late: key(late, t.lateOf), risk: key(risk, t.riskOf) };
      const told = [...(['done', 'late', 'risk'] as const).flatMap((is) => ({ done, late, risk })[is] ? [parts[is]] : []), ...(due ? [plural(t.notDue, due)] : [])];
      const said = plural(t.counted, all, { parts: joinList(locale, told) });
      // With all of them done there is one thing to say, and one kind of stone, which needs no key.
      if (all && done === all) return { value: formatNumber(locale, all), words: plural(t.allDone, all), tone, note: '', parts: null, said };
      return { value: formatNumber(locale, n), words: plural(forms, n), tone, note: plural(t.of, all), parts, said };
    },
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
