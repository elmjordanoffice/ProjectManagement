/**
 * The large thing's fixed forms (docs/ui/house-style.md section 7): the few words that say where a page stands. Code
 * fills them from the records; nobody writes a headline. A page tries its own forms in the order they stand here and
 * shows the first that is true; the note over a form says when that is.
 *
 * A form is one or two lines of at most 21 characters, 24 in Arabic, whose letters are narrower. It has no full stop and
 * no record's own name. Its first count is a figure, or "one"; a second count beside it is a word up to nine, so two
 * figures never compete. A forecast gives its basis in the line under it. `headlines.test.ts` holds every form to this,
 * for every count up to 999, every month and every status.
 */
import { ARABIC, secondCount } from './counts';
import { formatDate, formatNumber, type Locale } from './format';
import { pluralRules } from './intl';
import { ar as arabic } from './messages/ar';
import { en as english } from './messages/en';
import { arabicMillions } from './moneyFormat';
import { isolateName } from './names';
import { slipSum } from './slipWords';

/** Who reads it, and the project's own today (YYYY-MM-DD): a date says its year only when it isn't this one. */
export interface HeadlineAt {
  locale: Locale;
  today: string;
}

/** A form, filled. `LargeThing` takes it as it is. */
export interface HeadlineSaid {
  lines: readonly string[];
  /** The stone of a status that asks for a look, and the line it stands before. */
  stone?: 'risk' | 'late';
  stoneLine?: number;
  /** The line under a forecast, and how it stands to what was promised. */
  basis?: { words: string; against?: { words: string; late: boolean } };
}

/** A sum as the app holds it, in whole minor units. */
export interface HeadlineSum {
  minor: bigint | string;
  digits: number;
  currency: string;
}

type Lines = readonly [string] | readonly [string, string];
type Status = 'on' | 'risk' | 'off';
type Stage = keyof typeof english.stages;

/* ---------------------------------------------------------------- counts, dates and sums */

const NB = '\u00a0';
/** A second count, a word up to nine. */
const word = (n: number) => secondCount('en', n);
/** Words that somebody wrote to follow others, as the start of a line of their own. */
export const opening = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** "one day", "5 days". */
const inLine = (n: number, one: string, many: string) => `${n === 1 ? 'one' : formatNumber('en', n)}${NB}${n === 1 ? one : many}`;
/** The same at the head of a line: "One task", "19 tasks". */
const atStart = (n: number, one: string, many: string) => opening(inLine(n, one, many));

/** An Arabic noun beside its count: one, two, 3 to 10, 11 to 99, and round hundreds where they differ («يوم» after 100). */
type Noun = readonly [one: string, two: string, few: string, many: string, hundreds?: string];
const RULES = pluralRules('ar');
function pick(n: number, [one, two, few, many, hundreds = many]: Noun): string {
  if (n === 1) return one;
  if (n === 2) return two;
  const rule = RULES.select(n);
  return rule === 'few' ? few : rule === 'many' ? many : hundreds;
}
/** One and two are said by the noun itself; from three on the figure stands before it. */
const counted = (n: number, noun: Noun) => (n === 1 || n === 2 ? pick(n, noun) : `${formatNumber('ar', n)}${NB}${pick(n, noun)}`);
/** The same with its count as a word up to ten. */
const spelt = (n: number, noun: Noun, names: readonly string[] = ARABIC.masculine) => (n >= 3 && n <= 10 ? `${names[n]!} ${pick(n, noun)}` : counted(n, noun));
/** A verb before its count: «بقي يوم», «بقيت 5 أيام», «بقي 11 يومًا». */
const stays = (n: number, noun: Noun) => `${pick(n, ['بقي', 'بقي', 'بقيت', 'بقي'])} ${counted(n, noun)}`;

/** So many of a project's areas: «مجال واحد من 7», «6 من 7 مجالات». It may turn after «من»: in large letters on a small phone it is wider than its line. */
const areasOf = (n: number, of: number) => (n < 3 ? `${pick(n, ['مجال واحد', 'مجالان', '', ''])} من${NB}${of}` : `${n}${NB}من ${counted(of, ['', '', 'مجالات', 'مجالًا', 'مجال'])}`);

const BENEFIT: Noun = ['منفعة واحدة', 'منفعتان', 'منافع', 'منفعة'];
const DAY: Noun = ['يوم واحد', 'يومان', 'أيام', 'يومًا', 'يوم'];
/** After «منذ», «خلال», «بـ» and as the length of a delay. */
const DAY_OF: Noun = ['يوم واحد', 'يومين', 'أيام', 'يومًا', 'يوم'];
const DAY_LONG: Noun = ['يومًا واحدًا', 'يومين', 'أيام', 'يومًا', 'يوم'];
/** After «بانتظار». */
const LATE_TASK_OF: Noun = ['مهمة متأخرة', 'مهمتين متأخرتين', 'مهام متأخرة', 'مهمة متأخرة'];
const COMMITMENT: Noun = ['التزام واحد', 'التزامان', 'التزامات', 'التزامًا', 'التزام'];
const WORK: Noun = ['عمل واحد', 'عملان', 'أعمال', 'عملًا', 'عمل'];
const CHECK: Noun = ['فحص واحد', 'فحصان', 'فحوص', 'فحصًا', 'فحص'];
const DELIVERABLE: Noun = ['مُخرَج واحد', 'مُخرَجان', 'مُخرَجات', 'مُخرَجًا', 'مُخرَج'];
const MATTER: Noun = ['أمر واحد', 'أمران', 'أمور', 'أمرًا', 'أمر'];
const ITEM: Noun = ['بند واحد', 'بندان', 'بنود', 'بندًا', 'بند'];
const DECISION: Noun = ['قرار واحد', 'قراران', 'قرارات', 'قرارًا', 'قرار'];
const PROJECT: Noun = ['مشروع واحد', 'مشروعان', 'مشاريع', 'مشروعًا', 'مشروع'];
const SIGN: Noun = ['مؤشر واحد', 'مؤشران', 'مؤشرات', 'مؤشرًا', 'مؤشر'];
const LESSON: Noun = ['درس واحد', 'درسان', 'دروس', 'درسًا', 'درس'];
/** After «في» and «لـ». */
const PARTY_OF: Noun = ['طرف واحد', 'طرفين', 'أطراف', 'طرفًا', 'طرف'];
const INVITATION: Noun = ['دعوة واحدة', 'دعوتان', 'دعوات', 'دعوة'];
const PERSON: Noun = ['شخص واحد', 'شخصان', 'أشخاص', 'شخصًا', 'شخص'];

/** By how much: «بيوم واحد», «بسبعة أيام», «بـ35 يومًا». */
const byDays = (n: number) => (n <= 10 ? `ب${spelt(n, DAY_OF)}` : `بـ${counted(n, DAY_OF)}`);
/** The same with its count as a figure from three on: «بيومين», «بـ4 أيام». */
const inDays = (n: number) => `${n <= 2 ? 'ب' : 'بـ'}${counted(n, DAY_OF)}`;

type On = (iso: string) => string;
const sameYear = ({ today }: HeadlineAt, iso: string) => iso.slice(0, 4) === today.slice(0, 4);
/** A date inside a form. With its year, the month is short, so the line keeps to its length. */
const inside = (at: HeadlineAt): On => (iso) => formatDate(at.locale, iso, sameYear(at, iso) ? 'dayMonth' : 'medium').replaceAll(' ', NB);
/** A date that is the whole form. */
const alone = (at: HeadlineAt, iso: string) => formatDate(at.locale, iso, sameYear(at, iso) ? 'dayMonth' : 'long').replaceAll(' ', NB);

const whole = ({ minor, digits }: HeadlineSum) => Math.round(Number(BigInt(minor)) / 10 ** digits);
const amount = (locale: Locale, { minor, digits, currency }: HeadlineSum) => slipSum(locale, minor, digits, currency);
/** A sum as the large thing: in millions from one million on, whole below it. */
const large = (locale: Locale, sum: HeadlineSum) => {
  const units = whole(sum);
  if (Math.abs(units) < 1e6) return amount(locale, sum);
  const figure = formatNumber(locale, Math.round(units / 1e4) / 100);
  return locale === 'ar' ? arabicMillions(figure, sum.currency) : [sum.currency, figure, 'million'].join(NB);
};

/* ---------------------------------------------------------------- how a form is made */

/** A form that always reads the same. */
const fixed =
  (en: Lines, ar: Lines) =>
  ({ locale }: { locale: Locale; today?: string }): HeadlineSaid => ({ lines: locale === 'ar' ? ar : en });

/** A form with values to fill it, and what else it says by them. */
const form =
  <V>(en: (values: V, on: On) => Lines, ar: (values: V, on: On) => Lines, more?: (values: V, at: HeadlineAt) => Omit<HeadlineSaid, 'lines'>) =>
  (at: HeadlineAt, values: V): HeadlineSaid => ({ lines: (at.locale === 'ar' ? ar : en)(values, inside(at)), ...more?.(values, at) });

/** A form that is a date by itself, with its basis under it. */
const dated =
  <V extends { on: string }>(basis: (values: V, locale: Locale) => HeadlineSaid['basis']) =>
  (at: HeadlineAt, values: V): HeadlineSaid => ({ lines: [alone(at, values.on)], basis: basis(values, at.locale) });

/** A form that is a sum by itself, with its basis under it. */
const costed =
  <V extends { sum: HeadlineSum }>(basis: (values: V, locale: Locale) => HeadlineSaid['basis']) =>
  (at: HeadlineAt, values: V): HeadlineSaid => ({ lines: [large(at.locale, values.sum)], basis: basis(values, at.locale) });

const STATUS: Record<Exclude<Status, 'on'>, { en: string; ar: string; seen: string; stone: 'risk' | 'late' }> = {
  risk: { en: 'At risk', ar: 'معرّض للخطر', seen: 'معرّضًا للخطر', stone: 'risk' },
  off: { en: 'Off track', ar: 'خارج المسار', seen: 'خارج المسار', stone: 'late' },
};
type Trouble = { status: Exclude<Status, 'on'> };
const stoneAt = (line: number) => ({ status }: Trouble) => ({ stone: STATUS[status].stone, stoneLine: line });

/* ---------------------------------------------------------------- forms that two pages share */

/** Facts read in the contract wait to be checked. */
const facts = form<{ n: number }>(
  ({ n }) => [atStart(n, 'fact to check', 'facts to check'), 'in the contract'],
  ({ n }) => [`${counted(n, ['معلومة واحدة', 'معلومتان', 'معلومات', 'معلومة'])} من العقد`, 'بانتظار المراجعة'],
);
/** Whether a file's name fits a line of the large thing. */
export const inHeadline = (file: string): boolean => file.length <= 16;
/** No contract, no plan. */
const noContract = fixed(['No contract', 'added yet'], ['لم يُضَف', 'العقد بعد']);
/** Too little recorded to say anything. */
const tooEarly = fixed(['Too early to say', 'how it is going'], ['من المبكر الحكم', 'على سير المشروع']);

