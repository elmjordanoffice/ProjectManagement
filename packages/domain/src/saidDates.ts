/**
 * Reads the dates people say in a message (docs/conversation.md section 6.5; decision E156): a closed list
 * of forms, in English and Arabic, with Western or Arabic-Indic digits and the Gregorian months by both of
 * their Arabic sets of names («مارس»، «آذار»). A date is counted from the day the words were said, and is
 * always shown with the words it came from.
 *
 * Whatever is outside the list gives no date, and the sheet asks. A day named in a way this list does not
 * settle ("next Thursday", "after Thursday", the weekday it was said on) is found and marked as not read, so
 * that it is never taken for the plain form inside it, and so that a message naming it beside another day is
 * known to name two. A weekday is this week's or the next days' only where nothing around it says when else it
 * may be: a sentence that speaks of any week but this one, of a month, a quarter or a count of days, or that
 * ties the weekday to a number or to something that is to happen, leaves the day to a person. The rule is the
 * whole of such words, not the ways they are joined to the day, so that a way nobody thought of is left too.
 */
import { alternatives, foldText, sourceSpan, WORD_END, WORD_START, type Folded } from './textFold';
import { addCalendarDays, weekdayOf, type WorkCalendar } from './workCalendar';

/** A day named in some words. `on` is null when the words name a day this list does not read. */
export interface DayNamed {
  on: string | null;
  /** The words as they were written, with the "by", "before" or "on" in front of them. */
  words: string;
  start: number;
  end: number;
}

const WEEKDAYS: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
  الاحد: 0, الاثنين: 1, الثلاثاء: 2, الاربعاء: 3, الخميس: 4, الجمعه: 5, السبت: 6,
};

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  يناير: 1, فبراير: 2, مارس: 3, ابريل: 4, مايو: 5, يونيو: 6, يونيه: 6, يوليو: 7, يوليه: 7, اغسطس: 8, سبتمبر: 9, اكتوبر: 10, نوفمبر: 11, ديسمبر: 12,
  'كانون الثاني': 1, شباط: 2, اذار: 3, نيسان: 4, ايار: 5, حزيران: 6, تموز: 7, اب: 8, ايلول: 9, 'تشرين الاول': 10, 'تشرين الثاني': 11, 'كانون الاول': 12,
};

/** The months of the Hijri year, and the feasts people date by: they name a time, and no day this list reads. */
const HIJRI =
  '(?:ramadan|shawwal|muharram|safar|rajab|sha\'?ban|dhu(?:l| al)?[ -](?:hijjah?|qa\'?dah?)|eid|hajj|رمضان|شوال|محرم|رجب|شعبان|ربيع (?:الاول|الثاني|الاخر)|جمادي (?:الاولي|الاخره|الثانيه)|ذ[وي] (?:القعده|الحجه)|(?:ال)?عيد|الحج)';

const WEEKDAY = alternatives(Object.keys(WEEKDAYS));
const MONTH = alternatives(Object.keys(MONTHS));
const DAY = '(?:3[01]|[12]\\d|0?[1-9])';
const YEAR = '(?:19|20)\\d\\d';
/** A weekday cut short is known, so that "Thu 18 March" is one day, and is not read alone. */
const SHORT = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/** «و» and «ف» are written joined to what comes after them. */
const JOINED = '[وف]?';

/**
 * The forms, by what each is, in the folded text. The longer form comes first where one holds another:
 * "the day after tomorrow" before "tomorrow", a date with its year before the same day and month without it.
 */
const FORMS = new RegExp(
  WORD_START +
    '(?:' +
    [
      `(?<iso>(?<isoY>${YEAR})-(?<isoM>\\d\\d)-(?<isoD>\\d\\d))`,
      `(?<num>(?<numA>\\d{1,2})(?<sep>[/.-])(?<numB>\\d{1,2})\\k<sep>(?<numY>${YEAR}))`,
      `(?<dm>${JOINED}(?<dmD>${DAY})(?:st|nd|rd|th)?(?: of| من)? (?<dmM>${MONTH})(?:\\.?,? (?<dmY>${YEAR}))?)`,
      `(?<md>(?<mdM>${MONTH})\\.? (?<mdD>${DAY})(?:st|nd|rd|th)?(?:,? (?<mdY>${YEAR}))?)`,
      `(?<after>(?:the )?day after tomorrow|${JOINED}بعد غدا?)`,
      `(?<tomorrow>tomorrow|${JOINED}غدا?)`,
      `(?<today>today|${JOINED}اليوم)`,
      `(?<the>the )?${JOINED}(?<weekday>${WEEKDAY})`,
      '(?<short>mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)',
    ].join('|') +
    ')' +
    WORD_END,
  'gu',
);

