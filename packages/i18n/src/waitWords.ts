/**
 * What the two lists of the Commitments page say (docs/commitments.md section 5): whom somebody waits for, and who waits
 * for them. As few words as it can do with: each row answers its list's question with a name, and says what and by when.
 */
import { askDateWords } from './askDateWords';
import { bothDays } from './bothDays';
import { chainWords } from './chainWords';
import { dueDays, type DueDay } from './dayOff';
import { deliveredText } from './finishWords';
import { formatDate, formatNumber, interpolate, pluralise, type Locale, type Plural } from './format';
import type { DeliveredHere } from './commitmentPageWords';
import { firstName, isolateName, joinList, personName } from './names';

const plural = (p: Plural): Plural => p;
/** From one more on, a row says how many others there are. */
const MOST_NAMED = 4;

const WORDS = {
  en: {
    title: 'Commitments',
    view: 'Who waits for whom',
    waitsFor: { me: 'Who am I waiting for?', other: 'Who is {name} waiting for?' },
    waitedOn: { me: 'Who is waiting for me?', other: 'Who is waiting for {name}?' },
    /** A company's own reader is told no name of ours, so the thing answers and not the person. */
    side: { owes: 'What is the project team waiting for?', owed: 'What are we waiting for?', give: 'Give the team a date' },
    noOne: { waitsFor: { me: 'You aren’t waiting for anyone', other: '{name} isn’t waiting for anyone' }, waitedOn: { me: 'Nobody is waiting for you', other: 'Nobody is waiting for {name}' } },
    onTime: { waitsFor: { me: 'Everything you wait for is on time', other: 'Everything {name} waits for is on time' }, waitedOn: { me: 'Everything others wait for is on time', other: 'Everything others need from {name} is on time' } },
    noneBetween: { owes: 'The project team isn’t waiting for you', owed: 'You aren’t waiting for the project team' },
    next: 'Next',
    yours: { first: 'Your part comes first:', afterOurs: 'Your part comes first, once the project team has delivered:' },
    others: plural({ one: '{count} more', other: '{count} more' }),
    due: 'Due {due}',
    risk: 'at risk',
    /** What its owner says of it, to whoever runs the project. */
    misses: 'will miss its date',
    /** The day its owner gave. */
    expected: 'expected {date}',
    /** The day the app worked out: the plan's from today, if the rest goes to plan. */
    earliest: 'earliest {date}',
    /** Commitments, as every page counts them: work nobody has holds up what follows it, and isn't one. */
    held: plural({ one: '{count} commitment waits for this', other: '{count} commitments wait for this' }),
    give: { one: 'Give {name} a date', two: 'Give them a date', more: 'Give them a date' },
    /** To somebody who doesn't read our plan: a letter tells them, and the page doesn't. */
    tell: { one: 'Tell {name} the date', client: 'Tell the client the date', vendor: 'Tell the vendor the date', more: 'Tell them the date' },
    change: 'Change the date',
    /** Said before a day is saved: who reads it, who has to hear it from the person themself, and who only hears it in a letter. */
    reads: '{names} will see this day.',
    unseen: '{names} can’t see it here, so tell them yourself.',
    written: '{names} won’t be told until you send a message.',
    messageTo: 'Message to {name}',
    /** For an owner who can't write it here. */
    gaveDay: 'Enter the day they gave',
    letters: {
      ask: { subject: 'When will this be done? {title}', opens: 'When will this be done?', was: 'It was due on {date}.', is: 'It is due on {date}.', held: 'Other work waits for it.' },
      tell: { subject: '{title}: {date}', opens: 'This will be done on {date}:', ends: 'If that day doesn’t work for you, please let me know.' },
      hello: { someone: 'Hello {name},', anyone: 'Hello,' },
      thanks: 'Thank you,',
    },
    rest: plural({ one: '{count} more', other: '{count} more' }),
    restOnTime: plural({ one: '{count} more, on time', other: '{count} more, all on time' }),
    restLate: plural({ one: '{all} more, {count} late', other: '{all} more, {count} late' }),
    kept: plural({ one: '{count} done', other: '{count} done' }),
    less: 'Show fewer',
    all: 'All commitments',
    owedTo: 'Owed to {name}',
    whose: 'Whose lists',
    about: 'About {name}',
    comma: ', ',
  },
  ar: {
    title: 'الالتزامات',
    view: 'من ينتظر مَن',
    waitsFor: { me: 'من أنتظر؟', other: 'على من يتوقف عمل {name}؟' },
    waitedOn: { me: 'من ينتظرني؟', other: 'من يتوقف عمله على {name}؟' },
    side: { owes: 'ماذا ينتظر منا فريق المشروع؟', owed: 'ماذا ننتظر؟', give: 'إبلاغ الفريق بموعد الإنجاز' },
    noOne: { waitsFor: { me: 'عملك لا يتوقف على أحد', other: 'عمل {name} لا يتوقف على أحد' }, waitedOn: { me: 'لا أحد ينتظرك', other: 'لا أحد يتوقف عمله على {name}' } },
    onTime: { waitsFor: { me: 'كل ما يتوقف عليه عملك في موعده', other: 'كل ما يتوقف عليه عمل {name} في موعده' }, waitedOn: { me: 'كل المنتظر منك في موعده', other: 'كل المنتظر من {name} في موعده' } },
    noneBetween: { owes: 'فريق المشروع لا ينتظر منكم شيئًا', owed: 'لا تنتظرون شيئًا من فريق المشروع' },
    next: 'التالي',
    yours: { first: 'يسبقه الجزء المطلوب منكم:', afterOurs: 'يسبقه الجزء المطلوب منكم، بعد تسليم فريق المشروع:' },
    others: plural({ one: 'آخر', two: 'اثنان آخران', few: '{count} آخرون', many: '{count} آخرون', other: '{count} آخرون' }),
    due: 'الاستحقاق {due}',
    risk: 'معرّض للخطر',
    misses: 'لن يُنجز في موعده',
    expected: 'المتوقع {date}',
    earliest: 'أقرب موعد {date}',
    held: plural({ one: 'التزام واحد بانتظار هذا', two: 'التزامان بانتظار هذا', few: '{count} التزامات بانتظار هذا', many: '{count} التزامًا بانتظار هذا', other: '{count} التزام بانتظار هذا' }),
    give: { one: 'إبلاغ {name} بموعد الإنجاز', two: 'إبلاغهما بموعد الإنجاز', more: 'إبلاغهم بموعد الإنجاز' },
    tell: { one: 'إبلاغ {name} بموعد الإنجاز', client: 'إبلاغ العميل بموعد الإنجاز', vendor: 'إبلاغ المورّد بموعد الإنجاز', more: 'إبلاغهم بموعد الإنجاز' },
    change: 'تغيير الموعد',
    reads: 'سيصل هذا الموعد إلى {names}.',
    unseen: 'لا يصل الموعد من هنا إلى {names}، فيكون الإبلاغ مباشرة.',
    written: 'لا يصل الموعد إلى {names} إلا برسالة.',
    messageTo: 'رسالة إلى {name}',
    gaveDay: 'تسجيل الموعد كما حدده المسؤول',
    letters: {
      ask: { subject: 'متى يُنجز هذا العمل؟ {title}', opens: 'متى يُنجز هذا العمل؟', was: 'كان موعده {date}.', is: 'موعده {date}.', held: 'وهناك عمل آخر بانتظاره.' },
      tell: { subject: '{title}: {date}', opens: 'سيُنجز هذا العمل في {date}:', ends: 'إن لم يكن هذا الموعد مناسبًا، فيُرجى إخباري.' },
      hello: { someone: 'مرحبًا {name}،', anyone: 'مرحبًا،' },
      thanks: 'شكرًا،',
    },
    rest: plural({ one: 'واحد آخر', two: 'اثنان آخران', few: '{count} أخرى', many: '{count} أخرى', other: '{count} أخرى' }),
    restOnTime: plural({ one: 'واحد آخر، في موعده', two: 'اثنان آخران، في موعدهما', few: '{count} أخرى، كلها في موعدها', many: '{count} أخرى، كلها في موعدها', other: '{count} أخرى، كلها في موعدها' }),
    restLate: plural({ one: '{all} أخرى، منها متأخر واحد', two: '{all} أخرى، منها متأخران', few: '{all} أخرى، منها {count} متأخرة', many: '{all} أخرى، منها {count} متأخرة', other: '{all} أخرى، منها {count} متأخرة' }),
    kept: plural({ one: 'واحد أُنجز', two: 'اثنان أُنجزا', few: '{count} أُنجزت', many: '{count} أُنجزت', other: '{count} أُنجزت' }),
    less: 'عرض أقل',
    all: 'كل الالتزامات',
    owedTo: 'لصالح {name}',
    whose: 'قائمتا مَن',
    about: 'عن {name}',
    comma: '، ',
  },
} as const satisfies Record<Locale, unknown>;

