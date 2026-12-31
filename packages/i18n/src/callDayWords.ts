/**
 * What the brief for a call says beside its questions (docs/ui/house-style.md sections 7 and 20), filled by code from
 * messages/callDayEn.ts and callDayAr.ts: what each side owes the other, and, for the manager alone, what the client may
 * raise. A company is named as Today names it: an Arabic page says «العميل» for a client whose name is in Latin letters.
 */
import { bothDays } from './bothDays';
import { ARABIC, secondCount } from './counts';
import { dayWords } from './dayWords';
import { interpolate, pluralise, type Locale, type Plural } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { isolateName } from './names';

export function callDayWords(locale: Locale, today: string) {
  const w = (locale === 'ar' ? ar : en).callDay;
  const { date, day, party } = dayWords(locale, today);
  const plural = (forms: Plural, n: number, more?: Record<string, string>) => pluralise(locale, forms, n, more);
  return {
    ...w,
    toAnswerOf: (n: number) => plural(w.toAnswer, n),
    writeBackOf: (n: number) => plural(w.writeBack, n, { count: locale === 'en' ? secondCount(locale, n) : ARABIC.feminine[n] ? `ال${ARABIC.feminine[n]}` : String(n) }),
    /** `client`: that is who they are, so an Arabic page may say «العميل» for them. */
    weOweOf: (name: string, client = true) => interpolate(w.weOwe, { party: party(name, client) }),
    theyOweOf: (name: string, client = true) => interpolate(w.theyOwe, { party: party(name, client) }),
    asksThemOf: (name: string) => interpolate(w.meeting.asksThem, { party: party(name, true) }),
    asOfOf: (on: string) => interpolate(w.meeting.asOf, { date: date(on) }),
    /** "Sunday 14 March, in 4 days": the day of a meeting, and how near it is. */
    whenOf: (on: string) => {
      const n = Math.round((Date.parse(on) - Date.parse(today)) / 86_400_000);
      const when = w.meeting.when;
      return n === 0 ? interpolate(when.today, { day: day(on) }) : n === 1 ? interpolate(when.tomorrow, { day: day(on) }) : plural(n > 0 ? when.in : when.ago, Math.abs(n), { day: day(on) });
    },
    teamOwesOf: (until: string) => interpolate(w.meeting.teamOwes, { date: date(until) }),
    /** How many, and the day of the last where each has one. */
    allOf: (n: number, last: string | null) => (last === null ? interpolate(w.allUndated, { count: String(n) }) : interpolate(w.all, { count: String(n), date: date(last) })),
    /** Delivered to the client and asked of them, as their own page says it. */
    deliveredOf: ({ on, answerBy }: { on: string; answerBy: string | null }) => interpolate(answerBy === null ? w.delivered : w.deliveredBy, { date: date(on), by: answerBy === null ? '' : date(answerBy) }),
    neededOn: (on: string) => interpolate(w.neededBy, { date: date(on) }),
    /** A day, or the two the contract holds. */
    dayOf: (on: string, or: string | null) => bothDays(locale, on, or, { day: date }),
    answered: (answer: string) => interpolate(w.answer, { answer }),
    namedOf: (name: string) => interpolate(w.alone.named, { name: isolateName(locale, name) }),
    /** The client's own review, to be read out: its days, and what they rest on. */
    aloudOf: ({ days, from, to, after }: { days: number; from: string; to: string; after: number }) =>
      plural(w.alone.aloud, days, {
        count: locale === 'en' ? secondCount(locale, days) : String(days),
        from: date(from),
        to: date(to),
        // English has no form of its own for two, so "both" is asked for by name.
        when: after === 0 ? '' : locale === 'en' && after === 2 ? w.alone.after.two! : plural(w.alone.after, after, { count: locale === 'en' ? secondCount(locale, after) : String(after) }),
      }),
    /** Whether they were asked in the app to answer a delivery, and by when: for the manager alone. */
    askedOf: (asked: { answerBy: string | null } | null) => (asked === null ? w.alone.notAsked : asked.answerBy === null ? w.alone.asked : interpolate(w.alone.askedBy, { date: date(asked.answerBy) })),
    decideOf: (by: string | null) => (by ? interpolate(w.alone.decide, { date: date(by) }) : w.alone.undated),
    bringsOf: (on: string) => interpolate(w.alone.brings, { date: date(on) }),
  };
}
