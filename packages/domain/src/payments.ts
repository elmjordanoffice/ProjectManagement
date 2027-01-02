/**
 * The amount and the due date of a payment request (docs/living-plans.md 6.2), computed by code
 * from the confirmed fee, the instalment's payment term and the payment period. Deputy has no part
 * in it: every figure is a quote, a sum or a date counted on the project's calendar.
 */
import { foldText, WORD_END, WORD_START } from './textFold';
import { offsetsIn } from './timing';
import { addCalendarDays, addWorkingDays, type WorkCalendar } from './workCalendar';

/** A percentage is kept to four decimal places: 100% is 1,000,000 of these. */
const PERCENT_SCALE = 1_000_000n;

export type InstalmentAmount =
  | { ok: true; method: 'percentage' | 'amount'; minor: bigint; rounded: boolean }
  | { ok: false; reason: InstalmentProblem };

/**
 * - no_fee: the contract's fee is not confirmed;
 * - no_basis: the term gives neither a percentage nor an amount (or not the one asked for), or gives one that cannot be worked with exactly;
 * - currency_differs: the term's amount is in another currency than the fee;
 * - currency_unknown: the term gives an amount but no currency;
 * - too_precise: the term's amount has more decimal places than the currency holds, and rounding it would state another figure;
 * - choose_method: the term gives a percentage and an amount that disagree, and only the project manager chooses.
 */
export type InstalmentProblem = 'no_fee' | 'no_basis' | 'currency_differs' | 'currency_unknown' | 'too_precise' | 'choose_method';

/** Divides with rounding half up, for amounts that are never negative. */
function divideHalfUp(numerator: bigint, denominator: bigint): { quotient: bigint; rounded: boolean } {
  return { quotient: (numerator * 2n + denominator) / (2n * denominator), rounded: numerator % denominator !== 0n };
}

/**
 * A non-negative number as a decimal scaled by 10^places, rounded half up, and whether rounding
 * changed it. Exact: it works on the number's written digits, never on floating-point products.
 */
function scaled(value: number, places: number): { scaled: bigint; rounded: boolean } | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const m = /^(\d+)(?:\.(\d+))?$/.exec(String(value));
  if (!m) return null;
  const fraction = (m[2] ?? '').replace(/0+$/, '');
  const kept = BigInt(m[1]! + fraction.slice(0, places).padEnd(places, '0'));
  const rounded = fraction.length > places;
  return { scaled: rounded && Number(fraction[places]) >= 5 ? kept + 1n : kept, rounded };
}

/** A share of the fee, or null when the percentage is above 100 or not a plain number ("1e-7"). */
function shareOf(feeMinor: bigint, percentage: number): { minor: bigint; rounded: boolean } | null {
  const share = scaled(percentage, 4);
  if (share === null || share.scaled > 100n * 10_000n) return null;
  const { quotient, rounded } = divideHalfUp(feeMinor * share.scaled, PERCENT_SCALE);
  return { minor: quotient, rounded: rounded || share.rounded };
}

/**
 * A share of the fee in minor units: the percentage kept to four decimal places, the result
 * rounded half up to the smallest unit. 20% of 480,000,000 halalas is 96,000,000; 12.5% of 333 is
 * 41.625, which rounds to 42 and says so.
 */
export function percentOf(feeMinor: bigint, percentage: number): { minor: bigint; rounded: boolean } {
  const share = shareOf(feeMinor, percentage);
  if (share === null) throw new RangeError(`Not a percentage: ${percentage}`);
  return share;
}

/**
 * A fixed amount in minor units, used as stated. An amount with more decimal places than the
 * currency holds is refused, as toMinor refuses it: rounding it would state a different figure.
 */
function amountMinor(amount: number, digits: number): bigint | 'too_precise' | null {
  const minor = scaled(amount, digits);
  if (!minor) return null;
  return minor.rounded ? 'too_precise' : minor.scaled;
}

export interface InstalmentInput {
  feeMinor: bigint | null;
  digits: number | null;
  currency: string | null;
  /** The instalment's payment term, as confirmed. */
  term: { amount: number | null; currency: string | null; percentage: number | null };
  /** The project manager's choice when the term gives both a percentage and an amount. */
  method?: 'percentage' | 'amount';
}

/** What one instalment comes to, or why it cannot be worked out without the manager. */
export function instalmentAmount(input: InstalmentInput): InstalmentAmount {
  const { feeMinor, digits, currency, term, method } = input;
  if (feeMinor === null || digits === null || currency === null) return { ok: false, reason: 'no_fee' };
  const byPercentage = term.percentage === null ? null : shareOf(feeMinor, term.percentage);
  const fixed = term.amount === null ? null : amountMinor(term.amount, digits);
  // A figure that cannot be worked with exactly (a percentage above 100, a number in exponent form) is no basis.
  const unusable = (term.percentage !== null && byPercentage === null) || (term.amount !== null && fixed === null);
  const amountProblem: InstalmentProblem | null =
    term.amount === null
      ? 'no_basis'
      : term.currency === null
        ? 'currency_unknown'
        : term.currency !== currency
          ? 'currency_differs'
          : fixed === 'too_precise'
            ? 'too_precise'
            : null;

  const usePercentage = (): InstalmentAmount =>
    byPercentage ? { ok: true, method: 'percentage', minor: byPercentage.minor, rounded: byPercentage.rounded } : { ok: false, reason: 'no_basis' };
  const useAmount = (): InstalmentAmount =>
    amountProblem || typeof fixed !== 'bigint' ? { ok: false, reason: amountProblem ?? 'no_basis' } : { ok: true, method: 'amount', minor: fixed, rounded: false };

  if (method === 'percentage') return usePercentage();
  if (method === 'amount') return useAmount();
  if (unusable) return { ok: false, reason: 'no_basis' };
  if (byPercentage && term.amount === null) return usePercentage();
  if (!byPercentage) return useAmount();
  // Both are given: they are used only when they come to the same figure in the fee's currency.
  // That figure is then the amount the contract states, so nothing about it was rounded.
  if (!amountProblem && fixed === byPercentage.minor) return useAmount();
  return { ok: false, reason: 'choose_method' };
}

