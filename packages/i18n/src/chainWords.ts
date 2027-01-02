/**
 * What the drawings of people and work say (docs/ui/house-style.md sections 6.3 and 14): the chain of faces, the
 * cascade, the wait, work that moves, two waits, days to a date, how far from a date, the day ruler and the rating
 * square. The drawings work out the days; this only says them, in both languages, so that one, two, three and eleven
 * are right in each. In Arabic a task is late in the feminine and a date of the contract in the masculine.
 */
import { bothDays } from './bothDays';
import { secondCount } from './counts';
import { dayOffText, type OffDay } from './dayOff';
import { formatDate, formatPercent, interpolate, isolate, pluralise, type Locale, type Plural } from './format';
import { isolateName } from './names';
import { howFarText } from './progressWords';
import { slipLateness } from './slipWords';

/** A count with its own words, so that the count can stand out: "15 more" and "start after it". */
export interface Counted {
  count: string;
  rest: string;
}

/** How a landing stands to its date, and whether that is late. */
export interface Stands {
  words: string;
  late: boolean;
}

interface Phrases {
  today: string;
  day: Plural;
  /** The count as it stands after "late". */
  dayLate: Plural;
  /** The count as it stands after "in". */
  dayIn: Plural;
  /** By how much. */
  byDay: Plural;
  workingDay: Plural;
  workLate: string;
  later: string;
  sooner: string;
  notMoved: string;
  was: string;
  now: string;
  comma: string;
  due: string;
  dueStart: string;
  percent: string;
  finished: string;
  yours: string;
  nobody: string;
  releases: string;
  releasesToo: string;
  onceIn: { one: string; both: string; all: string };
  daysOnce: string;
  moreLate: Plural;
  andMoreLate: string;
  waiting: { count: Plural; rest: Plural };
  freed: { count: Plural; rest: Plural };
  alone: Plural;
  which: readonly [string, string];
  onlyLate: string;
  andAlone: string;
  chain: { late: Plural; behind: Plural; none: string; step: string; early: string; freed: string };
  moreTasks: Plural;
  asList: string;
  cascade: { now: string; tried: string };
  wait: { what: string; row: string };
  moves: { said: Plural; follow: Plural; alone: string; short: { follow: Plural; alone: string }; after: string; list: Plural; listNote: string; before: string; following: string };
  countdown: { said: string };
  far: { row: string; and: string };
  ruler: { none: string; value: string; off: string; back: string; on: string; type: string; give: string; clear: string; unread: string; outside: string };
  rating: { likelihood: string; impact: string; said: string; attention: string; below: string; none: string; choose: string };
  lists: { chain: Plural; freed: string; finished: string; chainNote: string; late: Plural; both: Plural; after: string; alone: Plural; startsAfter: { one: string; both: string; all: string }; cascade: string; cascadeNote: string; cascadeTried: string };
}