/** What may stand before a day and leave it read as it is; "before" and «قبل» take the working day before it, and "on or before" does not. */
const LEAD = new RegExp(`${WORD_START}(?<lead>${JOINED}(?:(?:by|on) or before|(?:في|بحلول) او قبل|by|on|before|قبل|بحلول|في))?(?: ?(?:the|يوم))? ?$`, 'u');
/** What follows a number that is an hour: "10 am", «4 مساءً». */
const CLOCK = `(?: ?(?:am|pm|a\\.m|p\\.m|o'clock|صباحا|مساء|ظهرا|عصرا|ص|م)${WORD_END})`;
/** A time of day, which "after", "before" and «بعد» may name without moving the day: "Thursday after lunch", «الخميس بعد الظهر». */
const HOUR =
  '(?:' +
  [
    `\\d{1,2}(?:[:.]\\d\\d)?(?:${CLOCK}|(?! \\p{L}{3}))`,
    `(?:noon|midday|midnight|breakfast|lunch|work|hours|(?:the )?(?:end|close) of (?:the )?(?:working |business )?(?:day|business|play))${WORD_END}`,
    `(?:الساعه|(?:ال)?ظهر|العصر|المغرب|العشاء|الفجر|صلاه|الغداء|الدوام|نهايه (?:الدوام|اليوم)|منتصف (?:النهار|الليل))${WORD_END}`,
  ].join('|') +
  ')';
const COUNT = '(?:an?|one|two|three|four|five|six|seven|eight|nine|ten|\\d{1,2}|(?:a )?few|(?:a )?couple of|several)';
const SPAN = '(?:weeks?|wks?|fortnights?|months?|sprints?|quarters?|years?)';
const OF_WORK = '(?:(?:working|calendar|business|full) )?';
const ARABIC_COUNT = '(?:ثلاثه?|اربعه?|خمسه?|سته?|سبعه?|ثمانيه?|ثمان|تسعه?|عشره?|\\d{1,2}|عده|بضعه?|كم)';

/** What before a day makes it another day than the one named, or a stretch of days. */
const UNSETTLED_BEFORE = new RegExp(
  WORD_START +
    '(?:' +
    [
      'next|last|this|past|previous|coming|following|every|each|after|since|until|till|from|than|between',
      `(?<!this )week(?: on)?|(?:weeks|wks?|fortnights?|months?)(?: on)?|(?:days?|hours?|${SPAN}) before`,
      '(?:week|month) (?:of|commencing|beginning|starting|ending)|w/c|starting|beginning|commencing|as of|effective|around|about|circa|roughly|approximately',
      `${JOINED}(?:بعد|منذ|حتي|من|كل|هذا|بين|لغايه|حوالي|نحو|قرابه|(?:اسبوع|شهر)(?:ين)?)`,
    ].join('|') +
    ')(?: (?:the|يوم))? ?$',
  'u',
);
/** Something that is to happen first, with nothing but a comma between it and the day: "after the review, on Thursday", «بعد العيد يوم الخميس». */
const AFTER_AN_EVENT = new RegExp(`${WORD_START}(?:after|following|once|as soon as|${JOINED}(?:بعد|عقب|فور|بمجرد)) (?!${HOUR})[^ .,;:!?؟]+(?: [^ .,;:!?؟]+){0,4},? (?:(?:on|by|في|يوم) ){0,2}$`, 'u');
/** What after a day does the same: "Thursday week", «الخميس القادم»، «اليوم التالي»، "Thursday's", «قبل الخميس بيومين». */
const UNSETTLED_AFTER = new RegExp(
  '^(?:' +
    [
      `'s?${WORD_END}| after(?= ?(?:[.,;:!?؟)]|$))`,
      `[ (]{1,2}(?:week|fortnight|next|last|after (?:next|that)|(?:of |in )?(?:the )?(?:next|following|coming|last|previous) (?:week|month|sprint)|the week after)${WORD_END}`,
      `[ (]{1,2}(?:القادمه?|المقبله?|الاتيه?|التاليه?|الماضيه?|السابقه?|المنصرمه?|الفائته?|الجايه?|اللاحقه?|بعد القادمه?|نفسه|ذاته|الاول|الثاني|الثالث|الرابع|الخامس|الاخير)${WORD_END}`,
      `,? (?:onwards?|or (?:later|after)|at the earliest|فصاعدا|او بعده?|علي الاقرب)${WORD_END}`,
      ` ب(?:يوم(?:ين)?|اسبوع(?:ين)?|شهر(?:ين)?|ساع(?:ه|ات|تين)|${ARABIC_COUNT} (?:ايام|اسابيع|اشهر))${WORD_END}`,
    ].join('|') +
    ')',
  'u',
);
/** What before a weekday says that it is one of several, or one spoken of already: "the first Thursday", "the same Thursday", "a Thursday". */
const ONE_OF_SEVERAL = new RegExp(
  `${WORD_START}(?:first|second|third|fourth|fifth|final|\\d(?:st|nd|rd|th)|other|another|alternate|same|that|which|any|some|one|a|either|(?:اول|ثاني|ثالث|رابع|خامس|اخر|اي)(?: يوم)?) ?$`,
  'u',
);
/** What after a weekday ties it to something else: "Thursday after the review", "Thursday of the go-live", «الخميس الذي يلي المراجعة». A time of day does not. */
const TIED_AFTER = new RegExp(`^,? (?:the|that) one${WORD_END}|^ (?:(?:after|before|following|preceding|بعد|قبل|عقب) (?!${HOUR})|of (?!this week)|(?:الذي|اللي)${WORD_END}|من (?!هذا الاسبوع|الساعه))`, 'u');

