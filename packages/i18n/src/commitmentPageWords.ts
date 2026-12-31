/**
 * What the Commitments page says (docs/ui/pages/workbench.md section 5): who waits on whom, what holds others up, the
 * list by cause and each party's own. A commitment is masculine in Arabic, so it is «متأخر». Where a piece lands is
 * never said as a date alone: the page gives what it rests on once, under the view that uses it.
 */
import { askDateWords } from './askDateWords';
import { formatDate, formatNumber, formatPercent, interpolate, pluralise, textDirection, type Locale, type Plural } from './format';
import { deliveredText, type DeliveredForWords } from './finishWords';
import { firstName, isolateName, joinList, names, personName } from './names';
import { landedLateness, slipLateness } from './slipWords';

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    title: 'Commitments',
    open: plural({ one: '{count} open', other: '{count} open' }),
    counts: { late: '{count} late', risk: '{count} at risk', both: '{open}: {late}, {risk}', one: '{open}: {some}', none: plural({ other: '{open}, none late' }), nothing: 'Nothing open' },
    views: { label: 'How to see it', people: ['Who waits on whom', 'Who waits'], chains: ['Holding others up', 'Holding up'], list: ['List', 'List'], parties: ['By party', 'Party'] },
    whose: 'Whose promises',
    waitsFor: '{name} waits for',
    waitsForThem: 'Waits for {name}',
    neededFirst: 'Needed first',
    waitsForThis: 'Waits for this',
    heldUpBy: 'Held up by {what}',
    nobody: 'No one has it yet',
    giveIt: 'Give it to someone',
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
    more: plural({ one: '1 more, due {date}', other: '{count} more, the last due {date}' }),
    basis: 'Links come from the Schedule. Where each lands is worked out from today, if the rest goes to plan.',
    /** The same, where no links are drawn. */
    basisOfDays: 'Where each lands is worked out from today, if the rest goes to plan.',
    nothingOpen: '{name} has nothing open.',
    done: '{percent} done',
    behind: plural({ one: '{count} waits on it', other: '{count} wait on it' }),
    said: '{word}, {ago}',
    ago: { today: 'today', yesterday: 'yesterday', days: plural({ one: '{count} day ago', other: '{count} days ago' }) },
    confidence: { sure: 'Sure of its date', likely: 'Likely on time', at_risk: 'At risk', will_miss: 'Will miss its date' },
    expects: 'Expects it on {date}',
    toldBy: 'as told to {name}',
    behindThem: plural({ one: 'What waits on it', other: 'What waits on them' }),
    alsoLate: plural({ one: '{count} more is late, and nothing waits on it', other: '{count} more are late, and nothing waits on them' }),
    calm: { title: 'Nobody is held up', open: plural({ one: '{count} is open and it is not past its date.', other: '{count} are open and none is past its date.' }), late: plural({ one: '{count} is late, and nothing waits on it.', other: '{count} are late, and nothing waits on them.' }), next: 'Next to land: {name}, {date}.', then: 'What comes next' },
    land: { title: 'When will it land?', label: 'The day it is expected', earliest: 'The earliest, if the rest goes to plan', mark: 'Earliest', before: 'Before the work that is left can finish', after: plural({ one: '{count} day after the earliest', other: '{count} days after the earliest' }), save: 'Say {date}', expected: 'Expected on {date}', change: 'Change it' },
    list: { label: 'Commitments, by cause', name: 'Commitment', owner: 'Owner', due: 'Due', lands: 'Lands', state: 'State', word: 'Owner’s word', owed: 'Owed to', noOwner: 'No one yet' },
    groups: { own: 'Late on their own', behind: 'Held up by earlier work', risk: 'At risk', delivered: 'Delivered, waiting to be accepted', open: 'Not due yet', kept: 'Kept' },
    filters: { label: 'Show', all: 'All', late: 'Late', risk: 'At risk', delivered: 'Delivered', open: 'Not due yet', kept: 'Kept' },
    filter: { button: 'Filter', on: 'Filter, {count} on', left: '{shown} of {all}', none: 'No commitment is left with these filters.', remove: 'Remove', unnamed: 'Give it a name first' },
    landAfter: { all: plural({ one: 'It lands after its date if the rest goes to plan', two: 'Both land after their dates if the rest goes to plan', other: 'All {count} land after their dates if the rest goes to plan' }), some: plural({ one: '{count} of {total} lands after its date if the rest goes to plan', other: '{count} of {total} land after their dates if the rest goes to plan' }) },
    fromToday: 'See them from today',
    theyOwe: 'They owe',
    weOwe: 'We owe',
    openParty: 'Open the party',
    noParties: 'Nothing is owed to another company, or by one, yet.',
    today: 'Today',
    inContract: '{date} in the contract',
    barsSaid: '{label}, on the days they are planned.',
    empty: { title: 'No commitments yet', body: 'A task with an owner and a date is a commitment. They come from the Schedule.', start: 'Open the Schedule' },
    hidden: { title: 'This page is for the project team', body: 'What you owe and are owed is on Today.', start: 'Open Today' },
    tools: { more: 'More', export: 'Export to Excel', trend: 'Risk week by week' },
    party: { yours: 'What your side owes', theirs: 'What is owed to your side', waits: 'What your people wait on', how: 'Say how sure you are', nothing: 'Nothing is open between your side and the project team.' },
  },
  ar: {
    title: 'الالتزامات',
    open: plural({ zero: 'لا التزامات مفتوحة', one: 'التزام مفتوح واحد', two: 'التزامان مفتوحان', few: '{count} التزامات مفتوحة', many: '{count} التزامًا مفتوحًا', other: '{count} التزام مفتوح' }),
    counts: { late: '{count} متأخرة', risk: '{count} معرّضة للخطر', both: '{open}: {late}، و{risk}', one: '{open}: {some}', none: plural({ one: '{open}، غير متأخر', two: '{open}، غير متأخرين', other: '{open}، لا متأخر منها' }), nothing: 'لا التزامات مفتوحة' },
    views: { label: 'طريقة العرض', people: ['من ينتظر من', 'من ينتظر'], chains: ['ما يعطّل غيره', 'ما يعطّل'], list: ['القائمة', 'القائمة'], parties: ['حسب الطرف', 'الأطراف'] },
    whose: 'التزامات مَن',
    waitsFor: 'ما يلزم أولًا',
    waitsForThem: 'ما ينتظر هذه الالتزامات',
    neededFirst: 'يلزم أولًا',
    waitsForThis: 'ينتظر هذا',
    heldUpBy: 'سبب التعطّل: {what}',
    nobody: 'بلا مسؤول بعد',
    giveIt: 'إسناده إلى أحد',
    say: 'تسجيل موعد الإنجاز',
    started: 'كان بدؤه مقررًا في {date}',
    dueLine: 'الاستحقاق {due}',
    lands: 'المتوقع {date}',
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
    more: plural({ one: 'التزام آخر، استحقاقه {date}', two: 'التزامان آخران، آخرهما {date}', few: '{count} أخرى، آخرها {date}', many: '{count} أخرى، آخرها {date}', other: '{count} أخرى، آخرها {date}' }),
    basis: 'الروابط من الجدول الزمني، والمتوقع محسوب على أن يسير الباقي من اليوم حسب الخطة.',
    basisOfDays: 'المتوقع محسوب على أن يسير الباقي من اليوم حسب الخطة.',
    nothingOpen: 'لا التزامات مفتوحة باسم {name}.',
    done: 'اكتمل {percent}',
    behind: plural({ zero: 'لا التزام بانتظاره', one: 'التزام واحد بانتظاره', two: 'التزامان بانتظاره', few: '{count} التزامات بانتظاره', many: '{count} التزامًا بانتظاره', other: '{count} التزام بانتظاره' }),
    said: '{word}، {ago}',
    ago: { today: 'اليوم', yesterday: 'أمس', days: plural({ one: 'قبل يوم واحد', two: 'قبل يومين', few: 'قبل {count} أيام', many: 'قبل {count} يومًا', other: 'قبل {count} يوم' }) },
    confidence: { sure: 'مؤكد في موعده', likely: 'في موعده على الأرجح', at_risk: 'معرّض للخطر', will_miss: 'سيتأخر' },
    expects: 'المتوقع إنجازه {date}',
    toldBy: 'كما نُقل إلى {name}',
    behindThem: plural({ one: 'التزامات بانتظاره', two: 'التزامات بانتظارهما', other: 'التزامات بانتظارها' }),
    alsoLate: plural({ one: 'التزام آخر متأخر، ولا شيء بانتظاره', two: 'التزامان آخران متأخران، ولا شيء بانتظارهما', few: '{count} التزامات أخرى متأخرة، ولا شيء بانتظارها', many: '{count} التزامًا آخر متأخرًا، ولا شيء بانتظارها', other: '{count} التزام آخر متأخر، ولا شيء بانتظارها' }),
    calm: { title: 'لا أحد متوقف على غيره', open: plural({ one: 'التزام مفتوح واحد، ولم يفت موعده.', two: 'التزامان مفتوحان، ولم يفت موعد أي منهما.', few: '{count} التزامات مفتوحة، ولم يفت موعد أي منها.', many: '{count} التزامًا مفتوحًا، ولم يفت موعد أي منها.', other: '{count} التزام مفتوح، ولم يفت موعد أي منها.' }), late: plural({ one: 'التزام واحد متأخر، ولا ينتظره شيء.', two: 'التزامان متأخران، ولا ينتظرهما شيء.', few: '{count} التزامات متأخرة، ولا ينتظرها شيء.', many: '{count} التزامًا متأخرًا، ولا ينتظرها شيء.', other: '{count} التزام متأخر، ولا ينتظرها شيء.' }), next: 'التالي في {date}: {name}.', then: 'ما يأتي بعد ذلك' },
    land: { title: 'متى يُنجز؟', label: 'اليوم المتوقع', earliest: 'أقرب موعد، إن سار الباقي حسب الخطة', mark: 'أقرب موعد', before: 'قبل أن ينتهي العمل المتبقي', after: plural({ one: 'بعد أقرب موعد بيوم واحد', two: 'بعد أقرب موعد بيومين', few: 'بعد أقرب موعد بـ{count} أيام', many: 'بعد أقرب موعد بـ{count} يومًا', other: 'بعد أقرب موعد بـ{count} يوم' }), save: 'تحديد {date}', expected: 'المتوقع {date}', change: 'تغييره' },
    list: { label: 'الالتزامات حسب السبب', name: 'الالتزام', owner: 'المسؤول', due: 'الاستحقاق', lands: 'المتوقع', state: 'الحالة', word: 'تقدير المسؤول', owed: 'لصالح', noOwner: 'بلا مسؤول بعد' },
    groups: { own: 'متأخرة لا بسبب غيرها', behind: 'معطّلة بعمل قبلها', risk: 'معرّضة للخطر', delivered: 'سُلِّمت وتنتظر القبول', open: 'لم يحن موعدها', kept: 'أُوفي بها' },
    filters: { label: 'العرض', all: 'الكل', late: 'متأخرة', risk: 'معرّضة للخطر', delivered: 'سُلِّمت', open: 'لم يحن موعدها', kept: 'أُوفي بها' },
    filter: { button: 'تصفية', on: 'التصفية، عددها {count}', left: '{shown} من {all}', none: 'لا يبقى أي التزام مع هذه التصفية.', remove: 'إزالة', unnamed: 'يلزم اسم أولًا' },
    landAfter: { all: plural({ one: 'يقع بعد موعده إن سار الباقي حسب الخطة', two: 'يقعان بعد موعديهما إن سار الباقي حسب الخطة', few: 'تقع الـ{count} كلها بعد مواعيدها إن سار الباقي حسب الخطة', many: 'تقع الـ{count} كلها بعد مواعيدها إن سار الباقي حسب الخطة', other: 'تقع الـ{count} كلها بعد مواعيدها إن سار الباقي حسب الخطة' }), some: plural({ one: 'واحد من {total} يقع بعد موعده إن سار الباقي حسب الخطة', two: 'اثنان من {total} يقعان بعد موعديهما إن سار الباقي حسب الخطة', few: '{count} من {total} تقع بعد مواعيدها إن سار الباقي حسب الخطة', many: '{count} من {total} تقع بعد مواعيدها إن سار الباقي حسب الخطة', other: '{count} من {total} تقع بعد مواعيدها إن سار الباقي حسب الخطة' }) },
    fromToday: 'عرضها من اليوم',
    theyOwe: 'ما عليهم',
    weOwe: 'ما علينا',
    openParty: 'فتح صفحة الطرف',
    noParties: 'لا التزامات بعد بيننا وبين جهة أخرى.',
    today: 'اليوم',
    inContract: '{date} في العقد',
    barsSaid: '{label} على الأيام المخططة.',
    empty: { title: 'لا التزامات بعد', body: 'كل مهمة لها مسؤول وموعد التزام، ومصدرها الجدول الزمني.', start: 'فتح الجدول الزمني' },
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
  /** The day it is due; both while the contract gives two. */
  const due = (on: string, or: string | null) => (or ? (on.slice(0, 7) === or.slice(0, 7) ? interpolate(locale === 'ar' ? '{a} أو {b}' : '{a} or {b}', { a: count(Number(on.slice(8))), b: day(or) }) : interpolate(locale === 'ar' ? '{a} أو {b}' : '{a} or {b}', { a: day(on), b: day(or) })) : day(on));
  const works = (all: readonly string[]) => joinList(locale, all.map((text) => isolateName(locale, atWordsEnd(text))));
  return {
    ...w,
    day,
    longDay,
    due,
    ago,
    first,
    name,
    number: count,
    /** What a person wrote, in the marks of the language it is written in, since it stands on a line of its own. */
    quoted: (words: string) => (textDirection(words, locale === 'ar' ? 'rtl' : 'ltr') === 'rtl' ? `«${words}»` : `“${words}”`),
    names: (all: readonly string[]) => names(locale, all),
    /** Pieces of work in a sentence. A long name may take two lines, so it isn't held on one as a person's is, and a very long one is cut at a word's end: its own row has the whole of it. */
    works,
    /** What a piece waits for before it can start: earlier work by its name, and the answer to what was delivered already. */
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
    lateBy: (days: number) => slipLateness(locale, days),
    ...asks,
    askedOn: (on: string) => asks.askedOn(on === today ? null : day(on)),
    percentDone: (percent: number) => interpolate(w.done, { percent: formatPercent(locale, percent / 100) }),
    /** "24 open: 5 late, 3 at risk". */
    counted: ({ open, late, risk }: { open: number; late: number; risk: number }) => {
      if (open === 0) return w.counts.nothing;
      const of = { open: pluralise(locale, w.open, open), late: interpolate(w.counts.late, { count: count(late) }), risk: interpolate(w.counts.risk, { count: count(risk) }) };
      if (late && risk) return interpolate(w.counts.both, of);
      return late || risk ? interpolate(w.counts.one, { ...of, some: late ? of.late : of.risk }) : pluralise(locale, w.counts.none, open, of);
    },
    /** "8 of 24: late or at risk": how many a filter leaves, and what it is. */
    left: (shown: number, all: number, by: readonly string[]) => [interpolate(w.filter.left, { shown: count(shown), all: count(all) }), by.join(locale === 'ar' ? '، ' : ', ')].filter(Boolean).join(': '),
    more: (n: number, last: string) => pluralise(locale, w.more, n, { date: day(last) }),
    behindIt: (n: number) => pluralise(locale, w.behind, n),
    /** Over what waits, by how many late pieces it waits on. */
    behindThem: (pieces: number) => pluralise(locale, w.behindThem, pieces),
    alsoLate: (n: number) => pluralise(locale, w.alsoLate, n),
    /** How far a day is past the date it is owed on, against each while the contract gives two; null where it isn't. */
    pastDate: (on: string, dueOn: string, or: string | null) => (on > dueOn || (or !== null && on > or) ? landedLateness(locale, on, { on: dueOn, or }) : null),
    /** What the owner last said, and how long ago. */
    word: (confidence: keyof typeof w.confidence, on: string) => interpolate(w.said, { word: w.confidence[confidence], ago: ago(on) }),
    landAfter: (after: number, all: number) => (after === 0 ? null : after === all ? ((all === 2 && w.landAfter.all.two) || pluralise(locale, w.landAfter.all, all)) : pluralise(locale, w.landAfter.some, after, { total: count(all) })),
    afterEarliest: (days: number) => pluralise(locale, w.land.after, days),
    calmly: (open: number, late: number) => (late > 0 ? pluralise(locale, w.calm.late, late) : pluralise(locale, w.calm.open, open)),
  };
}