const en: Phrases = {
  today: 'Today',
  day: { one: '{count} day', other: '{count} days' },
  dayLate: { one: '{count} day', other: '{count} days' },
  dayIn: { one: '{count} day', other: '{count} days' },
  byDay: { one: '{count} day', other: '{count} days' },
  workingDay: { one: '{count} working day', other: '{count} working days' },
  workLate: '{days} late',
  later: '{days} later',
  sooner: '{days} sooner',
  notMoved: 'not moved',
  was: 'was {date}',
  now: 'now {date}',
  comma: ', ',
  due: ', due {date}',
  dueStart: 'Due {date}',
  percent: '{percent}\u00A0done',
  finished: 'Finished {date}',
  yours: 'Yours',
  nobody: 'No one yet',
  releases: 'Releases {percent} of the fee',
  releasesToo: 'releases {percent} of the fee',
  onceIn: { one: 'once it is in', both: 'once both are in', all: 'once all are in' },
  daysOnce: '{days}, {once}',
  moreLate: { one: '{count} more late task', other: '{count} more late tasks' },
  andMoreLate: 'and {more}',
  waiting: { count: { other: '{count} more' }, rest: { one: 'starts after it', other: 'start after it' } },
  freed: { count: { one: '{count} other', other: '{count} others' }, rest: { one: 'no longer waits', other: 'no longer wait' } },
  alone: { one: 'waits on {which} alone', other: 'wait on {which} alone' },
  which: ['the first task', 'the second task'],
  onlyLate: 'the late task',
  andAlone: ', and {count} {rest}',
  chain: {
    late: { one: '{behind} on {late} late task', other: '{behind} on {late} late tasks' },
    behind: { one: '{count} commitment waits', other: '{count} commitments wait' },
    none: 'Nothing here is late',
    step: '{name} was done on {date}',
    early: '{name} was done on {date}, {stands}',
    freed: '{count} {rest}',
  },
  moreTasks: { one: '{count} more task', other: '{count} more tasks' },
  asList: '{more}, show as a list',
  cascade: { now: '{name} lands on {date}, {stands}, if the rest goes to plan', tried: 'With this change {name} lands on {date}, {stands}. It was {was}' },
  wait: { what: '{what}, due {date}', row: '{words}: {date}, {stands}' },
  moves: {
    said: { one: '{count} task is still planned before today. Moved, it starts today or later', other: '{count} tasks are still planned before today. Moved, they start today or later' },
    follow: { one: 'With the {count} that follows them, go-live in the Schedule moves', other: 'With the {count} that follow them, go-live in the Schedule moves' },
    alone: 'Go-live in the Schedule moves',
    short: { follow: { one: 'With the {count} that follows, go-live moves', other: 'With the {count} that follow, go-live moves' }, alone: 'Go-live moves' },
    after: '{days} after the contract',
    list: { one: '{count} task that would move', other: '{count} tasks that would move' },
    listNote: 'Its finish now, and once moved.',
    before: 'Planned before today',
    following: 'Follow them',
  },
  countdown: { said: '{days} to {date}' },
  far: { row: '{what}, due {due}, lands on {date}, {stands}', and: '{row}, {words}' },
  ruler: {
    none: 'No date yet',
    value: '{date}, in {days}',
    off: 'a day off',
    back: 'A day back',
    on: 'A day on',
    type: 'Type a date',
    give: 'Set the date',
    clear: 'Clear',
    unread: 'That is not one day. Write it like {example}.',
    outside: 'Give a day from {first} to {last}.',
  },
  rating: { likelihood: 'Likelihood', impact: 'Impact', said: 'Likelihood {likelihood}, impact {impact}', attention: 'needs attention', below: 'Below the line', none: 'Not rated yet', choose: 'Choose' },
  lists: {
    chain: { one: 'What waits on the late task', two: 'What waits on two late tasks', other: 'What waits on {count} late tasks' },
    freed: 'What no longer waits',
    finished: 'Finished',
    chainNote: 'The date is the one each commitment is due.',
    late: { one: 'The late task', two: 'The two late tasks', other: 'The {count} late tasks' },
    both: { one: 'Waits on it', two: 'Wait on both', other: 'Wait on all of them' },
    after: 'Start after that',
    alone: { one: 'Waits on “{which}” alone', other: 'Wait on “{which}” alone' },
    startsAfter: { one: 'Starts when it is in', both: 'Starts when both are in', all: 'Starts when all are in' },
    cascade: 'What the change of date reaches',
    cascadeNote: 'Where each one lands if the rest goes to plan.',
    cascadeTried: 'Where each one lands with this change, if the rest goes to plan.',
  },
};

