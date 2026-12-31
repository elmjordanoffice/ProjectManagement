/**
 * What the Rehearsal room says of its own (docs/ui/house-style.md 5.13 and 6.1; docs/foresight.md section 7): when each way
 * to fail bites, what it moves and what could change it, the four answers, and the letters a person sends. Deputy's
 * sentences are the record's and stand as they are; `rehearsalWords.ts` has code's own sentence for each sign.
 */
import { formatDate, formatNumber, interpolate, isolate, pluralise, type Locale, type Plural } from './format';
import { dueDayText } from './finishWords';
import { ar as arabic } from './messages/ar';
import { en as english } from './messages/en';
import { firstName, isolateName, personName } from './names';
import type { SignWordsInput } from './rehearsalWords';
import { landedLateness, type SlipBit } from './slipWords';

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    noneYet: 'None answered yet',
    toAnswer: { ways: plural({ one: '1 to answer', other: '{count} to answer' }), signs: plural({ one: '1 to answer', other: '{count} to answer' }) },
    allAnswered: 'All answered',
    held: 'Held on {date} by {name}.',
    heldOn: 'Held on {date}.',
    byHand: 'Sample ways written by hand until Deputy is connected.',
    readOnly: 'It stays as it was that day, with how each was answered.',
    keptBy: 'Held by {name}. It stays as it was that day, with how each was answered.',
    checks: 'The checks run again each time it is rehearsed.',
    rehearsed: 'Rehearsed',
    moves: 'What it moves',
    /** The same, where nothing over it has said yet what the days rest on. */
    movesToPlan: 'What it moves, if the rest goes to plan',
    couldChange: 'What could change it',
    couldHave: 'What could have changed it',
    measured: 'Work with no agreed date is measured from its place in the Schedule.',
    between: plural({ one: 'The work between: 1 day late', other: 'The work between: {count} days late' }),
    betweenTo: 'The work between: {least} to {most} days late',
    betweenSame: 'The work between: on time',
    why: 'Why this could happen',
    yours: 'Your answer',
    toPlan: 'if the rest goes to plan',
    atPace: 'at the pace so far',
    inContract: 'in the contract',
    goLive: { plan: 'Go-live: {date} if the rest goes to plan', both: 'Go-live: {date} if the rest goes to plan, {later} at the pace so far' },
    everyDay: 'The Schedule counts every working day, public holidays too. Each one that falls on a working day can move these dates later.',
    inWhatIf: 'What if… works out what it moves.',
    notTried: 'Not tried. The dates are the plan’s again.',
    answers: {
      risk: { words: 'Make it a risk', does: 'Adds it to Risks and issues' },
      tried: { words: 'Open in What\u00a0if…', does: 'Nothing in the plan changes' },
      covered: { words: 'We have this covered', does: 'Then asks what covers\u00a0it' },
      not_likely: { words: 'Not likely here', does: 'Then asks why' },
    },
    said: { risk: 'Now a draft risk, in Risks and issues', tried: 'Opened in What\u00a0if…', covered: 'Covered', not_likely: 'Not likely here' },
    changing: 'Change the answer',
    keep: 'Keep the answer',
    openRisk: 'Open the draft risk',
    openScenario: 'Open the scenario',
    ways: { more: 'How they are chosen', again: 'Rehearse again', earlier: 'Earlier rehearsals', latest: 'Open the latest rehearsal' },
    noLonger: 'No longer true since the last rehearsal',
    signs: 'Every sign in the records',
    reads: { title: 'What it reads', contract: 'The contract', schedule: 'The Schedule', registers: 'Risks and issues', unread: 'Not read yet', unconfirmed: 'Nothing confirmed yet', ready: 'Ready', none: 'None yet', empty: 'Nothing recorded yet', entries: plural({ one: '1 entry', other: '{count} entries' }) },
    asks: 'A rehearsal asks how the project could still fail, and what we would change now.',
    addContract: 'Add the contract',
    to: { client: 'Message to the client', someone: 'Message to {name}', sponsor: 'Note to {name}', noSponsor: 'Note to the sponsor', nobody: 'The sponsor' },
    open: { entry: 'Open {label}', check: 'Open {label} to check it', set: 'Open {label} to set it', schedule: 'Open the Schedule', lesson: 'Open the lesson', changes: 'Open Scope and quality' },
    in: { today: 'Today', tomorrow: 'Tomorrow', days: plural({ one: 'In 1 day', other: 'In {count} days' }) },
    /** What a sign is called where it stands by itself. Where the record has a title of its own, that is its name. */
    name: {
      party_task_on_critical_path: '{party} owes {task}',
      /** Its title says how things are if it holds, which reads as good news by itself. */
      assumption: 'Not checked: {title}',
      no_room: '{task} has no room before its date',
      little_room: '{task} has little room before its date',
      after: '{task} lands after its date',
      penalty_on_tight_date: 'A delay penalty rests on {task}',
      two_dates: '{task} has two dates',
      holidays_missing: 'The Schedule holds no public holidays',
      acceptance_without_silence_rule: 'Nothing says what silence means',
      outside_view: 'Projects like this one ran past their first date',
      forecast_after_date: '{task} lands after the contract at the pace so far',
      finish_after_date: 'The finish lands after the contract at the pace so far',
    },
    /** When it bites. */
    when: {
      critical: 'On the critical path.',
      near: plural({ one: '1 working day from the critical path.', other: '{count} working days from the critical path.' }),
      wasDue: 'Now. {task} was due on {date}.',
      wasLate: 'Now. {task} was due on {date} and lands on {finish}, {late}, if the rest goes to plan.',
      due: '{task} is due on {date} and lands on {finish} if the rest goes to plan.',
      late: '{task} is due on {date} and lands on {finish}, {late}, if the rest goes to plan.',
      penalty: '{task} is due on {date}.',
      its: {
        wasDue: 'Now. It was due on {date}.',
        wasLate: 'Now. It was due on {date} and lands on {finish}, {late}, if the rest goes to plan.',
        due: 'Due on {date}. It lands on {finish} if the rest goes to plan.',
        late: 'Due on {date}. It lands on {finish}, {late}, if the rest goes to plan.',
        penalty: 'Due on {date}.',
      },
      check: { past: 'Now. Assumption {number} was to be checked by {date}.', dated: 'Assumption {number} is to be checked by {date}.', none: 'No date. Assumption {number} is still open.' },
      need: { past: 'Now. Dependency {number} was needed by {date}.', ahead: '{in}. Dependency {number} is needed by {date}.' },
      asked: { past: 'Now. Needed by {date}: {title}', ahead: '{in}. Needed by {date}: {title}' },
      two: '{dates}. The contract holds both.',
      either: '{one} or {two}',
      holidays: 'No date. The Schedule holds no holidays.',
      leftOut: ['No date. The contract leaves public holidays out of its working days', ' and the Schedule holds none.'],
      penalised: 'A delay penalty applies.',
      silence: 'No date. It matters the first time a review ends without an answer.',
      anyTime: 'At any time.',
      lesson: 'Learned on {project}.',
      outside: '{after} of the {count} that finished.',
      pace: '{likely} at the pace so far. The contract says {date}.',
      paceLate: '{likely} at the pace so far, {late}. The contract says {date}.',
    },
    letter: {
      greeting: 'Hello {name},',
      anyone: 'Hello,',
      thanks: 'Thank you,',
      agree: {
        subject: 'The dates of {task}',
        owed: '{task} is owed by {party}, and later work waits for it.',
        dates: 'If the rest goes to plan it runs from {start} to {finish}.',
        ask: 'Can we agree two things in writing now: the day it starts and the day it ends, and who answers for it on your side?',
      },
      sponsor: {
        subject: { past: '{task} is past its date', ahead: '{task} lands after its date' },
        past: '{task} was due on {date} and lands on {finish} if the rest goes to plan.',
        ahead: '{task} is due on {date} and lands on {finish} if the rest goes to plan.',
        goLive: 'Go-live is on {date} if the rest goes to plan.',
        paced: 'Go-live is on {date} if the rest goes to plan, and on {later} at the pace so far.',
        back: 'One change brings go-live back to {date} if the rest goes to plan: {change}.',
        ask: 'I would like to go through it with you this week.',
      },
    },
  },
  ar: {
    noneYet: 'بلا إجابات بعد',
    toAnswer: {
      ways: plural({ one: 'طريقة واحدة بلا إجابة', two: 'طريقتان بلا إجابة', few: '{count} طرق بلا إجابة', many: '{count} طريقةً بلا إجابة', other: '{count} طريقة بلا إجابة' }),
      signs: plural({ one: 'مؤشر واحد بلا إجابة', two: 'مؤشران بلا إجابة', few: '{count} مؤشرات بلا إجابة', many: '{count} مؤشرًا بلا إجابة', other: '{count} مؤشر بلا إجابة' }),
    },
    allAnswered: 'أُجيب عنها كلها',
    held: 'أُجري التمرين في {date} بإشراف {name}.',
    heldOn: 'أُجري التمرين في {date}.',
    byHand: 'أمثلة كُتبت يدويًا إلى أن يُربط النائب.',
    readOnly: 'محفوظ كما كان في ذلك اليوم، مع إجابة كل طريقة.',
    keptBy: 'بإشراف {name}. محفوظ كما كان في ذلك اليوم، مع إجابة كل طريقة.',
    checks: 'تُجرى الفحوص من جديد عند كل تمرين.',
    rehearsed: 'أُجري التمرين',
    moves: 'ما يتأخر بسببه',
    movesToPlan: 'ما يتأخر بسببه، إن سار الباقي حسب الخطة',
    couldChange: 'ما قد يغيّره',
    couldHave: 'ما كان قد يغيّره',
    measured: 'العمل الذي لا موعد متفقًا عليه له يُقاس بمكانه في الجدول الزمني.',
    between: plural({ one: 'العمل بينها: متأخر يومًا واحدًا', two: 'العمل بينها: متأخر يومين', few: 'العمل بينها: متأخر {count} أيام', many: 'العمل بينها: متأخر {count} يومًا', other: 'العمل بينها: متأخر {count} يوم' }),
    betweenTo: 'العمل بينها: متأخر ما بين {least} و{most} يومًا',
    betweenSame: 'العمل بينها: في موعده',
    why: 'لماذا قد يحدث هذا',
    yours: 'إجابتك',
    toPlan: 'إن سار الباقي حسب الخطة',
    atPace: 'بالوتيرة الحالية',
    inContract: 'في العقد',
    goLive: { plan: 'التشغيل: {date} إن سار الباقي حسب الخطة', both: 'التشغيل: {date} إن سار الباقي حسب الخطة، و{later} بالوتيرة الحالية' },
    everyDay: 'يحسب الجدول الزمني كل أيام العمل، ومنها أيام العطل الرسمية. وكل عطلة تقع في يوم عمل قد تؤخّر هذه المواعيد.',
    inWhatIf: 'تحسب «ماذا لو…» ما يتغيّر معه.',
    notTried: 'أُلغيت التجربة، وعادت مواعيد الخطة.',
    answers: {
      risk: { words: 'تحويله إلى خطر', does: 'يُضاف إلى المخاطر والمشكلات' },
      tried: { words: 'فتحه في «ماذا لو…»', does: 'لا يتغيّر شيء في الخطة' },
      covered: { words: 'لدينا ما يعالجه', does: 'يليه سؤال عمّا يعالجه' },
      not_likely: { words: 'غير مرجّح هنا', does: 'يليه سؤال عن السبب' },
    },
    said: { risk: 'أصبح مسودة خطر في المخاطر والمشكلات', tried: 'فُتح في «ماذا لو…»', covered: 'لدينا ما يعالجه', not_likely: 'غير مرجّح هنا' },
    changing: 'تغيير الإجابة',
    keep: 'إبقاء الإجابة',
    openRisk: 'فتح مسودة الخطر',
    openScenario: 'فتح السيناريو',
    ways: { more: 'كيف تُختار الطرق', again: 'إعادة التمرين', earlier: 'التمارين السابقة', latest: 'فتح أحدث تمرين' },
    noLonger: 'لم يعد قائمًا منذ التمرين السابق',
    signs: 'كل المؤشرات في السجلات',
    reads: { title: 'ما يقرؤه التمرين', contract: 'العقد', schedule: 'الجدول الزمني', registers: 'المخاطر والمشكلات', unread: 'لم يُقرأ بعد', unconfirmed: 'لم يُؤكَّد منه شيء بعد', ready: 'جاهز', none: 'لا شيء بعد', empty: 'لا شيء مسجّل بعد', entries: plural({ one: 'بند واحد', two: 'بندان', few: '{count} بنود', many: '{count} بندًا', other: '{count} بند' }) },
    asks: 'التمرين يسأل كيف قد يتعثّر المشروع، وما الذي يمكن تغييره الآن.',
    addContract: 'إضافة العقد',
    to: { client: 'رسالة إلى العميل', someone: 'رسالة إلى {name}', sponsor: 'مذكرة إلى {name}', noSponsor: 'مذكرة إلى الراعي', nobody: 'الراعي' },
    open: { entry: 'فتح {label}', check: 'فتح {label} للتحقق منه', set: 'فتح {label} لتحديد ذلك', schedule: 'فتح الجدول الزمني', lesson: 'فتح الدرس', changes: 'فتح النطاق والجودة' },
    in: { today: 'اليوم', tomorrow: 'غدًا', days: plural({ one: 'بعد يوم واحد', two: 'بعد يومين', few: 'بعد {count} أيام', many: 'بعد {count} يومًا', other: 'بعد {count} يوم' }) },
    name: {
      party_task_on_critical_path: 'عمل مستحق على {party}: {task}',
      assumption: 'لم يُتحقَّق منه بعد: {title}',
      no_room: 'لا هامش قبل موعد {task}',
      little_room: 'هامش ضيّق قبل موعد {task}',
      after: 'تأخر متوقّع عن موعد {task}',
      penalty_on_tight_date: 'غرامة تأخير على {task}',
      two_dates: 'موعدان في العقد: {task}',
      holidays_missing: 'لا عطل رسمية في الجدول الزمني',
      acceptance_without_silence_rule: 'لا قاعدة تحدّد معنى السكوت',
      outside_view: 'مشاريع مشابهة تجاوزت موعدها الأول',
      forecast_after_date: 'بعد موعد العقد بالوتيرة الحالية: {task}',
      finish_after_date: 'الانتهاء بعد موعد العقد بالوتيرة الحالية',
    },
    when: {
      critical: 'على المسار الحرج.',
      near: plural({ one: 'على بُعد يوم عمل واحد من المسار الحرج.', two: 'على بُعد يومَي عمل من المسار الحرج.', few: 'على بُعد {count} أيام عمل من المسار الحرج.', many: 'على بُعد {count} يوم عمل من المسار الحرج.', other: 'على بُعد {count} يوم عمل من المسار الحرج.' }),
      wasDue: 'الآن، فقد كان موعد «{task}» {date}.',
      wasLate: 'الآن، فقد كان موعد «{task}» {date}، والمتوقّع {finish}، {late} إن سار الباقي حسب الخطة.',
      due: 'موعد «{task}» {date}، والمتوقّع {finish} إن سار الباقي حسب الخطة.',
      late: 'موعد «{task}» {date}، والمتوقّع {finish}، {late} إن سار الباقي حسب الخطة.',
      penalty: 'موعد «{task}» {date}.',
      its: {
        wasDue: 'الآن، فقد كان الموعد {date}.',
        wasLate: 'الآن، فقد كان الموعد {date}، والمتوقّع {finish}، {late} إن سار الباقي حسب الخطة.',
        due: 'الموعد {date}، والمتوقّع {finish} إن سار الباقي حسب الخطة.',
        late: 'الموعد {date}، والمتوقّع {finish}، {late} إن سار الباقي حسب الخطة.',
        penalty: 'الموعد {date}.',
      },
      check: { past: 'الآن، فقد كان التحقق من الافتراض {number} مقررًا بحلول {date}.', dated: 'التحقق من الافتراض {number} مقرر بحلول {date}.', none: 'بلا موعد، والافتراض {number} ما زال مفتوحًا.' },
      need: { past: 'الآن، فقد كانت الاعتمادية {number} مطلوبة بحلول {date}.', ahead: '{in}، فالاعتمادية {number} مطلوبة بحلول {date}.' },
      asked: { past: 'الآن. كان مطلوبًا بحلول {date}: {title}', ahead: '{in}. مطلوب بحلول {date}: {title}' },
      two: '{dates}، والموعدان كلاهما في العقد.',
      either: '{one} أو {two}',
      holidays: 'بلا موعد، فالجدول الزمني لا يتضمن أي عطلة.',
      leftOut: ['بلا موعد. لا يحسب العقد العطل الرسمية من أيام العمل', ' ولا يتضمن الجدول الزمني أي عطلة.'],
      penalised: 'وعليه غرامة تأخير.',
      silence: 'بلا موعد. يظهر أثره حين تنتهي أول مراجعة بلا رد.',
      anyTime: 'في أي وقت.',
      lesson: 'درس من {project}.',
      outside: '{after} من أصل {count} انتهت.',
      pace: '{likely} بالوتيرة الحالية، والموعد في العقد {date}.',
      paceLate: '{likely} بالوتيرة الحالية، {late}، والموعد في العقد {date}.',
    },
    letter: {
      greeting: 'مرحبًا {name}،',
      anyone: 'مرحبًا،',
      thanks: 'شكرًا،',
      agree: {
        subject: 'مواعيد {task}',
        owed: '«{task}» مستحقة على {party}، ويعتمد عليها عمل لاحق.',
        dates: 'إن سار الباقي حسب الخطة، فهي من {start} إلى {finish}.',
        ask: 'هل يمكن أن نتفق كتابيًا الآن على أمرين: يوم البدء ويوم الانتهاء، ومن يتولاها لديكم؟',
      },
      sponsor: {
        subject: { past: 'فات موعد {task}', ahead: 'تأخر متوقّع عن موعد {task}' },
        past: 'كان موعد «{task}» {date}، والمتوقّع الآن {finish} إن سار الباقي حسب الخطة.',
        ahead: 'موعد «{task}» {date}، والمتوقّع {finish} إن سار الباقي حسب الخطة.',
        goLive: 'موعد التشغيل {date} إن سار الباقي حسب الخطة.',
        paced: 'موعد التشغيل {date} إن سار الباقي حسب الخطة، و{later} بالوتيرة الحالية.',
        back: 'تغيير واحد يعيد التشغيل إلى {date} إن سار الباقي حسب الخطة: {change}.',
        ask: 'أودّ أن نراجعه معًا هذا الأسبوع.',
      },
    },
  },
} as const;

