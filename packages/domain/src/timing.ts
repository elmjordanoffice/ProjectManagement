/**
 * The closed grammar that reads a contract's due rules, recurrences and notice periods, in English
 * and Arabic (docs/living-plans.md 4.3). Code reads them; the model never does. What the grammar
 * does not know is reported as unread and its field stays empty for the manager, because a rule
 * read wrongly would be quietly wrong on every date it produces.
 */
import { WORD_CHAR, WORD_END, WORD_START, alternatives, foldText, sourceSpan, type Folded } from './textFold';

export const DUE_UNITS = ['calendar_days', 'working_days', 'weeks', 'months', 'hours'] as const;
export type DueUnit = (typeof DUE_UNITS)[number];

export const DUE_MODES = ['once', 'repeats', 'on_event', 'ongoing'] as const;
export type DueMode = (typeof DUE_MODES)[number];

export const DUE_EVENTS = ['delivery', 'request', 'other'] as const;
export type DueEvent = (typeof DUE_EVENTS)[number];

export const DUE_DIRECTIONS = ['before', 'after'] as const;
export type DueDirection = (typeof DUE_DIRECTIONS)[number];

export interface Offset {
  n: number;
  unit: DueUnit;
  direction: DueDirection;
}

export interface Rhythm {
  n: number;
  unit: 'weeks' | 'months';
}

export interface TimingProposal {
  mode?: DueMode;
  offset?: Offset;
  every?: Rhythm;
  event?: DueEvent;
  /** The words naming what the date counts from, as written ("the Start Date", "testing starts"). */
  anchorPhrase?: string;
}

/** The largest offset and the largest step a rule can hold, as the database allows them. */
export const MAX_OFFSET = 3650;
export const MAX_EVERY = 52;

export interface TimingReading {
  proposal: TimingProposal;
  /** The parts of the text the proposal was read from, as written. */
  basis: string[];
  /** The parts of the text Almodeer could not read, as written. */
  unread: string[];
  /** Set when a number is written in words and digits that disagree, such as "ten (11)": nothing is proposed. */
  conflict: 'word_digit_mismatch' | null;
}

// ---------------------------------------------------------------------------------------------
// Numbers, digits (Western or Arabic-Indic, already folded to Western) or words below one hundred,
// and the units they count. Ninety-one to ninety-nine are read like twenty-one to eighty-nine:
// leaving "ninety-one" unread while "91" is read would only send the manager to type it again.
// ---------------------------------------------------------------------------------------------

