/**
 * What new days for a piece of work do to the rest of the plan, said before they are kept and after. What the hand does comes
 * first, "Go-live moves 14 days, to 10 October", then how that stands to the contract, then what it rests on. The days are
 * worked out by apps/app/src/schedule/newDays.ts; this only says them.
 */
import { interpolate, pluralise, type Locale, type Plural } from './format';
import { firstName, isolateName, joinList, personName } from './names';
import { daysLate, landedLateness, slipDay, slipMore, slipSentences, slipText, type SlipBit, type SlipDue } from './slipWords';

/** One day, before and after. */
export interface NewDayOf {
  was: string;
  now: string;
}

/** A piece of work and the days it takes. */
export interface NewDay {
  taskId: string;
  name: string;
  milestone: boolean;
  was: readonly [start: string, finish: string];
  now: readonly [start: string, finish: string];
}

export interface NewDaysPerson {
  id: string;
  name: string;
  /** Null for one of ours. */
  company: string | null;
  side: 'us' | 'client' | 'vendor';
  /** What is theirs of the work that moves, the soonest first. */
  days: NewDay[];
}

export interface NewDaysDate extends NewDayOf {
  taskId: string;
  name: string;
  due: SlipDue;
}

export interface NewDaysOf {
  /** By the plan's own days, or if everything unfinished starts today. */
  reading: 'plan' | 'today';
  /** How many other pieces of work move with it. */
  others: number;
  /** Go-live, or the last day of the plan where no milestone carries it. Null once it has gone live. */
  live: (NewDayOf & { milestone: boolean; due: SlipDue | null }) | null;
  /** Go-live from today, where the plan's own day is another. */
  fromToday: NewDayOf | null;
  /** The contract's other dates that are missed by it, and those that no longer are. */
  missed: NewDaysDate[];
  met: NewDaysDate[];
  /** Who has a new day and has to be told: people of another company first, and never the reader. */
  people: NewDaysPerson[];
}

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    /** What moves, or stays: the subject of the three sentences under it. */
    live: 'Go-live',
    end: 'The plan’s end',
    liveFromToday: 'From today go-live',
    endFromToday: 'From today the plan’s end',
    stays: '{what} stays {date}',
    later: '{what} moves {days}, to {date}',
    sooner: '{what} moves {days} sooner, to {date}',
    days: plural({ one: '1\u00A0day', other: '{count}\u00A0days' }),
    basis: { plan: 'in the Schedule', today: 'if the rest goes to plan' },
    alone: 'Nothing else moves',
    others: plural({ one: '1 other task moves with it', other: '{count} other tasks move with it' }),
    date: '{name} {date}',
    comma: ', ',
    people: plural({ one: 'New days for 1 person', other: 'New days for {count} people' }),
    person: 'New days for {name}',
    more: plural({ one: '1 other', other: '{count} others' }),
    of: '{name} ({company})',
    title: 'New days',
    note: 'Your own people who sign in read theirs on Today. Tell the others yourself: nothing is sent.',
    saved: 'Saved',
    span: '{from} to {to}',
    was: 'was {days}',
  },
  ar: {
    live: 'موعد التشغيل',
    end: 'موعد نهاية الخطة',
    liveFromToday: 'موعد التشغيل',
    endFromToday: 'موعد نهاية الخطة',
    stays: 'يبقى {what} {date}',
    later: 'يتأجّل {what} {days}، إلى {date}',
    sooner: 'يتقدّم {what} {days}، إلى {date}',
    days: plural({ one: 'يومًا واحدًا', two: 'يومين', few: '{count}\u00A0أيام', many: '{count}\u00A0يومًا', other: '{count}\u00A0يوم' }),
    basis: { plan: 'في الجدول الزمني', today: 'إذا سار باقي العمل وفق الخطة' },
    alone: 'لا ينتقل شيء آخر',
    others: plural({ one: 'تنتقل معها مهمة واحدة', two: 'تنتقل معها مهمتان', few: 'تنتقل معها {count} مهام', many: 'تنتقل معها {count} مهمة', other: 'تنتقل معها {count} مهمة' }),
    date: '{name}: {date}',
    comma: '، ',
    people: plural({ one: 'مواعيد جديدة لشخص واحد', two: 'مواعيد جديدة لشخصين', few: 'مواعيد جديدة لـ{count} أشخاص', many: 'مواعيد جديدة لـ{count} شخصًا', other: 'مواعيد جديدة لـ{count} شخص' }),
    person: 'مواعيد جديدة لـ{name}',
    more: plural({ one: 'شخص آخر', two: 'شخصان آخران', few: '{count} آخرون', many: '{count} آخرون', other: '{count} آخرون' }),
    of: '{name} ({company})',
    title: 'مواعيد جديدة',
    note: 'أعضاء فريقنا الذين لديهم حسابات يقرؤون مواعيدهم في «اليوم». إخبار غيرهم عليك، ولا يُرسل شيء.',
    saved: 'حُفظ',
    span: 'من {from} إلى {to}',
    was: 'بعد أن كان {days}',
  },
} as const;
/** In Arabic the reading comes before the verb. */
const FROM_TODAY = { en: '{said}', ar: 'ومن اليوم {said}' } as const;

