/**
 * What Run's home says (docs/ui/pages/roles.md section 7): what is past its date and what would move it, every commitment
 * by its month, and what is live on each page of the space. A commitment is masculine in Arabic, so one is «متأخر».
 */
import { secondCount } from './counts';
import { formatDate, formatNumber, interpolate, intlTag, pluralise, type Locale, type Plural } from './format';
import { isolateName, joinList, names, personName } from './names';

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    updated: { today: 'Updated today, {time}', on: 'Updated {date}, {time}' },
    moved: plural({ one: '1 more late since {date}', other: '{count} more late since {date}' }),
    you: 'You',
    due: 'due {date}',
    done: '{percent} done',
    noDate: 'No new date yet',
    expected: 'Expected {date}',
    nobody: 'No one has it yet',
    behind: { one: '{Count} more is late behind {these}', other: '{Count} more are late behind {these}', these: ['it', 'them', 'them'] },
    forBoth: 'Waits for both of them',
    also: 'Late, waiting for earlier work',
    ask: { one: 'Ask {name} for a date', both: 'Ask both for a date', all: 'Ask all {count} for a date', asked: '{names} asked for a date today', unreached: '{names} can’t be reached in the app, so ask in person.', did: 'I’ve asked in person' },
    say: 'Say when yours will land',
    open: 'Open Commitments',
    months: { title: plural({ one: 'One commitment, by its month', other: '{count} commitments, month by month' }), said: '{all}: {states}' },
    key: { done: '{count} done', late: plural({ one: '{count} past its date', other: '{count} past their dates' }), risk: '{count} at risk', held: plural({ one: '{count} at risk, can’t start on its date', other: '{count} at risk, can’t start on their dates' }), open: '{count} to come', delivered: '{count} delivered, waiting to be accepted', both: '{open}, {delivered}' },
    list: { late: 'Past their dates', risk: 'At risk', held: 'At risk, can’t start on their dates', delivered: 'Delivered, waiting to be accepted', open: 'To come', done: 'Done' },
    wait: { held: plural({ one: 'commitment waits {on}', other: 'commitments wait {on}' }), on: { it: 'on it', both: 'on them', all: 'on them', some: 'on {count} of them' }, alone: 'Nothing else waits {on}', ahead: { others: plural({ one: '{count} other still has time', other: '{count} others still have time' }), all: plural({ one: 'It still has time', other: 'They still have time' }) } },
    /** Work that is late only because of what comes before it, and that isn't late itself. */
    earlier: plural({ one: 'It waits for earlier work', other: 'They wait for earlier work' }),
    itStands: 'How the work stands',
    openPage: 'Open {page}',
    seeAll: 'See all {count}',
    or: 'or {date}, the contract gives two dates',
    next: 'Next dates',
    tasks: { planned: plural({ one: 'was planned to start by now', other: 'were planned to start by now' }), started: plural({ one: '{count} was planned to start by now: {parts}', other: '{count} were planned to start by now: {parts}' }), none: 'None was planned to start by now', done: '{count} done', onTrack: '{count} on track', late: plural({ one: '{count} past its date', other: '{count} past their dates' }), risk: '{count} at risk', held: '{count} held up', parts: { done: 'Done', onTrack: 'On track', late: 'Past their dates', held: 'Held up', risk: 'At risk' } },
    decisions: { lookBack: plural({ one: '{count} to look back on today', other: '{count} to look back on today' }), make: '{count} to make', open: '{count} still open', yours: '{count} for you to answer', with: '{count} with {name}', sponsor: '{count} with the sponsor', none: 'None is waiting', note: { lookBack: 'How did it turn out?', make: 'Yours to decide', open: 'Still open', mine: 'Yours to answer', named: '{name} decides', sponsor: 'The sponsor decides' } },
    heard: { since: '{name} since {date}', never: '{name}, no word yet', and: plural({ one: '{first}, and 1 more', other: '{first}, and {count} more' }), none: 'Nothing is waiting for word', count: plural({ one: '{count} waits for word', other: '{count} wait for word' }), last: 'Last word on {date}' },
    unheard: { said: 'No word yet', why: plural({ one: 'Nobody has said when it will land', other: 'Nobody has said when they will land' }), go: 'See what to ask about' },
    kept: 'Kept {date}',
    none: { body: 'A task with an owner and a date is a commitment. They come from the Schedule.', go: 'Open the Schedule' },
  },
  ar: {
    updated: { today: 'آخر تحديث اليوم {time}', on: 'آخر تحديث {date}، {time}' },
    moved: plural({ one: 'تأخّر التزام واحد منذ {date}', two: 'تأخّر التزامان منذ {date}', few: 'تأخّرت {count} التزامات منذ {date}', many: 'تأخّر {count} التزامًا منذ {date}', other: 'تأخّر {count} التزام منذ {date}' }),
    you: 'أنت',
    due: 'موعده {date}',
    done: 'اكتمل {percent}',
    noDate: 'بلا موعد جديد بعد',
    expected: 'المتوقع {date}',
    nobody: 'بلا مسؤول بعد',
    behind: { one: 'التزام آخر متأخر {these}', two: 'التزامان آخران متأخران {these}', other: '{Count} أخرى متأخرة {these}', these: ['بسببه', 'بسببهما', 'بسببها'] },
    forBoth: 'بانتظار كليهما',
    also: 'متأخرة بانتظار عمل قبلها',
    ask: { one: 'طلب موعد من {name}', both: 'طلب موعد من كليهما', all: 'طلب المواعيد من أصحابها، وعددهم {count}', asked: 'طُلب الموعد اليوم من {names}', unreached: 'لا يصل طلب من التطبيق إلى {names}، فالطلب وجهًا لوجه أقرب.', did: 'طلبتُ الموعد وجهًا لوجه' },
    say: 'تحديد موعد إنجاز ما عليك',
    open: 'فتح الالتزامات',
    months: { title: plural({ one: 'التزام واحد في شهره', two: 'التزامان، شهرًا بشهر', few: '{count} التزامات، شهرًا بشهر', many: '{count} التزامًا، شهرًا بشهر', other: '{count} التزام، شهرًا بشهر' }), said: '{all}: {states}' },
    key: { done: '{count} منجزة', late: plural({ one: '{count} تجاوز موعده', two: '{count} تجاوزا موعديهما', other: '{count} تجاوزت مواعيدها' }), risk: '{count} معرّضة للخطر', held: plural({ one: '{count} معرّض للخطر، لا يمكن بدؤه في موعده', other: '{count} معرّضة للخطر، لا يمكن بدؤها في مواعيدها' }), open: '{count} قادمة', delivered: plural({ one: '{count} سُلِّم وينتظر القبول', two: '{count} سُلِّما وينتظران القبول', other: '{count} سُلِّمت وتنتظر القبول' }), both: '{open}، و{delivered}' },
    list: { late: 'تجاوزت مواعيدها', risk: 'معرّضة للخطر', held: 'معرّضة للخطر، لا يمكن بدؤها في مواعيدها', delivered: 'سُلِّمت وتنتظر القبول', open: 'قادمة', done: 'منجزة' },
    wait: { held: plural({ one: 'التزام واحد {on}', two: 'التزامان {on}', few: 'التزامات {on}', many: 'التزامًا {on}', other: 'التزام {on}' }), on: { it: 'بانتظاره', both: 'بانتظارهما', all: 'بانتظارها', some: 'بانتظار {count} منها', one: 'بانتظار أحدها', oneOfTwo: 'بانتظار أحدهما', two: 'بانتظار اثنين منها' }, alone: 'لا شيء آخر {on}', ahead: { others: plural({ one: 'التزام آخر لم يحن موعده بعد', two: 'التزامان آخران لم يحن موعدهما بعد', other: '{count} أخرى لم يحن موعدها بعد' }), all: plural({ one: 'لم يحن موعده بعد', two: 'لم يحن موعدهما بعد', other: 'لم يحن موعدها بعد' }) } },
    earlier: plural({ one: 'بانتظار عمل قبله', two: 'بانتظار عمل قبلهما', other: 'بانتظار عمل قبلها' }),
    itStands: 'وضع العمل',
    openPage: 'فتح {page}',
    seeAll: 'عرض الـ{count} كلها',
    or: 'أو {date}، وفي العقد موعدان',
    next: 'المواعيد التالية',
    tasks: { planned: plural({ one: 'التزام خُطط لبدئه حتى الآن', two: 'التزامان خُطط لبدئهما حتى الآن', few: 'التزامات خُطط لبدئها حتى الآن', many: 'التزامًا خُطط لبدئها حتى الآن', other: 'التزام خُطط لبدئها حتى الآن' }), started: plural({ one: 'التزام واحد خُطط لبدئه حتى الآن: {parts}', two: 'التزامان خُطط لبدئهما حتى الآن: {parts}', few: '{count} التزامات خُطط لبدئها حتى الآن: {parts}', many: '{count} التزامًا خُطط لبدئها حتى الآن: {parts}', other: '{count} التزام خُطط لبدئها حتى الآن: {parts}' }), none: 'لم يحن بدء أي منها بعد', done: '{count} منجزة', onTrack: '{count} تسير حسب الخطة', late: plural({ one: '{count} تجاوز موعده', two: '{count} تجاوزا موعديهما', other: '{count} تجاوزت مواعيدها' }), risk: '{count} معرّضة للخطر', held: '{count} معطّلة', parts: { done: 'المنجزة', onTrack: 'حسب الخطة', late: 'تجاوزت مواعيدها', held: 'المعطّلة', risk: 'المعرّضة للخطر' } },
    decisions: { lookBack: plural({ one: 'قرار واحد للمراجعة اليوم', two: 'قراران للمراجعة اليوم', few: '{count} قرارات للمراجعة اليوم', many: '{count} قرارًا للمراجعة اليوم', other: '{count} قرار للمراجعة اليوم' }), make: '{count} بانتظار اتخاذها', open: '{count} لم تُحسم بعد', yours: '{count} بانتظار ردك', with: '{count} لدى {name}', sponsor: '{count} لدى الراعي', none: 'لا قرارات منتظرة', note: { lookBack: 'كيف كانت نتيجته؟', make: 'بانتظار قرارك', open: 'لم يُحسم بعد', mine: 'بانتظار ردك', named: 'القرار لدى {name}', sponsor: 'القرار لدى الراعي' } },
    heard: { since: '{name} منذ {date}', never: '{name} بلا خبر بعد', and: plural({ one: '{first}، وواحد آخر', two: '{first}، واثنان آخران', few: '{first}، و{count} أخرى', many: '{first}، و{count} أخرى', other: '{first}، و{count} أخرى' }), none: 'لا شيء ينتظر خبرًا', count: plural({ one: 'واحد بانتظار خبر', two: 'اثنان بانتظار خبر', other: '{count} بانتظار خبر' }), last: 'آخر خبر {date}' },
    unheard: { said: 'لا خبر بعد', why: plural({ one: 'لم يُعرف بعد متى يُنجَز', two: 'لم يُعرف بعد متى يُنجَزان', other: 'لم يُعرف بعد متى تُنجَز' }), go: 'عرض ما يُسأل عنه' },
    kept: 'أُوفي به {date}',
    none: { body: 'كل مهمة لها مسؤول وموعد التزام، ومصدرها الجدول الزمني.', go: 'فتح الجدول الزمني' },
  },
} as const satisfies Record<Locale, unknown>;