/** Another week or month than the one the words were said in: "next week", "in two weeks", "the week after", «الأسبوع القادم»، «بعد أسبوعين». */
const ANOTHER_WEEK = new RegExp(
  WORD_START +
    '(?:' +
    [
      `(?:next|nxt|following|coming|last|previous|past|another) (?:${COUNT} )?${OF_WORK}(?:${SPAN}|weekends?)`,
      `${SPAN} (?:after|later|from now|hence)`,
      `(?:in|within|after) (?:about |another )?${COUNT} (?:more )?${OF_WORK}${SPAN}`,
      '[وفبك]?(?:ال|لل)(?:اسبوع|شهر|سبرنت|عام|سنه|اسابيع|اشهر|شهور)(?:ين)? (?:بعد )?(?:القادم|المقبل|التالي|الاتي|الجاي|الماضي|السابق|المنصرم|الفائت)(?:ه|ين)?',
      '[وفبك]?(?:ال|لل)(?:اسبوع|شهر)(?:ين)? (?:الذي يليه|الذي بعده|اللي بعده|بعده)',
      `[وف]?(?:بعد|خلال|في غضون) (?:نحو |حوالي )?(?:اسبوع(?:ين)?|شهر(?:ين)?|${ARABIC_COUNT} (?:اسابيع|اسبوعا?|اشهر|شهور|شهرا?))`,
    ].join('|') +
    ')' +
    WORD_END,
  'u',
);
const PERIOD = 'year|quarter|phase|stage|sprint|iteration|season|summer|winter|spring|autumn|holidays?';
const ARABIC_PERIOD = 'سنه|عام|ربع|مرحله|سبرنت|فتره|موسم|صيف|شتاء|ربيع|خريف|اجازه|عطله';
/**
 * The words that may put a weekday in another week, in whatever way they are joined to it: any week but "this
 * week", any month, a quarter, the end of a phase, some days counted from one, and a number of the month.
 */
