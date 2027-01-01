/**
 * What *All commitments*, a party's own page and the panels beside them say (docs/commitments.md section 5); the two
 * lists' own words are `waitWords`. In Arabic a task is «متأخرة» and a milestone «متأخر», as on Today. Where a piece lands is
 * never said as a date alone: the page gives what it rests on once, under the view that uses it.
 */
import { askDateWords } from './askDateWords';
import { chainWords } from './chainWords';
import { dueDays, workingBy, type DueDay, type OffDay } from './dayOff';
import { formatDate, formatNumber, interpolate, pluralise, textDirection, type Locale, type Plural } from './format';
import { deliveredText, type DeliveredForWords } from './finishWords';
import { firstName, isolateName, joinList, names, personName } from './names';
import { howFarText } from './progressWords';
import { daysLate } from './slipWords';

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    title: 'Commitments',
    open: plural({ one: '{count} open', other: '{count} open' }),
    counts: { late: '{count} late', risk: '{count} at risk', both: '{open}: {late}, {risk}', one: '{open}: {some}', none: plural({ other: '{open}, none late' }), nothing: 'Nothing open' },
    nobody: 'No one has it yet',
    say: 'Say when it will land',
    started: 'Should have started {date}',
    dueLine: 'Due {due}',
    lands: 'lands {date}',
    plannedOn: 'planned {date}',
    waitsOn: 'waits for {what}',
    waitsOnAlone: 'Waits for {what}',
    late: { miss: 'Its owner says it will miss its date', risk: 'Its owner says it is at risk', theirs: 'Its owner says so', stuck: 'Its owner is stuck, as of today’s stand-up', behind: 'Less is done than planned by now' },
    /** What waits for a piece that was delivered waits for the answer to it. */
    answer: { client: 'the client’s answer on {name}', party: '{party}’s answer on {name}', any: 'an answer on {name}' },
    kept: 'Kept {date}',
    keptAlone: 'Kept',
    underway: 'Under way',
    canStart: 'Can start',
    after: ', after {name}',
    afterAlone: 'After {name}',
    basisOfDays: 'Where each lands is worked out from today, if the rest goes to plan.',
    done: '{percent} done',
    said: '{word}, {ago}',
    ago: { today: 'today', yesterday: 'yesterday', days: plural({ one: '{count} day ago', other: '{count} days ago' }) },
    confidence: { sure: 'Sure of its date', likely: 'Likely on time', at_risk: 'At risk', will_miss: 'Will miss its date' },
    expects: 'Expects it on {date}',
    toldBy: 'as told to {name}',
    behindThem: plural({ one: 'What waits on it', other: 'What waits on them' }),
    land: { title: 'When will it land?', label: 'The day it is expected', earliest: 'The earliest, if the rest goes to plan', mark: 'Earliest', before: 'Before the work that is left can finish', after: plural({ one: '{count} day after the earliest', other: '{count} days after the earliest' }), save: 'Say {date}', expected: 'Expected on {date}', change: 'Change it' },
    list: { label: 'Commitments, by cause', name: 'Commitment', owner: 'Owner', due: 'Due', lands: 'Lands', state: 'State', word: 'Owner’s word' },
    groups: { own: 'Late on their own', behind: 'Held up by earlier work', risk: 'At risk', delivered: 'Delivered, waiting to be accepted', open: 'Not due yet', kept: 'Kept' },
    filters: { label: 'Show', all: 'All', late: 'Late', risk: 'At risk', delivered: 'Delivered', open: 'Not due yet', kept: 'Kept' },
    filter: { button: 'Filter', on: 'Filter, {count} on', left: '{shown} of {all}', none: 'No commitment is left with these filters.', remove: 'Remove', unnamed: 'Give it a name first' },
    landAfter: { all: plural({ one: 'It lands after its date if the rest goes to plan', two: 'Both land after their dates if the rest goes to plan', other: 'All {count} land after their dates if the rest goes to plan' }), some: plural({ one: '{count} of {total} lands after its date if the rest goes to plan', other: '{count} of {total} land after their dates if the rest goes to plan' }) },
    fromToday: 'See them from today',
    inContract: '{date} in the contract',
    empty: { title: 'No commitments yet', body: 'A task with an owner and a date is a commitment. They come from the Schedule.', start: 'Open the Schedule' },
    noneEver: 'No commitments were recorded.',
    hidden: { title: 'This page is for the project team', body: 'What you owe and are owed is on Today.', start: 'Open Today' },
    tools: { more: 'More', export: 'Export to Excel', trend: 'Risk week by week' },
    party: { yours: 'What your side owes', theirs: 'What is owed to your side', waits: 'What your people wait on', how: 'Say how sure you are', nothing: 'Nothing is open between your side and the project team.' },
  },
  ar: {
    title: 'الالتزامات',
    open: plural({ zero: 'لا التزامات مفتوحة', one: 'التزام مفتوح واحد', two: 'التزامان مفتوحان', few: '{count} التزامات مفتوحة', many: '{count} التزامًا مفتوحًا', other: '{count} التزام مفتوح' }),
    counts: { late: '{count} متأخرة', risk: '{count} معرّضة للخطر', both: '{open}: {late}، و{risk}', one: '{open}: {some}', none: plural({ one: '{open}، غير متأخر', two: '{open}، غير متأخرين', other: '{open}، لا متأخر منها' }), nothing: 'لا التزامات مفتوحة' },
    nobody: 'بلا مسؤول بعد',
    say: 'تسجيل موعد الإنجاز',
    started: 'كان بدؤه مقررًا في {date}',
    dueLine: 'الاستحقاق {due}',
    lands: 'أقرب موعد {date}',
    plannedOn: 'المخطط {date}',
    waitsOn: 'بانتظار {what}',
    waitsOnAlone: 'بانتظار {what}',
    late: { miss: 'بتقدير المسؤول، لن يُنجز في موعده', risk: 'بتقدير المسؤول، هو معرّض للخطر', theirs: 'بتقدير المسؤول', stuck: 'متعثّر بحسب الوقفة اليومية', behind: 'المنجز أقل من المخطط له حتى الآن' },
    answer: { client: 'رد العميل على {name}', party: 'رد {party} على {name}', any: 'الرد على {name}' },
    kept: 'أُوفي به {date}',
    keptAlone: 'أُوفي به',
    underway: 'قيد العمل',
    canStart: 'يمكن أن يبدأ',
    after: '، بعد {name}',
    afterAlone: 'بعد {name}',
    basisOfDays: 'أقرب موعد لكل منها محسوب من اليوم، إن سار الباقي حسب الخطة.',
    done: 'اكتمل {percent}',
    said: '{word}، {ago}',
    ago: { today: 'اليوم', yesterday: 'أمس', days: plural({ one: 'قبل يوم واحد', two: 'قبل يومين', few: 'قبل {count} أيام', many: 'قبل {count} يومًا', other: 'قبل {count} يوم' }) },
    confidence: { sure: 'مؤكد في موعده', likely: 'في موعده على الأرجح', at_risk: 'معرّض للخطر', will_miss: 'سيتأخر' },
    expects: 'المتوقع إنجازه {date}',
    toldBy: 'كما نُقل إلى {name}',
    behindThem: plural({ one: 'التزامات بانتظاره', two: 'التزامات بانتظارهما', other: 'التزامات بانتظارها' }),
    land: { title: 'متى يُنجز؟', label: 'اليوم المتوقع', earliest: 'أقرب موعد، إن سار الباقي حسب الخطة', mark: 'أقرب موعد', before: 'قبل أن ينتهي العمل المتبقي', after: plural({ one: 'بعد أقرب موعد بيوم واحد', two: 'بعد أقرب موعد بيومين', few: 'بعد أقرب موعد بـ{count} أيام', many: 'بعد أقرب موعد بـ{count} يومًا', other: 'بعد أقرب موعد بـ{count} يوم' }), save: 'تحديد {date}', expected: 'المتوقع {date}', change: 'تغييره' },
    list: { label: 'الالتزامات حسب السبب', name: 'الالتزام', owner: 'المسؤول', due: 'الاستحقاق', lands: 'أقرب موعد', state: 'الحالة', word: 'تقدير المسؤول' },
    groups: { own: 'متأخرة لا بسبب غيرها', behind: 'معطّلة بعمل قبلها', risk: 'معرّضة للخطر', delivered: 'سُلِّمت وتنتظر القبول', open: 'لم يحن موعدها', kept: 'أُوفي بها' },
    filters: { label: 'العرض', all: 'الكل', late: 'متأخرة', risk: 'معرّضة للخطر', delivered: 'سُلِّمت', open: 'لم يحن موعدها', kept: 'أُوفي بها' },
    filter: { button: 'تصفية', on: 'التصفية، عددها {count}', left: '{shown} من {all}', none: 'لا يبقى أي التزام مع هذه التصفية.', remove: 'إزالة', unnamed: 'يلزم اسم أولًا' },
    landAfter: { all: plural({ one: 'يقع بعد موعده إن سار الباقي حسب الخطة', two: 'يقعان بعد موعديهما إن سار الباقي حسب الخطة', few: 'تقع الـ{count} كلها بعد مواعيدها إن سار الباقي حسب الخطة', many: 'تقع الـ{count} كلها بعد مواعيدها إن سار الباقي حسب الخطة', other: 'تقع الـ{count} كلها بعد مواعيدها إن سار الباقي حسب الخطة' }), some: plural({ one: 'واحد من {total} يقع بعد موعده إن سار الباقي حسب الخطة', two: 'اثنان من {total} يقعان بعد موعديهما إن سار الباقي حسب الخطة', few: '{count} من {total} تقع بعد مواعيدها إن سار الباقي حسب الخطة', many: '{count} من {total} تقع بعد مواعيدها إن سار الباقي حسب الخطة', other: '{count} من {total} تقع بعد مواعيدها إن سار الباقي حسب الخطة' }) },
    fromToday: 'عرضها من اليوم',
    inContract: '{date} في العقد',
    empty: { title: 'لا التزامات بعد', body: 'كل مهمة لها مسؤول وموعد التزام، ومصدرها الجدول الزمني.', start: 'فتح الجدول الزمني' },
    noneEver: 'لم يُسجَّل أي التزام.',
    hidden: { title: 'هذه الصفحة لفريق المشروع', body: 'ما عليك وما يخصك في صفحة اليوم.', start: 'فتح صفحة اليوم' },
    tools: { more: 'المزيد', export: 'تصدير إلى Excel', trend: 'الخطر أسبوعًا بأسبوع' },
    party: { yours: 'ما على جهتك', theirs: 'ما لجهتك', waits: 'ما ينتظره فريقك', how: 'تحديد مدى الثقة', nothing: 'لا شيء مفتوح بين جهتك وفريق المشروع.' },
  },
} as const satisfies Record<Locale, unknown>;

