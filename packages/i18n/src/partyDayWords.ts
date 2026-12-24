/**
 * What Today says to a client's or a vendor's representative (docs/ui/house-style.md section 8), filled by code from
 * messages/partyDayEn.ts and partyDayAr.ts. On an Arabic page a Latin name never stands where a verb would need its
 * gender: the one to ask is «إدارة المشروع» then.
 */
import { chainWords } from './chainWords';
import { ARABIC, secondCount } from './counts';
import { dayWords, figured, type Figured } from './dayWords';
import { formatNumber, formatPercent, interpolate, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { firstName, isolateName, personName } from './names';

const ARABIC_LETTER = /[\u0600-\u06FF]/;

export function partyDayWords(locale: Locale, today: string) {
  const w = (locale === 'ar' ? ar : en).partyDay;
  const { date } = dayWords(locale, today);
  const { workLate } = chainWords(locale, today);
  const calls = (name: string | null) => (name !== null && (locale === 'en' || ARABIC_LETTER.test(name)) ? personName(locale, firstName(name)) : null);
  /** The other side, by its own name. */
  const party = (name: string) => isolateName(locale, name);
  /** So many commitments: a word up to nine. Arabic counts them by name. */
  const owed = (n: number) => (locale === 'en' ? secondCount(locale, n) : n === 1 ? 'التزام واحد' : n === 2 ? 'التزامان' : n <= 10 ? `${ARABIC.masculine[n]} التزامات` : `${formatNumber(locale, n)} التزامًا`);
  const spelt = (n: number) => (locale === 'en' ? { count: secondCount(locale, n) } : undefined);
  return {
    ...w,
    date,
    needs: (n: number) => pluralise(locale, w.steps.needs, n, spelt(n)),
    canSay: (n: number, manager: string | null) => (calls(manager) === null ? pluralise(locale, w.steps.askManager, n) : pluralise(locale, w.steps.ask, n, { name: calls(manager)! })),
    /** `alone`: what it waits for stands beside it, so "both" is enough. */
    waits: (n: number, alone = false) => (alone && n === 2 ? w.steps.both : pluralise(locale, w.steps.waits, n, spelt(n))),
    /** The date of something they owe. One that was only agreed at first is never called due. */
    mine: (on: string, agreed: boolean) => interpolate(agreed ? w.steps.agreed : w.steps.due, { date: date(on) }),
    /** The date of something owed to them that comes after their own part. */
    follows: (on: string, agreed: boolean) => interpolate(agreed ? w.steps.follows : w.steps.contract, { date: date(on) }),
    askWhen: (n: number, manager: string | null) => (calls(manager) === null ? pluralise(locale, w.ask.whenManager, n) : pluralise(locale, w.ask.when, n, { name: calls(manager)! })),
    /** The letter that asks, from the reader to the one who runs the project. */
    write: ({ project, name, manager, from, needs, deliveredOn }: { project: string; name: string; manager: string | null; from: string } & ({ needs: number; deliveredOn?: undefined } | { needs?: undefined; deliveredOn: string })) => {
      const about = isolateName(locale, name);
      const asks = needs === undefined ? interpolate(w.letter.about, { name: about, date: date(deliveredOn) }) : pluralise(locale, w.letter.when, needs, { name: about, ...spelt(needs) });
      return {
        subject: interpolate(w.letter.subject, { project: isolateName(locale, project), name: about }),
        body: [manager === null ? w.letter.dearAll : interpolate(w.letter.dear, { name: personName(locale, firstName(manager)) }), asks, `${w.letter.ends}\n${from}`].join('\n\n'),
      };
    },
    days: (n: number) => pluralise(locale, w.rights.days, n),
    /** What they last said of a piece, and how far it is: a fact each. */
    last: ({ percent, level, on, day }: { percent: number; level: keyof typeof en.confidence | null; on: string; day: string | null }) => [
      ...(day !== null ? [interpolate(w.time.day, { day: date(day), date: date(on) })] : level !== null ? [interpolate(w.time.level, { level: (locale === 'ar' ? ar : en).confidence[level], date: date(on) })] : []),
      ...(percent > 0 ? [interpolate(w.time.done, { percent: isolate(formatPercent(locale, percent / 100)) })] : []),
    ],
    seen: (manager: string | null) => (calls(manager) === null ? w.time.seesManager : interpolate(w.time.sees, { name: calls(manager)! })),
    /** Both sides' open pieces in one line, and only the side that has any. */
    owes: (mine: number, theirs: number, by: string) =>
      mine + theirs === 0 ? w.owed.done : interpolate(mine && theirs ? w.owed.both : mine ? w.owed.mine : w.owed.theirs, { mine: owed(mine), theirs: owed(theirs), party: party(by) }),
    them: (by: string) => interpolate(w.owed.them, { party: party(by) }),
    between: (by: string) => interpolate(w.owed.listTitle, { party: party(by) }),
    late: workLate,
    delivered: (on: string, round: number) => pluralise(locale, w.delivery.round, round, { date: date(on) }),
    answerBy: (on: string) => interpolate(w.delivery.by, { date: date(on) }),
    /** How far the end of their review is: before the day, on it and after it, or none that the contract sets. */
    forAnswer: (days: number | null): Figured =>
      days === null ? { words: w.delivery.undated } : days === 0 ? { words: w.delivery.today } : figured(locale, Math.abs(days), pluralise(locale, days > 0 ? w.delivery.left : w.delivery.over, Math.abs(days))),
    papersAll: (n: number) => interpolate(w.papers.all, { count: formatNumber(locale, n) }),
    about: (act: string, name: string) => interpolate(w.about, { act, name: isolateName(locale, name) }),
    messageTo: (name: string) => interpolate(w.people.to, { name: personName(locale, name) }),
    stageIs: (stage: string) => interpolate(w.stage, { stage }),
  };
}

export type PartyDayWords = ReturnType<typeof partyDayWords>;