const ANOTHER_TIME = new RegExp(
  WORD_START +
    '(?:' +
    [
      `(?<!this ${OF_WORK})(?:weeks?|wks?)(?: ?\\d{1,2})?|not (?:\\p{L}+ )?this ${OF_WORK}week|this ${OF_WORK}week (?:or|and|but|nor)|c?w ?\\d{1,2}`,
      'fortnights?|months?|q[1-4]|h[12]|eo[mqy]',
      `(?:next|following|coming|last|previous|past|another|first|second|third|fourth|final) (?:${COUNT} )?(?:sprints?|iterations?|quarters?|years?|weekends?)`,
      `(?:start|beginning|middle|half|end|close|rest) of (?:the |this |our |that )?(?:\\p{L}+ )?(?:${PERIOD}|project|release|term|half)|(?:in|during) (?:the |this |our )?(?:\\p{L}+ )?(?:${PERIOD})`,
      '(?:in|within|after|another) (?:[\\p{L}\\d]+ ){1,3}days|days (?:after|later|from|hence|ago|following)',
      '(?:ال|لل|[وفبكل])?(?:ال)?(?:(?<!هذا (?:ال)?)اسبوع|شهر|سنه)(?:ين)?(?! (?:الحالي|الجاري))|اسابيع|اشهر|شهور|سنوات|(?:ليس|لا) هذا الاسبوع|هذا الاسبوع (?:او|و)',
      '(?:ال)?(?:ربع) (?:الاول|الثاني|الثالث|الرابع|الاخير|القادم|المقبل|التالي|الحالي)|(?:ال|لل)(?:عام|سبرنت|عطله|اجازه) (?:القادم|المقبل|التالي|الماضي|السابق)ه?',
      `(?:نهايه|اخر|اواخر|ختام|منتصف|وسط|اوائل|بدايه|مطلع|اول) (?:هذ[اه] )?(?:ال)?(?:${ARABIC_PERIOD}|مشروع|اصدار|نصف)|(?:خلال|في) (?:هذ[اه] )?(?:ال)?(?:${ARABIC_PERIOD})`,
      `(?:بعد|قبل|خلال|في غضون) (?:نحو |حوالي )?(?:يومين|${ARABIC_COUNT} (?:ايام|يوما?))`,
      'ل?(?:0?[1-9]|[12]\\d|3[01])/(?:0?[1-9]|[12]\\d|3[01])(?:/\\d\\d)?(?!/)',
      '\\d{1,2}(?:st|nd|rd|th)(?= of| at| in|[.,;:!?)]|$)|(?:يوم|تاريخ|بتاريخ|الموافق|المصادف|الواقع في) ل?\\d{1,2}',
      `(?:may|march|mar)\\.? \\d{1,2}|\\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:may|march|mar)|${HIJRI}`,
    ].join('|') +
    ')' +
    WORD_END,
  'u',
);
const NAMED_MONTH = new RegExp(`${WORD_START}[وفبل]?(${MONTH})${WORD_END}`, 'gu');
/** Another year than the one the words were said in, which moves a day and a month given without theirs. */
const ANOTHER_YEAR = new RegExp(
  `${WORD_START}(?:(?:next|following|coming|last|previous|past|another) (?:${COUNT} )?years?|years? (?:after|later|from|hence|ago)|(?:in|within|after) ${COUNT} years?|(?:ال|لل)(?:عام|سنه) (?:القادم|المقبل|التالي|الاتي|الماضي|السابق|المنصرم|الفائت)ه?|بعد (?:عام|سنه)(?:ين)?)${WORD_END}`,
  'u',
);
const NAMED_YEAR = new RegExp(`(?:${WORD_START}(?:in|of|during|by|for|until|(?:ال|ل)?عام|(?:ال|ل)?سنه|في) |[,(] ?)(${YEAR})${WORD_END}`, 'gu');