/** This many are named; with more, this many less one and how many others there are. */
const NAMED = 4;
/** The contract's dates said by name. */
const DATES = 2;

export interface NewDaysSaid {
  /** "Go-live moves 14 days, to 10 October"; or how many other pieces of work move, where go-live is behind them. */
  change: string;
  /** "40 days late", and what both rest on. Null beside a line without go-live. */
  against: SlipBit | null;
  basis: string | null;
  /** The contract's other dates that it misses, or meets again: one or two by name, and how many more there are. */
  dates: SlipBit[][];
  more: string | null;
  /** By the plan alone, where today says another day. */
  fromToday: string | null;
  /** "New days for 6 people", or for the one by name. Null where nobody has to be told. */
  people: string | null;
  /** Some of them by name, and their company where it isn't ours. Null beside the one who is named already. */
  names: string | null;
  /** The same without the company, where the faces stand beside it and there is one line. */
  firstNames: string | null;
  /** All of it in sentences, for someone who can't see it. */
  heard: string;
}

export function newDaysWords(locale: Locale, today: string) {
  const w = words[locale];
  const at = { locale, today };
  const day = (on: string) => slipDay(at, on);
  const fill = (what: 'live' | 'end' | 'liveFromToday' | 'endFromToday', { was, now }: NewDayOf) => {
    const by = daysLate(was, now);
    return interpolate(by === 0 ? w.stays : by > 0 ? w.later : w.sooner, { what: w[what], days: pluralise(locale, w.days, Math.abs(by)), date: day(now) });
  };
  const called = ({ name, company }: NewDaysPerson, whole = false, alone = false) => {
    const said = personName(locale, whole ? name : firstName(name));
    return company && !alone ? interpolate(w.of, { name: said, company: isolateName(locale, company) }) : said;
  };
  const span = ([from, to]: readonly [string, string]) => (from === to ? day(from) : interpolate(w.span, { from: day(from), to: day(to) }));
  const dated = ({ name, now, due }: NewDaysDate): SlipBit[] => [
    { words: interpolate(w.date, { name: isolateName(locale, name), date: day(now) }) },
    { words: w.comma },
    { words: landedLateness(locale, now, due), ...(now > due.on ? { late: true } : {}) },
  ];

  return {
    title: w.title,
    note: w.note,
    saved: w.saved,
    comma: w.comma,
    /** The line of someone in the list of those who have new days: "Salma Rahman (Qamar Health)". */
    person: (person: NewDaysPerson) => called(person, true),
    /** A piece of work's new days, and the days it had: "26 July to 22 August", "was 12 July to 8 August". */
    days: (one: Pick<NewDay, 'was' | 'now'>) => ({ now: span(one.now), was: interpolate(w.was, { days: span(one.was) }) }),
    /** The lines of a change, the same in the bar under a pulled bar, in a panel that gives a day, and wherever else a day is given. `most`: how many of the contract's dates there is room to name. */
    said: (of: NewDaysOf, most = DATES): NewDaysSaid => {
      const { live, people, reading } = of;
      // What nothing hangs on moves alone, and go-live needn't be named to say so.
      const alone = of.others === 0 && (!live || live.was === live.now);
      const goes = alone ? null : live;
      const change = alone ? w.alone : goes ? fill(goes.milestone ? 'live' : 'end', goes) : pluralise(locale, w.others, of.others);
      const against = goes?.due ? { words: landedLateness(locale, goes.now, goes.due), ...(goes.now > goes.due.on ? { late: true } : {}) } : null;
      const basis = goes ? w.basis[reading] : null;
      const fromToday = goes && of.fromToday ? interpolate(FROM_TODAY[locale], { said: fill(goes.milestone ? 'liveFromToday' : 'endFromToday', of.fromToday) }) : null;
      const all = of.missed.length ? of.missed : of.met;
      const dates = all.slice(0, Math.max(1, fromToday ? most - 1 : most)).map(dated);
      const more = all.length > dates.length ? slipMore(locale, all.length - dates.length).words : null;
      const [first] = people;
      const one = people.length === 1 ? first : undefined;
      const named = people.length <= NAMED ? people : people.slice(0, NAMED - 1);
      const some = (alone: boolean) => (one ? null : joinList(locale, [...named.map((person) => called(person, false, alone)), ...(people.length > named.length ? [pluralise(locale, w.more, people.length - named.length)] : [])])) || null;
      const who = some(false);
      const said = {
        change,
        against,
        basis,
        dates,
        more,
        fromToday,
        people: one ? interpolate(w.person, { name: called(one, true) }) : first ? pluralise(locale, w.people, people.length) : null,
        names: who,
        firstNames: some(true),
      };
      const head = [change, against?.words, basis].filter(Boolean).join(w.comma);
      return { ...said, heard: slipSentences([head, ...dates.map(slipText), more, fromToday, said.people && (who ? `${said.people}${locale === 'ar' ? ': ' : ', '}${who}` : said.people)].filter((line): line is string => !!line)) };
    },
  };
}