/** A delivery that stands and waits, with the name of whoever it waits for where that is no client. */
export interface DeliveredHere extends DeliveredForWords {
  party: string | null;
}
export interface Awaited {
  name: string;
  delivered: DeliveredHere | null;
}

export type CommitmentPageWords = ReturnType<typeof commitmentPageWords>;

/** The page's words for a reader on a day: a date says its year only when it isn't this one's. */
/** The most letters a name takes inside a sentence about something else. */
const NAME_IN_LINE = 64;
const atWordsEnd = (name: string) => (name.length <= NAME_IN_LINE ? name : `${name.slice(0, NAME_IN_LINE).replace(/\s+\S*$/, '')}…`);

export function commitmentPageWords(locale: Locale, today: string) {
  const w = words[locale];
  const asks = askDateWords(locale);
  const { late } = chainWords(locale, today);
  const near = (on: string) => on.slice(0, 4) === today.slice(0, 4);
  const day = (on: string) => formatDate(locale, on, near(on) ? 'short' : 'medium');
  const longDay = (on: string) => formatDate(locale, on, near(on) ? 'dayMonth' : 'long');
  const daysFrom = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
  const count = (n: number) => formatNumber(locale, n);
  const name = (text: string) => isolateName(locale, text);
  /** A person as a sentence calls them: by their first name, where it has one that tells them apart from their family's. */
  const first = (full: string) => personName(locale, firstName(full));
  const ago = (on: string) => {
    const since = daysFrom(on, today);
    return since <= 0 ? w.ago.today : since === 1 ? w.ago.yesterday : pluralise(locale, w.ago.days, since);
  };
  return {
    ...w,
    day,
    longDay,
    /** The day it is due; both while the contract gives two, and the contract's own with the working day before it where that is a day off. */
    due: (of: DueDay) => dueDays(locale, of, day),
    /** That working day alone, under the contract's own in a narrow column. */
    workingBy: (off: OffDay) => workingBy(locale, off, day),
    ago,
    first,
    name,
    number: count,
    /** What a person wrote, in the marks of the language it is written in, since it stands on a line of its own. */
    quoted: (words: string) => (textDirection(words, locale === 'ar' ? 'rtl' : 'ltr') === 'rtl' ? `«${words}»` : `“${words}”`),
    names: (all: readonly string[]) => names(locale, all),
    /** What a piece waits for before it can start: earlier work by its name, and the answer to what was delivered already. A long name may take two lines, and a very long one is cut at a word's end: its own row has the whole of it. */
    awaited: (all: readonly Awaited[]) =>
      joinList(
        locale,
        all.map((x) => {
          const it = isolateName(locale, atWordsEnd(x.name));
          if (!x.delivered || x.delivered.to === null) return it;
          const { to, party } = x.delivered;
          return to === 'client' ? interpolate(w.answer.client, { name: it }) : to === 'party' && party ? interpolate(w.answer.party, { name: it, party: isolateName(locale, party) }) : interpolate(w.answer.any, { name: it });
        }),
      ),
    /** "Delivered on 10 Mar, 3 days after its date, waiting for the client". */
    delivered: (d: DeliveredHere) => deliveredText(locale, d, { party: d.party, length: near(d.on) ? 'short' : 'medium' }),
    lateBy: late,
    ...asks,
    askedOn: ({ on, wrote }: { on: string; wrote: boolean }) => asks.askedOn(on === today ? null : day(on), wrote),
    percentDone: (percent: number, after = false) => howFarText(locale, w.done, percent, after),
    /** "24 open": what `counted` begins with. */
    openOf: (n: number) => (n ? pluralise(locale, w.open, n) : w.counts.nothing),
    /** "24 open: 5 late, 3 at risk". */
    counted: ({ open, late, risk }: { open: number; late: number; risk: number }) => {
      if (open === 0) return w.counts.nothing;
      const of = { open: pluralise(locale, w.open, open), late: interpolate(w.counts.late, { count: count(late) }), risk: interpolate(w.counts.risk, { count: count(risk) }) };
      if (late && risk) return interpolate(w.counts.both, of);
      return late || risk ? interpolate(w.counts.one, { ...of, some: late ? of.late : of.risk }) : pluralise(locale, w.counts.none, open, of);
    },
    /** "8 of 24: late or at risk": how many a filter leaves, and what it is. */
    left: (shown: number, all: number, by: readonly string[]) => [interpolate(w.filter.left, { shown: count(shown), all: count(all) }), by.join(locale === 'ar' ? '، ' : ', ')].filter(Boolean).join(': '),
    /** Over what waits, by how many late pieces it waits on. */
    behindThem: (pieces: number) => pluralise(locale, w.behindThem, pieces),
    /** How far a day is past the date it is owed on, against each while the contract gives two; null where it isn't. */
    pastDate: (on: string, { due, otherDue: or, milestone }: { due: string; otherDue: string | null; milestone: boolean }) => (on > due || (or !== null && on > or) ? late(daysLate(due, on), milestone, or === null ? undefined : daysLate(or, on)) : null),
    /** What the owner last said, and how long ago. */
    word: (confidence: keyof typeof w.confidence, on: string) => interpolate(w.said, { word: w.confidence[confidence], ago: ago(on) }),
    landAfter: (after: number, all: number) => (after === 0 ? null : after === all ? ((all === 2 && w.landAfter.all.two) || pluralise(locale, w.landAfter.all, all)) : pluralise(locale, w.landAfter.some, after, { total: count(all) })),
    afterEarliest: (days: number) => pluralise(locale, w.land.after, days),
  };
}