/** What may stand between a day and the date it is said to be: "Thursday (18/3)", «الخميس الموافق 18/3». */
const BESIDE = '[ ,:([-]{1,3}(?:(?:the|on|يوم|الموافق|بتاريخ|في) ){0,2}';
/** A date in digits without its year, or a number of the month said as one, beside a day: "Thursday 18/3", "tomorrow the 18th". Hours are not one: "Thursday 4-5 pm". */
const DATE_AFTER = new RegExp(`^${BESIDE}(?:\\d{1,2}(?:st|nd|rd|th)${WORD_END}|\\d{1,4}[/.-]\\d{1,2}(?!:?\\d|${CLOCK}))`, 'u');
/** A number beside a weekday, its month left out: "Thursday 18", «الخميس 18». An hour is not one: "Thursday 10 am". */
const NUMBER_AFTER = new RegExp(`^(?:[ (]{1,2}(?:(?:the|يوم|الموافق) )?\\d{1,2}|[,-] ?\\d{1,2}(?=[.,;:!?؟)]|$))(?!\\d|:\\d|${CLOCK}|[.-]\\d{1,2}(?::\\d|${CLOCK}))`, 'u');
const DATE_BEFORE = new RegExp(`${WORD_START}(?:\\d{1,2}(?:st|nd|rd|th)[ ,:()-]{1,3}(?:on )?|\\d{1,4}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?[ ,:()-]{1,3})$`, 'u');
/** A stretch of days, or a choice of them, with a number alone at one end: "15 to 20 April", "April 15-20", «15 و20 ابريل». */
const RANGE_BEFORE = /\d(?:st|nd|rd|th)? ?(?:-|to|and|or|الي|حتي|او|و) ?$/u;
const RANGE_AFTER = /^ ?(?:-|to|and|or) ?\d/u;
/** "Not before Thursday" and «لن انتهي قبل الخميس» name a day to come after, not one to finish by. */
const NEGATION = new RegExp(`${WORD_START}(?:not|never|no|cannot|\\p{L}+n't|لن|لا|لم|ليس|ليست)${WORD_END}`, 'u');

const pad = (n: number) => String(n).padStart(2, '0');

/** A calendar date, or null for a day its month does not have. */
function dateOf(y: number, m: number, d: number): string | null {
  const on = `${y}-${pad(m)}-${pad(d)}`;
  const back = new Date(Date.UTC(y, m - 1, d));
  return back.getUTCMonth() === m - 1 && back.getUTCDate() === d ? on : null;
}

/** The next date with this day and month, the day it was said included; 29 February waits for a leap year. */
function nextDate(m: number, d: number, saidOn: string): string | null {
  const year = Number(saidOn.slice(0, 4));
  for (let y = year; y <= year + 8; y++) {
    const on = dateOf(y, m, d);
    if (on && on >= saidOn) return on;
  }
  return null;
}

/** The next such weekday after the day it was said; the weekday it was said on settles nothing. */
function nextWeekday(weekday: number, saidOn: string): string | null {
  const days = (weekday - weekdayOf(saidOn) + 7) % 7;
  return days === 0 ? null : addCalendarDays(saidOn, days);
}

type Groups = Record<string, string | undefined>;

/** "May 5" and "march 3": the two months that are also ordinary words are read as months only with a capital, or a year. */
function isMonthWord(folded: Folded, source: string, at: number, name: string, year: string | undefined): boolean {
  if (year || (name !== 'may' && name !== 'march' && name !== 'mar')) return true;
  const written = source[folded.starts[at]!]!;
  return written !== written.toLowerCase();
}

function read(g: Groups, saidOn: string): string | null {
  if (g.iso) return dateOf(Number(g.isoY), Number(g.isoM), Number(g.isoD));
  if (g.num) {
    // A date of numbers alone is read only where it can be read one way: 15/4/2027, never 3/4/2027.
    const [a, b] = [Number(g.numA), Number(g.numB)];
    if (a !== b && a <= 12 && b <= 12) return null;
    return a > 12 || a === b ? dateOf(Number(g.numY), b, a) : dateOf(Number(g.numY), a, b);
  }
  const month = g.dmM ?? g.mdM;
  if (month) {
    const day = Number(g.dmD ?? g.mdD);
    const year = g.dmY ?? g.mdY;
    return year ? dateOf(Number(year), MONTHS[month]!, day) : nextDate(MONTHS[month]!, day, saidOn);
  }
  if (g.after) return addCalendarDays(saidOn, 2);
  if (g.tomorrow) return addCalendarDays(saidOn, 1);
  if (g.today) return saidOn;
  if (g.short) return null;
  return nextWeekday(WEEKDAYS[g.weekday!]!, saidOn);
}

/** A day as it was found: the date its words give, before "before" is counted, and whether what stands around it leaves it that day. */
interface Found {
  date: string | null;
  settled: boolean;
  /** What is around it may put it in another week or year. A weekday beside its own date is that date whatever is around it. */
  moved: boolean;
  before: boolean;
  weekday: number | null;
  /** Which sentence it stands in. */
  sentence: number;
  from: number;
  to: number;
}

