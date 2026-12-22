/**
 * Reads the dates people say in a message (docs/conversation.md section 6.5; decision E156): a closed list
 * of forms, in English and Arabic, with Western or Arabic-Indic digits and the Gregorian months by both of
 * their Arabic sets of names («مارس»، «آذار»). A date is counted from the day the words were said, and is
 * always shown with the words it came from.
 *
 * Whatever is outside the list gives no date, and the sheet asks. A day named in a way this list does not
 * settle ("next Thursday", "after Thursday", the weekday it was said on) is found and marked as not read, so
 * that it is never taken for the plain form inside it, and so that a message naming it beside another day is
 * known to name two. A weekday is not read either when its sentence names another week or month, wherever in
 * the sentence that stands: which of the two is meant is for a person to say.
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

const WEEKDAY = alternatives(Object.keys(WEEKDAYS));
const MONTH = alternatives(Object.keys(MONTHS));
const DAY = '(?:3[01]|[12]\\d|0?[1-9])';
const YEAR = '(?:19|20)\\d\\d';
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
      `(?:the )?${JOINED}(?<weekday>${WEEKDAY})`,
    ].join('|') +
    ')' +
    WORD_END,
  'gu',
);

/** What may stand before a day and leave it read as it is; "before" and «قبل» take the working day before it, and "on or before" does not. */
const LEAD = new RegExp(`${WORD_START}(?<lead>${JOINED}(?:(?:by|on) or before|(?:في|بحلول) او قبل|by|on|before|قبل|بحلول|في))?(?: ?(?:the|يوم))? ?$`, 'u');
/** What before a day makes it another day than the one named, or a stretch of days. */
const UNSETTLED_BEFORE = new RegExp(
  `${WORD_START}${JOINED}(?:next|last|this|past|previous|coming|following|every|each|after|since|until|till|from|than|between|week(?: on)?|بعد|منذ|حتي|من|كل|هذا|بين|لغايه|الاسبوع \\p{L}+)(?: (?:the|يوم))? ?$`,
  'u',
);
/** What after a day does the same: "Thursday week", «الخميس القادم»، «اليوم التالي»، "Thursday's". */
const UNSETTLED_AFTER = new RegExp(
  `^(?:'s?${WORD_END}| after(?= ?(?:[.,;:!?؟)]|$))|[ (]{1,2}(?:week|next|last|after (?:next|that)|(?:of |in )?(?:the )?(?:next|following|coming|last|previous) (?:week|month|sprint)|the week after|القادمه?|المقبله?|التاليه?|الماضيه?|السابقه?|الجايه?|بعد القادمه?|من الاسبوع|نفسه|ذاته|الاول|الثاني|الثالث|الاخير)${WORD_END})`,
  'u',
);
const COUNT = '(?:an?|one|two|three|four|five|six|seven|eight|nine|ten|\\d{1,2}|(?:a )?few|(?:a )?couple of|several)';
const SPAN = '(?:weeks?|fortnights?|months?|sprints?|quarters?|years?)';
const ARABIC_COUNT = '(?:ثلاثه?|اربعه?|خمسه?|سته?|سبعه?|ثمانيه?|ثمان|تسعه?|عشره?|\\d{1,2}|عده|بضعه?|كم)';
/** Another week or month than the one the words were said in: "next week", "in two weeks", "the week after", «الأسبوع القادم»، «بعد أسبوعين». */
const ANOTHER_WEEK = new RegExp(
  WORD_START +
    '(?:' +
    [
      `(?:next|following|coming|last|previous|past|another) (?:${COUNT} )?${SPAN}`,
      `${SPAN} (?:after|later|from now|hence)`,
      `(?:in|within|after) (?:about |another )?${COUNT} (?:more )?${SPAN}`,
      '[وفبك]?(?:ال|لل)(?:اسبوع|شهر|سبرنت|عام|سنه|اسابيع|اشهر|شهور)(?:ين)? (?:بعد )?(?:القادم|المقبل|التالي|الاتي|الجاي|الماضي|السابق|المنصرم|الفائت)(?:ه|ين)?',
      '[وفبك]?(?:ال|لل)(?:اسبوع|شهر)(?:ين)? (?:الذي يليه|الذي بعده|اللي بعده|بعده)',
      `[وف]?(?:بعد|خلال|في غضون) (?:نحو |حوالي )?(?:اسبوع(?:ين)?|شهر(?:ين)?|${ARABIC_COUNT} (?:اسابيع|اسبوعا?|اشهر|شهور|شهرا?))`,
    ].join('|') +
    ')' +
    WORD_END,
  'u',
);
/** A number of the month beside a weekday, its month left out: "Thursday the 18th", "Thursday 18", «الخميس 18». An hour is not one: "Thursday 10 am". */
const NUMBER_AFTER = new RegExp(
  '^(?:[ ,(-]{1,3}(?:the )?\\d{1,2}(?:st|nd|rd|th)|[ (]{1,2}(?:(?:the|يوم|الموافق) )?\\d{1,2}|[,-] ?\\d{1,2}(?=[.,;:!?؟)]|$))' +
    `(?!\\d|[:/.-]\\d| ?(?:am|pm|a\\.m|p\\.m|o'clock|صباحا|مساء|ظهرا|عصرا|ص|م)${WORD_END}| (?:of |من )?(?:${MONTH})${WORD_END})`,
  'u',
);
const NUMBER_BEFORE = new RegExp(`${WORD_START}\\d{1,2}(?:st|nd|rd|th)[ ,(-]{1,3}(?:on )?$`, 'u');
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
  return nextWeekday(WEEKDAYS[g.weekday!]!, saidOn);
}