const EN_UNITS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const EN_TEENS: Record<string, number> = {
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const EN_TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

// Arabic words are written here as folded: alef without hamza, taa marbuta as haa, alef maqsura as yaa.
const AR_UNITS: Record<string, number> = {
  واحد: 1, واحده: 1, اثنان: 2, اثنين: 2, اثنتان: 2, اثنتين: 2, ثلاثه: 3, ثلاث: 3, اربعه: 4, اربع: 4, خمسه: 5, خمس: 5,
  سته: 6, ست: 6, سبعه: 7, سبع: 7, ثمانيه: 8, ثماني: 8, ثمان: 8, تسعه: 9, تسع: 9,
};
/** The first word of eleven to nineteen («احد عشر», «اثنتا عشره», «خمسه عشر»). */
const AR_TEEN_UNITS: Record<string, number> = { ...AR_UNITS, احد: 1, احدي: 1, اثنا: 2, اثني: 2, اثنتا: 2, اثنتي: 2 };
const AR_TEN: Record<string, number> = { عشره: 10, عشر: 10 };
const AR_TENS: Record<string, number> = {
  عشرون: 20, عشرين: 20, ثلاثون: 30, ثلاثين: 30, اربعون: 40, اربعين: 40, خمسون: 50, خمسين: 50,
  ستون: 60, ستين: 60, سبعون: 70, سبعين: 70, ثمانون: 80, ثمانين: 80, تسعون: 90, تسعين: 90,
};
/** The first word of a compound such as «خمسه واربعين» (five and forty). */
const AR_COMPOUND_UNITS: Record<string, number> = { ...AR_UNITS, احد: 1, احدي: 1 };

const words = (record: Record<string, number>) => alternatives(Object.keys(record));

const EN_WORDS = `(?:(?:${words(EN_TENS)})(?:[- ](?:${words(EN_UNITS)})${WORD_END})?${WORD_END}|(?:${words(EN_TEENS)})${WORD_END}|(?:${words(EN_UNITS)})${WORD_END})`;
const AR_WORDS =
  `(?:(?:${words(AR_COMPOUND_UNITS)}) ?و ?(?:${words(AR_TENS)})${WORD_END}` +
  `|(?:${words(AR_TEEN_UNITS)}) (?:${words(AR_TEN)})${WORD_END}` +
  `|(?:${words(AR_TENS)})${WORD_END}` +
  `|(?:${words(AR_TEN)})${WORD_END}` +
  `|(?:${words(AR_UNITS)})${WORD_END})`;

/** Unit words in the order they must be tried: "working days" before "days". */
const UNIT_WORDS: readonly { unit: DueUnit; en: string; ar: string }[] = [
  { unit: 'working_days', en: '(?:working|business) days?', ar: '(?:ايام|يوما|يوم|يومي|يومين|يومان) (?:عمل|العمل)' },
  { unit: 'calendar_days', en: '(?:calendar )?days?', ar: '(?:ايام|يوما|يوم)(?: (?:تقويميه|تقويمي|تقويميا))?' },
  { unit: 'weeks', en: 'weeks?', ar: 'اسابيع|اسبوعا|اسبوع' },
  { unit: 'months', en: 'months?', ar: 'اشهر|شهور|شهرا|شهر' },
  { unit: 'hours', en: 'hours?', ar: 'ساعات|ساعه' },
];
/** Arabic duals carry their own count of two; «يومي عمل» is the construct form of «يومان». */
const AR_DUALS: readonly { unit: DueUnit; ar: string }[] = [
  { unit: 'working_days', ar: '(?:يومين|يومان|يومي) (?:عمل|العمل)' },
  { unit: 'calendar_days', ar: 'يومين|يومان' },
  { unit: 'weeks', ar: 'اسبوعين|اسبوعان' },
  { unit: 'months', ar: 'شهرين|شهران' },
  { unit: 'hours', ar: 'ساعتين|ساعتان' },
];
/** «يوم واحد», «يوم عمل واحد»: one of a unit, the number after it. */
const AR_SINGLES: readonly { unit: DueUnit; ar: string }[] = [
  { unit: 'working_days', ar: 'يوم (?:عمل|العمل) (?:واحد|واحده)' },
  { unit: 'calendar_days', ar: 'يوم (?:واحد|واحده)' },
  { unit: 'weeks', ar: 'اسبوع (?:واحد|واحده)' },
  { unit: 'months', ar: 'شهر (?:واحد|واحده)' },
  { unit: 'hours', ar: 'ساعه (?:واحد|واحده)' },
];

const EN_UNIT = UNIT_WORDS.map((u) => `(?:${u.en})`).join('|');
const AR_UNIT = UNIT_WORDS.map((u) => `(?:${u.ar})`).join('|');

const NUMBER_WORDS = alternatives([
  ...new Set([EN_UNITS, EN_TEENS, EN_TENS, AR_TEEN_UNITS, AR_TEN, AR_TENS].flatMap((record) => Object.keys(record))),
]);
/** What joins two numbers into a decimal, a thousands group or a range: "1.5", "1,000", "2-3", "2 to 3", «2 إلى 3». */
const NUMBER_JOIN = `(?:[.,']| ?[-/] ?| (?:to|or|and|through|او|الي|حتي|و) | و)`;
const DUAL_WORDS = AR_DUALS.map((u) => `(?:${u.ar})`).join('|');
/** A number or a count already written: "2", "two", "two days", «يومين». */
const WRITTEN_COUNT = `(?:\\d|(?<![${WORD_CHAR}])(?:${NUMBER_WORDS}|${DUAL_WORDS}))\\)?(?: (?:${EN_UNIT}|${AR_UNIT}))?`;
/**
 * A number that continues another is not a count: the "5" of "1.5" or "2-5", the "000" of
 * "1,000", the "three" of "two to three days" or «من يومين إلى ثلاثة أيام». Reading it alone would
 * propose a value the clause does not give, so the text is left unread instead.
 */
const NOT_CONTINUING = `(?<!${WRITTEN_COUNT}${NUMBER_JOIN})`;
/**
 * Nor is a count that runs on into another number ("one day to three days", «يومين أو ثلاثة») or
 * into a fraction ("two days and a half", «يومين ونصف»).
 */
const NOT_RANGE =
  `(?!${NUMBER_JOIN}(?:\\d|(?:${NUMBER_WORDS}|${DUAL_WORDS})${WORD_END}))` +
  `(?! (?:and (?:a|one) (?:half|quarter|third)${WORD_END}|و ?(?:نصف|ربع|ثلث)))`;
/** Digits that do not run on into a decimal or a thousands group ("1.5", "1,000"). */
const DIGITS = `\\d{1,4}(?!\\d|[.,']\\d)`;
const NUMBER_CORE = `${NOT_CONTINUING}(?:${DIGITS}|${EN_WORDS}|${AR_WORDS})`;
/** A number, optionally repeated in brackets the other way: "ten (10)", "10 (ten)", «عشره (10)». */
const NUMBER = `${NUMBER_CORE}(?: ?\\( ?${NUMBER_CORE} ?\\))?`;

function valueOfCore(text: string): number | null {
  const t = text.trim();
  if (/^\d+$/.test(t)) return Number(t);
  const en = t.split(/[- ]/);
  if (en.length === 1 && t in EN_UNITS) return EN_UNITS[t]!;
  if (en.length === 1 && t in EN_TEENS) return EN_TEENS[t]!;
  if (en.length === 1 && t in EN_TENS) return EN_TENS[t]!;
  if (en.length === 2 && en[0]! in EN_TENS && en[1]! in EN_UNITS) return EN_TENS[en[0]!]! + EN_UNITS[en[1]!]!;
  const compound = /^(\S+) ?و ?(\S+)$/.exec(t);
  if (compound && compound[1]! in AR_COMPOUND_UNITS && compound[2]! in AR_TENS) return AR_COMPOUND_UNITS[compound[1]!]! + AR_TENS[compound[2]!]!;
  const teen = /^(\S+) (\S+)$/.exec(t);
  if (teen && teen[1]! in AR_TEEN_UNITS && teen[2]! in AR_TEN) return AR_TEEN_UNITS[teen[1]!]! + 10;
  if (t in AR_UNITS) return AR_UNITS[t]!;
  if (t in AR_TEN) return AR_TEN[t]!;
  if (t in AR_TENS) return AR_TENS[t]!;
  return null;
}

type NumberValue = { value: number; conflict: false } | { value: null; conflict: true };

/** The value of folded number text: a number alone, or a number repeated in brackets. */
function valueOfNumber(text: string): NumberValue | null {
  const bracket = /^(.*?) ?\( ?(.*?) ?\)$/.exec(text.trim());
  if (!bracket) {
    const value = valueOfCore(text);
    return value === null ? null : { value, conflict: false };
  }
  const a = valueOfCore(bracket[1]!);
  const b = valueOfCore(bracket[2]!);
  if (a === null || b === null) return null;
  return a === b ? { value: a, conflict: false } : { value: null, conflict: true };
}

const WHOLE_NUMBER = new RegExp(`^${NUMBER}$`, 'u');

/**
 * Reads text that is a number and nothing else, in digits or in words below one hundred. When
 * words and digits disagree ("ten (11)") the value is withheld: neither can be trusted over the
 * other.
 */
export function readNumber(text: string): NumberValue | null {
  const folded = foldText(text).text.trim();
  return WHOLE_NUMBER.test(folded) ? valueOfNumber(folded) : null;
}

// ---------------------------------------------------------------------------------------------
// A count with its unit
// ---------------------------------------------------------------------------------------------

const EN_COUNT = `${NUMBER} (?:${EN_UNIT})${WORD_END}${NOT_RANGE}`;
const AR_COUNT =
  `(?:(?:${AR_SINGLES.map((u) => `(?:${u.ar})`).join('|')})${WORD_END}` +
  `|${NUMBER} (?:${AR_UNIT})${WORD_END}` +
  `|(?:${DUAL_WORDS})${WORD_END})${NOT_RANGE}`;

interface Count {
  n: number | null;
  unit: DueUnit;
  conflict: boolean;
}

/** Splits folded "number unit" text into its parts. */
function readCount(text: string): Count | null {
  const t = text.trim();
  for (const u of AR_SINGLES) if (new RegExp(`^(?:${u.ar})$`, 'u').test(t)) return { n: 1, unit: u.unit, conflict: false };
  for (const u of AR_DUALS) if (new RegExp(`^(?:${u.ar})$`, 'u').test(t)) return { n: 2, unit: u.unit, conflict: false };
  for (const u of UNIT_WORDS) {
    const m = new RegExp(`^(.+?) (?:${u.en}|${u.ar})$`, 'u').exec(t);
    if (!m) continue;
    const value = valueOfNumber(m[1]!);
    if (!value) continue;
    return value.conflict ? { n: null, unit: u.unit, conflict: true } : { n: value.value, unit: u.unit, conflict: false };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Phrases
// ---------------------------------------------------------------------------------------------

/** Words that start another count or rule. */
const RULE_WORDS =
  `(?:\\d|(?:${NUMBER_WORDS}|every|each|once|weekly|monthly|fortnightly|within|no later than|not later than|at least|not less than` +
  `|before|after|prior to|following|thereafter|during|throughout|for` +
  `|كل|مره|اسبوعيا|شهريا|خلال|في غضون|قبل|بعد|طوال|طيله|لمده|مده)${WORD_END})`;
/**
 * Where the words naming what a date counts from end: before "unless" and the like, and before
 * "and", "or", «و» or «أو» that start another count or rule ("the Start Date and monthly
 * thereafter", "the Start Date or 10 days of signature"), which is then left unread.
 */
const PHRASE_STOP = `(?! (?:unless|except|provided|ما لم|الا|شريطه|بشرط)${WORD_END})(?! (?:(?:and|or|then|او|ثم|و) |و)${RULE_WORDS})`;
const PHRASE_CHAR = `${PHRASE_STOP}[^.;,()]`;
/** What a date counts from: everything up to the end of the clause, or up to a stop. */
const ANCHOR = `(?<x>(?:${PHRASE_CHAR})+)`;
const ANCHOR_LAZY = `(?<x>[^.;,()]+?)`;

/**
 * A delivery written bare: "receipt", "its delivery", "the date of receipt", "receipt of each
 * deliverable", «الاستلام», «استلامها», «تسليم المخرج». Only these count from a delivery.
 */
const EN_DELIVERY = `(?:(?:the|its|their) )?(?:date of )?(?:receipt|delivery|being delivered|being received)(?: of (?:the|each|a|every) deliverables?)?`;
const AR_DELIVERY = `(?:تاريخ )?(?:الاستلام|التسليم|(?:استلام|تسليم)(?:ه|ها|هم|هما)|(?:استلام|تسليم) (?:كل )?(?:ال)?(?:مخرج|مخرجات))`;
const BARE_DELIVERY = new RegExp(`^(?:${EN_DELIVERY}|${AR_DELIVERY})$`, 'u');
/**
 * The receipt or delivery of something else: "receipt of a change request", "delivery of the
 * invoice", «استلام الفاتورة». Which event that is cannot be told from the words, so it is not guessed.
 */
const OTHER_RECEIPT = new RegExp(
  `^(?:(?:the|its|their|a|an) )?(?:date of )?(?:receipt|delivery|deliveries|receiving|delivering|being delivered|being received)${WORD_END}` +
    `|^(?:تاريخ )?(?:ال)?(?:استلام|تسليم)`,
  'u',
);
/** A rhythm inside what a date counts from ("the end of each month"): not one date to count from. */
const RHYTHM_IN_ANCHOR = new RegExp(`(?:^|[^${WORD_CHAR}])(?:every|each|weekly|monthly|fortnightly|كل|اسبوعيا|شهريا)${WORD_END}`, 'u');

/** What an anchor phrase counts from: a delivery, nothing the grammar can tell (left unread), or a date to match by title. */
function anchorKind(folded: string): 'delivery' | 'unread' | 'title' {
  const t = folded.trim();
  if (BARE_DELIVERY.test(t)) return 'delivery';
  return OTHER_RECEIPT.test(t) || RHYTHM_IN_ANCHOR.test(t) ? 'unread' : 'title';
}

const EN_YEARS = `${NUMBER} years?${WORD_END}`;
const AR_YEARS = `(?:${NUMBER} (?:سنوات|سنين|سنه|اعوام|عاما|عام)|سنتين|عامين)${WORD_END}`;

/**
 * A rhythm word whose meaning a word before it changes: "bi-weekly", "semi-monthly", "twice
 * monthly", "three times every week", «مرتين شهريًا», «نصف شهريًا». Reading the bare word would give
 * another rhythm than the contract's.
 */
const EN_NOT_MULTIPLIED = `(?<![${WORD_CHAR}][-/])(?<!(?:twice|thrice|times|bi|semi|half) )`;
const AR_NOT_MULTIPLIED = `(?<![${WORD_CHAR}][-/])(?<!(?:مرتين|مرتان|مرات|نصف) )`;

type Kind = 'within' | 'before' | 'after' | 'rhythm' | 'ongoing' | 'on_receipt';

interface Pattern {
  kind: Kind;
  re: RegExp;
}

const pattern = (kind: Kind, source: string): Pattern => ({ kind, re: new RegExp(`${WORD_START}(?:${source})`, 'gdu') });

const EN_PATTERNS: readonly Pattern[] = [
  pattern('within', `(?:within|no later than|not later than|not more than) (?<count>${EN_COUNT})(?: (?<conn>of|from|after|following|before|prior to) ${ANCHOR})?`),
  pattern('before', `(?:(?:at least|not less than|no less than|no later than|not later than) )?(?<count>${EN_COUNT}) (?:before|prior to) ${ANCHOR}`),
  pattern('after', `(?:(?:at least|not less than|no less than) )?(?<count>${EN_COUNT}) (?:after|following|from) ${ANCHOR}`),
  pattern(
    'rhythm',
    `${EN_NOT_MULTIPLIED}(?:every (?:(?<other>other week|fortnight)|(?<single>week|month)|(?<n>${NUMBER}) (?<unit>weeks|months))` +
      `|once (?:a|every|each|per) (?:(?<other2>fortnight)|(?<single2>week|month))` +
      `|each (?<single3>week|month)` +
      `|(?<adverb>fortnightly|weekly|monthly))${WORD_END}`,
  ),
  pattern(
    'ongoing',
    `(?:during|throughout) (?:(?:the|this|its) )?(?:agreement|contract|term)(?: of (?:(?:the|this) )?(?:agreement|contract))?` +
      `(?:,? and (?:for )?${EN_YEARS} (?:after|thereafter)(?: (?:it|that|its (?:end|expiry|termination)|(?:the )?(?:end|expiry|termination) of (?:(?:the|this) )?(?:agreement|contract)))?)?${WORD_END}` +
      `|for ${EN_YEARS} (?:after|following) (?:the )?(?:end|expiry|termination)(?: of (?:(?:the|this|its) )?(?:agreement|contract|term))?${WORD_END}` +
      `|at all times${WORD_END}`,
  ),
  pattern('on_receipt', `(?:on|upon) (?:the )?(?:receipt|delivery)(?: of (?:the|each|a|every) deliverables?)?${WORD_END}(?! of )`),
];

const AR_PATTERNS: readonly Pattern[] = [
  pattern('within', `(?:خلال|في غضون|في مده لا تتجاوز|في موعد لا يتجاوز|في مده اقصاها) (?<count>${AR_COUNT})(?: (?<conn>من|بعد|منذ|قبل) ${ANCHOR})?`),
  pattern('before', `قبل ${ANCHOR_LAZY} ب ?(?<count>${AR_COUNT})(?: علي الاقل)?`),
  pattern('before', `(?:(?:علي الاقل|بما لا يقل عن) )?(?<count>${AR_COUNT})(?: علي الاقل)? قبل ${ANCHOR}`),
  pattern('before', `قبل (?<count>${AR_COUNT})(?: علي الاقل)? من ${ANCHOR}`),
  pattern('after', `بعد (?<count>${AR_COUNT}) (?:من|علي) ${ANCHOR}`),
  pattern('after', `(?<count>${AR_COUNT}) (?:من|بعد) ${ANCHOR}`),
  pattern(
    'rhythm',
    `${AR_NOT_MULTIPLIED}(?:و ?)?(?:(?:مره )?كل (?:(?<dualWeek>اسبوعين|اسبوعان)|(?<dualMonth>شهرين|شهران)|(?<single>اسبوع|شهر)|(?<n>${NUMBER}) (?<unit>اسابيع|اسبوعا|اشهر|شهور|شهرا))` +
      `|مره (?:واحده )?(?:في|كل) (?:ال)?(?<single2>اسبوع|شهر)` +
      `|(?<adverb>اسبوعيا|شهريا))${WORD_END}`,
  ),
  pattern(
    'ongoing',
    `(?:طوال|طيله|خلال) (?:مده )?(?:سريان )?(?:هذه )?(?:الاتفاقيه|العقد|الاتفاق)` +
      `(?: (?:و ?)?(?:ل ?)?(?:مده )?${AR_YEARS} (?:بعدها|بعده|بعد (?:انتهائها|انتهائه|انتهاء(?: (?:الاتفاقيه|العقد))?)))?${WORD_END}` +
      `|(?:و ?)?(?:ل ?)?مده ${AR_YEARS} بعد (?:انتهائها|انتهائه|انتهاء (?:الاتفاقيه|العقد))${WORD_END}`,
  ),
  pattern('on_receipt', `(?:عند|فور|حال) ${AR_DELIVERY}${WORD_END}`),
];

const RHYTHM_PATTERNS = [...EN_PATTERNS, ...AR_PATTERNS].filter((p) => p.kind === 'rhythm');

const WEEK_WORDS = new Set(['week', 'weekly', 'weeks', 'اسبوع', 'اسبوعيا', 'اسابيع', 'اسبوعا']);

const inRange = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;

/** The rhythm the words give; a step the database cannot hold ("every 0 weeks", "every 99 weeks") is not read. */
function rhythmOf(groups: Record<string, string | undefined>): Rhythm | 'conflict' | null {
  if (groups.other || groups.other2 || groups.dualWeek) return { n: 2, unit: 'weeks' };
  if (groups.dualMonth) return { n: 2, unit: 'months' };
  if (groups.adverb === 'fortnightly') return { n: 2, unit: 'weeks' };
  const single = groups.single ?? groups.single2 ?? groups.single3 ?? groups.adverb;
  if (single) return { n: 1, unit: WEEK_WORDS.has(single) ? 'weeks' : 'months' };
  if (groups.n && groups.unit) {
    const value = valueOfNumber(groups.n);
    if (!value) return null;
    if (value.conflict) return 'conflict';
    if (!inRange(value.value, 1, MAX_EVERY)) return null;
    return { n: value.value, unit: WEEK_WORDS.has(groups.unit) ? 'weeks' : 'months' };
  }
  return null;
}

interface Found {
  start: number;
  end: number;
  proposal: TimingProposal;
  conflict: boolean;
}

/** A number written in words and digits anywhere in a phrase: "five (5)". */
const ANY_NUMBER = new RegExp(`${WORD_START}${NUMBER}`, 'gu');

/**
 * What may follow a count that names nothing to count from: the end of the clause, a stop such as
 * "unless", or another count or rule. Anything else ("within 5 days (excluding weekends) of the
 * Start Date") could change the count's meaning, so the count is not read.
 */
const CLOSES_CLAUSE = new RegExp(
  `^,? ?(?:$|[.;:)]|(?:unless|except|provided|ما لم|الا|شريطه|بشرط)${WORD_END}|(?:(?:and|or|then|او|ثم|و) |و)${RULE_WORDS})`,
  'u',
);

function readMatch(kind: Kind, m: RegExpExecArray, folded: Folded, source: string): Found | null {
  const start = m.index;
  const end = m.index + m[0].length;
  const groups = m.groups ?? {};
  const base = { start, end, conflict: false };
  switch (kind) {
    case 'rhythm': {
      const every = rhythmOf(groups);
      if (every === 'conflict') return { ...base, proposal: {}, conflict: true };
      return every ? { ...base, proposal: { mode: 'repeats', every } } : null;
    }
    case 'ongoing': {
      // "for ten (11) years after": the years are not stored, but words and digits that disagree are still reported.
      const numbers = [...m[0].matchAll(ANY_NUMBER)].map((n) => valueOfNumber(n[0]));
      if (numbers.some((n) => n?.conflict)) return { ...base, proposal: {}, conflict: true };
      return { ...base, proposal: { mode: 'ongoing' } };
    }
    case 'on_receipt':
      return { ...base, proposal: { mode: 'on_event', event: 'delivery' } };
    case 'within':
    case 'before':
    case 'after': {
      const count = readCount(groups.count ?? '');
      if (!count) return null;
      if (count.conflict || count.n === null) return { ...base, proposal: {}, conflict: true };
      // An offset the database cannot hold is left unread rather than proposed.
      if (!inRange(count.n, 0, MAX_OFFSET)) return null;
      const conn = groups.conn;
      const direction: DueDirection = kind === 'before' || conn === 'before' || conn === 'prior to' || conn === 'قبل' ? 'before' : 'after';
      const offset: Offset = { n: count.n, unit: count.unit, direction };
      const x = m.indices?.groups?.x;
      if (!x) {
        if (!CLOSES_CLAUSE.test(folded.text.slice(end))) return null;
        return { ...base, proposal: count.unit === 'hours' ? { mode: 'on_event', event: 'other', offset } : { offset } };
      }
      const anchor = anchorKind(folded.text.slice(x[0], x[1]));
      if (anchor === 'unread') {
        // «قبل استلام الفاتورة بعشرة أيام» names it before the count: the words read would not be one piece, so none are.
        if (x[0] < m.indices!.groups!.count![0]) return null;
        // The count is read; what it counts from is left, as written, for the manager. Hours still count from an event.
        return { ...base, end: x[0] - 1, proposal: count.unit === 'hours' ? { mode: 'on_event', offset } : { offset } };
      }
      if (anchor === 'delivery') return { ...base, proposal: { mode: 'on_event', event: 'delivery', offset } };
      if (count.unit === 'hours') return { ...base, proposal: { mode: 'on_event', event: 'other', offset } };
      const span = sourceSpan(folded, x[0], x[1]);
      return { ...base, proposal: { mode: 'once', offset, anchorPhrase: source.slice(span.start, span.end).trim() } };
    }
  }
}

const TRIM = /^[\s.,;:،؛()"'«»\-–—]+|[\s.,;:،؛()"'«»\-–—]+$/gu;
const FILLER = new Set(['and', 'or', 'the', 'a', 'an', 'then', 'و', 'او', 'ثم']);

function meaningful(text: string): string | null {
  const trimmed = text.replace(TRIM, '');
  if (!trimmed) return null;
  const tokens = foldText(trimmed).text.split(' ');
  return tokens.every((t) => FILLER.has(t)) ? null : trimmed;
}

/** Every phrase the grammar knows, without overlaps, in the order they are written. */
function scan(text: string, language: 'en' | 'ar'): { folded: Folded; chosen: Found[] } {
  const folded = foldText(text);
  const found: Found[] = [];
  for (const p of language === 'ar' ? AR_PATTERNS : EN_PATTERNS) {
    p.re.lastIndex = 0;
    for (const m of folded.text.matchAll(p.re)) {
      const read = readMatch(p.kind, m, folded, text);
      if (read) found.push(read);
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const chosen: Found[] = [];
  for (const f of found) if (chosen.every((c) => f.start >= c.end || f.end <= c.start)) chosen.push(f);
  chosen.sort((a, b) => a.start - b.start);
  return { folded, chosen };
}

/**
 * Reads a due rule, recurrence or notice period written in the contract's language. The first
 * phrase the grammar knows gives the proposal; everything around it, another phrase included, is
 * returned as unread for the manager to settle, as written.
 */
export function readTiming(text: string, language: 'en' | 'ar'): TimingReading {
  const { folded, chosen } = scan(text, language);
  const whole = meaningful(text);
  if (chosen.some((c) => c.conflict)) return { proposal: {}, basis: [], unread: whole ? [whole] : [], conflict: 'word_digit_mismatch' };
  const first = chosen[0];
  if (!first) return { proposal: {}, basis: [], unread: whole ? [whole] : [], conflict: null };
  const span = sourceSpan(folded, first.start, first.end);
  return {
    proposal: first.proposal,
    basis: [text.slice(span.start, span.end)],
    unread: [text.slice(0, span.start), text.slice(span.end)].map(meaningful).filter((u): u is string => u !== null),
    conflict: null,
  };
}

/**
 * Every count with its unit the grammar reads in the text, in either language ("within thirty
 * (30) days of receipt"), and whether any number's words and digits disagree.
 */
export function offsetsIn(text: string): { offsets: Offset[]; conflict: boolean } {
  const chosen = [...scan(text, 'en').chosen, ...scan(text, 'ar').chosen];
  return {
    offsets: chosen.flatMap((c) => (c.proposal.offset ? [c.proposal.offset] : [])),
    conflict: chosen.some((c) => c.conflict),
  };
}

/**
 * The rhythm of a repeating duty or message, in either language: "every two weeks", «شهريًا».
 * Null when the text gives none, or two that differ ("monthly and weekly"), or one the grammar
 * cannot hold: one rhythm is never picked over another.
 */
export function readRhythm(text: string): Rhythm | null {
  const folded = foldText(text).text;
  const found = RHYTHM_PATTERNS.flatMap((p) => [...folded.matchAll(p.re)].map((m) => rhythmOf(m.groups ?? {})));
  const [first] = found;
  if (!first || first === 'conflict') return null;
  return found.every((r) => r !== null && r !== 'conflict' && r.n === first.n && r.unit === first.unit) ? first : null;
}
