/**
 * What the two lists of the Commitments page say (docs/commitments.md section 5): whom somebody waits for, and who waits
 * for them. As few words as it can do with: each row answers its list's question with a name, and says what and by when.
 */
import { askDateWords } from './askDateWords';
import { deliveredText } from './finishWords';
import { formatDate, formatNumber, interpolate, pluralise, type Locale, type Plural } from './format';
import type { DeliveredHere } from './commitmentPageWords';
import { firstName, isolateName, joinList, personName } from './names';
import { slipLateness } from './slipWords';

const plural = (p: Plural): Plural => p;
/** From one more on, a row says how many others there are. */
const MOST_NAMED = 4;

const WORDS = {
  en: {
    title: 'Commitments',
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
    unowned: 'No one has it yet',
    giveOwner: 'Give it to someone',
    due: 'Due {due}',
    either: '{a} or {b}',
    risk: 'at risk',
    lands: 'expected {date}',
    held: plural({ one: '{count} task waits for this', other: '{count} tasks wait for this' }),
    give: { one: 'Give {name} a date', two: 'Give them a date', more: 'Give them a date' },
    /** To somebody who doesn't read our plan: a letter tells them, and the page doesn't. */
    tell: { one: 'Tell {name} the date', client: 'Tell the client the date', vendor: 'Tell the vendor the date', more: 'Tell them the date' },
    change: 'Change the date',
    rest: plural({ one: '{count} more', other: '{count} more' }),
    restOnTime: plural({ one: '{count} more, on time', other: '{count} more, all on time' }),
    restLate: plural({ one: '{all} more, {count} late', other: '{all} more, {count} late' }),
    kept: plural({ one: '{count} done', other: '{count} done' }),
    less: 'Show fewer',
    all: 'All commitments',
    whose: 'Whose lists',
    comma: ', ',
  },
  ar: {
    title: 'الالتزامات',
    waitsFor: { me: 'من أنتظر؟', other: 'على من يتوقف عمل {name}؟' },
    waitedOn: { me: 'من ينتظرني؟', other: 'من يتوقف عمله على {name}؟' },
    side: { owes: 'ماذا ينتظر منا فريق المشروع؟', owed: 'ماذا ننتظر؟', give: 'إبلاغ الفريق بموعد الإنجاز' },
    noOne: { waitsFor: { me: 'عملك لا يتوقف على أحد', other: 'عمل {name} لا يتوقف على أحد' }, waitedOn: { me: 'لا أحد ينتظرك', other: 'لا أحد يتوقف عمله على {name}' } },
    onTime: { waitsFor: { me: 'كل ما يتوقف عليه عملك في موعده', other: 'كل ما يتوقف عليه عمل {name} في موعده' }, waitedOn: { me: 'كل المنتظر منك في موعده', other: 'كل المنتظر من {name} في موعده' } },
    noneBetween: { owes: 'فريق المشروع لا ينتظر منكم شيئًا', owed: 'لا تنتظرون شيئًا من فريق المشروع' },
    next: 'التالي',
    yours: { first: 'يسبقه الجزء المطلوب منكم:', afterOurs: 'يسبقه الجزء المطلوب منكم، بعد تسليم فريق المشروع:' },
    others: plural({ one: 'آخر', two: 'اثنان آخران', few: '{count} آخرون', many: '{count} آخرون', other: '{count} آخرون' }),
    unowned: 'بلا مسؤول بعد',
    giveOwner: 'إسناده إلى أحد',
    due: 'الاستحقاق {due}',
    either: '{a} أو {b}',
    risk: 'معرّض للخطر',
    lands: 'المتوقع {date}',
    held: plural({ one: 'مهمة واحدة بانتظار هذا', two: 'مهمتان بانتظار هذا', few: '{count} مهام بانتظار هذا', many: '{count} مهمة بانتظار هذا', other: '{count} مهمة بانتظار هذا' }),
    give: { one: 'إبلاغ {name} بموعد الإنجاز', two: 'إبلاغهما بموعد الإنجاز', more: 'إبلاغهم بموعد الإنجاز' },
    tell: { one: 'إبلاغ {name} بموعد الإنجاز', client: 'إبلاغ العميل بموعد الإنجاز', vendor: 'إبلاغ المورّد بموعد الإنجاز', more: 'إبلاغهم بموعد الإنجاز' },
    change: 'تغيير الموعد',
    rest: plural({ one: 'واحد آخر', two: 'اثنان آخران', few: '{count} أخرى', many: '{count} أخرى', other: '{count} أخرى' }),
    restOnTime: plural({ one: 'واحد آخر، في موعده', two: 'اثنان آخران، في موعدهما', few: '{count} أخرى، كلها في موعدها', many: '{count} أخرى، كلها في موعدها', other: '{count} أخرى، كلها في موعدها' }),
    restLate: plural({ one: '{all} أخرى، منها متأخر واحد', two: '{all} أخرى، منها متأخران', few: '{all} أخرى، منها {count} متأخرة', many: '{all} أخرى، منها {count} متأخرة', other: '{all} أخرى، منها {count} متأخرة' }),
    kept: plural({ one: 'واحد أُنجز', two: 'اثنان أُنجزا', few: '{count} أُنجزت', many: '{count} أُنجزت', other: '{count} أُنجزت' }),
    less: 'عرض أقل',
    all: 'كل الالتزامات',
    whose: 'قائمتا مَن',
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
  const due = (on: string, or: string | null) => (or === null ? day(on) : interpolate(w.either, { a: on.slice(0, 7) === or.slice(0, 7) ? formatNumber(locale, Number(on.slice(8))) : day(on), b: day(or) }));
  const asks = askDateWords(locale);
  const good = (of: Record<'waitsFor' | 'waitedOn', { me: string; other: string }>) => (list: 'waitsFor' | 'waitedOn', name: string | null) => (name === null ? of[list].me : interpolate(of[list].other, { name: first(name) }));
  return {
    ...w,
    ...asks,
    day,
    first,
    due: (on: string, or: string | null) => interpolate(w.due, { due: due(on, or) }),
    lands: (on: string) => interpolate(w.lands, { date: day(on) }),
    late: (days: number) => slipLateness(locale, days),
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
    onTime: good(w.onTime),
    /** Over a client's own part that comes before what they are owed. `afterOurs`: it still waits for the project team itself. */
    yoursFirst: (afterOurs: boolean) => (afterOurs ? w.yours.afterOurs : w.yours.first),
    /** What is folded under the rows: how many, and that they are on time, or how many of them are late. */
    rest: ({ count, late, onTime }: { count: number; late: number; onTime: boolean }) => (late > 0 ? pluralise(locale, w.restLate, late, { all: formatNumber(locale, count) }) : pluralise(locale, onTime ? w.restOnTime : w.rest, count)),
  };
}
