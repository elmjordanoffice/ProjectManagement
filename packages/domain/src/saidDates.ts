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
 *
 * And a day is read only where it is a day to come. One that a verb of the past owns ("we met on Thursday and I will
 * send the notes"), one that is refused ("not on Thursday"), one that names a thing («محضر اجتماع الخميس»، «اليوم
 * العالمي للصحة», "the minutes of 4 March") and one that the words after it correct are found and left to a person.
 */
import { endsInAClause, isAnothers, isBesideIt, LATER_ON, promisesHere, promisesOwn, PUT_OFF, saysAgain, SAYS_NO, SPOKEN_VERB, SPOKEN_WILL, wasOnlyMeant } from './dayDoubted';
import { sentencesAround, sentencesIn, tellingWords } from './messageRecords';
import { alternatives, foldText, sourceSpan, WORD_END, WORD_START, type Folded } from './textFold';
import { addCalendarDays, weekdayOf, type WorkCalendar } from './workCalendar';

/** A day named in some words. `on` is null when the words name a day this list does not read. */
export interface DayNamed {
  on: string | null;
  /** The words as they were written, with the "by", "before" or "on" in front of them. */
  words: string;
  start: number;
  end: number;
  /** Said in a sentence that promises nothing, beside one that does and names no day: "The vendor visits on Thursday. I will send the plan." */
  aside: boolean;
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
/** A number of the month in words: "the eighteenth", «الثامن عشر»، «العشرين». Under eleven it may count anything, so it is one only beside the day. */
const HIGH_ORDINAL = '(?:(?:eleven|twelf|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twentie|thirtie)th|(?:twenty|thirty)[ -](?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth))';
const LOW_ORDINAL = '(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)';
const ARABIC_ORDINAL = '(?:الاول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|الحادي|العشرين|العشرون|الثلاثين|الثلاثون)';
const HIGH_ARABIC_ORDINAL = '(?:ال(?:حادي|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع) (?:عشر|والعشرين|والعشرون|والثلاثين|والثلاثون)|(?:العشرين|العشرون|الثلاثين|الثلاثون) من)';
/** What after a day does the same: "Thursday week", «الخميس القادم»، «اليوم التالي»، "Thursday's", «قبل الخميس بيومين». */
const UNSETTLED_AFTER = new RegExp(
  '^(?:' +
    [
      `'s?${WORD_END}| after(?= ?(?:[.,;:!?؟)]|$))`,
      `[ (]{1,2}(?:week|fortnight|next|last|after (?:next|that)|(?:of |in )?(?:the )?(?:next|following|coming|last|previous) (?:week|month|sprint)|the week after)${WORD_END}`,
      `[ (]{1,2}(?:القادمه?|المقبله?|الاتيه?|التاليه?|الماضيه?|السابقه?|المنصرمه?|الفائته?|الجايه?|اللاحقه?|بعد القادمه?|نفسه|ذاته|${ARABIC_ORDINAL}|الاخير)${WORD_END}`,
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
const TIED_AFTER = new RegExp(`^,? (?:the|that) one${WORD_END}|^ (?:(?:after|before|following|preceding|بعد|قبل|عقب) (?!${HOUR})|of (?!this week)|(?:الذي|اللي)${WORD_END}|الي (?:بعد|قبل|جاي|جا|يلي|فات|راح|مضي)|من (?!هذا الاسبوع|الساعه))`, 'u');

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
      `${HIGH_ORDINAL}|${HIGH_ARABIC_ORDINAL}|\\d{1,2} (?:من )?(?:ال)?جاري`,
      '\\d{1,2}(?:st|nd|rd|th)(?= (?:of|at|in|is|was|falls|on|by|and|or|then|this)(?!\\p{L})|[.,;:!?)]|$)|(?:يوم|تاريخ|بتاريخ|الموافق|المصادف|الواقع في) ل?\\d{1,2}',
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
/** The same in words beside a day: "Thursday the eighth", "Thursday, eighteen". */
const ORDINAL_AFTER = new RegExp(`^${BESIDE}(?:(?:${LOW_ORDINAL}|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|twenty|thirty)(?! thing)|${ARABIC_ORDINAL}|(?:احد|احدي|اثن[اي]|ثلاثه?|اربعه?|خمسه?|سته?|سبعه?|ثمانيه?|تسعه?) (?:عشره?|وعشرين|وعشرون|وثلاثين|وثلاثون)|(?:عشرين|عشرون|ثلاثين|ثلاثون))${WORD_END}`, 'u');
const ORDINAL_BEFORE = new RegExp(`${WORD_START}(?:(?:the )?${LOW_ORDINAL}|(?<!${WORD_START}[وفب]?ال\\p{L}+ )${ARABIC_ORDINAL})[ ,:()-]{1,3}(?:(?:on|is|يوم) (?:an? )?)?$`, 'u');
/** A stretch of days, or a choice of them, with a number alone at one end: "15 to 20 April", "April 15-20", «15 و20 ابريل». */
const RANGE_BEFORE = /\d(?:st|nd|rd|th)? ?(?:-|to|and|or|الي|حتي|او|و) ?$/u;
const RANGE_AFTER = /^ ?(?:-|to|and|or) ?\d/u;
/** A day is refused or doubted: "not on Thursday", "I doubt it is done by Thursday", «لن أرسله يوم الخميس». */
const NEGATION = new RegExp(
  `${WORD_START}(?:not|never|no|nor|neither|cannot|cant|wont|dont|unable|unlikely|unsure|doubt|hardly|without|\\p{L}+n't|[وف]?(?:لن|لا|لم|ليس|ليست|لست|لسنا|مو|مش|ولا|بدون|اشك|نشك|مستحيل|يستحيل|يتعذر|تعذر)|غير (?:متاكد|متاكده|ممكن|مناسب|متاح))${WORD_END}`,
  'gu',
);
/** The same said of the day itself, "Thursday is too early", or of who is not there on it, "I am off on Thursday". */
const NO_DAY = new RegExp(
  `^ (?:(?:is|will be|would be|looks|seems|يوم) )?(?:a )?(?:no|hard|difficult|tough|bad|off|out|full|impossible|busy|too \\p{L}+|holiday|day off|صعبه?|مستحيل|مزدحم|عطله|اجازه|مشغول|مبكر|بعيد)${WORD_END}`,
  'u',
);
const NOT_THERE = new RegExp(`(?:${WORD_START}(?:am|is|are|be|\\p{L}+'(?:m|re|s|ll be)) (?:off|away|out|busy|unavailable|on leave|on holiday|travelling|traveling|abroad)|${WORD_START}[وفبل]?(?:ال)?(?:اجازه|عطله|مسافره?|مشغوله?|غائبه?|غايبه?)) $`, 'u');
/** What says no and refuses nothing. */
const NO_REFUSAL = new RegExp(`${WORD_START}(?:no (?:problem|worries|need to worry|doubt|matter|excuses)|not only|why not|if not|لا (?:مشكله|باس|مانع|شك|تقلق|تقلقي|تقلقوا|عليك|محاله)|ولا يهم\\p{L}*)${WORD_END}`, 'gu');
/** What is done without something on a day is done on it all the same: "by Sunday without fail", «الأحد بدون تأخير». */
const WITHOUT = new RegExp(`${WORD_START}(?:without|بدون)${WORD_END}`, 'gu');
/** Where what was refused is over, and the day belongs to what is said next. */
const NOT_ANY_MORE = new RegExp(`[;:]|[.] |${WORD_START}(?:but|so|then|because|instead|لكن|ولكن|لكننا|لكني|بل|ثم|لذلك|لذا)${WORD_END}`, 'u');

/** The same where the refusal was a condition, "If they do not reply I will call them on Thursday", and where what comes next is joined to it. */
const IF = new RegExp(`^ ?(?:and |but |so )?(?:if|when|since|because|unless|اذا|لو|ان لم|لان)${WORD_END}`, 'u');
const ONE_WILL = new RegExp(`${WORD_START}(?:(?:i|we|you|he|she|it|they) (?:will|can|shall)|\\p{L}+'ll|[وف]?س[انيت]\\p{L}{2,}|سوف)${WORD_END}`, 'u');
const AND_ONE = new RegExp(`${WORD_START}(?:and (?:i|we|it|he|she|they)${WORD_END}|[وف]س[انيت]\\p{L}{2,})`, 'u');

/** The verbs that say something is to come, whatever stands before them. */
const TO_DO =
  '(?:send|share|finish|complete|deliver|have|be|do|get|meet|go|start|begin|close|open|submit|review|write|prepare|make|build|fix|test|publish|present|hand|give|bring|call|talk|discuss|decide|update|check|sign|launch|release|move|print|book|order|run|visit|show|post|reply|answer|confirm|approve|draft|record|train|install|deploy|push|ship)';
const TO_COME = new RegExp(
  `${WORD_START}(?:will|\\p{L}+'ll|shall|won't|would|can|could|should|must|may|might|gonna|(?:am|is|are|\\p{L}+'(?:m|re)) (?!being )|(?:to|let's|let me|please) ${TO_DO}|س[انيت]\\p{L}{2,}|[وف]س[انيت]\\p{L}{2,}|سوف|را?ح (?=[انيت]\\p{L}{2})|[وف]?${SPOKEN_WILL}|يجب|ينبغي|يمكن|[نيت]كون|(?:ان|كي|لكي) [انيت]\\p{L}{2,}|يرجي|الرجاء)(?!\\p{L})`,
  'gu',
);
/** Past whatever is around them; the rest of what is past may be said of what is to come too, after "be", "get" or "the": "it will be sent on Thursday", "the signed copy". */
const WAS = new Set('was were had did wasnt werent hadnt didnt wasn\'t weren\'t hadn\'t didn\'t كان كانت كانوا كنا كنت'.split(' '));
const PAST = new Set(
  ('met said told sent spoke saw went came took gave wrote broke began knew thought fell chose drove flew forgot grew held made done left lost found built kept paid heard bought brought caught led ran got felt won ' +
    'became understood dealt meant spent stood taught gone taken given written broken begun chosen forgotten seen spoken shown agreed').split(' '),
);
const NOT_PAST = new Set('hundred red bed shed embed naked sacred fed wed sped bred indeed need speed feed seed proceed exceed succeed weed breed'.split(' '));
/** Before a past form that says how a thing is or will be, and not what someone did. */
const BE = /^(?:be|been|being|is|are|am|get|gets|getting|it|them|a|an|the|my|our|your|his|her|its|their|this|these|those|any|all|new|\p{L}+'(?:m|re|s))$/u;
const BETWEEN_THEM = /ly$|^(?:already|just|also|finally|not|never|then|both|fully|all)$/u;
/**
 * The Arabic verbs of what people did, in the past, by their stem and what conjugates it. The first are nouns too
 * («عرض», «طلب»), and the second are "I send" as well as "sent" («أرسل»), so they need the ending of a past.
 */
const ARABIC_PAST = new RegExp(
  '^[وف]?(?:(?:عرض|طلب|وعد|شرح|كتب|رد|حضر|عمل|نشر|حسم|قبل|جمع|ذكر|رفع|طبع|نقل|حجز|بحث|فتح|غلق|سلم|راجع|حدد|وضع|بدا|' +
    'اتفق|اجتمع|ارسل|استلم|انهي|اعلن|اكد|اضاف|اضف|اوضح|اكتمل|اختار|اختر|اتصل|اطلق|افتتح|اعتمد|انجز|اجل|ابلغ|اخبر|اكتشف|انضم|التزم|اعد|استخدم|استكمل|اخذ|سال|سمع)(?:ت|نا|وا|تم|ته|تها|تني|تنا|تهم|ناه|ناها)|' +
    '(?:ناقش|تحدث|تكلم|قرر|وصل|عقد|قدم|قال|قل|حدث|تعطل|توقف|فشل|شاهد|راي|قابل|زار|زر|جري|صدر|ورد|نوقش|غاب|سافر|رجع|عاد|خرج|دخل|رفض|وافق|بعث|سقط|انقطع|انكسر|خرب|تم|لاحظ|تاخر|تواصل|التقي|انتهي|الغي)(?:ت|نا|وا|ا|تم|ته|تها|تني|تنا|تهم|ه|ها|ني|هم|ناه|ناها)?|' +
    '(?:التق|انته|انه|الغ|را)(?:ينا|يت|وا))$',
  'u',
);
/** Those of the first that open a sentence have someone who did it after them: «طلب العميل يوم الخميس». */
const DID = /^[وف]?(?:عرض|طلب|وعد|شرح|كتب|رد|حضر|عمل|نشر|حسم|جمع|ذكر|رفع|طبع|نقل|حجز|بحث|فتح|سلم|راجع|حدد|وضع|بدا|اتفق|اجتمع)$/u;
/** Verbs written the same in the present, which with someone before them are more likely past: "I read it on Thursday". */
const SAME_THEN = new Set(['read', 'put', 'set', 'cut', 'shut', 'hit']);
const SOMEONE = /^(?:i|we|you|he|she|they|who)$/u;
/** «ما ورد»، «الذي وصل»: what comes after these is past, unless its verb is of now. */
const WHAT = /^[وفبل]?(?:ما|الذي|التي|اللي|الذين)$/u;
const NOW_OR_NO_VERB = /^(?:[سيتن]|ا\p{L}{3}$|ان$|زال|لم$|لا$|هو$|هي$|هم$|بين$|قبل$|بعد$|عدا$|في$|من$|علي$|الي$|عند|لدي|له$|لها$|هنا|هناك|كان|يوم$)/u;
/** Words that open a sentence and are no part of what it says: "Yes, Thursday". */
const OPENING = new RegExp(`^[ ,]*(?:(?:ok(?:ay)?|yes|yeah|no|so|and|then|but|also|well|sure|great|thanks?|hi|hello|نعم|طيب|حسنا|تمام|ثم|و|شكرا)[ ,]*)*(?:(?:on|by|before|the|في|يوم|قبل|بحلول) ?)*$`, 'u');
/** A sentence that opens with what came before, and says what is to come after its comma: "As we agreed, …", «كما اتفقنا، …». */
const BY_THE_WAY = new RegExp(`^ ?(?:as|when|since|once|now|because|after|like|per|while|كما|حسب|بحسب|مثلما|بعدما|بما|لان|عندما|وفق)${WORD_END}[^,]*,`, 'u');
const SPEAKS_ANEW = /, (?:(?:and|so|then|but) )?(?:i|we|you|he|she|it|they|i'\p{L}+|we'\p{L}+|it's|انا|نحن)(?!\p{L})(?!.*, )/u;

/** Things that are held or written on a day, which a day beside them may only name: "Thursday meeting", «اجتماع الخميس». */
const THING =
  '(?:meetings?|calls?|sessions?|workshops?|reviews?|demos?|stand-?ups?|syncs?|minutes|notes|agenda|reports?|slides|decks?|events?|presentations?|training|visits?|interviews?|lunch|dinner|launch|release|incident|outage|discussion|version|edition|batch|deadline|email|mail|message)';
const DAY_OF_A_THING = new RegExp(`^ (?:(?:morning|afternoon|evening|night)(?:'s)? )?${THING}${WORD_END}`, 'u');
/** "The minutes of 4 March" and "the events of Thursday"; not "by the end of Thursday". */
const OF_A_THING = new RegExp(`(?<!(?:end|close|start|beginning|morning|afternoon|evening|night|noon|course|rest)) of (?:the )?$`, 'u');
const ARABIC_THING =
  '(?:اجتماع(?:ات)?|جلس(?:ه|ات)|لقاءات|لقاء|ورش(?:ه)?|محضر|محاضر|حفل(?:ه)?|ندوه|مكالمه|زياره|مقابله|رحله|عطل|حادث(?:ه)?|مناقش(?:ه|ات)|ملاحظات|نتائج|قرارات|احداث|مهام|اعمال|مخرجات|توصيات|مؤتمر|موتمر|تدريب|اختبار(?:ات)?)';
const DAY_OF_AN_ARABIC_THING = new RegExp(`${WORD_START}[وفبل]?${ARABIC_THING}(?: ل?يوم|(?: ال\\p{L}+)* بتاريخ) $`, 'u');
/**
 * The same without «يوم»: any word with neither an article nor an ending, right before a weekday, is joined to it:
 * «تقرير الخميس»، «نسخة الأحد». Not a verb, a name, a time of day, or a word that already belongs to someone («تقريري»).
 */
const JOINED_TO = /(?<![\p{L}\p{N}])(?:(\p{Script=Arabic}+) )?(\p{Script=Arabic}+) $/u;
const ARABIC_NOUN = new RegExp(
  `^[وفبل]?(?:${ARABIC_THING}|تقرير|تقارير|تسليم|نسخ(?:ه)?|نشره|تحديث(?:ات)?|اطلاق|افتتاح|انتاج|ايجاز|اعلان|تنبيه|تجربه|تمرين|تصويت|اسئله|اجوبه|نص|موعد|نماذج|نموذج|اوراق|ترجمه|برنامج|برامج|بيان|بيانات|بنود|بند|بريد|بث|بحث|بحوث|بلاغ|بنك|بناء|لوائح|لائحه|لوحه|لجنه|لقطات|خطه|خطط|قائمه|قوائم|هدف|اهداف|حجز|حساب|حضور|حمله|حصه|حزمه)$` +
    // Nouns told by their form: «تحليل»، «انتهاء»، «أرقام»، «توصيات».
    '|^[وفبل]?(?:ت\\p{L}{2}ي\\p{L}|(?!احتاج|اختار|ارتاح)ا\\p{L}{2}ا\\p{L}|ا\\p{L}ت\\p{L}ا\\p{L}|ان\\p{L}{2}ا\\p{L}|است\\p{L}{1,2}ا\\p{L}|\\p{L}{3,}ات)$',
  'u',
);
const DEFINITE = /^(?:[وفبكل]?ال|لل)/u;
const STANDS_ALONE =
  /^(?:س?[انيت]\p{L}{2}|\p{L}+(?:ها|هم|هما|نا|كم|ني|ا)$|[وف]?(?:يوم|مساء|صباح|ظهر|عصر|ليله|ليل|فجر|نهايه|قبل|بعد|بحلول|في|من|حتي|منذ|كل|غد|هو|هي|هذا|او|ثم|ربما|ممكن|فقط|نعم|لا|طيب|ماشي|عندي|موعدي|موعده|لن|بين|هنا|هناك|خلاص|تمام|اكيد|حاضر|ابشري?|اوكي?|موافق|موافقه|يلا|زين|كويس|عادي|يعني|بس|كمان|سوا|را?ح|(?:ل|ب|مع|عن|من|في|علي|الي|عند|لدي)(?:ه|ك)|(?:جاهز|متاح|مناسب|موجود|جديد|كامل|نهائي|محدث|معدل|اولي|مختصر|مفصل|قصير|سريع|اضافي|واحد|مبكر|متاخر)ه?|مسوده|مسودات)$)/u;
const SPOKEN = new RegExp(`^[وف]?${SPOKEN_VERB}$`, 'u');
/** A word that ends in «ه» as written, and not «ة», ends in "it" or "his", so nothing is joined to it: «هبعته»، «موعده». Someone may write «ة» so, and then its first letter tells most verbs. */
const OF_HIS = /^[وف]?[اينتسهحب]\p{L}+ه$/u;
const TO_YOU = /^[وف]?[اينتسهحب]\p{L}{2,}(?<!تحري|اشترا|استهلا|اشرا)ك$/u;
/** A name after a preposition, joined to it or not: «سأجتمع مع سلمى الأحد»، «سأتصل بخالد الأحد». */
const WITH_SOMEONE = /^(?:مع|الي|عند|لدي|عن|من)$/u;
const TO_SOMEONE = /^[لب]\p{L}{3,}$/u;

/** Whether a day right after some Arabic words is joined to the last of them, and only names it. `raw`: that word as it was written. */
function isJoined(before: string, raw: string): boolean {
  const [, ahead, word] = JOINED_TO.exec(before) ?? [];
  if (word === undefined || DEFINITE.test(word)) return false;
  if (ARABIC_NOUN.test(word)) return true;
  if (STANDS_ALONE.test(word) || SPOKEN.test(word) || TO_YOU.test(word) || (raw.endsWith('ه') && OF_HIS.test(word)) || (raw.endsWith('ي') && word.length > 3)) return false;
  return word.endsWith('ه') || !((ahead !== undefined && WITH_SOMEONE.test(ahead)) || TO_SOMEONE.test(word));
}
/** «اليوم» beside a word with its article is a name of a day more often than today: «اليوم العالمي للصحة»، «اليوم المفتوح». */
const NAMED_DAY = new RegExp(`^ (?!ال(?:${Object.keys(WEEKDAYS).filter((d) => d.startsWith('ال')).map((d) => d.slice(2)).join('|')}|ساعه|ظهر|عصر|مغرب|عشاء|فجر)${WORD_END})ال\\p{L}{2,}`, 'u');

/** What after a day takes it back, in its own sentence or a later one: "Sorry, I mean next week", «أقصد القادم». */
const TAKEN_BACK = new RegExp(
  `${WORD_START}(?:(?:i|we) mea?nt?|or rather|correction|scratch that|make (?:that|it)|(?:no,? )?wait|oops|sorry(?! (?:for|about|to|that|i'm late|if))|actually|(?:postponed|moved|changed) to|not (?:the \\d|then|that day)|[وف]?(?:اعني|نعني|اقصد|نقصد|قصدي|قصدنا|عفوا|تصحيح|عذرا|اسف|اسفه|الصحيح|صوابه|الاصح|لا بل|بل))${WORD_END}`,
  'u',
);
/** A next sentence that only says which: "The 18th, not the 11th.", "Next week.", «القادم». */
const SAYS_WHICH = new RegExp(
  `^[ ,(]*(?:(?:no|yes|well|so|i|that|it|is|or|maybe|perhaps|possibly|even|edit|update|لا|نعم|او|ربما|حتي|تعديل|تحديث)[ ,:']+)*(?:on |by |in )?(?:the )?(?:\\d{1,2}(?:st|nd|rd|th)|\\d{1,2}(?=[ .!)]*$)|${HIGH_ORDINAL}|${LOW_ORDINAL}(?=[ .,!)]*$|,)|next (?:one|week|month)(?=[ .,!)]*$)|(?:the )?(?:week|one) after|(?:القادم|المقبل|التالي|الجاي|بعد القادم)${WORD_END}|(?:ال|لل|[وفب]ال)اسبوع (?:القادم|المقبل|التالي|الجاي|بعد القادم)[ .!)]*$)`,
  'u',
);

/** A next sentence that says of the thing itself when it is to be: "It will be next week.", «سيكون الأسبوع القادم.». */
const SAYS_WHEN = new RegExp(`^[ ,(]*(?:(?:so|and|but|no|sorry|maybe|perhaps|then|now|well|i|we|think|guess|اذن|طيب|لكن|يعني)[ ,]+)*(?:it|that|this|which|هو|هي|سيكون|ستكون|سيصير|هيكون|حيكون|يكون|الموعد|التسليم)${WORD_END}`, 'u');

const pad = (n: number) => String(n).padStart(2, '0');

/** A calendar date, or null for a day its month does not have. */
function dateOf(y: number, m: number, d: number): string | null {
  const on = `${y}-${pad(m)}-${pad(d)}`;
  const back = new Date(Date.UTC(y, m - 1, d));
  return back.getUTCMonth() === m - 1 && back.getUTCDate() === d ? on : null;
}

/** How far into the next year a date said without its year is still the next such date: half a year. */
const NEXT_YEAR_DAYS = 183;

/**
 * The next date with this day and month, the day it was said included. One that has passed this year is next year's
 * only when that is less than half a year away: "10 January" said in December. "4 March" said on the 10th is more
 * likely the one just gone, and is left to a person.
 */
function nextDate(m: number, d: number, saidOn: string): string | null {
  const year = Number(saidOn.slice(0, 4));
  const now = dateOf(year, m, d);
  if (now && now >= saidOn) return now;
  const next = dateOf(year + 1, m, d);
  return next && next <= addCalendarDays(saidOn, NEXT_YEAR_DAYS) ? next : null;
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
  /** It is what its sentence promises something by, or all that its sentence says. */
  promised: boolean;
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

/** The words of a text and where each starts. */
const tokens = (text: string) => [...text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu)].map((m) => ({ word: m[0], at: m.index }));

/** Where each verb of the past stands in some words, but those said of how a thing is or will be. `sure`: only those that are past whatever is around them. */
function pastVerbs(text: string, sure: boolean): number[] {
  const words = tokens(text);
  return words.flatMap(({ word, at }, i) => {
    if (WAS.has(word)) return [at];
    if (sure) return [];
    const before = [words[i - 1]?.word, words[i - 2]?.word];
    const prev = before[0] && BETWEEN_THEM.test(before[0]) ? before[1] : before[0];
    if ((i === 0 && DID.test(word)) || (SAME_THEN.has(word) && prev && SOMEONE.test(prev))) return [at];
    if (ARABIC_PAST.test(word) || (prev && WHAT.test(prev) && /^\p{Script=Arabic}+$/u.test(word) && !NOW_OR_NO_VERB.test(word))) return [at];
    const past = PAST.has(word) || (/(?:[^e]ed|(?:agr|fr|guarant)eed)$/u.test(word) && word.length > 3 && !NOT_PAST.has(word));
    return past && !(prev && BE.test(prev)) ? [at] : [];
  });
}

/** What may follow a day that stands alone: "Thursday morning, then." */
const OF_THE_DAY = new RegExp(`${WORD_START}(?:then|please|morning|afternoon|evening|night|noon|at the latest|صباحا|مساء|ظهرا|عصرا|ان شاء الله|باذن الله|الصبح|بالليل|اذن)${WORD_END}`, 'gu');
/** What leads to a day that something is to be done by, and not on. */
const DEADLINE = /(?:by|before|قبل|بحلول)$/u;

/**
 * Whether what stands around a day in its sentence says that it is over: the last verb before it is of the past, or,
 * where the day opens the sentence, the first verb after it. "By" and "before" name a day to come unless something was.
 */
function isOver(before: string, after: string, deadline: boolean): boolean {
  if (/^ (?:was|were|had|did|كانت?)(?!\p{L})/u.test(after)) return true;
  const opens = OPENING.test(before);
  const said = before.slice(BY_THE_WAY.exec(before)?.[0].length ?? 0);
  const text = opens ? after : said.slice(SPEAKS_ANEW.exec(said)?.index ?? 0).replace(/^.*[:;]/su, '');
  const [past, next] = [pastVerbs(text, deadline), [...text.matchAll(TO_COME)].map((m) => m.index)];
  if (past.length === 0) return false;
  return opens ? past[0]! < (next[0] ?? Infinity) : past.at(-1)! > (next.at(-1) ?? -1);
}

/** Whether a day is refused or doubted where it stands: "I will not send it on Thursday", "Thursday does not work". */
function isRefused(before: string, after: string): boolean {
  const plain = (text: string) => text.replace(NO_REFUSAL, (x) => '_'.repeat(x.length));
  if (NO_DAY.test(plain(after)) || NOT_THERE.test(before)) return true;
  const ahead = plain(before);
  const last = [...ahead.matchAll(NEGATION)].at(-1);
  if (last) {
    const rest = ahead.slice(last.index + last[0].length);
    const tail = /,([^,]*)$/u.exec(rest)?.[1];
    const anew = tail !== undefined && (OPENING.test(tail) || SPEAKS_ANEW.test(`,${tail}`) || [...tail.matchAll(TO_COME)].length > 0);
    if (!NOT_ANY_MORE.test(rest) && !anew && !(IF.test(before) ? ONE_WILL : AND_ONE).test(rest)) return true;
  }
  const own = /^[^.,;:!?؟]*?(?= (?:but|and|so|because|if|unless|since|while|لكن|ولكن|و\p{L}+|اذا|لان) |[.,;:!?؟]|$)/u.exec(plain(after).replace(WITHOUT, (x) => '_'.repeat(x.length)))?.[0] ?? '';
  return own.search(NEGATION) >= 0;
}

/** Whether a day beside a word only names it: "the minutes of 4 March", "Thursday meeting", «اجتماع الخميس»، «اليوم العالمي». `raw`: the word before it, as it was written. */
function namesAThing(before: string, after: string, form: 'weekday' | 'today' | 'tomorrow' | 'date' | null, raw: string): boolean {
  if (OF_A_THING.test(before) || DAY_OF_AN_ARABIC_THING.test(before)) return true;
  if (form === null) return false;
  return isJoined(before, raw) || (form === 'today' ? NAMED_DAY.test(after) : form !== 'tomorrow' && DAY_OF_A_THING.test(after));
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
    // What it says as one that follows a day: at another time, or of a day it names itself.
    const words = source.slice(from, to);
    const then = { words, elsewhen: ANOTHER_WEEK.test(words) || ANOTHER_TIME.test(words) || LATER_ON.test(words), days: forms.filter((m) => m.index >= from && m.index < to).map((m) => read(m.groups as Groups, saidOn)) };
    return { from, to, then, other, otherYear: ANOTHER_YEAR.test(own), years: [...own.matchAll(NAMED_YEAR)].map((m) => m[1]!) };
  });

  /** The word before a place, as it was written. */
  const rawBefore = (at: number) => /(\S+)\s*$/u.exec(text.slice(0, folded.starts[at]))?.[1]?.replace(/[\p{M}ـ]/gu, '') ?? '';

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
    const { other, otherYear, years, ...of } = sentences[sentence]!;
    // The words before the day, without the "by" or the "on" that leads to it, and those after it, each of its own sentence.
    const [before, after] = [source.slice(of.from, Math.max(of.from, lead.index)), source.slice(to, of.to)];
    const deadline = DEADLINE.test(leading);
    const rest = source.slice(to);
    const later = sentences.slice(sentence + 1).map((x) => x.then);
    const next = later[0]?.words ?? '';
    const yearless = g.weekday !== undefined || ((g.dm ?? g.md) !== undefined && !(g.dmY ?? g.mdY));
    const said = g.weekday ?? g.today ?? g.tomorrow ?? g.after;
    // «غدًا» is said of what is done on it, and «غد» may belong to the word before it: «اجتماع غد».
    const form = g.weekday ? 'weekday' : g.today ? 'today' : g.tomorrow && !m[0].endsWith('ا') ? 'tomorrow' : (g.dm ?? g.md) ? 'date' : null;
    const range = (g.dmD && RANGE_BEFORE.test(ahead + (m[0].startsWith('و') ? 'و' : ''))) || (g.mdD && RANGE_AFTER.test(behind));
    const day: Found = {
      date,
      settled:
        !range &&
        !UNSETTLED_BEFORE.test(ahead) &&
        !UNSETTLED_AFTER.test(behind) &&
        !leadsUp(AFTER_AN_EVENT) &&
        !isRefused(before, after) &&
        !TAKEN_BACK.test(rest) &&
        !PUT_OFF.test(rest) &&
        !SAYS_WHICH.test(next) &&
        !SAYS_NO.test(next) &&
        !later.some((x, i) => (x.elsewhen || x.days.some((d) => d !== date)) && ((i === 0 && SAYS_WHEN.test(x.words)) || saysAgain(x.words, before + after))) &&
        !(isBesideIt(next) && !deadline && !promisesHere(before)) &&
        !wasOnlyMeant(OPENING.test(before) ? after : before) &&
        !endsInAClause(before) &&
        !isAnothers(before, after, deadline) &&
        (!(yearless || said !== undefined) || !(isOver(before, after, deadline) || namesAThing(source.slice(of.from, m.index), after, form, rawBefore(m.index)))),
      moved:
        (yearless && (otherYear || years.some((y) => y !== date?.slice(0, 4)))) ||
        (said !== undefined && (DATE_AFTER.test(g.weekday ? behind : around.slice(to)) || ORDINAL_AFTER.test(behind) || leadsUp(DATE_BEFORE) || leadsUp(ORDINAL_BEFORE))) ||
        (g.weekday !== undefined && (other || g.the !== undefined || ONE_OF_SEVERAL.test(ahead) || TIED_AFTER.test(behind) || NUMBER_AFTER.test(behind))),
      before: /^(?:before|[وف]?قبل)$/u.test(leading),
      weekday: g.weekday ? WEEKDAYS[g.weekday]! : g.short ? SHORT.indexOf(g.short.slice(0, 3)) : null,
      sentence,
      promised: deadline || promisesHere(source.slice(of.from, of.to)) || (OPENING.test(before) && !/\p{L}/u.test(after.replace(OF_THE_DAY, ''))),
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
    const aside = !f.promised && sentences.some((x, i) => i !== f.sentence && promisesOwn(source.slice(x.from, x.to)) && !found.some((d) => d.sentence === i));
    return { on: f.settled && !f.moved && !another ? dayMeant(f, saidOn, calendar) : null, words: text.slice(start, end), start, end, aside };
  });
}

/** A date read from words, with the words it came from. */
export interface SaidDate {
  on: string;
  words: string;
}

/**
 * The one date some words name, or null: when they name none, name two, name a day this list does not read, or name
 * that of something else than what they promise.
 * The same day named twice is one date.
 */
export function dateSaid(text: string, saidOn: string, calendar: WorkCalendar, editedOn: string | null = null): SaidDate | null {
  const days = daysNamed(text, saidOn, calendar, editedOn);
  const first = days[0];
  if (!first?.on || first.aside || days.some((d) => d.on !== first.on)) return null;
  return { on: first.on, words: first.words };
}

/** Where some words stand in a text, as it is folded, in their order. */
function placesOf(folded: Folded, words: string): { start: number; end: number }[] {
  const looked = foldText(words).text;
  const places: { start: number; end: number }[] = [];
  if (looked !== '') for (let at = folded.text.indexOf(looked); at >= 0; at = folded.text.indexOf(looked, at + 1)) places.push(sourceSpan(folded, at, at + looked.length));
  return places;
}

/** The words that offer a day in place of another, or beside it: "Thursday or Sunday", "Thursday. Edit: Sunday", «الخميس، أو ربما الأحد». */
const OFFERS = new Set('or and no nope maybe perhaps possibly even better rather edit edited update updated now و او لا ربما ممكن لعله حتي تعديل تحديث الان'.split(' '));

/** Whether nothing but such words stands between two days. A sentence that ends there with none of them says something else of the next. */
function isOffered(between: string): boolean {
  const words = between.match(/[\p{L}\d]+/gu) ?? [];
  return words.every((w) => OFFERS.has(w)) && (words.length > 0 || !/[.!?؟]/.test(between));
}

/** The one day named at the first of some places where any is, or null when that one is not read, or another is offered in its place. */
function dateAt(text: string, places: readonly { start: number; end: number }[], days: readonly DayNamed[]): SaidDate | null {
  for (const span of places) {
    const from = days.findIndex((d) => d.start < span.end && d.end > span.start);
    if (from < 0) continue;
    const inside = days.filter((d) => d.start < span.end && d.end > span.start);
    const around = days.slice(Math.max(0, from - 1), from + inside.length + 1);
    const first = inside[0]!;
    const another = around.some((d, i) => i > 0 && d.on !== around[i - 1]!.on && isOffered(foldText(text.slice(around[i - 1]!.end, d.start)).text));
    return first.on && !another && inside.every((d) => d.on === first.on) ? { on: first.on, words: first.words } : null;
  }
  return null;
}

/** Words quoted from a message, with the message as it stands. */
export interface QuotedWords {
  text: string;
  quote: string;
  on: string;
  editedOn: string | null;
}

/** The words of a day without what leads to them: "by Thursday" and "on Thursday" name the same one. */
const bareDay = (words: string) => foldText(words).text.replace(/^(?:(?:by|on|before|or|the|في|او|يوم|قبل|بحلول) )+/u, '');

/** Something else that was said, by who made a promise or in answer to it. */
export type SaidElsewhere = Omit<QuotedWords, 'quote'>;

/** What moves a day, beside another day. */
const MOVES = [TAKEN_BACK, PUT_OFF, ANOTHER_WEEK, ANOTHER_TIME, LATER_ON];

/** Whether some words say that a day given before them is not the one: they name another, put it off, or say it comes later. */
function movesDay(day: string, said: SaidElsewhere, calendar: WorkCalendar): boolean {
  if (daysNamed(said.text, said.on, calendar, said.editedOn).some((d) => d.on !== day)) return true;
  const { text } = foldText(said.text);
  return MOVES.some((moves) => moves.test(text));
}

/** The words of a sentence that say what it is about, once its days and all that moves one are taken out. */
function besideItsDay(said: SaidElsewhere, calendar: WorkCalendar): string[] {
  const { text } = foldText(said.text);
  const rest = text.split('');
  for (const moves of MOVES.map((m) => new RegExp(m.source, 'gu')))
    // From each place on, since what a list says in one way may begin inside another: «أحتاج يومين» and «يومين إضافيين».
    for (let m = moves.exec(text); m; m = moves.exec(text)) {
      rest.fill(' ', m.index, m.index + m[0].length);
      moves.lastIndex = m.index + 1;
    }
  const days = daysNamed(said.text, said.on, calendar).flatMap((d) => [foldText(d.words).text, bareDay(d.words)]);
  return [...tellingWords(days.reduce((left, day) => left.replace(day, ' '), rest.join('')).replace(OF_THE_DAY, ' '))];
}

/**
 * What another sentence of the same person does to the day of a promise. Null: nothing, since it moves no day, or is
 * about something else ("I will call the hosting company on Sunday"). Else how many words of substance it shares with
 * the promise; 0 where it has none of its own, and can only be about what was said just before: "Sorry, make that Sunday."
 */
export function bearsOn(promise: string, day: string, said: SaidElsewhere, calendar: WorkCalendar): number | null {
  if (!movesDay(day, said, calendar)) return null;
  const own = besideItsDay(said, calendar);
  const promised = tellingWords(promise);
  const shared = own.filter((w) => promised.has(w)).length;
  return own.length === 0 || shared > 0 ? shared : null;
}

/** Whether some words hold a promise of whoever says them. */
export const holdsPromise = (text: string): boolean => promisesOwn(foldText(text).text);

/**
 * The day something quoted is to be done by, from the words of the quotes that name it, in the order they were said:
 * "Thursday" picked out of "next Thursday" is not read. Null when no quote holds the words, or they do not name one day
 * this list reads. Said in two, the last is counted from; it is read where it stands in its quote, whatever else the
 * message says, and in the light of the whole message, since what stands after the quote may move the day. What the other
 * quotes say counts too: a day asked for is not the one promised when the answer moves it, or its next sentence does
 * (`bearsOn`), and one that is only repeated is not read where the first says which it is. A day before the one it was
 * said on is none to be done by.
 */
export function dueSaid(quotes: readonly QuotedWords[], words: string, calendar: WorkCalendar): SaidDate | null {
  for (let i = quotes.length - 1; i >= 0; i--) {
    const q = quotes[i]!;
    const folded = foldText(q.text);
    const within = placesOf(folded, q.quote)[0];
    const places = within ? placesOf(folded, words).filter((p) => p.start >= within.start && p.start < within.end) : [];
    if (places.length === 0) continue;
    const date = dateAt(q.text, places, daysNamed(q.text, q.on, calendar, q.editedOn));
    if (!date || date.on < q.on) return null;
    const isMoved = (x: QuotedWords): boolean => {
      const at = placesOf(foldText(x.text), x.quote)[0];
      const own = at ? sentencesAround(x.text, at) : { start: 0, end: x.text.length };
      const answer = x.text.slice(own.start, own.end);
      const others = [x.text.slice(0, own.start), x.text.slice(own.end)].flatMap(sentencesIn);
      return movesDay(date.on, { ...x, text: answer }, calendar) || others.some((text) => bearsOn(`${q.quote}\n${answer}`, date.on, { ...x, text }, calendar) !== null);
    };
    if (quotes.slice(i + 1).some((x) => x.text !== q.text && isMoved(x))) return null;
    const same = bareDay(date.words);
    return quotes.slice(0, i).some((asked) => daysNamed(asked.text, asked.on, calendar, asked.editedOn).some((d) => d.on === null && bareDay(d.words) === same)) ? null : date;
  }
  return null;
}