/** Every page's forms, in the order they are tried. */
export const headlines = {
  /** Today, for the project manager. */
  today: {
    /** Late work holds other commitments up. */
    waits: form<{ held: number; late: number }>(
      ({ held, late }) => [atStart(held, 'commitment waits', 'commitments wait'), late === 1 ? 'on a late task' : `on ${word(late)} late tasks`],
      // Eight is the one count whose word would take the line past its length.
      ({ held, late }) => [counted(held, COMMITMENT), `بانتظار ${late === 8 ? counted(late, LATE_TASK_OF) : spelt(late, LATE_TASK_OF, ARABIC.feminine)}`],
    ),
    /** Late work that holds nothing up. */
    late: form<{ n: number }>(
      ({ n }) => [atStart(n, 'task is past', 'tasks are past'), n === 1 ? 'its date' : 'their dates'],
      ({ n }) => [counted(n, ['مهمة واحدة', 'مهمتان', 'مهام', 'مهمة']), pick(n, ['تجاوزت موعدها', 'تجاوزتا موعديهما', 'تجاوزت مواعيدها', 'تجاوزت مواعيدها'])],
    ),
    /** Nothing is late; an answer is needed within a week. */
    due: form<{ n: number }>(
      ({ n }) => ['A decision is due', n === 0 ? 'today' : `in ${inLine(n, 'day', 'days')}`],
      ({ n }) => ['قرار مطلوب', n === 0 ? 'اليوم' : `خلال ${counted(n, DAY_OF)}`],
    ),
    facts,
    /** A contract date was met in the last three days, that many days early. */
    met: form<{ early: number }>(
      ({ early }) => ['A contract date met,', early ? `${inLine(early, 'day', 'days')} early` : 'on its day'],
      ({ early }) => ['مَعلَم في العقد تحقّق', early ? `قبل موعده ${byDays(early)}` : 'في يومه'],
    ),
    contract: noContract,
    /** The contract is here, and nothing is planned from it. */
    plan: fixed(['No task in', 'the Schedule yet'], ['لا مهام في', 'الجدول الزمني بعد']),
    /** Nothing is late or due within a week; matters are still open. */
    open: form<{ n: number }>(
      ({ n }) => [atStart(n, 'thing to settle,', 'things to settle,'), n === 1 ? 'and it isn’t late' : 'none of them late'],
      ({ n }) => [`${counted(n, MATTER)} للحسم`, pick(n, ['وهو غير متأخر', 'ولم يتأخر أي منهما', 'ولم يتأخر أي منها', 'ولم يتأخر أي منها'])],
    ),
    /** None of the above. */
    clear: fixed(['Nothing needs', 'you today'], ['لا شيء بحاجة', 'إليك اليوم']),
    /** On a phone, the last card has been answered. */
    more: fixed(['Nothing more needs', 'you today'], ['لا شيء آخر بحاجة', 'إليك اليوم']),
  },
  /** The other matters on Today: a heading on a desktop, a card's large thing on a phone. */
  matters: {
    /** Questions to the client still open. `who` is the first name of the person who answers them, where there is one. */
    questions: form<{ n: number; who: string | null }>(
      ({ n, who }) => [`${opening(word(n))}${NB}${n === 1 ? 'question' : 'questions'}`, who && who.length <= 17 ? `for ${who}` : 'for the client'],
      ({ n }) => [spelt(n, ['سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا', 'سؤال']), 'للعميل'],
    ),
    /** The last of them was answered on this visit. */
    answered: fixed(['Every question', 'is answered'], ['كل الأسئلة', 'أُجيب عنها']),
    /** Unfinished tasks whose planned start or finish is before today. Never "past their dates": some finish later. */
    moves: form<{ n: number }>(
      ({ n }) => [atStart(n, 'task is still', 'tasks are still'), 'planned before today'],
      ({ n }) => [`${counted(n, ['مهمة واحدة', 'مهمتان', 'مهام', 'مهمة'])} ${n === 2 ? 'ما زالتا' : 'ما زالت'}`, `${n === 2 ? 'مخططتين' : 'مخططة'} قبل اليوم`],
    ),
    /** Work that is to be done by now and that nobody has. */
    nobody: form<{ n: number }>(
      ({ n }) => [atStart(n, 'task needs', 'tasks need'), n === 1 ? 'someone on it now' : 'someone on them now'],
      ({ n }) => [`${counted(n, ['مهمة واحدة', 'مهمتان', 'مهام', 'مهمة'])} بحاجة`, `إلى من يعمل ${n === 2 ? 'عليهما' : 'عليها'} الآن`],
    ),
    /** Milestones that the plan itself puts after the contract's date for them. */
    past: form<{ n: number }>(
      ({ n }) => ['The plan goes past', inLine(n, 'contract date', 'contract dates')],
      ({ n }) => ['الخطة تتجاوز', `${counted(n, ['موعدًا واحدًا', 'موعدين', 'مواعيد', 'موعدًا', 'موعد'])} في العقد`],
    ),
    /** A decision has reached the day it is looked back on. */
    look: fixed(['Look back', 'on a decision'], ['مراجعة', 'قرار سابق']),
  },
  /** The brief for a call. */
  call: {
    /** Questions still open, before the call and as answers come. The count is of what is open now. */
    open: form<{ n: number }>(
      ({ n }) => [`${opening(word(n))}${NB}${n === 1 ? 'answer' : 'answers'}`, 'the plan waits on'],
      ({ n }) => [spelt(n, ['إجابة واحدة', 'إجابتان', 'إجابات', 'إجابة'], ARABIC.feminine), n === 2 ? 'تنتظرهما الخطة' : 'تنتظرها الخطة'],
    ),
    /** Every one was answered on this visit. */
    done: fixed(['Every answer', 'is recorded'], ['كل الإجابات', 'مسجّلة']),
    /** No question to this party is open: what each side owes is the page. */
    none: fixed(['Nothing to ask', 'on this call'], ['لا أسئلة', 'لهذه المكالمة']),
  },
  /** The sheet of a brief for any other meeting: what lies on the table, which each side may read. */
  meeting: {
    /** Each side owes the other something with a date. */
    both: form<{ we: number; they: number }>(
      ({ we, they }) => [atStart(we, 'thing we owe', 'things we owe'), `${word(they)} owed to us`],
      ({ we, they }) => [`${counted(we, COMMITMENT)} علينا`, `و${secondCount('ar', they)} لنا`],
    ),
    /** Only one side does. */
    we: form<{ n: number }>(({ n }) => [atStart(n, 'thing we owe', 'things we owe'), 'nothing owed to us'], ({ n }) => [`${counted(n, COMMITMENT)} علينا`, 'ولا شيء لنا']),
    they: form<{ n: number }>(({ n }) => [atStart(n, 'thing owed to us', 'things owed to us'), 'nothing we owe'], ({ n }) => [`${counted(n, COMMITMENT)} لنا`, 'ولا شيء علينا']),
    /** The contract asks things of them, and none has a date. */
    undated: fixed(['Nothing with a date', 'either way'], ['لا التزام بموعد', 'على أي من الطرفين']),
    none: fixed(['Nothing owed', 'either way'], ['لا شيء مستحق', 'على أي من الطرفين']),
    /** The team's own: its work of the next two weeks, and none of it. */
    team: form<{ n: number; by: string }>(({ n, by }, on) => [atStart(n, 'thing to finish', 'things to finish'), `by ${on(by)}`], ({ n, by }, on) => [`${counted(n, WORK)} للإنجاز`, `حتى ${on(by)}`]),
    teamFree: form<{ by: string }>(({ by }, on) => ['Nothing to finish', `by ${on(by)}`], ({ by }, on) => ['لا شيء للإنجاز', `حتى ${on(by)}`]),
  },
  plan: {
    /** The pace so far lands after the contract. `tried`: a change is being tried, and this is the plan as it is. */
    pace: dated<{ on: string; late: number; tried?: boolean }>(({ late, tried }, locale) =>
      locale === 'ar'
        ? { words: `موعد التشغيل بالوتيرة الحالية${tried ? '، في الخطة كما هي' : ''}`, against: { words: `متأخر ${counted(late, DAY_LONG)}`, late: true } }
        : { words: `Go-live at the pace so far${tried ? ', in the plan as it is' : ''}`, against: { words: `${opening(inLine(late, 'day', 'days'))} late`, late: true } },
    ),
    /** It lands before the contract. */
    early: dated<{ on: string; early: number }>(({ early }, locale) =>
      locale === 'ar'
        ? { words: 'موعد التشغيل بالوتيرة الحالية', against: { words: `قبل موعده ${byDays(early)}`, late: false } }
        : { words: 'Go-live at the pace so far', against: { words: `${opening(inLine(early, 'day', 'days'))} early`, late: false } },
    ),
    /** It lands on the contract's day. */
    holds: dated((_, locale) => ({ words: locale === 'ar' ? 'موعد التشغيل بالوتيرة الحالية، وهو موعده في العقد' : 'Go-live at the pace so far, the day the contract asks' })),
    /** Too little is finished to give a pace: the date is the contract's. */
    asked: dated((_, locale) =>
      locale === 'ar'
        ? { words: 'موعد التشغيل في العقد', against: { words: 'من المبكر توقّع الموعد', late: false } }
        : { words: 'Go-live in the contract', against: { words: 'Too early to forecast', late: false } },
    ),
    /** No go-live date is confirmed. */
    none: fixed(['No go-live', 'date yet'], ['لا موعد', 'للتشغيل بعد']),
  },
  run: {
    /** Commitments past their dates. */
    late: form<{ n: number }>(
      ({ n }) => [atStart(n, 'commitment is', 'commitments are'), n === 1 ? 'past its date' : 'past their dates'],
      ({ n }) => [counted(n, COMMITMENT), pick(n, ['تجاوز موعده', 'تجاوزا موعديهما', 'تجاوزت مواعيدها', 'تجاوزت مواعيدها'])],
    ),
    /** Due within a week, and nobody has said when. */
    unheard: form<{ n: number }>(
      ({ n }) => ['No word yet on', inLine(n, 'commitment', 'commitments')],
      ({ n }) => ['لا خبر بعد', `عن ${counted(n, ['التزام واحد', 'التزامين', 'التزامات', 'التزامًا', 'التزام'])}`],
    ),
    /** Nothing is late; something was finished this week. */
    kept: form<{ n: number }>(
      ({ n }) => [atStart(n, 'commitment kept', 'commitments kept'), 'this week'],
      ({ n }) => [`${n < 3 ? 'أُنجز' : 'أُنجزت'} ${counted(n, COMMITMENT)}`, 'هذا الأسبوع'],
    ),
    /** Nothing has come due yet. */
    first: form<{ on: string }>(
      ({ on: due }, on) => ['The first commitment', `is due ${on(due)}`],
      ({ on: due }, on) => ['أول التزام', `موعده ${on(due)}`],
    ),
    /** No commitments. */
    none: fixed(['No commitments yet'], ['لا التزامات بعد']),
    /** None of the above. */
    clear: fixed(['Nothing is late'], ['لا شيء متأخر']),
  },
  report: {
    /** The status is At risk or Off track. */
    sees: form<Trouble>(
      ({ status }) => ['The sponsor sees', `“${STATUS[status].en}”`],
      ({ status }) => ['يرى الراعي المشروع', STATUS[status].seen],
      stoneAt(1),
    ),
    /** The status is On track. */
    track: fixed(['The sponsor sees', '“On track”'], ['يرى الراعي المشروع', 'في المسار الصحيح']),
    /** On track, and nothing has changed since the last report. */
    sent: fixed(['The sponsor has', 'the latest report'], ['وصل آخر تقرير', 'إلى الراعي']),
    /** No report has gone out. */
    none: fixed(['Nothing', 'reported yet'], ['لم يصدر', 'أي تقرير بعد']),
    /** No status can be worked out. */
    early: tooEarly,
  },
  rehearsal: {
    /** Ways to fail still to answer. The count is of all of them. */
    ways: form<{ n: number }>(
      ({ n }) => [atStart(n, 'way this could', 'ways this could'), 'still fail'],
      ({ n }) => [n === 1 ? 'طريقة قد يتعثّر بها' : n === 2 ? 'طريقتان قد يتعثّر بهما' : `${counted(n, ['', '', 'طرق', 'طريقة'])} قد يتعثّر بها`, 'هذا المشروع'],
    ),
    /** Nothing joins the signs into ways, so the signs themselves are counted. */
    signs: form<{ n: number }>(
      ({ n }) => [atStart(n, 'sign this could', 'signs this could'), 'still fail'],
      ({ n }) => [counted(n, SIGN), 'على تعثّر محتمل'],
    ),
    /** The records hold no sign of it failing. */
    clear: fixed(['No sign found', 'of this failing'], ['لا مؤشر', 'على تعثّر المشروع']),
    /** An earlier rehearsal, as it was kept. */
    earlier: form<{ on: string }>(
      ({ on }, day) => ['The rehearsal', `of ${day(on)}`],
      ({ on }, day) => ['تمرين', day(on)],
    ),
    /** Every way has an answer. */
    answered: fixed(['Every way to fail', 'has an answer'], ['لكل طريقة تعثّر', 'إجابة']),
    signsAnswered: fixed(['Every sign', 'has an answer'], ['لكل مؤشر', 'إجابة']),
    /** No rehearsal yet. */
    none: fixed(['Not rehearsed yet'], ['لم يُجرَ', 'تمرين بعد']),
    /** There is no contract and no Schedule to rehearse. */
    plan: fixed(['A rehearsal needs', 'a plan first'], ['التمرين يحتاج', 'إلى خطة أولًا']),
  },
  /** Risks, and one entry of them. */
  risks: {
    /** The nearest date to act has passed. */
    over: form<{ n: number }>(
      ({ n }) => ['A response is', `${inLine(n, 'day', 'days')} overdue`],
      ({ n }) => ['تأخرت الاستجابة', counted(n, DAY_LONG)],
    ),
    /** The nearest date something must be answered by, within six weeks. */
    left: form<{ n: number }>(
      ({ n }) => [`${atStart(n, 'day', 'days')} left to act`],
      ({ n }) => [n === 1 ? 'بقي يوم للتصرف' : `${stays(n, DAY)} للتصرف`],
    ),
    /** That date is today. */
    today: fixed(['The last day to act'], ['آخر يوم للتصرف']),
    /** An entry whose own date is a review of it. */
    reviewLeft: form<{ n: number }>(
      ({ n }) => [`Review it in ${inLine(n, 'day', 'days')}`],
      ({ n }) => [`المراجعة بعد ${counted(n, DAY_OF)}`],
    ),
    reviewToday: fixed(['Review it today'], ['موعد المراجعة اليوم']),
    reviewOver: form<{ n: number }>(
      ({ n }) => ['Its review is', `${inLine(n, 'day', 'days')} overdue`],
      ({ n }) => ['تأخرت المراجعة', counted(n, DAY_LONG)],
    ),
    /** An assumption, by the day it is to be checked. */
    checkLeft: form<{ n: number }>(
      ({ n }) => [`${atStart(n, 'day', 'days')} left`, 'to check it'],
      ({ n }) => [n === 1 ? 'بقي يوم للتحقق' : `${stays(n, DAY)} للتحقق`],
    ),
    checkToday: fixed(['Check it today'], ['موعد التحقق اليوم']),
    checkOver: form<{ n: number }>(
      ({ n }) => ['The check is', `${inLine(n, 'day', 'days')} overdue`],
      ({ n }) => ['تأخر التحقق', counted(n, DAY_LONG)],
    ),
    /** The work that rests on an assumption is done. */
    held: fixed(['Did it hold?'], ['هل صحّ الافتراض؟']),
    /** What others give us, by the day we need it. */
    needLeft: form<{ n: number }>(
      ({ n }) => [`Needed in ${inLine(n, 'day', 'days')}`],
      ({ n }) => [`مطلوبة بعد ${counted(n, DAY_OF)}`],
    ),
    needToday: fixed(['Needed today'], ['مطلوبة اليوم']),
    needOver: form<{ n: number }>(
      ({ n }) => [`Needed ${inLine(n, 'day', 'days')} ago`],
      ({ n }) => [`مطلوبة منذ ${counted(n, DAY_OF)}`],
    ),
    /** What we give others, by the day they need it. */
    giveLeft: form<{ n: number }>(
      ({ n }) => [`${atStart(n, 'day', 'days')} left`, 'to hand it over'],
      ({ n }) => [n === 1 ? 'بقي يوم للتسليم' : `${stays(n, DAY)} للتسليم`],
    ),
    giveToday: fixed(['Hand it over today'], ['موعد التسليم اليوم']),
    giveOver: form<{ n: number }>(
      ({ n }) => ['Handing it over is', `${inLine(n, 'day', 'days')} overdue`],
      ({ n }) => ['تأخر التسليم', counted(n, DAY_LONG)],
    ),
    /** Entries need attention and none has a date. */
    many: form<{ n: number }>(
      ({ n }) => [atStart(n, 'entry needs', 'entries need'), 'attention'],
      ({ n }) => [`${counted(n, ITEM)} بحاجة`, 'إلى انتباه'],
    ),
    /** Every entry has an owner and a response. */
    owned: fixed(['Every risk has an', 'owner and a response'], ['لكل خطر', 'مسؤول واستجابة']),
    /** None of the above. */
    clear: fixed(['No risk needs', 'you now'], ['لا خطر بحاجة', 'إليك الآن']),
    /** Nothing recorded. */
    none: fixed(['No risks', 'written down yet'], ['لا مخاطر', 'مدوّنة بعد']),
    /** The same of a project that is archived: nothing is to come. */
    noneEver: fixed(['No risks', 'were written down'], ['لم تُدوَّن', 'أي مخاطر']),
  },
  contract: {
    facts,
    /** Questions the documents can't answer. */
    ask: form<{ n: number }>(
      ({ n }) => (n < 100 ? [`${atStart(n, 'question', 'questions')} only the`, 'client can answer'] : [`${atStart(n, 'question', 'questions')} only`, 'the client can answer']),
      ({ n }) => [`${counted(n, ['سؤال', 'سؤالان', 'أسئلة', 'سؤالًا', 'سؤال'])} لا يجيب`, `${pick(n, ['عنه', 'عنهما', 'عنها', 'عنها'])} إلا العميل`],
    ),
    /** The contract contradicts itself or leaves something out. */
    settle: form<{ n: number }>(
      ({ n }) => [atStart(n, 'point to settle', 'points to settle'), 'in the contract'],
      ({ n }) => [`${counted(n, ['مسألة', 'مسألتان', 'مسائل', 'مسألة'])} في العقد`, 'بانتظار الحسم'],
    ),
    /** Nothing in it waits for an answer, and somebody has still to date these of its promises. */
    date: form<{ n: number }>(
      ({ n }) => [atStart(n, 'date to set', 'dates to set'), 'in the contract'],
      ({ n }) => [`${counted(n, ['موعد', 'موعدان', 'مواعيد', 'موعدًا', 'موعد'])} في العقد`, 'بانتظار التحديد'],
    ),
    /** Nothing is open. */
    clear: fixed(['Nothing is open', 'in the contract'], ['لا مسائل معلّقة', 'في العقد']),
    contract: noContract,
    /** The same of a project that is archived: none is to come. */
    noneEver: fixed(['No contract', 'was added'], ['لم يُضَف', 'أي عقد']),
    /** The dates it writes, found in its own words before anybody has read it. */
    names: form<{ n: number }>(
      ({ n }) => ['The contract names', n === 1 ? 'one date' : `${formatNumber('en', n)}${NB}dates`],
      ({ n }) => ['يذكر العقد', counted(n, ['موعدًا واحدًا', 'موعدين', 'مواعيد', 'موعدًا', 'موعد'])],
    ),
    /** Deputy stopped after it had found the facts, which are kept. */
    partly: form<{ n: number }>(
      ({ n }) => ['Deputy stopped', `and kept ${inLine(n, 'fact', 'facts')}`],
      ({ n }) => ['توقفت القراءة', `وحُفظت ${counted(n, ['معلومة واحدة', 'معلومتان', 'معلومات', 'معلومة'])}`],
    ),
    /** People wrote its facts down, or kept its dates, and nobody has read the rest of it. */
    kept: form<{ n: number }>(
      ({ n }) => [atStart(n, 'fact kept', 'facts kept'), 'so far'],
      ({ n }) => [counted(n, ['معلومة واحدة محفوظة', 'معلومتان محفوظتان', 'معلومات محفوظة', 'معلومة محفوظة']), 'حتى الآن'],
    ),
    /** Every fact read from the files was confirmed or left out. */
    checked: fixed(['Every fact', 'is checked'], ['كل المعلومات', 'رُوجعت']),
    /** Every question the contract leaves has its answer. */
    answered: fixed(['No question', 'is open'], ['لا سؤال', 'مفتوح في العقد']),
  },
  /** Scope and quality: the deliverables. */
  scope: {
    /** Deliverables without acceptance criteria. */
    lack: form<{ n: number }>(
      ({ n }) => [atStart(n, 'deliverable lacks', 'deliverables lack'), 'acceptance criteria'],
      ({ n }) => [counted(n, DELIVERABLE), 'بلا معايير قبول'],
    ),
    /** The client has accepted deliverables. */
    accepted: form<{ n: number }>(
      ({ n }) => [atStart(n, 'deliverable', 'deliverables'), 'accepted so far'],
      ({ n }) => [counted(n, DELIVERABLE), `${pick(n, ['مقبول', 'مقبولان', 'مقبولة', 'مقبولة'])} حتى الآن`],
    ),
    /** Every deliverable can be accepted, none has been. */
    clear: fixed(['Every deliverable has', 'acceptance criteria'], ['لكل مُخرَج', 'معايير قبول']),
    /** The same where some need none. */
    enough: fixed(['No deliverable lacks', 'acceptance criteria'], ['لا مُخرَج', 'تنقصه معايير قبول']),
    /** Read from the contract, not yet approved. */
    found: form<{ n: number }>(
      ({ n }) => [atStart(n, 'deliverable', 'deliverables'), 'in the contract'],
      ({ n }) => [counted(n, DELIVERABLE), 'في العقد'],
    ),
    /** No deliverables. */
    none: fixed(['No deliverables yet'], ['لا مُخرَجات بعد']),
    /** None is listed, though something was delivered. */
    unlisted: fixed(['No deliverables', 'are listed'], ['لم تُدرَج', 'أي مُخرَجات']),
    /** What someone who doesn't manage the project reads: its checks alone. */
    checks: form<{ n: number; passed: number }>(
      ({ n, passed }) => {
        if (n === 0) return ['No check yet'];
        if (n === 1) return ['One check', passed ? 'passed' : 'not passed yet'];
        if (passed === 0) return [`None of ${formatNumber('en', n)} checks`, 'has passed yet'];
        return [passed === n ? `All ${formatNumber('en', n)} checks` : `${passed === 1 ? 'One' : formatNumber('en', passed)} of ${formatNumber('en', n)} checks`, passed === 1 ? 'has passed' : 'have passed'];
      },
      ({ n, passed }) => {
        if (n === 0) return ['لا فحوص بعد'];
        if (n === 1) return ['فحص واحد', passed ? 'اجتيز' : 'لم يُجتَز بعد'];
        if (passed === 0) return ['لم يُجتَز بعد', `أي من ${n === 2 ? 'الفحصين' : counted(n, CHECK)}`];
        if (passed === n) return n === 2 ? ['اجتيز الفحصان'] : ['اجتيزت كل الفحوص', `وعددها ${formatNumber('ar', n)}`];
        return [`${pick(passed, ['اجتيز', 'اجتيز', 'اجتيزت', 'اجتيز'])} ${counted(passed, CHECK)}`, `من أصل ${formatNumber('ar', n)}`];
      },
    ),
  },
  /** Scope and quality: the changes. */
  changes: {
    /** The client asked for something and has no answer yet. */
    answer: form<{ n: number }>(
      ({ n }) => [atStart(n, 'request waits', 'requests wait'), 'for your answer'],
      ({ n }) => [counted(n, ['طلب واحد', 'طلبان', 'طلبات', 'طلبًا', 'طلب']), 'بانتظار ردك'],
    ),
    /** Every request has its answer. */
    clear: fixed(['No request', 'is waiting'], ['لا طلب', 'بانتظار الرد']),
    /** Nothing asked for yet. */
    none: fixed(['No change', 'asked for yet'], ['لم يُطلب', 'أي تغيير بعد']),
  },
  /** One thing the client asked to change: where it stands. */
  change: {
    /** Nobody has answered it, and the contract gives the day to. */
    yours: form<{ by: string }>(
      ({ by }, on) => ['Your answer', `by ${on(by)}`],
      ({ by }, on) => ['ردك مطلوب', `بحلول ${on(by)}`],
    ),
    today: fixed(['Your answer', 'is due today'], ['موعد ردك', 'اليوم']),
    past: form<{ n: number }>(
      ({ n }) => ['Your answer is', `${inLine(n, 'day', 'days')} late`],
      ({ n }) => ['تأخر ردك', counted(n, DAY_LONG)],
    ),
    undated: fixed(['It waits', 'for your answer'], ['بانتظار', 'ردك']),
    /** The client was asked what they mean. */
    client: fixed(['The client is', 'to say more'], ['بانتظار', 'توضيح العميل']),
    /** Answered: it is in the contract already. */
    inScope: fixed(['It is in', 'the contract'], ['الطلب', 'ضمن العقد']),
    /** Answered with a change request, by how far that has come. */
    draft: fixed(['Its change request', 'isn’t whole yet'], ['طلب التغيير', 'لم يكتمل بعد']),
    ready: fixed(['Its change request', 'waits for approval'], ['طلب التغيير', 'بانتظار الاعتماد']),
    approved: fixed(['Its change request', 'can be sent'], ['طلب التغيير', 'جاهز للإرسال']),
    sent: fixed(['It waits for', 'their signature'], ['بانتظار', 'توقيع العميل']),
    signed: form<{ on: string }>(
      ({ on: day }, on) => ['Signed', `on ${on(day)}`],
      ({ on: day }, on) => ['وُقّع', `في ${on(day)}`],
    ),
    declined: form<{ on: string }>(
      ({ on: day }, on) => ['They declined', `on ${on(day)}`],
      ({ on: day }, on) => ['رفضه العميل', `في ${on(day)}`],
    ),
    withdrawn: form<{ on: string }>(
      ({ on: day }, on) => ['Withdrawn', `on ${on(day)}`],
      ({ on: day }, on) => ['سُحب الطلب', `في ${on(day)}`],
    ),
  },
  budget: {
    /** The final cost, if costs carry on as they have so far, is over the budget. */
    over: costed<{ sum: HeadlineSum; by: HeadlineSum }>(({ by }, locale) =>
      locale === 'ar'
        ? { words: 'إذا استمرت التكاليف على معدلها الحالي', against: { words: `تتجاوز الميزانية بمبلغ ${amount(locale, by)}`, late: true } }
        : { words: 'If costs carry on as they have so far', against: { words: `${amount(locale, by)} over the budget`, late: true } },
    ),
    /** It is inside the budget: the work done has cost less than it is worth, and the rest is counted at its budget. */
    inside: costed<{ sum: HeadlineSum; by: HeadlineSum }>(({ by }, locale) =>
      locale === 'ar'
        ? { words: 'إذا التزم باقي العمل بالميزانية', against: { words: `دون الميزانية بمبلغ ${amount(locale, by)}`, late: false } }
        : { words: 'If the rest is on budget', against: { words: `${amount(locale, by)} inside the budget`, late: false } },
    ),
    /** A budget and no costs. */
    unspent: costed((_, locale) =>
      locale === 'ar' ? { words: 'الميزانية', against: { words: 'لم يُصرف منها شيء بعد', late: false } } : { words: 'The budget', against: { words: 'Nothing is spent yet', late: false } },
    ),
    /** It is the budget itself. */
    even: costed((_, locale) =>
      locale === 'ar' ? { words: 'إذا التزم باقي العمل بالميزانية', against: { words: 'بقدر الميزانية', late: false } } : { words: 'If the rest is on budget', against: { words: 'on the budget', late: false } },
    ),
    /** Costs, and too little work done to say where they lead: `sum` is what is spent. */
    early: costed((_, locale) =>
      locale === 'ar'
        ? { words: 'ما أُنفق حتى الآن', against: { words: 'من المبكر توقّع التكلفة النهائية', late: false } }
        : { words: 'Spent so far', against: { words: 'Too early to forecast the final cost', late: false } },
    ),
    /** No budget. */
    none: fixed(['No budget yet'], ['لا ميزانية بعد']),
  },
  /** Decisions. */
  decisions: {
    /** A decision is past its date. */
    past: form<{ n: number }>(
      ({ n }) => [`A decision${n < 100 ? ' is' : ','} ${inLine(n, 'day', 'days')}`, 'past its date'],
      ({ n }) => ['قرار تجاوز موعده', byDays(n)],
    ),
    /** Decisions due within two weeks. The date is the last of them. */
    due: form<{ n: number; by: string }>(
      ({ n, by }, on) => [`${opening(word(n))}${NB}${n === 1 ? 'decision' : 'decisions'} due`, `by ${on(by)}`],
      ({ n, by }, on) => [counted(n, ['قرار مطلوب', 'قراران مطلوبان', 'قرارات مطلوبة', 'قرارًا مطلوبًا', 'قرار مطلوب']), `بحلول ${on(by)}`],
    ),
    /** None is past or due soon, and the day to look back on some has come. */
    back: form<{ n: number }>(
      ({ n }) => [`${opening(word(n))}${NB}${n === 1 ? 'decision' : 'decisions'} to`, 'look back on'],
      ({ n }) => [counted(n, ['قرار واحد', 'قراران', 'قرارات', 'قرارًا', 'قرار']), n === 1 ? 'حان وقت مراجعته' : n === 2 ? 'حان وقت مراجعتهما' : 'حان وقت مراجعتها'],
    ),
    /** Some are open, and none is due soon. */
    waiting: form<{ n: number }>(
      ({ n }) => [atStart(n, 'decision', 'decisions'), 'still to make'],
      ({ n }) => [counted(n, ['قرار واحد', 'قراران', 'قرارات', 'قرارًا', 'قرار']), 'بانتظار البتّ'],
    ),
    /** The last decision looked back on turned out as expected or better. */
    better: form<{ better: boolean }>(
      ({ better }) => ['The last decision', better ? 'turned out better' : 'went as expected'],
      ({ better }) => ['كانت نتيجة آخر قرار', better ? 'أفضل من المتوقع' : 'كما كان متوقعًا'],
    ),
    /** None of the above. */
    clear: fixed(['No decision', 'is waiting'], ['لا قرار', 'بالانتظار']),
    /** Nothing recorded. */
    none: fixed(['No decisions yet'], ['لا قرارات بعد']),
    /** The same of a project that is archived: nothing is to come. */
    noneEver: fixed(['No decisions', 'were recorded'], ['لم يُسجَّل', 'أي قرار']),
  },
  /** One decision. */
  decision: {
    /** Asked of someone, not answered yet. */
    waits: form<{ n: number }>(
      ({ n }) => [`${atStart(n, 'day', 'days')} left`, 'for an answer'],
      ({ n }) => [stays(n, DAY), 'على موعد الإجابة'],
    ),
    /** The answer is due today. */
    today: fixed(['An answer', 'is due today'], ['موعد الإجابة', 'اليوم']),
    /** The day for the answer has passed. */
    past: form<{ n: number }>(
      ({ n }) => ['The answer is', `${inLine(n, 'day', 'days')} late`],
      ({ n }) => ['تأخرت الإجابة', counted(n, DAY_LONG)],
    ),
    /** The one who reads it is the one who decides. */
    yours: form<{ by: string }>(
      ({ by }, on) => ['Your answer', `by ${on(by)}`],
      ({ by }, on) => ['إجابتك مطلوبة', `بحلول ${on(by)}`],
    ),
    /** The reader decides, and no day was set for it. */
    needed: fixed(['Your answer', 'is needed'], ['إجابتك', 'مطلوبة']),
    /** Someone else decides, and no day was set for it. */
    open: fixed(['Not decided', 'yet'], ['لم يُحسم', 'بعد']),
    /** Written for the sponsor, who has been told nothing of it. */
    ready: fixed(['Ready to ask,', 'not asked yet'], ['السؤال جاهز', 'ولم يُرسل بعد']),
    /** It asked about late work, which is done. */
    closed: form<{ on: string }>(
      ({ on: day }, on) => ['Done', `on ${on(day)}`],
      ({ on: day }, on) => ['أُنجز العمل', `في ${on(day)}`],
    ),
    /** The same where nobody kept the day. */
    closedPlain: fixed(['The work', 'is done'], ['أُنجز', 'العمل']),
    /** Decided in words yesterday, with nothing recorded yet. */
    unrecorded: fixed(['Decided yesterday,', 'not recorded yet'], ['قرار اتُّخذ أمس', 'ولم يُسجَّل بعد']),
    /** Recorded by the one who decided. */
    decided: form<{ on: string }>(
      ({ on: day }, on) => ['Decided', `on ${on(day)}`],
      ({ on: day }, on) => ['سُجّل القرار', `بتاريخ ${on(day)}`],
    ),
    approved: form<{ on: string }>(
      ({ on: day }, on) => ['Approved', `on ${on(day)}`],
      ({ on: day }, on) => ['اعتُمد الطلب', `في ${on(day)}`],
    ),
    declined: form<{ on: string }>(
      ({ on: day }, on) => ['Declined', `on ${on(day)}`],
      ({ on: day }, on) => ['رُفض الطلب', `في ${on(day)}`],
    ),
    /** Its day to be looked back on has come. */
    back: fixed(['How did it', 'turn out?'], ['كيف كانت', 'النتيجة؟']),
    /** Looked back on. */
    turned: form<{ how: 'expected' | 'better' | 'worse' | 'mixed' }>(
      ({ how }) => ['It turned out', { expected: 'as expected', better: 'better than expected', worse: 'worse than expected', mixed: 'mixed' }[how]],
      ({ how }) => [how === 'mixed' ? 'كانت النتيجة' : 'جاءت النتيجة', { expected: 'كما كان متوقعًا', better: 'أفضل من المتوقع', worse: 'أسوأ من المتوقع', mixed: 'متفاوتة' }[how]],
    ),
  },
  /** Charter and plans. */
  plans: {
    /** Plans not approved. */
    unapproved: form<{ n: number }>(
      ({ n }) => [atStart(n, 'plan is', 'plans are'), 'not approved yet'],
      ({ n }) => [counted(n, ['خطة واحدة', 'خطتان', 'خطط', 'خطة']), n === 2 ? 'لم تُعتمدا بعد' : 'لم تُعتمد بعد'],
    ),
    /** Nothing is written yet, and the facts to write from are confirmed. */
    unwritten: form<{ n: number }>(
      ({ n }) => [atStart(n, 'plan is', 'plans are'), 'not written yet'],
      ({ n }) => [counted(n, ['خطة واحدة', 'خطتان', 'خطط', 'خطة']), n === 2 ? 'لم تُكتبا بعد' : 'لم تُكتب بعد'],
    ),
    /** Every plan is approved. */
    approved: fixed(['Every plan', 'is approved'], ['الخطط كلها', 'معتمدة']),
    /** Every plan is approved, and some have a draft that came after. */
    newer: form<{ n: number }>(
      ({ n }) => [atStart(n, 'plan has', 'plans have'), n === 1 ? 'a newer draft' : 'newer drafts'],
      ({ n }) => [counted(n, ['خطة واحدة', 'خطتان', 'خطط', 'خطة']), n === 2 ? 'لهما مسودة أحدث' : 'لها مسودة أحدث'],
    ),
    /** What someone who only reads the plans finds here. */
    open: form<{ n: number }>(
      ({ n }) => [atStart(n, 'plan', 'plans'), 'you can read'],
      ({ n }) => [counted(n, ['خطة واحدة', 'خطتان', 'خطط', 'خطة']), n === 2 ? 'متاحتان للقراءة' : 'متاحة للقراءة'],
    ),
    none: fixed(['No plan is', 'approved yet'], ['لم تُعتمد', 'أي خطة بعد']),
    /** The contract is still being checked. */
    wait: fixed(['The plans wait', 'for the contract'], ['تنتظر الخطط', 'قراءة العقد']),
  },
  /** People: the team, and the roles. */
  team: {
    /** Roles the plans need and nobody holds. */
    empty: form<{ n: number }>(
      ({ n }) => [atStart(n, 'role has', 'roles have'), 'no one yet'],
      ({ n }) => [counted(n, ['دور واحد', 'دوران', 'أدوار', 'دورًا', 'دور']), 'بلا شخص بعد'],
    ),
    /** Every role has someone. */
    full: fixed(['Every role', 'has someone'], ['لكل دور', 'شخص']),
    /** People have joined; roles are not set. */
    who: form<{ people: number; parties: number }>(
      ({ people, parties }) => [atStart(people, 'person', 'people'), `in ${word(parties)} ${parties === 1 ? 'party' : 'parties'}`],
      ({ people, parties }) => [counted(people, PERSON), `في ${spelt(parties, PARTY_OF)}`],
    ),
    /** For whoever brings people in: some of the project can't open it yet. */
    shut: form<{ n: number }>(
      ({ n }) => [atStart(n, 'person', 'people'), 'can’t sign in yet'],
      ({ n }) => [counted(n, PERSON), `لا ${pick(n, ['يمكنه', 'يمكنهما', 'يمكنهم', 'يمكنهم'])} الدخول بعد`],
    ),
    /** For the managers: some have more planned than their weeks hold. */
    over: form<{ n: number }>(
      ({ n }) => [atStart(n, 'person has', 'people have'), 'too much planned'],
      ({ n }) => [counted(n, PERSON), 'بعمل يفوق أيام الأسبوع'],
    ),
    /** Nobody else is on the project. */
    alone: fixed(['Only you so far'], ['لا أحد غيرك بعد']),
  },
  /** People: who answers for what. */
  duties: {
    /** A deliverable has nobody to answer for it. */
    lack: form<{ n: number }>(
      ({ n }) => [atStart(n, 'deliverable has', 'deliverables have'), 'no one to answer'],
      ({ n }) => [counted(n, DELIVERABLE), `بلا مسؤول ${pick(n, ['عنه', 'عنهما', 'عنها', 'عنها'])}`],
    ),
    /** More than one person answers for a deliverable, so nobody does. */
    several: form<{ n: number }>(
      ({ n }) => [atStart(n, 'deliverable has', 'deliverables have'), 'more than one person'],
      ({ n }) => [counted(n, DELIVERABLE), 'بأكثر من مسؤول'],
    ),
    /** Every deliverable has someone to answer for it. */
    clear: fixed(['Every deliverable', 'has its person'], ['لكل مُخرَج', 'مسؤول عنه']),
    /** Somebody said that a deliverable needs nobody, and the rest have theirs. */
    settled: fixed(['Each deliverable that', 'needs someone has one'], ['كل مُخرَج يحتاج', 'إلى مسؤول لديه مسؤول']),
    /** For someone who reads who does what and not the contract: how many have somebody to answer. */
    named: form<{ n: number }>(
      ({ n }) => [atStart(n, 'deliverable has', 'deliverables have'), 'someone to answer'],
      ({ n }) => [counted(n, DELIVERABLE), `${pick(n, ['له', 'لهما', 'لها', 'لها'])} مسؤول`],
    ),
    /** For the same reader, while nobody does. */
    unnamed: fixed(['No one is named', 'to answer yet'], ['لم يُحدَّد مسؤول', 'عن أي مُخرَج بعد']),
    /** No deliverable is recorded yet. */
    none: fixed(['No deliverables', 'to answer for yet'], ['لا مُخرَجات', 'بعد']),
  },
  stakeholders: {
    /** Parties no planned message reaches. */
    unreached: form<{ n: number }>(
      ({ n }) => ['No message planned', `for ${word(n)} ${n === 1 ? 'party' : 'parties'}`],
      ({ n }) => ['لا رسالة مخططة', n > 10 ? `لـ${counted(n, PARTY_OF)}` : `ل${spelt(n, PARTY_OF)}`],
    ),
    /** Every party has a planned message. */
    reached: fixed(['Every party has', 'a planned message'], ['لكل طرف', 'رسالة مخططة']),
    /** Somebody said that a party needs none, and the rest have theirs. */
    settled: fixed(['Everyone who needs', 'a message has one'], ['كل من يحتاج إلى رسالة', 'رسالته مخططة']),
    /** Somebody said that no party needs one. */
    unneeded: fixed(['No party needs', 'a message from us'], ['لا طرف يحتاج', 'إلى رسالة منّا']),
    /** Nobody recorded. */
    none: fixed(['No stakeholders yet'], ['لا أصحاب مصلحة', 'حتى الآن']),
    /** The same of a project that is archived: nobody is to come. */
    noneEver: fixed(['No stakeholders', 'were recorded'], ['لم يُسجَّل', 'أي من أصحاب المصلحة']),
    /** For someone who reads the page without keeping it: who has a stake. */
    people: form<{ n: number }>(
      ({ n }) => [atStart(n, 'person has', 'people have'), 'a stake in this'],
      ({ n }) => [counted(n, PERSON), n === 1 ? 'معني بالمشروع' : n === 2 ? 'معنيان بالمشروع' : 'معنيون بالمشروع'],
    ),
    /** The messages that name the reader. */
    messages: form<{ n: number }>(
      ({ n }) => [atStart(n, 'message goes out', 'messages go out'), 'with your name'],
      ({ n }) => [counted(n, ['رسالة واحدة', 'رسالتان', 'رسائل', 'رسالة', 'رسالة']), 'فيها اسمك'],
    ),
  },
  /** One party: what each side owes the other. */
  party: {
    /** Each side owes the other something. */
    both: form<{ theirs: number; ours: number }>(
      ({ theirs, ours }) => [`They owe us ${word(theirs)},`, `we owe them ${word(ours)}`],
      ({ theirs, ours }) => [`لنا ${spelt(theirs, COMMITMENT)}،`, `وعلينا ${ARABIC.masculine[ours] ?? formatNumber('ar', ours)}`],
    ),
    /** Only we owe something. */
    ours: form<{ ours: number }>(
      ({ ours }) => [`We owe them ${word(ours)}`, 'and they owe nothing'],
      ({ ours }) => [`علينا ${counted(ours, COMMITMENT)}`, 'ولا شيء لنا'],
    ),
    /** Only they do. */
    theirs: form<{ theirs: number }>(
      ({ theirs }) => [`They owe us ${word(theirs)}`, 'and we owe nothing'],
      ({ theirs }) => [`لنا ${counted(theirs, COMMITMENT)}`, 'ولا شيء علينا'],
    ),
    /** Everything owed on both sides is done. */
    kept: fixed(['Everything owed', 'is done'], ['أُنجز كل', 'ما على الطرفين']),
    /** Nothing is recorded between us. */
    none: fixed(['Nothing owed', 'on either side yet'], ['لا التزامات', 'بين الطرفين بعد']),
  },
  documents: {
    /** The contract names a file the project doesn't hold. */
    missing: form<{ n: number; /** Its name, where it is the only one. */ file: string | null }>(
      ({ n, file }) => (n > 99 ? [atStart(n, 'file', 'files'), 'are missing here'] : n > 1 ? [`${atStart(n, 'file', 'files')} the contract`, 'names are missing'] : file && inHeadline(file) ? [file, 'is missing'] : ['A file the contract', 'names is missing']),
      ({ n, file }) =>
        n > 1
          ? [`${counted(n, ['ملف', 'ملفان', 'ملفات', 'ملفًا', 'ملف'])} ${n === 2 ? 'يذكرهما' : 'يذكرها'} العقد`, `${n === 2 ? 'غير موجودين' : 'غير موجودة'} هنا`]
          : [file && inHeadline(file) ? isolateName('ar', file) : 'ملف يذكره العقد', 'غير موجود هنا'],
    ),
    /** A finished project where a signed paper's signed copy isn't here. */
    unsigned: fixed(['A signed copy', 'is missing'], ['نسخة موقّعة', 'غير موجودة هنا']),
    /** A finished project that holds every file it should. */
    full: form<{ n: number }>(
      ({ n }) => [`${atStart(n, 'file', 'files')},`, 'and none missing'],
      ({ n }) => [`${counted(n, ['ملف واحد', 'ملفان', 'ملفات', 'ملفًا', 'ملف'])}،`, 'ولا ينقص شيء'],
    ),
    /** Every named file is here. */
    here: fixed(['No file the contract', 'names is missing'], ['كل ملف يذكره العقد', 'موجود هنا']),
    /** Their words are being taken out, or Deputy is reading them, for the first time: nothing is known yet of what is missing. */
    reading: fixed(['The files are', 'being read'], ['قراءة الملفات', 'جارية الآن']),
    /** Files wait to be read. */
    read: form<{ n: number }>(
      ({ n }) => [atStart(n, 'file to read', 'files to read')],
      ({ n }) => [counted(n, ['ملف واحد', 'ملفان', 'ملفات', 'ملفًا', 'ملف']), 'بانتظار القراءة'],
    ),
    /** What someone who doesn't manage the project can open. They aren't told what is missing. */
    open: form<{ n: number }>(
      ({ n }) => [atStart(n, 'file', 'files'), 'you can open'],
      ({ n }) => [counted(n, ['ملف واحد', 'ملفان', 'ملفات', 'ملفًا', 'ملف']), pick(n, ['متاح لك', 'متاحان لك', 'متاحة لك', 'متاحًا لك', 'متاح لك'])],
    ),
    /** They are told that files exist, and can open none of them. */
    closed: fixed(['No file here is', 'open to you yet'], ['لا ملف هنا', 'مشارَك معك بعد']),
    /** No files. */
    none: fixed(['No files yet'], ['لا ملفات بعد']),
  },
  stages: {
    /** The stage should be over and things are still open. */
    open: form<{ stage: Stage; n: number }>(
      ({ stage, n }) => [`${atStart(n, 'thing', 'things')} still open`, `in ${english.stages[stage]}`],
      ({ stage, n }) => [stays(n, ITEM), `في ${arabic.stages[stage]}`],
    ),
    /** The stage is complete. */
    complete: form<{ stage: Stage }>(
      ({ stage }) => [english.stages[stage], 'is complete'],
      ({ stage }) => [`اكتمل ${arabic.stages[stage]}`],
    ),
    /** The stage is under way and nothing in it is open today. */
    clear: fixed(['Nothing is open', 'in this stage'], ['لا شيء معلّق', 'في هذه المرحلة']),
    /** The stage alone, for whoever doesn't read what is ready in it. A manager set it, so it is said as the management stage. */
    stands: form<{ stage: Stage }>(
      ({ stage }) => ['The management stage', `is ${english.stages[stage]}`],
      ({ stage }) => ['مرحلة الإدارة', `هي ${arabic.stages[stage]}`],
    ),
    /** The first stage has just begun. */
    first: form<{ n: number }>(
      ({ n }) => [`${atStart(n, 'thing', 'things')} to do`, `in ${english.stages.initiating}`],
      ({ n }) => [counted(n, ITEM), 'لتجهيز الانطلاق'],
    ),
  },
  health: {
    /** Areas that are At risk or Off track. */
    some: form<{ n: number; of: number }>(
      ({ n, of }) => [`${n === 1 ? 'One' : n}${NB}of${NB}${of} areas`, n === 1 ? 'needs attention' : 'need attention'],
      ({ n, of }) => [areasOf(n, of), 'بحاجة إلى انتباه'],
    ),
    /** Every area is On track. */
    all: fixed(['Every area', 'is on track'], ['المجالات كلها', 'في المسار الصحيح']),
    /** Nothing needs attention, and most areas have something recorded for every measure. */
    most: form<{ n: number; of: number }>(
      ({ n, of }) => [`${n === 1 ? 'One' : n}${NB}of${NB}${of} areas`, n === 1 ? 'is on track' : 'are on track'],
      ({ n, of }) => [areasOf(n, of), 'في المسار الصحيح'],
    ),
    /** Nothing that is recorded needs attention, and most areas have measures with nothing recorded. */
    soFar: fixed(['On track', 'so far'], ['في المسار الصحيح', 'حتى الآن']),
    /** Most areas have too little recorded. */
    early: fixed(['Too little recorded', 'to judge yet'], ['المسجّل حتى الآن', 'لا يكفي للحكم']),
  },
  closure: {
    /** Checks that are not met. */
    held: form<{ n: number }>(
      ({ n }) => [`${opening(word(n))}${NB}${n === 1 ? 'thing holds' : 'things hold'}`, 'the closing up'],
      ({ n }) => [`${counted(n, MATTER)} ${pick(n, ['يؤخر', 'يؤخران', 'تؤخر', 'تؤخر'])}`, 'الإغلاق'],
    ),
    /** Every check is met. */
    ready: fixed(['Ready to close'], ['جاهز للإغلاق']),
    /** The client has signed. */
    closed: fixed(['The project', 'is closed'], ['أُغلق المشروع']),
    /** Before go-live. */
    later: fixed(['Closing starts', 'after go-live'], ['يبدأ الإغلاق', 'بعد التشغيل']),
  },
  /** The sponsor's Today. */
  sponsor: {
    /** Decisions wait for the sponsor. */
    decide: form<{ n: number }>(
      ({ n }) => [`${opening(word(n))}${NB}${n === 1 ? 'decision' : 'decisions'}`, n === 1 ? 'waits for you' : 'wait for you'],
      ({ n }) => [counted(n, DECISION), 'بانتظارك'],
    ),
    /** No decision waits; At risk or Off track. */
    status: form<Trouble>(
      ({ status }) => ['The project is', STATUS[status].en.toLowerCase()],
      ({ status }) => ['المشروع', STATUS[status].ar],
      stoneAt(1),
    ),
    /** On track. */
    track: fixed(['The project is', 'on track'], ['المشروع', 'في المسار الصحيح']),
    /** The project has just begun. */
    began: form<{ on: string }>(
      ({ on: day }, on) => ['The project began', `on ${on(day)}`],
      ({ on: day }, on) => ['بدأ المشروع', `في ${on(day)}`],
    ),
    /** No status and no report. */
    none: fixed(['No report yet'], ['لا تقرير بعد']),
  },
  /** Today, for someone on the team or a vendor. */
  mine: {
    /** Their own work is past its date. */
    past: form<{ n: number }>(
      ({ n }) => [`${n === 1 ? 'One' : formatNumber('en', n)}${NB}of your tasks`, n === 1 ? 'is past its date' : 'are past their dates'],
      ({ n }) => [
        n === 1 ? 'إحدى مهامك' : n === 2 ? 'اثنتان من مهامك' : `${formatNumber('ar', n)}${NB}من مهامك`,
        pick(n, ['تجاوزت موعدها', 'تجاوزتا موعديهما', 'تجاوزت مواعيدها', 'تجاوزت مواعيدها']),
      ],
    ),
    /** Everything of theirs is done. */
    done: fixed(['All your tasks', 'are done'], ['أُنجزت', 'مهامك كلها']),
    /** Nothing of theirs has come due. */
    first: form<{ on: string }>(
      ({ on: due }, on) => ['Your first task', `is due ${on(due)}`],
      ({ on: due }, on) => ['أول مهمة لك', `موعدها ${on(due)}`],
    ),
    /** Nothing is given to them. */
    none: fixed(['No tasks for you yet'], ['لا مهام لك بعد']),
    /** None of the above. */
    clear: fixed(['Nothing is due', 'from you this week'], ['لا شيء مطلوب منك', 'هذا الأسبوع']),
    /** The same, once they have put off work of theirs that is past its date. */
    rest: fixed(['Nothing else is due', 'from you this week'], ['لا شيء آخر مطلوب', 'منك هذا الأسبوع']),
  },
  /** Today, for the client and for a vendor. Nothing here says that anyone else is late. */
  client: {
    /** A delivery waits for the client to accept it or list its defects. */
    answer: form<{ n: number }>(
      ({ n }) => [atStart(n, 'delivery waits', 'deliveries wait'), 'for your answer'],
      ({ n }) => [counted(n, ['تسليم واحد', 'تسليمان', 'تسليمات', 'تسليمًا', 'تسليم']), 'بانتظار ردك'],
    ),
    /** What they owe next can't start before so many pieces of ours reach them. It says nothing of when ours was promised. */
    ours: form<{ n: number }>(
      ({ n }) => ['Your next step waits', `for ${word(n)} ${n === 1 ? 'delivery' : 'deliveries'}`],
      ({ n }) => ['خطوتك التالية', `بانتظار ${counted(n, ['تسليم واحد', 'تسليمين', 'تسليمات', 'تسليمًا', 'تسليم'])}`],
    ),
    /** Nothing on their side waits for an answer or is late. */
    clear: fixed(['Nothing waits', 'for your answer'], ['لا شيء', 'بانتظار ردك']),
    /** The same, once they have put off a delivery that waits for it. */
    rest: fixed(['Nothing else waits', 'for your answer'], ['لا شيء آخر', 'بانتظار ردك']),
    /** The first thing they owe is still ahead. */
    first: form<{ on: string }>(
      ({ on: due }, on) => ['Your first date', `is ${on(due)}`],
      ({ on: due }, on) => ['أول موعد عليك', `في ${on(due)}`],
    ),
    /** The next thing they owe, once some of it is done. */
    next: form<{ on: string }>(
      ({ on: due }, on) => ['Your next date', `is ${on(due)}`],
      ({ on: due }, on) => ['موعدك التالي', `في ${on(due)}`],
    ),
    /** Everything they owe is done. */
    done: fixed(['Everything you owe', 'is done'], ['أُنجز', 'كل ما عليك']),
  },
  /** Run: who hasn't been heard from. */
  unheard: {
    /** All of it is due from the client's side, and nothing is recorded from it for that many days. */
    silent: form<{ days: number }>(
      ({ days }) => ['Client silent', days === 1 ? 'for a day' : `for ${inLine(days, 'day', 'days')}`],
      ({ days }) => ['لا خبر من العميل', `منذ ${counted(days, DAY_OF)}`],
    ),
    /** Word was expected by now and none is recorded. */
    waits: form<{ n: number }>(
      ({ n }) => [`${opening(word(n))}${NB}${n === 1 ? 'answer' : 'answers'}`, n === 1 ? 'is due to you' : 'are due to you'],
      ({ n }) => [counted(n, ['رد واحد', 'ردّان', 'ردود', 'ردًا', 'رد']), `بانتظار ${pick(n, ['وصوله', 'وصولهما', 'وصولها', 'وصولها'])}`],
    ),
    /** The same, with others under it that are needed later, each with its own day. */
    waitsMore: form<{ n: number; more: number }>(
      ({ n, more }) => [`${opening(word(n))}${NB}${n === 1 ? 'answer is' : 'answers are'} due`, `and ${word(more)} more later`],
      ({ n, more }) => [`حان موعد ${counted(n, ['رد واحد', 'ردّين', 'ردود', 'ردًا', 'رد'])}،`, `${more > 2 ? `و${secondCount('ar', more)} ${pick(more, ['', '', 'أخرى', 'غيرها'])}` : pick(more, ['وآخر', 'واثنين آخرين', '', ''])} لاحقًا`],
    ),
    /** Everything expected by now has been heard. */
    clear: fixed(['No answer', 'is late'], ['لا رد', 'متأخر']),
    /** Nothing is expected yet. */
    none: form<{ on: string }>(
      ({ on: day }, on) => ['The first word is', `expected ${on(day)}`],
      ({ on: day }, on) => ['أول خبر متوقع', `في ${on(day)}`],
    ),
  },
  benefits: {
    /** A benefit is short of its target. */
    short: form<{ n: number }>(
      ({ n }) => (n < 100 ? [atStart(n, 'benefit is short', 'benefits are short'), n === 1 ? 'of its target' : 'of their targets'] : [atStart(n, 'benefit', 'benefits'), 'short of their target']),
      ({ n }) => [counted(n, BENEFIT), 'دون المستهدف'],
    ),
    /** Every benefit that can be judged has met its target. */
    met: form<{ n: number }>(
      ({ n }) => [atStart(n, 'benefit', 'benefits'), 'met, none short'],
      ({ n }) => [`تحققت ${counted(n, ['منفعة', 'منفعتان', 'منافع', 'منفعة'])}`, 'ولا منفعة دون المستهدف'],
    ),
    /** A benefit's target date came with its value short of it. */
    missed: form<{ n: number }>(
      ({ n }) => [atStart(n, 'benefit missed', 'benefits missed'), n === 1 ? 'its target date' : 'their target dates'],
      ({ n }) => [counted(n, BENEFIT), 'دون المستهدف في موعده'],
    ),
    /** A benefit's target date came, and the value that says whether it was reached isn't recorded. */
    awaited: form<{ n: number }>(
      ({ n }) => [atStart(n, 'benefit waits', 'benefits wait'), n === 1 ? 'for its value' : 'for their values'],
      ({ n }) => [counted(n, BENEFIT), n === 1 ? 'بانتظار قيمتها' : n === 2 ? 'بانتظار قيمتيهما' : 'بانتظار قيمها'],
    ),
    /** The only ones with an answer were marked as not met. */
    notRealised: form<{ n: number }>(
      ({ n }) => [atStart(n, 'benefit', 'benefits'), 'not met'],
      ({ n }) => [counted(n, BENEFIT), n === 2 ? 'غير متحققتين' : 'غير متحققة'],
    ),
    /** Too few values to judge any of them. */
    few: fixed(['Too early to say what', 'the benefits show'], ['من المبكر الحكم', 'على المنافع']),
    /** Measuring has started, and nothing is recorded. */
    empty: fixed(['No benefit has', 'a value yet'], ['لا قيمة مسجَّلة', 'لأي منفعة بعد']),
    /** Go-live hasn't happened. */
    early: fixed(['Benefits are measured', 'after go-live'], ['تُقاس المنافع', 'بعد التشغيل']),
    /** The same where one waits for something other than go-live. */
    waits: fixed(['No benefit is', 'measured yet'], ['لم يبدأ بعد', 'قياس المنافع']),
    /** Measuring has stopped for all of them. */
    stopped: fixed(['No benefit is', 'still measured'], ['لم تعد أي منفعة', 'قيد القياس']),
    /** No benefit recorded. */
    none: fixed(['No benefits yet'], ['لا منافع بعد']),
    /** Importing their values: before a file is chosen, and what the chosen one adds. */
    bring: fixed(['Bring in values', 'from a file'], ['إضافة القيم', 'من ملف']),
    adds: form<{ n: number }>(
      ({ n }) => [atStart(n, 'value', 'values'), 'will be added'],
      ({ n }) => [`تُضاف ${counted(n, ['قيمة واحدة', 'قيمتان', 'قيم', 'قيمة'])}`, 'من هذا الملف'],
    ),
    /** It adds nothing, and holds other figures than the ones that are recorded. */
    differs: form<{ n: number }>(
      ({ n }) => [atStart(n, 'value differs', 'values differ'), 'from what is recorded'],
      ({ n }) => [`${counted(n, ['قيمة واحدة', 'قيمتان', 'قيم', 'قيمة'])} ${n === 2 ? 'تختلفان' : 'تختلف'}`, 'عمّا سُجّل'],
    ),
    nothing: fixed(['Nothing new', 'in this file'], ['لا جديد', 'في هذا الملف']),
  },
  /** One benefit. `left` is a value as `formatPercent` or `formatMoney` writes it, so that Arabic keeps a sign on its own side of the figure; what it counts is said in the line under the large thing. */
  benefit: {
    /** Measured, and not at its target. */
    short: form<{ left: string; by: string }>(
      ({ left, by }, on) => [`${left} to go`, `by ${on(by)}`],
      ({ left, by }, on) => [`المتبقي ${left}`, `بحلول ${on(by)}`],
    ),
    /** The same without a day its target is due. */
    open: form<{ left: string }>(
      ({ left }) => [`${left} to go`],
      ({ left }) => [`المتبقي ${left}`],
    ),
    /** Its target date came with its value short of it. */
    missed: form<{ left: string; by: string }>(
      ({ left, by }, on) => [`${left} short`, `on ${on(by)}`],
      ({ left, by }, on) => [`ينقصها ${left}`, `في موعدها ${on(by)}`],
    ),
    /** Its target date came, and the last value is from before it: `when` is that value's own month or day, "in February". */
    awaited: form<{ left: string; when: string }>(
      ({ left, when }) => [`${left} short`, when],
      ({ left, when }) => [`ينقصها ${left}`, when],
    ),
    /** The same where its target has no figure to be short of. */
    passed: fixed(['Its target date', 'has passed'], ['مضى الموعد', 'المحدد للمستهدف']),
    /** It is measured, and nothing says what it should reach. */
    noTarget: fixed(['Measured, without', 'a target'], ['تُقاس دون', 'قيمة مستهدفة']),
    /** Someone marked it as met. */
    realised: form<{ on: string }>(
      ({ on: day }, on) => ['Met', `on ${on(day)}`],
      ({ on: day }, on) => ['تحققت', `في ${on(day)}`],
    ),
    /** Someone stopped its measuring. */
    stopped: form<{ on: string }>(
      ({ on: day }, on) => ['Measuring stopped', `on ${on(day)}`],
      ({ on: day }, on) => ['توقف القياس', `في ${on(day)}`],
    ),
    /** Someone marked it as not realised, without a figure to say by how much. */
    unrealised: fixed(['Not met'], ['غير متحققة']),
    /** Someone marked it as not realised. */
    no: form<{ left: string }>(
      ({ left }) => ['Not met,', `${left} short`],
      ({ left }) => ['غير متحققة،', `ينقصها ${left}`],
    ),
    /** At its target or past it. */
    met: form<{ on: string }>(
      ({ on: day }, on) => ['Target reached', `on ${on(day)}`],
      ({ on: day }, on) => ['بلغت المستهدف', `في ${on(day)}`],
    ),
    /** Fewer than three values. */
    early: form<{ n: 1 | 2 | 3 }>(
      ({ n }) => ['Too early to say:', `${word(n)} more ${n === 1 ? 'value' : 'values'}`],
      ({ n }) => ['من المبكر الحكم،', `بقيت ${pick(n, ['قيمة واحدة', 'قيمتان', 'ثلاث قيم', ''])}`],
    ),
    /** Measuring has started, and it has no value. */
    empty: fixed(['No value', 'recorded yet'], ['لم تُسجَّل', 'أي قيمة بعد']),
    /** Measuring hasn't started: after go-live, after another milestone, or on a day. */
    live: fixed(['Measured', 'after go-live'], ['تُقاس', 'بعد التشغيل']),
    after: fixed(['Measured after', 'its milestone'], ['تُقاس', 'بعد اكتمال مَعلَمها']),
    starts: form<{ on: string }>(
      ({ on: day }, on) => ['Measuring starts', `on ${on(day)}`],
      ({ on: day }, on) => ['يبدأ القياس', `في ${on(day)}`],
    ),
    /** Its milestone is done and nothing says on which day. */
    undated: fixed(['It needs a day', 'to measure from'], ['يلزمها يوم', 'يبدأ منه القياس']),
    /** How it is measured isn't set. */
    unset: fixed(['How it is measured', 'isn’t set yet'], ['لم تُحدَّد بعد', 'طريقة القياس']),
    /** The rest is set, and how often isn't. */
    often: fixed(['How often to measure', 'isn’t set yet'], ['لم يُحدَّد بعد', 'تكرار القياس']),
  },
  knowledge: {
    /** Lessons that fit what is open now. */
    fit: form<{ n: number }>(
      ({ n }) => [atStart(n, 'lesson fits', 'lessons fit'), 'this project'],
      ({ n }) => [`${counted(n, ['درس', 'درسان', 'دروس', 'درسًا', 'درس'])} ${pick(n, ['يناسب', 'يناسبان', 'تناسب', 'تناسب'])}`, 'هذا المشروع'],
    ),
    /** Lessons of other projects that no manager has answered yet. */
    toAnswer: form<{ n: number }>(
      ({ n }) => [atStart(n, 'lesson waits', 'lessons wait'), 'for an answer'],
      ({ n }) => [counted(n, LESSON), 'بانتظار الرد'],
    ),
    /** Every lesson that fits has been used or answered. */
    used: form<{ n: number }>(
      ({ n }) => [atStart(n, 'lesson used', 'lessons used'), 'on this project'],
      ({ n }) => [`${n < 3 ? 'استُخدم' : 'استُخدمت'} ${counted(n, ['درس', 'درسان', 'دروس', 'درسًا', 'درس'])}`, 'في هذا المشروع'],
    ),
    /** None fits. The count is of all of them. */
    clear: form<{ n: number }>(
      ({ n }) => [atStart(n, 'lesson', 'lessons'), 'from past projects'],
      ({ n }) => [counted(n, LESSON), 'من مشاريع سابقة'],
    ),
    /** Every lesson was written on the project that is open. */
    own: form<{ n: number }>(
      ({ n }) => [atStart(n, 'lesson', 'lessons'), 'from this project'],
      ({ n }) => [counted(n, LESSON), 'من هذا المشروع'],
    ),
    /** No lessons. */
    none: fixed(['No lessons yet'], ['لا دروس بعد']),
    /** The same of a project that is archived: none is to come. */
    noneEver: fixed(['No lessons', 'were recorded'], ['لم يُسجَّل', 'أي درس']),
    /** Lessons of the project's own wait to be confirmed. */
    toConfirm: form<{ n: number }>(
      ({ n }) => [atStart(n, 'lesson', 'lessons'), n === 1 ? 'waits to be confirmed' : 'wait to be confirmed'],
      ({ n }) => [counted(n, LESSON), 'بانتظار التأكيد'],
    ),
    /** The project's own lessons, none of them waiting. */
    kept: form<{ n: number }>(
      ({ n }) => [atStart(n, 'lesson', 'lessons'), 'from this project'],
      ({ n }) => [counted(n, LESSON), 'من هذا المشروع'],
    ),
    /** None of the other projects' lessons fits this one. */
    noFit: fixed(['No lesson fits', 'this project yet'], ['لا درس يناسب', 'هذا المشروع بعد']),
  },
  /** All projects, for a portfolio lead. */
  portfolio: {
    /** Projects that are At risk or Off track. */
    risk: form<{ n: number }>(
      ({ n }) => [atStart(n, 'project', 'projects'), n === 1 ? 'needs attention' : 'need attention'],
      ({ n }) => [counted(n, PROJECT), 'بحاجة إلى انتباه'],
    ),
    /** None is At risk or Off track yet, and these land after their contract dates: a forecast counts once it has held for its days, and until then nobody is told that all is well. */
    late: form<{ n: number }>(
      ({ n }) => [atStart(n, 'project', 'projects'), 'may finish late'],
      ({ n }) => [counted(n, PROJECT), pick(n, ['قد يتأخر إنجازه', 'قد يتأخر إنجازهما', 'قد يتأخر إنجازها', 'قد يتأخر إنجازها'])],
    ),
    /** Every project is On track. */
    all: fixed(['Every project', 'is on track'], ['المشاريع كلها', 'في المسار الصحيح']),
    /** None is At risk or Off track, and these have no status yet: something may count against one of them, so nothing is said to be well. */
    unsaid: form<{ n: number }>(
      ({ n }) => [atStart(n, 'project', 'projects'), n === 1 ? 'has no status yet' : 'have no status yet'],
      ({ n }) => [counted(n, PROJECT), 'بلا حالة بعد'],
    ),
    /** Every one of them has finished. */
    done: fixed(['Every project', 'has finished'], ['انتهت', 'المشاريع كلها']),
    /** On track, and finished, of the projects a filter leaves, or of the only one: nothing is said of the others. */
    shownOn: form<{ n: number }>(
      ({ n }) => [atStart(n, 'project', 'projects'), n === 1 ? 'is on track' : 'are on track'],
      ({ n }) => [counted(n, PROJECT), 'في المسار الصحيح'],
    ),
    shownDone: form<{ n: number }>(
      ({ n }) => [atStart(n, 'project', 'projects'), n === 1 ? 'has finished' : 'have finished'],
      ({ n }) => [pick(n, ['انتهى', 'انتهى', 'انتهت', 'انتهى']), counted(n, PROJECT)],
    ),
    /** The first project began this week. */
    began: fixed(['The first project', 'began this week'], ['بدأ أول مشروع', 'هذا الأسبوع']),
    /** No projects. */
    none: fixed(['No projects yet'], ['لا مشاريع بعد']),
    /** No projects, and one of the person's own that is being started. */
    begun: fixed(['You have started', 'a project'], ['مشروعك', 'قيد الإعداد']),
  },
  /** Today across every project a person is on. */
  all: {
    /** Things need the person, on one or more projects. */
    needs: form<{ n: number; on: number }>(
      ({ n, on }) => [atStart(n, 'thing needs you', 'things need you'), `on ${word(on)} ${on === 1 ? 'project' : 'projects'}`],
      ({ n, on }) => [`${counted(n, MATTER)} بحاجة إليك`, `في ${spelt(on, ['مشروع واحد', 'مشروعين', 'مشاريع', 'مشروعًا', 'مشروع'])}`],
    ),
    /** Nothing needs the person on any project. */
    clear: fixed(['Nothing needs you', 'on any project'], ['لا شيء بحاجة إليك', 'في أي مشروع']),
    /** One of the projects couldn't be loaded, so the count holds only for the others. */
    partial: form<{ n: number }>(
      ({ n }) => [atStart(n, 'thing needs you', 'things need you'), 'on what was loaded'],
      ({ n }) => [`${counted(n, MATTER)} بحاجة إليك`, 'فيما حُمّل'],
    ),
    /** Every project began this week. */
    first: form<{ n: number }>(
      ({ n }) => [`${opening(word(n))}${NB}${n === 1 ? 'project' : 'projects'}`, 'began this week'],
      ({ n }) => [n < 3 ? `بدأ ${pick(n, ['مشروع واحد', 'مشروعان', '', ''])}` : `${counted(n, PROJECT)} بدأت`, 'هذا الأسبوع'],
    ),
  },
  /** Projects kept in the archive. */
  archived: {
    /** Nothing is archived. */
    none: fixed(['Nothing is', 'archived yet'], ['لا مشروع', 'في الأرشيف بعد']),
    some: form<{ n: number }>(
      ({ n }) => [atStart(n, 'project', 'projects'), 'in the archive'],
      ({ n }) => [counted(n, PROJECT), 'في الأرشيف'],
    ),
  },
  /** One project of the portfolio, and the sponsor's when no decision waits. */
  project: {
    /** At risk or Off track, since that day. */
    status: form<Trouble & { on: string }>(
      ({ status, on: day }, on) => [STATUS[status].en, `since ${on(day)}`],
      ({ status, on: day }, on) => [STATUS[status].ar, `منذ ${on(day)}`],
      stoneAt(0),
    ),
    /** On track. */
    track: form<{ on: string }>(
      ({ on: day }, on) => ['On track', `since ${on(day)}`],
      ({ on: day }, on) => ['في المسار الصحيح', `منذ ${on(day)}`],
    ),
    /** It has gone live. */
    live: form<{ on: string }>(
      ({ on: day }, on) => ['Live since', on(day)],
      ({ on: day }, on) => ['بدأ التشغيل', `في ${on(day)}`],
    ),
    /** Its last milestone was delivered and waits to be accepted. */
    delivered: form<{ on: string }>(
      ({ on: day }, on) => ['Go-live delivered', `on ${on(day)}`],
      ({ on: day }, on) => ['سُلِّم التشغيل', `في ${on(day)}`],
    ),
    /** No status yet. */
    none: fixed(['No status yet'], ['لا حالة بعد']),
    /** For whoever isn't told the status: the contract's date for go-live. */
    goLive: form<{ on: string }>(
      ({ on: day }, on) => ['Go-live is', `on ${on(day)}`],
      ({ on: day }, on) => ['التشغيل', `في ${on(day)}`],
    ),
    /** The same, before the contract's date is known. */
    undated: fixed(['Go-live has', 'no date yet'], ['لم يُحدَّد بعد', 'موعد التشغيل']),
  },
  /** A milestone looked back on in private. Its name stands over the form. */
  review: {
    /** It passed its date without being reached, and hasn't been since. */
    passed: form<{ n: number }>(
      ({ n }) => ['It passed its date', `${inLine(n, 'day', 'days')} ago`],
      ({ n }) => ['تجاوز موعده', `قبل ${counted(n, DAY_OF)}`],
    ),
    /** The same, and it was reached since, or is no longer in the reader's plan. */
    missed: fixed(['It passed its date'], ['تجاوز موعده']),
    /** Reached after its date. */
    late: form<{ n: number }>(
      ({ n }) => ['It came', `${inLine(n, 'day', 'days')} late`],
      ({ n }) => ['اكتمل بعد موعده', inDays(n)],
    ),
    /** Reached on its date. */
    met: fixed(['It was met', 'on its date'], ['اكتمل في موعده']),
    /** Reached before its date. */
    early: form<{ n: number }>(
      ({ n }) => ['It came', `${inLine(n, 'day', 'days')} early`],
      ({ n }) => ['اكتمل قبل موعده', inDays(n)],
    ),
    /** Reached, where the date it had isn't known. */
    reached: fixed(['It was reached'], ['اكتمل']),
    /** No milestone has come yet. */
    none: fixed(['Your first review', 'is still to come'], ['مراجعتك الأولى', 'لم يحن موعدها']),
  },
  /** Starting a project, step by step. */
  newProject: {
    /** Nothing is added yet. */
    start: fixed(['Start with', 'the contract'], ['البداية', 'من العقد']),
    /** The contract is being read. */
    reading: fixed(['Reading', 'the contract'], ['تجري قراءة', 'العقد']),
    /** It is still on its way to the server, which can take a while on a slow line. */
    sending: fixed(['Sending', 'the contract'], ['يُرسَل', 'العقد']),
    /** It was read, and no day is written in it. Its dates have a form of their own (`contract.names`). */
    noDate: fixed(['The contract', 'names no date'], ['لا يذكر العقد', 'أي موعد']),
    /** All the days it writes are in the Hijri calendar. */
    hijri: fixed(['Its dates are', 'in the Hijri calendar'], ['مواعيد العقد', 'بالتقويم الهجري']),
    /** The line broke before it had arrived. */
    lost: fixed(['The connection', 'dropped'], ['انقطع', 'الاتصال']),
    /** It arrived, and wasn't kept. */
    failed: fixed(['The contract', 'wasn’t added'], ['لم يُضف', 'العقد']),
    /** Why the file that was chosen can't be read. */
    scanned: fixed(['This file', 'is a scan'], ['هذا الملف', 'نسخة ممسوحة']),
    password: fixed(['This file', 'has a password'], ['هذا الملف', 'محمي بكلمة مرور']),
    too_large: fixed(['This file', 'is too large'], ['حجم الملف', 'أكبر من اللازم']),
    too_many_pages: fixed(['This file has', 'too many pages'], ['صفحات الملف', 'أكثر من اللازم']),
    unsupported: fixed(['This kind of file', 'can’t be read'], ['لا يمكن قراءة', 'هذا النوع']),
    unreadable: fixed(['This file', 'can’t be opened'], ['لا يمكن فتح', 'هذا الملف']),
    empty: fixed(['This file', 'is empty'], ['هذا الملف', 'فارغ']),
    /** The project's own facts. */
    about: fixed(['Check the name', 'and the dates'], ['مراجعة الاسم', 'والموعدين']),
    /** The same, without a contract. */
    blank: fixed(['Name the project', 'and its dates'], ['اسم المشروع', 'وموعداه']),
    people: fixed(['Who is on it?'], ['فريق المشروع', 'من الجهتين']),
    /** Created. */
    ready: fixed(['Your project', 'is ready'], ['المشروع', 'جاهز']),
  },
  /** An invitation, opened. */
  invitation: {
    /** It is for this account and can be accepted. */
    open: fixed(['You’re invited', 'to a project'], ['وصلتك دعوة', 'إلى مشروع']),
    /** The same, to an organisation and none of its projects yet. */
    organisation: fixed(['You’re invited', 'to an organisation'], ['وصلتك دعوة', 'إلى مؤسسة']),
    /** More than one waits for somebody who is nowhere yet. */
    several: form<{ n: number }>(
      ({ n }) => [atStart(n, 'invitation', 'invitations'), 'wait for you'],
      ({ n }) => [counted(n, INVITATION), 'بانتظارك'],
    ),
    /** Expired, withdrawn, or for another account. */
    shut: fixed(['This invitation', 'can’t be opened'], ['لا يمكن فتح', 'هذه الدعوة']),
  },
  signIn: {
    always: fixed(['Every project', 'needs a manager'], ['كل مشروع', 'يحتاج إلى من يديره']),
    /** They didn't sign out themselves. */
    ended: fixed(['You’ve been', 'signed out'], ['انتهت', 'جلسة الدخول']),
  },
  /** In the place of a page. */
  states: {
    /** The address leads to no page. */
    nowhere: fixed(['This page', 'doesn’t exist'], ['هذه الصفحة', 'غير موجودة']),
    /** The entry isn't there, or isn't this person's to see. */
    missing: fixed(['This isn’t here,', 'or isn’t shared'], ['هذا غير موجود', 'أو لم يُشارَك معك']),
    /** A link to a task that was deleted, for someone who could see it. */
    gone: fixed(['This task', 'was deleted'], ['حُذفت', 'هذه المهمة']),
    little: tooEarly,
  },
};

export type Headlines = typeof headlines;