export type WaitWords = ReturnType<typeof waitWords>;

/** The two lists' words for a reader on a day: a date says its year only when it isn't this one's. */
export function waitWords(locale: Locale, today: string) {
  const w = WORDS[locale];
  const near = (on: string) => on.slice(0, 4) === today.slice(0, 4);
  const day = (on: string) => formatDate(locale, on, near(on) ? 'short' : 'medium');
  const first = (full: string) => personName(locale, firstName(full));
  const asks = askDateWords(locale);
  const { late } = chainWords(locale, today);
  const good = (of: Record<'waitsFor' | 'waitedOn', { me: string; other: string }>) => (list: 'waitsFor' | 'waitedOn', name: string | null) => (name === null ? of[list].me : interpolate(of[list].other, { name: first(name) }));
  return {
    ...w,
    ...asks,
    day,
    first,
    due: (of: DueDay) => interpolate(w.due, { due: dueDays(locale, of, day) }),
    expected: (on: string) => interpolate(w.expected, { date: day(on) }),
    earliest: (on: string) => interpolate(w.earliest, { date: day(on) }),
    late,
    askedOn: (on: string) => asks.askedOn(on === today ? null : day(on)),
    delivered: (d: DeliveredHere) => deliveredText(locale, d, { party: d.party, length: near(d.on) ? 'short' : 'medium' }),
    /** Whoever a row names: one in full, more of them as they are called, and of a crowd the first three. */
    named: (people: readonly string[], parties: readonly string[] = []) => {
      const all = people.length + parties.length;
      // A person's name keeps to one line; a company's is long and may take two.
      const called = [...people.map((name) => personName(locale, all === 1 ? name : firstName(name))), ...parties.map((name) => isolateName(locale, name))];
      return joinList(locale, all <= MOST_NAMED ? called : [...called.slice(0, MOST_NAMED - 1), pluralise(locale, w.others, all - MOST_NAMED + 1)]);
    },
    heads: (name: string | null) => (name === null ? { waitsFor: w.waitsFor.me, waitedOn: w.waitedOn.me } : { waitsFor: interpolate(w.waitsFor.other, { name: first(name) }), waitedOn: interpolate(w.waitedOn.other, { name: first(name) }) }),
    held: (count: number) => pluralise(locale, w.held, count),
    /** What more waits, under the first of it. */
    moreOf: (count: number) => pluralise(locale, w.rest, count),
    kept: (count: number) => pluralise(locale, w.kept, count),
    /** Whoever waits is told a day: our own people read it on their page, and somebody of another company only in a letter. */
    give: (people: readonly { name: string; ours: boolean }[], parties: readonly { kind: string }[]) => {
      const count = people.length + parties.length;
      const alone = count === 1 ? people[0] : undefined;
      if (people.some((p) => p.ours)) return alone ? interpolate(w.give.one, { name: first(alone.name) }) : count === 2 ? w.give.two : w.give.more;
      if (alone) return interpolate(w.tell.one, { name: first(alone.name) });
      const kind = count === 1 ? parties[0]!.kind : null;
      return kind === 'client' || kind === 'vendor' ? w.tell[kind] : w.tell.more;
    },
    /** The good news of an empty list, and of one in which everything lands on its day. */
    noOne: good(w.noOne),
    /** Who reads the day that is being given, in as many sentences as there are ways to hear it. */
    hears: ({ reads, unseen, written }: Record<'reads' | 'unseen' | 'written', readonly string[]>) => {
      const line = (words: string, called: readonly string[]) => (called.length > 0 ? [interpolate(words, { names: joinList(locale, called) })] : []);
      return [...line(w.reads, reads.map(first)), ...line(w.unseen, unseen.map(first)), ...line(w.written, written.map((name) => isolateName(locale, name)))].join(' ');
    },
    /** The way to somebody's own panel, from their lists. */
    about: (name: string) => interpolate(w.about, { name: first(name) }),
    owedTo: (party: string | null) => (party ? interpolate(w.owedTo, { name: isolateName(locale, party) }) : null),
    messageTo: (name: string) => interpolate(w.messageTo, { name: isolateName(locale, name) }),
    onTime: good(w.onTime),
    /** Over a client's own part that comes before what they are owed. `afterOurs`: it still waits for the project team itself. */
    yoursFirst: (afterOurs: boolean) => (afterOurs ? w.yours.afterOurs : w.yours.first),
    /** What is folded under the rows: how many, and that they are on time, or how many of them are late. */
    rest: ({ count, late, onTime }: { count: number; late: number; onTime: boolean }) => (late > 0 ? pluralise(locale, w.restLate, late, { all: formatNumber(locale, count) }) : pluralise(locale, onTime ? w.restOnTime : w.rest, count)),
  };
}