/** Days from one date to another. */
const daysTo = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
/** A record's title without its own full stop, where more words follow or the page writes a name. */
const bare = (title: string) => title.trim().replace(/\.$/, '');

export function rehearsalPageWords(locale: Locale, today: string) {
  const w = words[locale];
  const m = (locale === 'ar' ? arabic : english).rehearsal;
  const near = (on: string) => !today || on.slice(0, 4) === today.slice(0, 4);
  const day = (on: string) => formatDate(locale, on, near(on) ? 'dayMonth' : 'long');
  const own = (text: string | undefined) => isolateName(locale, text ?? '');
  const count = (n: number) => formatNumber(locale, n);
  const inDays = (on: string) => {
    const n = daysTo(today, on);
    return n <= 0 ? w.in.today : n === 1 ? w.in.tomorrow : pluralise(locale, w.in.days, n);
  };
  /** "15 or 22 June": the month once where the two share it. */
  const either = (one: string, two: string) => interpolate(w.when.either, { one: one.slice(0, 7) === two.slice(0, 7) ? count(Number(one.slice(8))) : day(one), two: day(two) });
  /** The day the contract gives, or both while it gives two. */
  const dated = ({ date, altDate }: SignWordsInput['facts']) => (!date ? '' : !altDate ? day(date) : date < altDate ? either(date, altDate) : either(altDate, date));
  /** How far past that a day is; null where it isn't. */
  const lateOf = ({ date, altDate }: SignWordsInput['facts'], on: string | undefined) => (date && on && (on > date || (!!altDate && on > altDate)) ? landedLateness(locale, on, { on: date, or: altDate }) : null);
  /** When it bites, in a line. `named`: the name over it already says which work it is. */
  const whenSaid = ({ key, facts: f }: SignWordsInput, named: boolean): string => {
    const due = named ? w.when.its : w.when;
    const at = { task: own(f.task), number: own(f.number), date: dated(f) };
    const past = !!f.date && f.date < today && !(f.altDate && f.altDate >= today);
    switch (key) {
      case 'party_task_on_critical_path':
        return f.workingDays ? pluralise(locale, w.when.near, f.workingDays) : w.when.critical;
      case 'no_room_before_date':
        if (!f.finish) return interpolate(past ? due.wasDue : due.penalty, at);
        return interpolate(lateOf(f, f.finish) ? (past ? due.wasLate : due.late) : past ? due.wasDue : due.due, { ...at, finish: day(f.finish) });
      case 'penalty_on_tight_date':
        return interpolate(past ? due.wasDue : due.penalty, at);
      case 'assumption_under_critical_task':
        return interpolate(!f.date ? w.when.check.none : past ? w.when.check.past : w.when.check.dated, at);
      case 'dependency_soon':
        return interpolate(w.when.need[past ? 'past' : 'ahead'], { ...at, in: f.date ? inDays(f.date) : '' });
      case 'two_dates':
        return interpolate(w.when.two, { dates: at.date });
      case 'holidays_missing':
        return w.when.holidays;
      case 'acceptance_without_silence_rule':
        return w.when.silence;
      case 'lesson_offered':
        return interpolate(w.when.lesson, { project: own(f.project) });
      case 'outside_view':
        return interpolate(w.when.outside, { after: count(f.after ?? 0), count: count(f.count ?? f.finished ?? 0) });
      case 'forecast_after_date':
        return interpolate(lateOf(f, f.likely) ? w.when.paceLate : w.when.pace, { likely: f.likely ? day(f.likely) : '', date: at.date });
      default:
        return w.when.anyTime;
    }
  };
  /** The same in parts: how late it lands stands out in it. */
  const whenOf = (sign: SignWordsInput, named = false): SlipBit[] => {
    const { finish, likely } = sign.facts;
    const [before, after] = whenSaid(sign, named).split('{late}') as [string, string?];
    const late = after === undefined ? null : lateOf(sign.facts, sign.key === 'forecast_after_date' ? likely : finish);
    return late ? [{ words: before }, { words: late, strong: true, late: true }, { words: after! }] : [{ words: before }];
  };
  return {
    ...w,
    day,
    title: m.title,
    order: m.order,
    droppedWhy: m.droppedWhy,
    restsOn: m.restsOn,
    reason: { covered: m.reasonCovered, not_likely: m.reasonLabel, help: m.reasonHint },
    deputy: { waiting: m.waiting, failed: m.failed, off: m.deputyOff, alone: m.alone, meanwhile: m.meanwhile },
    needs: m.needs,
    earlierNote: m.earlierNote,
    keptAs: (by: string | null) => (by ? interpolate(w.keptBy, { name: personName(locale, by) }) : w.readOnly),
    start: m.start,
    keptOf: (kept: number, dropped: number) => `${interpolate(m.keptOf, { kept: count(kept), total: count(kept + dropped) })}.`,
    left: (n: number, of: 'ways' | 'signs') => pluralise(locale, w.toAnswer[of], n),
    heldBy: (on: string, name: string | null) => (name ? interpolate(w.held, { date: day(on), name: personName(locale, name) }) : interpolate(w.heldOn, { date: day(on) })),
    showSigns: (n: number) => pluralise(locale, m.showSigns, n),
    hideSigns: (n: number) => pluralise(locale, m.hideSigns, n),
    answeredBy: (name: string | null, on: string) => [...(name ? [personName(locale, name)] : []), day(on)],
    betweenOf: ({ least, most }: { least: number; most: number }) => (most <= 0 ? w.betweenSame : least === most ? pluralise(locale, w.between, most) : interpolate(w.betweenTo, { least: count(Math.max(0, least)), most: count(most) })),
    entries: (n: number) => (n ? pluralise(locale, w.reads.entries, n) : w.reads.empty),
    messageTo: (name: string | null) => (name ? interpolate(w.to.someone, { name: personName(locale, firstName(name)) }) : w.to.client),
    noteTo: (name: string | null) => (name ? interpolate(w.to.sponsor, { name: personName(locale, firstName(name)) }) : w.to.noSponsor),
    /** Opens an entry: by its label, or with what is to be done to it there, where two actions lead to the same one. */
    openEntry: (label: string, to: 'entry' | 'check' | 'set' = 'entry') => interpolate(w.open[to], { label: own(label) }),
    /** What a sign is called where it stands by itself: the record's own title, or what it says of the work. */
    nameOf: ({ key, facts: f }: SignWordsInput): string => {
      const at = { task: own(f.task), party: own(f.party) };
      switch (key) {
        case 'no_room_before_date':
          return interpolate(f.side === 'after' ? w.name.after : f.side === 'before' ? w.name.little_room : w.name.no_room, at);
        case 'one_person_many_critical':
          return pluralise(locale, m.sign.one_person_many_critical_reader, f.count ?? 0, { name: personName(locale, f.name ?? '') }).replace(/\.$/, '');
        case 'forecast_after_date':
          return f.task ? interpolate(w.name.forecast_after_date, at) : w.name.finish_after_date;
        case 'assumption_under_critical_task':
          return interpolate(w.name.assumption, { title: isolate(bare(f.title ?? '')) });
        case 'dependency_soon':
        case 'lesson_offered':
          return bare(f.title ?? '');
        default:
          return interpolate((w.name as Record<string, string>)[key] ?? '', at);
      }
    },
    whenOf,
    /** The same on an open one: what it waits for in the record's own words, and the clause its date stands on between the two parts. */
    wholeWhen: (sign: SignWordsInput, named = false): { before: SlipBit[]; source: string | null; after: string } => {
      const { key, facts: f } = sign;
      const said = (of: string | SlipBit[], source?: string) => {
        const bits = typeof of === 'string' ? [{ words: of }] : of;
        return { before: bits.map((bit, i) => (i === bits.length - 1 ? { ...bit, words: bit.words.replace(/\.$/, '') } : bit)), source: source ?? null, after: '.' };
      };
      switch (key) {
        case 'holidays_missing':
          return f.source ? { before: [{ words: w.when.leftOut[0] }], source: f.source, after: w.when.leftOut[1] } : said(w.when.holidays);
        case 'penalty_on_tight_date':
          return said([...whenOf(sign, named), { words: ` ${w.when.penalised}` }], f.penalty);
        case 'dependency_soon':
          if (named) return said(whenOf(sign));
          return said(interpolate(f.date && f.date < today ? w.when.asked.past : w.when.asked.ahead, { in: f.date ? inDays(f.date) : '', date: f.date ? day(f.date) : '', title: isolate(bare(f.title ?? '')) }));
        case 'no_room_before_date':
        case 'forecast_after_date':
        case 'acceptance_without_silence_rule':
          return said(whenOf(sign, named), f.source);
        default:
          return said(whenOf(sign, named));
      }
    },
  };
}