/** A Latin letter at the head of a sentence. */
const opening = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export interface RunCounts {
  done: number;
  onTrack: number;
  late: number;
  /** At risk, and held up by earlier work. */
  risk: number;
  held: number;
}

/** Run's words for a reader on a day: a date says its year only when it isn't this one's. */
export function runWords(locale: Locale, today: string) {
  const w = words[locale];
  const near = (on: string) => on.slice(0, 4) === today.slice(0, 4);
  const day = (on: string) => formatDate(locale, on, near(on) ? 'short' : 'medium');
  const count = (n: number) => formatNumber(locale, n);
  const of = (text: string, n: number) => interpolate(text, { count: count(n) });
  const some = (parts: readonly (string | false | 0)[]) => parts.filter((part): part is string => !!part).join(locale === 'ar' ? '، و' : ', ');
  /** The days the contract gives in one month: "3 and 31 Aug", "15 or 22 Jun". */
  const daysIn = (given: readonly { on: string; or: string | null }[]) => {
    const number = (on: string) => count(Number(on.slice(8)));
    const joined = joinList(
      locale,
      given.map(({ on, or }) => (or && or.slice(0, 7) === on.slice(0, 7) ? `${number(on)} ${locale === 'ar' ? 'أو' : 'or'} ${number(or)}` : number(on))),
    );
    const last = given.at(-1)!;
    const end = last.or && last.or.slice(0, 7) === last.on.slice(0, 7) ? last.or : last.on;
    const month = day(end).replace(/^\d+/, '');
    return `${joined.replace(/ و (?=\d)/g, ' و')}${month}`;
  };
  /** "on two of them": the late work that something waits on, beside all that is late. */
  const onThem = (late: number, roots: number) => {
    const { on } = w.wait;
    if (roots >= late) return late === 1 ? on.it : late === 2 ? on.both : on.all;
    if ('one' in on && roots === 1) return late === 2 ? on.oneOfTwo : on.one;
    if ('two' in on && roots === 2) return on.two;
    return interpolate(on.some, { count: secondCount(locale, roots) });
  };
  return {
    ...w,
    day,
    daysIn,
    updatedAt: (at: Date) => {
      const time = new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit' }).format(at);
      const now = new Date();
      return at.toDateString() === now.toDateString() ? interpolate(w.updated.today, { time }) : interpolate(w.updated.on, { time, date: formatDate(locale, at, 'short', 'local') });
    },
    movedSince: (n: number, on: string) => pluralise(locale, w.moved, n, { date: day(on) }),
    /** "Three more are late behind them". */
    behindThem: (n: number, roots: number) => {
      const text = n === 2 && 'two' in w.behind ? w.behind.two : n === 1 ? w.behind.one : w.behind.other;
      return interpolate(text, { Count: opening(secondCount(locale, n)), these: w.behind.these[Math.min(roots, 3) - 1]! });
    },
    askFor: (people: readonly string[]) => (people.length === 1 ? interpolate(w.ask.one, { name: personName(locale, people[0]!) }) : people.length === 2 ? w.ask.both : interpolate(w.ask.all, { count: secondCount(locale, people.length) })),
    askedFor: (people: readonly string[]) => interpolate(w.ask.asked, { names: names(locale, people) }),
    unreachable: (people: readonly string[]) => interpolate(w.ask.unreached, { names: names(locale, people) }),
    inMonths: (n: number) => pluralise(locale, w.months.title, n),
    keyOf: (state: 'done' | 'late' | 'risk' | 'held' | 'open', n: number) => {
      const text = w.key[state];
      return typeof text === 'string' ? of(text, n) : pluralise(locale, text, n);
    },
    /** What is still to come and what was delivered and waits share the mark of open work, so they share its words. */
    openOf: (toCome: number, delivered: number) => {
      const said = { open: of(w.key.open, toCome), delivered: typeof w.key.delivered === 'string' ? of(w.key.delivered, delivered) : pluralise(locale, w.key.delivered, delivered) };
      return delivered === 0 ? said.open : toCome === 0 ? said.delivered : interpolate(w.key.both, said);
    },
    /**
     * How many wait on the late work, and on how much of it: "19", "commitments wait on two of them". `late` is how many
     * are late, which the page's own line says; `roots` how many of those hold something up. One and two are words in
     * Arabic, so they come without a figure.
     */
    waitOn: (held: number, late: number, roots: number): { figure?: string; words: string } => {
      const words = pluralise(locale, w.wait.held, held, { on: onThem(late, roots) });
      return locale === 'ar' && held < 3 ? { words } : { figure: count(held), words };
    },
    /** Of late work that holds nothing up. */
    alone: (late: number) => interpolate(w.wait.alone, { on: onThem(late, late) }),
    earlierWork: (late: number) => pluralise(locale, w.earlier, late),
    /** What waits and isn't late: beside what is late behind the same work, or all there is. */
    stillAhead: (n: number, others: boolean) => pluralise(locale, others ? w.wait.ahead.others : w.wait.ahead.all, n),
    openPageOf: (page: string) => interpolate(w.openPage, { page }),
    seeAllOf: (n: number) => of(w.seeAll, n),
    orOn: (on: string) => interpolate(w.or, { date: day(on) }),
    /** The work planned to have started, as a figure with its words, and each way it stands with how much of it. */
    startedParts: (c: RunCounts): { count: number; words: string; parts: { id: keyof RunCounts; is?: 'done' | 'late' | 'risk'; name: string; amount: string; share: number }[] } => {
      const all = c.done + c.onTrack + c.late + c.risk + c.held;
      const parts = [
        { id: 'done' as const, is: 'done' as const },
        { id: 'late' as const, is: 'late' as const },
        { id: 'held' as const, is: 'risk' as const },
        { id: 'risk' as const, is: 'risk' as const },
        { id: 'onTrack' as const },
      ];
      return { count: all, words: pluralise(locale, w.tasks.planned, all), parts: parts.flatMap((part) => (c[part.id] > 0 ? [{ ...part, name: w.tasks.parts[part.id], amount: count(c[part.id]), share: c[part.id] / all }] : [])) };
    },
    /** What stands on a decision's day: whose it is to make or to answer. */
    decisionNote: (is: 'lookBack' | 'make' | 'open' | 'asked', of: { name: string; me: boolean } | null) =>
      is !== 'asked' ? w.decisions.note[is] : of?.me ? w.decisions.note.mine : of ? interpolate(w.decisions.note.named, { name: personName(locale, of.name.split(/\s+/)[0]!) }) : w.decisions.note.sponsor,
    nobodySaid: (n: number) => pluralise(locale, w.unheard.why, n),
    heardCount: (n: number) => pluralise(locale, w.heard.count, n),
    lastWord: (on: string | null) => (on ? interpolate(w.heard.last, { date: day(on) }) : w.unheard.said),
    startedBy: (c: RunCounts) => {
      const all = c.done + c.onTrack + c.late + c.risk + c.held;
      if (all === 0) return w.tasks.none;
      if (all === c.done) return of(w.tasks.done, all);
      const late = pluralise(locale, w.tasks.late, c.late);
      return pluralise(locale, w.tasks.started, all, { parts: some([c.done && of(w.tasks.done, c.done), c.late && late, c.held && of(w.tasks.held, c.held), c.risk && of(w.tasks.risk, c.risk), c.onTrack && of(w.tasks.onTrack, c.onTrack)]) });
    },
    decisionsOf: ({ lookBack, open, decides, withSponsor, sponsor }: { lookBack: number; open: number; /** The reader decides them. */ decides: boolean; withSponsor: number; sponsor: { name: string | null; me: boolean } | null }) =>
      some([
        lookBack > 0 && pluralise(locale, w.decisions.lookBack, lookBack),
        open > 0 && of(decides ? w.decisions.make : w.decisions.open, open),
        withSponsor > 0 && (sponsor?.me ? of(w.decisions.yours, withSponsor) : sponsor?.name ? interpolate(w.decisions.with, { count: count(withSponsor), name: personName(locale, sponsor.name.split(/\s+/)[0]!) }) : of(w.decisions.sponsor, withSponsor)),
      ]) || w.decisions.none,
    /** Who or what nothing has been heard of, the first by name and how many more. */
    notHeard: (lines: readonly { name: string; last: string | null }[]) => {
      const [first] = lines;
      if (!first) return w.heard.none;
      const said = first.last ? interpolate(w.heard.since, { name: isolateName(locale, first.name), date: day(first.last) }) : interpolate(w.heard.never, { name: isolateName(locale, first.name) });
      return lines.length === 1 ? said : pluralise(locale, w.heard.and, lines.length - 1, { first: said });
    },
  };
}

export type RunWords = ReturnType<typeof runWords>;