/**
 * The two figures the project manager chooses between when the term's percentage and amount
 * disagree, so the choice shows both. Each is in minor units of the fee's currency, or null when
 * that figure cannot be used as it stands (an amount in another currency, say). Null when there is
 * nothing to choose: the term gives one figure, or both come to the same amount.
 */
export function methodChoice(input: Omit<InstalmentInput, 'method'>): { percentage: bigint | null; amount: bigint | null } | null {
  const derived = instalmentAmount(input);
  if (derived.ok || derived.reason !== 'choose_method') return null;
  const figure = (method: 'percentage' | 'amount') => {
    const result = instalmentAmount({ ...input, method });
    return result.ok ? result.minor : null;
  };
  return { percentage: figure('percentage'), amount: figure('amount') };
}

/**
 * Whether a payment period counts calendar or working days, read from the period the quote counts
 * ("within forty-five (45) days of receipt"), never from another mention of working days ("if
 * that day is not a working day"). Null, for the project manager to choose, when the quote counts
 * no period in days, counts more than one, gives words and digits that disagree, or counts a
 * different number of days than the payment term gives.
 */
export function dueUnitFromQuote(quote: string, days: number | null = null): 'calendar_days' | 'working_days' | null {
  const { offsets, conflict } = offsetsIn(quote);
  const [offset] = offsets;
  if (conflict || offsets.length !== 1 || !offset) return null;
  if (offset.unit !== 'calendar_days' && offset.unit !== 'working_days') return null;
  return days === null || offset.n === days ? offset.unit : null;
}

const PAYS = new RegExp(`${WORD_START}(?:pays?|paid|payable|payments?(?! (?:certificate|claim|request|application))|settles?|settled|settlement|[وفبل]{0,2}(?:ال)?(?:[يت]دفع|[يت]سدد|[يت]صرف|تسديد|سداد|دفع|صرف|[يت]ستحق|مستحقه?))${WORD_END}`, 'u');
const INVOICED = new RegExp(`${WORD_START}(?:invoices?|instal?lments?|payment (?:certificates?|claims?|requests?|applications?)|[وفبلك]{0,2}(?:ال|ل)?(?:فاتوره|فواتير|دفعه|دفعات|قسط|اقساط|مستخلص|مستخلصات))${WORD_END}`, 'u');
/** What follows when nobody pays, or when something else is owed: its days are not the days to pay. */
const NOT_PAYING = new RegExp(
  `${WORD_START}(?:damages|penalt(?:y|ies)|interest|fines?|refund(?:s|ed)?|repay|repaid|unpaid|overdue|late|suspend|terminat(?:e|ion)|fail(?:s|ure)?|not (?:been |be )?paid|disputes?|[وفبل]{0,2}(?:ال)?(?:غرام[اه]ت?|تعويض(?:ات)?|تاخ[يرا]+|فائده|استرداد|فسخ|تعليق|انهاء|لم|اعتراض))${WORD_END}`,
  'u',
);

export interface PayPeriodMention {
  days: number;
  unit: 'calendar_days' | 'working_days';
  /** Where its sentence stands in the text. */
  start: number;
  end: number;
}

/**
 * Every sentence that says within how many days an invoice is paid: "The Client shall pay each instalment within thirty (30) days of
 * receiving the invoice." One that counts two periods, or whose words and digits disagree, is left to whoever reads the contract.
 */
export function payPeriodMentions(text: string): PayPeriodMention[] {
  const ends = [...text.matchAll(/[.!?؟;؛]["”»)]?(?=\s|$)|\n+/g)].map((m) => m.index + m[0].length);
  return [...new Set([...ends, text.length])].flatMap((end, i, all) => {
    const before = i ? all[i - 1]! : 0;
    const start = before + (text.slice(before, end).length - text.slice(before, end).trimStart().length);
    const said = foldText(text.slice(start, end)).text;
    if (!PAYS.test(said) || !INVOICED.test(said) || NOT_PAYING.test(said)) return [];
    const { offsets, conflict } = offsetsIn(text.slice(start, end));
    const [offset] = offsets;
    if (conflict || offsets.length !== 1 || !offset || offset.direction !== 'after' || (offset.unit !== 'calendar_days' && offset.unit !== 'working_days')) return [];
    return [{ days: offset.n, unit: offset.unit, start, end }];
  });
}

/**
 * When a payment falls due, counted from the day the client received the invoice. A due date on a
 * non-working day is flagged and never moved: the contract does not say that it moves.
 */
export function paymentDue(invoiceReceivedOn: string, days: number, unit: 'calendar_days' | 'working_days', cal: WorkCalendar): { on: string; nonWorking: boolean } {
  const on = unit === 'calendar_days' ? addCalendarDays(invoiceReceivedOn, days) : addWorkingDays(invoiceReceivedOn, days, cal);
  return { on, nonWorking: !cal.isWorkday(on) };
}