export type RehearsalPageWords = ReturnType<typeof rehearsalPageWords>;

const letterOf = (language: Locale, to: string | null, lines: readonly string[]) => {
  const w = words[language].letter;
  return [to ? interpolate(w.greeting, { name: personName(language, firstName(to)) }) : w.anyone, ...lines, w.thanks].join('\n\n');
};

/** The message that asks the party a piece of work is owed by to agree its dates in writing. */
export function agreeLetter(language: Locale, to: string | null, about: { task: string; party: string; runs: readonly [string, string] | null }): { subject: string; body: string } {
  const w = words[language].letter.agree;
  const task = isolateName(language, about.task);
  return {
    subject: interpolate(w.subject, { task }),
    body: letterOf(language, to, [
      interpolate(w.owed, { task, party: isolateName(language, about.party) }),
      ...(about.runs ? [interpolate(w.dates, { start: formatDate(language, about.runs[0], 'long'), finish: formatDate(language, about.runs[1], 'long') })] : []),
      w.ask,
    ]),
  };
}

/** The note that tells the sponsor of a date that slips, what it does to go-live, and what would bring it back. */
export function sponsorLetter(
  language: Locale,
  today: string,
  to: string | null,
  about: { task: string; due: string; /** The second, while the contract gives two. */ or?: string | null; lands: string; goLive: { plan: string; pace: string | null } | null; back: { date: string; change: string } | null },
): { subject: string; body: string } {
  const w = words[language].letter.sponsor;
  const long = (on: string) => formatDate(language, on, 'long');
  const task = isolateName(language, about.task);
  const when = about.due < today && !(about.or && about.or >= today) ? 'past' : 'ahead';
  return {
    subject: interpolate(w.subject[when], { task }),
    body: letterOf(language, to, [
      interpolate(w[when], { task, date: dueDayText(language, about.due, about.or), finish: long(about.lands) }),
      ...(about.goLive ? [about.goLive.pace ? interpolate(w.paced, { date: long(about.goLive.plan), later: long(about.goLive.pace) }) : interpolate(w.goLive, { date: long(about.goLive.plan) })] : []),
      ...(about.back ? [interpolate(w.back, { date: long(about.back.date), change: isolate(bare(about.back.change)) })] : []),
      w.ask,
    ]),
  };
}
