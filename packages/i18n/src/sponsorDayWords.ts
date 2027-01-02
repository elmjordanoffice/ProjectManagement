/**
 * What Today says to the sponsor (docs/ui/house-style.md section 8), filled by code from messages/sponsorDayEn.ts and
 * sponsorDayAr.ts. On an Arabic page a decision goes to «إدارة المشروع» where the manager's name is in Latin letters.
 */
import { secondCount } from './counts';
import { dayWords, figured, type Figured } from './dayWords';
import { formatNumber, interpolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { codeOptionText } from './moneyWords';
import { firstName, isolateName, personName } from './names';

const ARABIC_LETTER = /[\u0600-\u06FF]/;

/** An answer as the question holds it: worded by code, or as it was written. */
export interface OptionForWords {
  id: string;
  label: string;
  origin: string;
  consequence: string | null;
}

export function sponsorDayWords(locale: Locale, today: string) {
  const w = (locale === 'ar' ? ar : en).sponsorDay;
  const { date } = dayWords(locale, today);
  const calls = (name: string | null) => (name !== null && (locale === 'en' || ARABIC_LETTER.test(name)) ? personName(locale, firstName(name)) : w.manager);
  const isCoded = (id: string): id is keyof typeof w.options => id in w.options;
  return {
    ...w,
    date,
    /** "By 15 March", and in red once it has passed. */
    by: (on: string) => interpolate(on < today ? w.needed : w.by, { date: date(on) }),
    /** The dark tile's line: how many days are left for a decision, or how long its day has passed. */
    forDecision: (days: number | null): Figured => (days === null ? { words: w.undated } : days === 0 ? { words: w.isToday } : figured(locale, Math.abs(days), pluralise(locale, days > 0 ? w.left : w.over, Math.abs(days)))),
    /** A date of the contract that passed without its work. */
    missed: (name: string, due: string) => interpolate(w.missed, { name: isolateName(locale, name), date: date(due) }),
    reminder: (on: string) => interpolate(w.reminded, { date: date(on) }),
    /** That they asked something before deciding, or that it was answered. */
    askedBack: ({ on, answered }: { on: string; answered: { by: string; on: string } | null }) => (answered ? interpolate(w.answeredBy, { name: personName(locale, answered.by), date: date(answered.on) }) : interpolate(w.youAsked, { date: date(on) })),
    /** An answer, what it leads to, and what it is called once given. */
    option: ({ id, label, origin, consequence }: OptionForWords): { words: string; note: string | null; given: string } => {
      if (isCoded(id)) return { words: w.options[id], note: null, given: w.given[id] };
      const said = (origin === 'code' ? codeOptionText(locale, id) : null) ?? { label, consequence };
      return { words: said.label, note: said.consequence, given: said.label.replace(/[.،]$/, '') };
    },
    sent: (answer: string, manager: string | null) => interpolate(w.sent, { answer, name: calls(manager) }),
    send: (manager: string | null) => interpolate(w.send, { name: calls(manager) }),
    about: (act: string, question: string) => interpolate(w.about, { act, question }),
    why: (status: string) => interpolate(w.know.why, { status: locale === 'en' ? status.toLowerCase() : status }),
    person: (name: string) => personName(locale, name),
    review: (on: string) => interpolate(w.worse.review, { date: date(on) }),
    allRisks: (n: number) => interpolate(w.worse.all, { count: formatNumber(locale, n) }),
    otherProjects: (n: number) => pluralise(locale, w.others.title, n, locale === 'en' ? { count: secondCount(locale, n) } : undefined),
    waiting: (n: number) => pluralise(locale, w.others.waiting, n),
  };
}

export type SponsorDayWords = ReturnType<typeof sponsorDayWords>;