/** Whoever a letter greets: a person by their first name. */
function greeted(language: Locale, to: string | null) {
  const { hello } = WORDS[language].letters;
  return to ? interpolate(hello.someone, { name: language === 'ar' ? personName('ar', firstName(to)) : firstName(to) }) : hello.anyone;
}

/**
 * The letter that asks somebody the app can't reach for a day: what the work is, when it was due, and that other work waits
 * for it. A person reads it, changes it and sends it.
 */
export function askLetter(language: Locale, today: string, to: string | null, about: { title: string; due: string; or: string | null; held: boolean }): { subject: string; body: string } {
  const { ask, thanks } = WORDS[language].letters;
  const date = (on: string) => formatDate(language, on, 'long');
  const last = about.or ?? about.due;
  const due = last < today ? interpolate(ask.was, { date: date(last) }) : interpolate(ask.is, { date: about.due >= today ? bothDays(language, about.due, about.or, { day: date }) : date(last) });
  return { subject: interpolate(ask.subject, { title: about.title }), body: [greeted(language, to), ask.opens, about.title, [due, about.held ? ask.held : null].filter(Boolean).join(' '), thanks].join('\n\n') };
}

/** The letter that tells a client or a vendor the day something of ours will be done. It says nothing else of our plan. */
export function dayLetter(language: Locale, to: string | null, about: { title: string; on: string }): { subject: string; body: string } {
  const { tell, thanks } = WORDS[language].letters;
  const date = formatDate(language, about.on, 'long');
  return { subject: interpolate(tell.subject, { title: about.title, date }), body: [greeted(language, to), interpolate(tell.opens, { date }), about.title, tell.ends, thanks].join('\n\n') };
}