/** Two ways of naming one day, side by side: "Thursday, 11 March", "today (Monday)". Not read when the two disagree. */
function oneDay(first: Found, second: Found): Found {
  const [weekday, other] = first.weekday === null ? [second.weekday, first] : [first.weekday, second];
  return {
    ...first,
    date: other.date !== null && weekdayOf(other.date) === weekday ? other.date : null,
    settled: first.settled && second.settled,
    moved: other.moved,
    weekday: null,
    to: second.to,
  };
}

/** "Before" a day is by the working day before it; when that is already past on the day it was said, nothing is settled. */
function dayMeant(f: Found, saidOn: string, calendar: WorkCalendar): string | null {
  if (f.date === null || !f.before) return f.date;
  const on = calendar.previousWorkday(f.date);
  return on >= saidOn ? on : null;
}

/** Where a sentence ends: at a full stop and a space, but not at that of a word cut short, "in Apr. on Thursday". */
const SENTENCE_END = /(?<!(?<![\p{L}\p{N}])(?:jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|wks?|no|approx|vs|e\.g|i\.e|mrs?|ms|dr|eng))[.!?؟]+(?= |$)/gu;

/** The sentences of the folded text, each by where it starts and ends. */
function sentencesOf(source: string): { from: number; to: number }[] {
  const ends = [...source.matchAll(SENTENCE_END)].map((m) => m.index + m[0].length);
  if (ends.at(-1) !== source.length) ends.push(source.length);
  return ends.map((to, i) => ({ from: ends[i - 1] ?? 0, to }));
}

/** Whether a sentence names a month by itself. "May I" at its start asks for leave. */
function namesMonth(folded: Folded, source: string, from: number, sentence: string): boolean {
  return [...sentence.matchAll(NAMED_MONTH)].some((m) => {
    const at = m.index + m[0].indexOf(m[1]!);
    if (m[1] === 'may' && sentence.slice(0, at).trim() === '' && /^ (?:i|we|you|he|she|they|it|the)\b/.test(sentence.slice(at + 3))) return false;
    return isMonthWord(folded, source, from + at, m[1]!, undefined);
  });
}

/**
 * Every day named in some words, in order, each read or marked as not read. Words edited on a later day than they
 * were said (`editedOn`) may have been written on either, so a day is read only when both give the same one.
 */
export function daysNamed(text: string, saidOn: string, calendar: WorkCalendar, editedOn: string | null = null): DayNamed[] {
  const days = daysFrom(text, saidOn, calendar);
  if (editedOn === null || editedOn === saidOn) return days;
  const edited = daysFrom(text, editedOn, calendar);
  return days.map((d, i) => ({ ...d, on: d.on === edited[i]!.on ? d.on : null }));
}

