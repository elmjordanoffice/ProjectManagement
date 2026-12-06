/**
 * Money read from the contract and held in whole minor units (docs/living-plans.md 4.5 and 6.2).
 * Amounts are found next to a currency the contract names, listed with their offsets for the
 * manager to pick: code never picks the fee. Arithmetic is done on integers (BigInt), never in
 * floating point, so a halala is never lost or invented.
 */
import { WORD_END, WORD_START, alternatives, foldText, sourceSpan } from './textFold';

/** Currency codes and names, as folded text, with the ISO 4217 code each stands for. */
const CURRENCY_NAMES: Record<string, string> = {
  sar: 'SAR', aed: 'AED', usd: 'USD', eur: 'EUR', gbp: 'GBP', kwd: 'KWD', qar: 'QAR', bhd: 'BHD', omr: 'OMR', egp: 'EGP', jod: 'JOD',
  'saudi riyal': 'SAR', 'saudi riyals': 'SAR', 'uae dirham': 'AED', 'uae dirhams': 'AED', 'us dollar': 'USD', 'us dollars': 'USD',
  euro: 'EUR', euros: 'EUR',
  'ريال سعودي': 'SAR', 'ريالات سعوديه': 'SAR', 'ريالا سعوديا': 'SAR', 'ر.س': 'SAR', 'ر. س': 'SAR',
  'درهم اماراتي': 'AED', 'دراهم اماراتيه': 'AED', 'درهما اماراتيا': 'AED',
  'دولار امريكي': 'USD', 'دولارات امريكيه': 'USD', 'دولارا امريكيا': 'USD',
  يورو: 'EUR',
  'جنيه استرليني': 'GBP',
  'دينار كويتي': 'KWD', 'دنانير كويتيه': 'KWD', 'دينارا كويتيا': 'KWD',
  'ريال قطري': 'QAR', 'ريالات قطريه': 'QAR', 'ريالا قطريا': 'QAR',
  'دينار بحريني': 'BHD', 'دنانير بحرينيه': 'BHD', 'دينارا بحرينيا': 'BHD',
  'ريال عماني': 'OMR', 'ريالات عمانيه': 'OMR', 'ريالا عمانيا': 'OMR',
  'جنيه مصري': 'EGP', 'جنيهات مصريه': 'EGP', 'جنيها مصريا': 'EGP',
  'دينار اردني': 'JOD', 'دنانير اردنيه': 'JOD', 'دينارا اردنيا': 'JOD',
};

/** Scale words written after an amount, as folded text, with the power of ten each stands for. */
const SCALES: Record<string, number> = {
  thousand: 3, million: 6, billion: 9,
  الف: 3, الفا: 3, الاف: 3, مليون: 6, مليونا: 6, ملايين: 6, مليار: 9, مليارا: 9, مليارات: 9,
};

const CURRENCY_WORDS = alternatives(Object.keys(CURRENCY_NAMES));
const SCALE_WORDS = alternatives(Object.keys(SCALES));
const CURRENCY = `(?<currency>${CURRENCY_WORDS})`;
/**
 * The digits of an amount, grouped by commas or by spaces (a narrow or no-break space folds to one)
 * in threes, or not grouped. An amount never starts or ends next to more digits, a slash or a scale
 * word, so "1 250 000" is never read as "000", "4.8 million" never as "4.8", and "1 million 200
 * thousand" or «مليون و200 ألف» never as either part.
 */
const DIGITS = `(?:\\d{1,3}(?:,\\d{3})+|\\d{1,3}(?: \\d{3})+|\\d+)(?:\\.\\d+)?`;
const NOT_AFTER_DIGITS = `(?<![\\d.,'/])(?<!\\d )(?<!(?:${SCALE_WORDS})(?: | ?و ?| (?:and|or) ))`;
const NOT_BEFORE_DIGITS = `(?!\\d|[.,'/]\\d| \\d)`;
/**
 * A scale word is read exactly, and only when no more digits or scale words follow it. An
 * abbreviation ("4.8m", "4.8 bn") could mean more than one thing and is refused.
 */
const SCALE =
  `(?: ?(?<scale>${SCALE_WORDS})${WORD_END}(?! ?(?:\\d|(?:${SCALE_WORDS})${WORD_END}))` +
  `|(?! ?(?:k|m|mm|mn|b|bn|${SCALE_WORDS})${WORD_END}))`;