/** A day as it was found: the date its words give, before "before" is counted, and whether what stands around it leaves it that day. */
interface Found {
  date: string | null;
  settled: boolean;
  /** Its sentence names another week, which a weekday alone may be a day of. */
  moved: boolean;
  before: boolean;
  weekday: number | null;
  from: number;
  to: number;
}

/** Two ways of naming one day, side by side: "Thursday, 11 March", "today (Monday)". Not read when the two disagree. */
function oneDay(first: Found, second: Found): Found {
  const weekday = first.weekday ?? second.weekday;
  const date = first.weekday === null ? first.date : second.date;
  return {
    date: date !== null && weekdayOf(date) === weekday ? date : null,
    settled: first.settled && second.settled,
    moved: false,
    before: first.before,
    weekday: null,
    from: first.from,
    to: second.to,
  };
}

/** "Before" a day is by the working day before it; when that is already past on the day it was said, nothing is settled. */
function dayMeant(f: Found, saidOn: string, calendar: WorkCalendar): string | null {
  if (f.date === null || !f.before) return f.date;
  const on = calendar.previousWorkday(f.date);
  return on >= saidOn ? on : null;
}

/** The sentence that holds a span of the folded text. */
function sentenceAround(source: string, from: number, to: number): string {
  const start = [...source.slice(0, from).matchAll(/[.!?؟]+(?= )/gu)].at(-1);
  const end = /[.!?؟](?= |$)/u.exec(source.slice(to));
  return source.slice(start ? start.index + start[0].length : 0, end ? to + end.index : undefined);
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
  const found: Found[] = [];
  for (const m of source.matchAll(FORMS)) {
    const g = m.groups as Groups;
    const month = g.dmM ?? g.mdM;
    if (month && !isMonthWord(folded, text, m.index + m[0].indexOf(month), month, g.dmY ?? g.mdY)) continue;
    const to = m.index + m[0].length;
    const ahead = source.slice(0, m.index);
    const behind = source.slice(to);
    const lead = LEAD.exec(ahead)!;
    const leading = lead.groups!.lead ?? '';
    const last = found.at(-1);
    const numbered = NUMBER_BEFORE.exec(ahead);
    const beside = NUMBER_AFTER.test(behind) || (numbered !== null && numbered.index >= (last?.to ?? 0));
    const sentence = ahead.slice(ahead.search(/[^.!?؟;:]*$/u));
    const range = (g.dmD && RANGE_BEFORE.test(ahead + (m[0].startsWith('و') ? 'و' : ''))) || (g.mdD && RANGE_AFTER.test(behind));
    const day: Found = {
      date: read(g, saidOn),
      settled: !range && !UNSETTLED_BEFORE.test(ahead) && !UNSETTLED_AFTER.test(behind) && !(g.weekday && beside) && !(/(?:before|قبل)$/u.test(leading) && NEGATION.test(sentence)),
      moved: ANOTHER_WEEK.test(sentenceAround(source, m.index, to)),
      before: /^(?:before|[وف]?قبل)$/u.test(leading),
      weekday: g.weekday ? WEEKDAYS[g.weekday]! : null,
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
    return { on: f.settled && !(f.weekday !== null && f.moved) ? dayMeant(f, saidOn, calendar) : null, words: text.slice(start, end), start, end };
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