function daysFrom(text: string, saidOn: string, calendar: WorkCalendar): DayNamed[] {
  const folded = foldText(text);
  const source = folded.text;
  const forms = [...source.matchAll(FORMS)].filter((m) => {
    const g = m.groups as Groups;
    const month = g.dmM ?? g.mdM;
    if (month) return isMonthWord(folded, text, m.index + m[0].indexOf(month), month, g.dmY ?? g.mdY);
    return !g.short || /\p{Lu}/u.test(text[folded.starts[m.index]!]!);
  });
  // A date in full is a day of its own: its month and its numbers say nothing of the weekday beside it.
  let around = source;
  for (const m of forms) if (/\d/.test(m[0])) around = around.slice(0, m.index) + '_'.repeat(m[0].length) + around.slice(m.index + m[0].length);
  const sentences = sentencesOf(source).map(({ from, to }, i, all) => {
    const own = around.slice(from, to).trimEnd();
    const other = ANOTHER_WEEK.test(own) || ANOTHER_TIME.test(own) || (i > 0 && ANOTHER_WEEK.test(around.slice(all[i - 1]!.from, from))) || namesMonth(folded, text, from, own);
    return { to, other, otherYear: ANOTHER_YEAR.test(own), years: [...own.matchAll(NAMED_YEAR)].map((m) => m[1]!) };
  });

  const found: Found[] = [];
  for (const m of forms) {
    const g = m.groups as Groups;
    const to = m.index + m[0].length;
    const ahead = source.slice(0, m.index);
    const behind = source.slice(to);
    const lead = LEAD.exec(ahead)!;
    const leading = lead.groups!.lead ?? '';
    const last = found.at(-1);
    /** Whether a pattern that ends at this day holds, without reaching into the day named before it. */
    const leadsUp = (pattern: RegExp) => (pattern.exec(ahead)?.index ?? -1) >= (last?.to ?? 0);
    const date = read(g, saidOn);
    const sentence = sentences.findIndex((x) => m.index < x.to);
    const { other, otherYear, years } = sentences[sentence]!;
    const yearless = g.weekday !== undefined || ((g.dm ?? g.md) !== undefined && !(g.dmY ?? g.mdY));
    const said = g.weekday ?? g.today ?? g.tomorrow ?? g.after;
    const range = (g.dmD && RANGE_BEFORE.test(ahead + (m[0].startsWith('و') ? 'و' : ''))) || (g.mdD && RANGE_AFTER.test(behind));
    const day: Found = {
      date,
      settled:
        !range &&
        !UNSETTLED_BEFORE.test(ahead) &&
        !UNSETTLED_AFTER.test(behind) &&
        !leadsUp(AFTER_AN_EVENT) &&
        !(/(?:before|قبل)$/u.test(leading) && NEGATION.test(ahead.slice(ahead.search(/[^.!?؟;:]*$/u)))),
      moved:
        (yearless && (otherYear || years.some((y) => y !== date?.slice(0, 4)))) ||
        (said !== undefined && (DATE_AFTER.test(g.weekday ? behind : around.slice(to)) || leadsUp(DATE_BEFORE))) ||
        (g.weekday !== undefined && (other || g.the !== undefined || ONE_OF_SEVERAL.test(ahead) || TIED_AFTER.test(behind) || NUMBER_AFTER.test(behind))),
      before: /^(?:before|[وف]?قبل)$/u.test(leading),
      weekday: g.weekday ? WEEKDAYS[g.weekday]! : g.short ? SHORT.indexOf(g.short.slice(0, 3)) : null,
      sentence,
      from: lead[0].trim() === '' ? m.index : lead.index + lead[0].search(/\S/),
      to,
    };
    if (last && (last.weekday === null) !== (day.weekday === null) && /^[ ,(]+$/.test(source.slice(last.to, day.from))) found[found.length - 1] = oneDay(last, day);
    else found.push(day);
  }
  return found.map((f) => {
    const { start, end: last } = sourceSpan(folded, f.from, f.to);
    // The marks folding leaves out after a word's last letter are part of the word: «غداً».
    const end = last + /^[\p{M}ـ]*/u.exec(text.slice(last))![0].length;
    // "By Thursday (I mean 18 March)": the date beside it may be the Thursday that was meant.
    const another = f.weekday !== null && found.some((x) => x.sentence === f.sentence && x.weekday === null && x.date !== null && x.date !== f.date && weekdayOf(x.date) === f.weekday);
    return { on: f.settled && !f.moved && !another ? dayMeant(f, saidOn, calendar) : null, words: text.slice(start, end), start, end };
  });
}

/** A date read from words, with the words it came from. */
export interface SaidDate {
  on: string;
  words: string;
}

/**
 * The one date some words name, or null: when they name none, name two, or name a day this list does not read.
 * The same day named twice is one date.
 */
export function dateSaid(text: string, saidOn: string, calendar: WorkCalendar, editedOn: string | null = null): SaidDate | null {
  const days = daysNamed(text, saidOn, calendar, editedOn);
  const first = days[0];
  if (!first?.on || days.some((d) => d.on !== first.on)) return null;
  return { on: first.on, words: first.words };
}

/**
 * The date that words picked out of a message name, read where they stand in it: "Thursday" picked out of "next
 * Thursday" is not read. Null when the message does not hold the words, or they do not name one day it reads.
 */
export function dateOfWords(text: string, words: string, saidOn: string, calendar: WorkCalendar, editedOn: string | null = null): SaidDate | null {
  const folded = foldText(text);
  const looked = foldText(words).text;
  if (looked === '') return null;
  const days = daysNamed(text, saidOn, calendar, editedOn);
  for (let at = folded.text.indexOf(looked); at >= 0; at = folded.text.indexOf(looked, at + 1)) {
    const span = sourceSpan(folded, at, at + looked.length);
    const inside = days.filter((d) => d.start < span.end && d.end > span.start);
    if (inside.length === 0) continue;
    const first = inside[0]!;
    return first.on && inside.every((d) => d.on === first.on) ? { on: first.on, words: first.words } : null;
  }
  return null;
}