/** "SAR 10% of the total" gives a share, not an amount. */
const PERCENT = ` ?(?:%|(?:per ?cent|percent|بالمئه|بالمائه|في المئه|في المائه)${WORD_END})`;
const AMOUNT = `(?<amount>${DIGITS})${NOT_BEFORE_DIGITS}${SCALE}(?!${PERCENT})`;
const CURRENCY_FIRST = new RegExp(`${WORD_START}${CURRENCY} ?${AMOUNT}${WORD_END}`, 'gdu');
const AMOUNT_FIRST = new RegExp(`${NOT_AFTER_DIGITS}${AMOUNT} ?${CURRENCY}${WORD_END}`, 'gdu');

/** Joins that make two numbers a range: "2,000-3,000", "2,000 to 3,000", «2,000 إلى 3,000». */
const RANGE_JOIN = `(?: ?[-/] ?| (?:to|through|until|الي|حتي) )`;
/** Joins that make two numbers a list, or one amount written in parts: "1 million and 200 thousand". */
const LIST_JOIN = `(?: (?:and|or|او) | ?و ?)`;
const NEIGHBOUR =
  `(?:(?<before>${CURRENCY_WORDS}) ?)?\\d[\\d,.]*(?: ?(?<after>${CURRENCY_WORDS})${WORD_END})?(?<percent>${PERCENT})?`;
const JOINED_AFTER = new RegExp(`^(?:(?<range>${RANGE_JOIN})|${LIST_JOIN})${NEIGHBOUR}`, 'u');
const JOINED_BEFORE = new RegExp(`(?<between>(?:between|بين) )?${NEIGHBOUR}(?:(?<range>${RANGE_JOIN})|${LIST_JOIN})$`, 'u');
const BETWEEN = /(?:between|بين) $/u;

/**
 * Whether an amount is half of a range or part of one amount written in pieces, so listing it
 * alone would state a figure the contract does not give: "SAR 2,000-3,000", "between SAR 2,000
 * and SAR 3,000", "SAR 1 million and 200 thousand". Two amounts in two currencies ("USD 1,000 and
 * EUR 300"), two amounts that each name their currency, and an amount beside a percentage are
 * each listed.
 */
function joinedToAnother(folded: string, start: number, end: number, currency: string): boolean {
  const sides: { m: RegExpExecArray | null; between: boolean }[] = [
    { m: JOINED_AFTER.exec(folded.slice(end)), between: BETWEEN.test(folded.slice(Math.max(0, start - 8), start)) },
    { m: JOINED_BEFORE.exec(folded.slice(Math.max(0, start - 80), start)), between: false },
  ];
  return sides.some(({ m, between }) => {
    if (!m) return false;
    const g = m.groups!;
    const own = g.before ?? g.after;
    if (own && CURRENCY_NAMES[own] !== currency) return false;
    if (g.range || between || g.between) return true;
    return !own && !g.percent;
  });
}

export interface FoundAmount {
  /** A plain decimal: "4800000", "1250.50". */
  amount: string;
  currency: string;
  /** Offsets of the amount with its currency (and its scale word) in the text. */
  start: number;
  end: number;
}

/** A plain decimal multiplied by a power of ten, exactly: "4.8" by 10^6 is "4800000". */
function shiftDecimal(decimal: string, power: number): string {
  const [whole, fraction = ''] = decimal.split('.');
  const digits = `${whole}${fraction.padEnd(power, '0')}`;
  const point = whole!.length + power;
  const integer = digits.slice(0, point).replace(/^0+(?=\d)/, '');
  const rest = digits.slice(point);
  return rest ? `${integer}.${rest}` : integer;
}

/**
 * Every amount written next to a currency: "SAR 4,800,000", "4,800,000 SAR", "SAR 4.8 million",
 * "4 800 000 SAR", «4,800,000 ريال سعودي», «٤٬٨٠٠٬٠٠٠ ر.س», «4.8 مليون ريال سعودي». One currency
 * word between two numbers ("4,800,000 SAR 500") could belong to either, so both are listed for
 * the manager; the same digits are listed once.
 */