const ar: Phrases = {
  today: 'اليوم',
  day: { one: 'يوم واحد', two: 'يومان', few: '{count} أيام', many: '{count} يومًا', other: '{count} يوم' },
  dayLate: { one: 'يومًا واحدًا', two: 'يومين', few: '{count} أيام', many: '{count} يومًا', other: '{count} يوم' },
  dayIn: { one: 'يوم واحد', two: 'يومين', few: '{count} أيام', many: '{count} يومًا', other: '{count} يوم' },
  byDay: { one: 'بيوم واحد', two: 'بيومين', few: 'بـ{count} أيام', many: 'بـ{count} يومًا', other: 'بـ{count} يوم' },
  workingDay: { one: 'يوم عمل واحد', two: 'يوما عمل', few: '{count} أيام عمل', other: '{count} يوم عمل' },
  workLate: 'متأخرة {days}',
  later: 'أبعد {by}',
  sooner: 'أبكر {by}',
  notMoved: 'لم يتغيّر',
  was: 'بدلًا من {date}',
  now: 'الآن {date}',
  comma: '، ',
  due: '، والموعد {date}',
  dueStart: 'الموعد {date}',
  percent: 'اكتمل\u00A0{percent}',
  finished: 'أُنجزت في {date}',
  yours: 'ضمن التزاماتك',
  nobody: 'لا أحد بعد',
  releases: 'يُطلق {percent} من الأتعاب',
  releasesToo: 'يُطلق {percent} من الأتعاب',
  onceIn: { one: 'بعد وصولها', both: 'بعد وصولهما', all: 'بعد وصولها كلها' },
  daysOnce: '{days} {once}',
  moreLate: { one: 'مهمة متأخرة أخرى', two: 'مهمتان متأخرتان أخريان', few: '{count} مهام متأخرة أخرى', other: '{count} مهمة متأخرة أخرى' },
  andMoreLate: 'و{more}',
  waiting: {
    count: { one: 'التزام واحد', two: 'التزامان', few: '{count} التزامات', many: '{count} التزامًا', other: '{count} التزام' },
    rest: { one: 'يبدأ بعد ذلك', two: 'يبدآن بعد ذلك', other: 'تبدأ بعد ذلك' },
  },
  freed: {
    count: { one: 'التزام واحد', two: 'التزامان', few: '{count} التزامات', many: '{count} التزامًا', other: '{count} التزام' },
    rest: { one: 'لم يعد ينتظر', two: 'لم يعودا ينتظران', other: 'لم تعد تنتظر' },
  },
  alone: { one: 'ينتظر {which} وحدها', two: 'ينتظران {which} وحدها', other: 'تنتظر {which} وحدها' },
  which: ['المهمة الأولى', 'المهمة الثانية'],
  onlyLate: 'المهمة المتأخرة',
  andAlone: '، و{count} {rest}',
  chain: {
    late: { one: '{behind} مهمة متأخرة واحدة', two: '{behind} مهمتين متأخرتين', few: '{behind} {late} مهام متأخرة', other: '{behind} {late} مهمة متأخرة' },
    behind: { one: 'التزام واحد ينتظر', two: 'التزامان ينتظران', few: '{count} التزامات تنتظر', many: '{count} التزامًا تنتظر', other: '{count} التزام تنتظر' },
    none: 'لا شيء متأخر هنا',
    step: '{name}: أُنجز في {date}',
    early: '{name}: أُنجز في {date}، {stands}',
    freed: '{count} {rest}',
  },
  moreTasks: { one: 'مهمة أخرى', two: 'مهمتان أخريان', few: '{count} مهام أخرى', other: '{count} مهمة أخرى' },
  asList: '{more}، عرضها كقائمة',
  cascade: { now: '{name}: {date}، {stands}، إذا سار باقي العمل وفق الخطة', tried: 'مع هذا التغيير، {name}: {date}، {stands}، بدلًا من {was}' },
  wait: { what: '{what}، الموعد {date}', row: '{words}: {date}، {stands}' },
  moves: {
    said: {
      one: 'مهمة واحدة ما زالت مخططة قبل اليوم، وبعد النقل تبدأ اليوم أو بعده',
      two: 'مهمتان ما زالتا مخططتين قبل اليوم، وبعد النقل تبدآن اليوم أو بعده',
      few: '{count} مهام ما زالت مخططة قبل اليوم، وبعد النقل تبدأ اليوم أو بعده',
      other: '{count} مهمة ما زالت مخططة قبل اليوم، وبعد النقل تبدأ اليوم أو بعده',
    },
    follow: {
      one: 'مع مهمة واحدة تليها، ينتقل موعد التشغيل في الجدول الزمني',
      two: 'مع مهمتين تليانها، ينتقل موعد التشغيل في الجدول الزمني',
      few: 'مع {count} مهام تليها، ينتقل موعد التشغيل في الجدول الزمني',
      other: 'مع {count} مهمة تليها، ينتقل موعد التشغيل في الجدول الزمني',
    },
    alone: 'ينتقل موعد التشغيل في الجدول الزمني',
    short: {
      follow: { one: 'مع مهمة واحدة تليها، ينتقل موعد التشغيل', two: 'مع مهمتين تليانها، ينتقل موعد التشغيل', few: 'مع {count} مهام تليها، ينتقل موعد التشغيل', other: 'مع {count} مهمة تليها، ينتقل موعد التشغيل' },
      alone: 'ينتقل موعد التشغيل',
    },
    after: 'بعد موعد العقد {by}',
    list: { one: 'مهمة واحدة ستُنقل', two: 'مهمتان ستُنقلان', few: '{count} مهام ستُنقل', other: '{count} مهمة ستُنقل' },
    listNote: 'موعد انتهائها الآن، وبعد النقل.',
    before: 'مخططة قبل اليوم',
    following: 'تليها',
  },
  countdown: { said: '{days} حتى {date}' },
  far: { row: '{what}، الموعد {due}، يحلّ في {date}، {stands}', and: '{row}، {words}' },
  ruler: {
    none: 'بلا موعد',
    value: '{date}، بعد {days}',
    off: 'يوم عطلة',
    back: 'يوم إلى الوراء',
    on: 'يوم إلى الأمام',
    type: 'كتابة موعد',
    give: 'اعتماد الموعد',
    clear: 'مسح',
    unread: 'هذا ليس يومًا واحدًا. يُكتب مثل {example}.',
    outside: 'المتاح من {first} إلى {last}.',
  },
  rating: { likelihood: 'الاحتمال', impact: 'الأثر', said: 'الاحتمال {likelihood}، والأثر {impact}', attention: 'بحاجة إلى انتباه', below: 'دون الخط', none: 'لم يُقدَّر بعد', choose: 'اختيار' },
  lists: {
    chain: { one: 'ما ينتظر المهمة المتأخرة', two: 'ما ينتظر المهمتين المتأخرتين', few: 'ما ينتظر {count} مهام متأخرة', other: 'ما ينتظر {count} مهمة متأخرة' },
    freed: 'ما لم يعد ينتظر',
    finished: 'المهام المُنجزة',
    chainNote: 'التاريخ هو موعد كل التزام.',
    late: { one: 'المهمة المتأخرة', two: 'المهمتان المتأخرتان', few: '{count} مهام متأخرة', other: '{count} مهمة متأخرة' },
    both: { one: 'تنتظرها', two: 'تنتظرهما معًا', other: 'تنتظرها كلها' },
    after: 'تبدأ بعد ذلك',
    alone: { one: 'ينتظر «{which}» وحدها', two: 'ينتظران «{which}» وحدها', other: 'تنتظر «{which}» وحدها' },
    startsAfter: { one: 'تبدأ بعد وصولها', both: 'تبدأ بعد وصولهما', all: 'تبدأ بعد وصولها كلها' },
    cascade: 'ما يصل إليه تغيّر الموعد',
    cascadeNote: 'موعد كل منها إذا سار باقي العمل وفق الخطة.',
    cascadeTried: 'موعد كل منها مع هذا التغيير، إذا سار باقي العمل وفق الخطة.',
  },
};

/**
 * The words of these drawings in one language. A date is written with its year only where that isn't `today`'s, the
 * same on every drawing.
 */
export function chainWords(locale: Locale, today: string) {
  const w = locale === 'ar' ? ar : en;
  /** English has no plural of its own for two, so a phrase that has words for it ("both") gives them. */
  const count = (message: Plural, n: number, params?: Record<string, string>) => pluralise(locale, n === 2 && message.two ? { ...message, other: message.two } : message, n, params);
  /** Days in a phrase, in each of the shapes it may need them. */
  const inDays = (phrase: string, n: number) => interpolate(phrase, { days: count(w.dayLate, n), by: count(w.byDay, n) });
  const near = (on: string) => on.slice(0, 4) === today.slice(0, 4);
  const date = (on: string, short = false): string => (near(on) ? formatDate(locale, on, short ? 'short' : 'dayMonth') : formatDate(locale, on, short ? 'medium' : 'long'));
  const share = (of: number) => isolate(formatPercent(locale, of));
  const whichLate = (at: number, of: number) => (of === 1 ? w.onlyLate : (w.which[at] ?? w.which[0]));
  const howMany = <T>(of: { one: T; both: T; all: T }, n: number) => (n === 1 ? of.one : n === 2 ? of.both : of.all);
  const named = (name: string) => isolateName(locale, name);

  /** How a date the contract sets is kept: `days` past it, below 0 before it. `or` is how it stands to the later of two dates nobody has settled: then both counts are said. */
  const stands = (days: number, or?: number): Stands => ({ words: slipLateness(locale, days, or), late: days > 0 });

  return {
    today: w.today,
    comma: w.comma,
    date,
    /** Both dates while a contract holds two and nobody has settled them: "15 or 22 June". */
    due(on: string, or?: string | null, short = false): string {
      return bothDays(locale, on, or, { day: (iso) => date(iso, short) });
    },
    /** "Due 7 March", at the start of a line. */
    dueLine: (on: string) => interpolate(w.dueStart, { date: on }),
    /** ", due 7 March", after how late it is. */
    andDue: (on: string) => interpolate(w.due, { date: date(on) }),
    days: (n: number) => count(w.day, n),
    /** How long a step takes; `after` being the late tasks it waits for: "10 working days, once both are in". */
    workingDays: (n: number, after = 0) => (after === 0 ? count(w.workingDay, n) : interpolate(w.daysOnce, { days: count(w.workingDay, n), once: howMany(w.onceIn, after) })),
    stands,
    /** A task past its date. */
    workLate: (n: number) => inDays(w.workLate, n),
    /** How late a piece of work is: a task in the feminine. A milestone is a date of the contract, and in the masculine, as two dates that nobody has settled are. */
    late: (days: number, milestone: boolean, or?: number) => (milestone || (or !== undefined && or !== days) ? stands(days, or).words : inDays(w.workLate, days)),
    /** Work that moves, against where it stands in the Schedule. */
    moved: (n: number) => (n === 0 ? w.notMoved : inDays(n > 0 ? w.later : w.sooner, Math.abs(n))),
    was: (on: string) => interpolate(w.was, { date: date(on, true) }),
    now: (on: string) => interpolate(w.now, { date: date(on, true) }),
    /** After the name of who owes it. */
    done: (part: number) => howFarText(locale, w.percent, Math.round(part * 100), true),
    finished: (on: string) => interpolate(w.finished, { date: date(on) }),
    yours: w.yours,
    /** Where nobody has a step yet. */
    nobody: w.nobody,
    /** On a line of its own, or after a dot. */
    releases: (part: number, after = false) => interpolate(after ? w.releasesToo : w.releases, { percent: share(part) }),
    /** "10 more late tasks"; `and` where it goes on from the rows above it. */
    moreLate: (n: number, and = false) => (and ? interpolate(w.andMoreLate, { more: count(w.moreLate, n) }) : count(w.moreLate, n)),
    /** The commitments behind it all. `freed` on a good day, when they no longer wait. */
    waiting: (n: number, freed: boolean): Counted => ({ count: count((freed ? w.freed : w.waiting).count, n), rest: count((freed ? w.freed : w.waiting).rest, n) }),
    /** The ones that wait on one late task alone, `at` its place among the `of` that are drawn. */
    alone: (n: number, at: number, of: number): Counted => ({ count: count(w.waiting.count, n), rest: count(w.alone, n, { which: whichLate(at, of) }) }),
    /** The same, going on from the line before it. */
    andAlone: (n: number, at: number, of: number) => interpolate(w.andAlone, { count: locale === 'ar' ? count(w.waiting.count, n) : String(n), rest: count(w.alone, n, { which: whichLate(at, of) }) }),
    /** What a screen reader hears for the chain: how much waits on how much, or what was done and by how much early. */
    chainSaid(c: { late: number; behind: number; last: { name: string; on: string; days: number | null } | null; freed: number }): string {
      if (c.late > 0) return count(w.chain.late, c.late, { behind: count(w.chain.behind, c.behind), late: secondCount(locale, c.late, 'feminine') });
      const last = c.last && interpolate(c.last.days === null ? w.chain.step : w.chain.early, { name: named(c.last.name), date: date(c.last.on), stands: c.last.days === null ? '' : stands(c.last.days).words });
      const freed = c.freed > 0 && interpolate(w.chain.freed, { count: count(w.freed.count, c.freed), rest: count(w.freed.rest, c.freed) });
      return [last || w.chain.none, freed].filter(Boolean).join('. ');
    },
    /** "22 more tasks", which opens the list; and what a screen reader hears for it. */
    moreTasks: (n: number) => ({ words: count(w.moreTasks, n), said: interpolate(w.asList, { more: count(w.moreTasks, n) }) }),
    /** A place and how it stands, as one sentence: for the cascade's last date, before and after a change. */
    cascadeSaid: (c: { name: string; on: string; stands: string; was: string | null }) =>
      interpolate(c.was ? w.cascade.tried : w.cascade.now, { name: named(c.name), date: date(c.on), stands: c.stands, was: c.was ? date(c.was) : '' }),
    /** The post of the wait: the thing and the day it is due, which is the contract's own where that is a day off. The working day before it then stands under it (`soBy`). */
    waitDue: (what: string, due: string, off?: OffDay | null) => interpolate(w.wait.what, { what: named(what), date: date(off?.on ?? due) }),
    waitSaid: (what: string, due: string, rows: readonly { words: string; on: string; stands: string }[], off?: OffDay | null) =>
      [interpolate(w.wait.what, { what: named(what), date: off ? dayOffText(locale, off, { day: date }) : date(due) }), ...rows.map((r) => interpolate(w.wait.row, { words: r.words, date: date(r.on), stands: r.stands }))].join('. '),
    movesSaid: (n: number) => count(w.moves.said, n),
    /** Over go-live's two dates, under the work that moves. */
    /** `short` on a phone, whose card says what the work is and has one line for this. */
    movesGoLive(follow: number, short = false): string {
      const of = short ? w.moves.short : w.moves;
      return follow === 0 ? of.alone : count(of.follow, follow);
    },
    /** Go-live against the contract once the work has moved. */
    afterContract: (n: number, or?: number, short = false): Stands => (!short && n > 0 && (or === undefined || or === n) ? { words: inDays(w.moves.after, n), late: true } : stands(n, or)),
    countdownSaid: (n: number, until: string, notes: readonly { on: string; words: string }[]) =>
      [interpolate(w.countdown.said, { days: count(w.day, n), date: date(until) }), ...notes.map((note) => `${date(note.on)}${w.comma}${note.words}`)].join('. '),
    farSaid: (rows: readonly { what: string; due: string; lands: readonly { on: string; stands: string; words: string }[] }[]) =>
      rows
        .flatMap((r) => r.lands.map((l) => interpolate(w.far.and, { row: interpolate(w.far.row, { what: named(r.what), due: date(r.due), date: date(l.on), stands: l.stands }), words: l.words })))
        .join('. '),
    ruler: {
      none: w.ruler.none,
      /** Beside a day nobody works on. */
      off: w.ruler.off,
      back: w.ruler.back,
      on: w.ruler.on,
      type: w.ruler.type,
      give: w.ruler.give,
      clear: w.ruler.clear,
      /** "in 34 days", which only counts from today. */
      from: (n: number) => (locale === 'ar' ? `بعد ${count(w.dayIn, n)}` : `in ${count(w.dayIn, n)}`),
      /** What the slider says of the date in hand. */
      value: (on: string, n: number) => interpolate(w.ruler.value, { date: date(on), days: count(w.dayIn, n) }),
      unread: (example: string) => interpolate(w.ruler.unread, { example: date(example) }),
      outside: (first: string, last: string) => interpolate(w.ruler.outside, { first: date(first), last: date(last) }),
    },
    rating: {
      ...w.rating,
      said(likelihood: string, impact: string, attention: boolean): string {
        const low = (word: string) => (locale === 'en' ? word.toLowerCase() : word);
        const said = interpolate(w.rating.said, { likelihood: low(likelihood), impact: low(impact) });
        return attention ? `${said}${w.comma}${w.rating.attention}` : said;
      },
    },
    lists: {
      /** The list's title, `n` being the late tasks. */
      chain: (n: number) => (n === 0 ? w.lists.freed : count(w.lists.chain, n)),
      finished: w.lists.finished,
      chainNote: w.lists.chainNote,
      late: (n: number) => count(w.lists.late, n),
      both: (n: number) => count(w.lists.both, n),
      after: w.lists.after,
      /** Named by the late task itself: a list can hold more of them than the drawing's two. */
      alone: (n: number, name: string) => count(w.lists.alone, n, { which: named(name) }),
      startsAfter: (n: number) => howMany(w.lists.startsAfter, n),
      cascade: w.lists.cascade,
      cascadeNote: (tried: boolean) => (tried ? w.lists.cascadeTried : w.lists.cascadeNote),
      moves: (n: number) => count(w.moves.list, n),
      movesNote: w.moves.listNote,
      before: w.moves.before,
      following: w.moves.following,
    },
  };
}

export type ChainWords = ReturnType<typeof chainWords>;