export function findAmounts(text: string): FoundAmount[] {
  const folded = foldText(text);
  const found: (FoundAmount & { digits: [number, number] })[] = [];
  for (const re of [CURRENCY_FIRST, AMOUNT_FIRST]) {
    for (const m of folded.text.matchAll(re)) {
      const digits = m.indices!.groups!.amount!;
      if (found.some((f) => digits[0] < f.digits[1] && f.digits[0] < digits[1])) continue;
      const currency = CURRENCY_NAMES[m.groups!.currency!]!;
      if (joinedToAnother(folded.text, m.index, m.index + m[0].length, currency)) continue;
      const plain = m.groups!.amount!.replace(/[, ]/g, '');
      const scale = m.groups!.scale;
      const span = sourceSpan(folded, m.index, m.index + m[0].length);
      found.push({ amount: scale ? shiftDecimal(plain, SCALES[scale]!) : plain, currency, ...span, digits });
    }
  }
  return found.sort((a, b) => a.start - b.start).map(({ digits: _digits, ...amount }) => amount);
}

const VAT = '(?:vat|value added tax|value-added tax|ل?ضريبه القيمه المضافه)';
const VAT_EXCLUDED = new RegExp(
  `${WORD_START}(?:(?:excluding|excludes|exclude|exclusive of|excl\\.?|before|plus|not including|(?:does|do) not include|net of|without) (?:the )?${VAT}` +
    `|(?:vat|value added tax|value-added tax) (?:is |shall be |will be )?(?:excluded|exclusive|not included|extra|(?:payable|charged|added) in addition)` +
    `|(?:غير (?:شامل|شامله|متضمن|متضمنه)|لا (?:يشمل|تشمل|يتضمن|تتضمن)|باستثناء|دون|بدون) ${VAT}` +
    `|(?:مضافا|تضاف|يضاف) (?:اليه|اليها) ${VAT}|(?:تضاف|يضاف) ${VAT})${WORD_END}`,
  'gu',
);
const VAT_INCLUDED = new RegExp(
  `${WORD_START}(?:(?:including|includes|include|inclusive of|incl\\.?) (?:the )?${VAT}` +
    `|(?:vat|value added tax|value-added tax) (?:is )?(?:included|inclusive)` +
    `|(?:شامل|شامله|شاملا|يشمل|تشمل|متضمن|متضمنه|متضمنا|بما في ذلك) ${VAT})${WORD_END}`,
  'gu',
);

export interface VatMention {
  basis: 'excluded' | 'included';
  start: number;
  end: number;
}

/** Every place the text says whether VAT is in the price, with its offsets. */
export function vatMentions(text: string): VatMention[] {
  const folded = foldText(text);
  const out: VatMention[] = [];
  for (const m of folded.text.matchAll(VAT_EXCLUDED)) out.push({ basis: 'excluded', ...sourceSpan(folded, m.index, m.index + m[0].length) });
  // «غير شامل ضريبه» contains «شامل ضريبه», and "does not include VAT" contains "include VAT".
  for (const m of folded.text.matchAll(VAT_INCLUDED)) {
    const span = sourceSpan(folded, m.index, m.index + m[0].length);
    if (!out.some((e) => span.start < e.end && e.start < span.end)) out.push({ basis: 'included', ...span });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Whether VAT is excluded or included, as the text says it; null when it says neither, or both. */
export function readVatBasis(text: string): 'excluded' | 'included' | null {
  const bases = new Set(vatMentions(text).map((v) => v.basis));
  return bases.size === 1 ? [...bases][0]! : null;
}

/**
 * A plain decimal amount in whole minor units: "4800000" with 2 digits is 480000000n. Refuses an
 * amount the currency cannot hold exactly ("10.005" with 2 digits), because rounding a contract's
 * figure would invent a different one.
 */
export function toMinor(decimal: string, digits: number): bigint {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(decimal);
  if (!m) throw new RangeError(`Not a plain decimal amount: ${decimal}`);
  const fraction = (m[2] ?? '').replace(/0+$/, '');
  if (fraction.length > digits) throw new RangeError(`${decimal} has more decimal places than the currency's ${digits}`);
  return BigInt(m[1]! + fraction.padEnd(digits, '0'));
}

/** Whole minor units as a plain decimal with every minor digit: 96000000n with 2 digits is "960000.00". */
export function minorToDecimal(minor: bigint, digits: number): string {
  const sign = minor < 0n ? '-' : '';
  const plain = (minor < 0n ? -minor : minor).toString().padStart(digits + 1, '0');
  if (digits === 0) return `${sign}${plain}`;
  return `${sign}${plain.slice(0, -digits)}.${plain.slice(-digits)}`;
}
