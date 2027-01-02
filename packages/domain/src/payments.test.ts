import { describe, expect, it } from 'vitest';
import { minorToDecimal } from './money';
import { dueUnitFromQuote, instalmentAmount, methodChoice, paymentDue, payPeriodMentions, percentOf, type InstalmentInput } from './payments';
import { saudiCalendar } from './test/saudiCalendar';
import { weekdayOf } from './workCalendar';

const cal = saudiCalendar();
const FEE = 480_000_000n; // SAR 4,800,000.00 in halalas
const fee = (over: Partial<InstalmentInput> = {}): InstalmentInput => ({
  feeMinor: FEE,
  digits: 2,
  currency: 'SAR',
  term: { amount: null, currency: null, percentage: 20 },
  ...over,
});

describe('a share of the fee', () => {
  it('takes 20% of 480,000,000 halalas as 96,000,000, exactly', () => {
    expect(percentOf(FEE, 20)).toEqual({ minor: 96_000_000n, rounded: false });
    expect(minorToDecimal(percentOf(FEE, 20).minor, 2)).toBe('960000.00');
  });

  it('rounds 12.5% of 333 half up to 42, and says it rounded', () => {
    expect(percentOf(333n, 12.5)).toEqual({ minor: 42n, rounded: true });
    expect(percentOf(332n, 12.5)).toEqual({ minor: 42n, rounded: true }); // 41.5 rounds up
    expect(percentOf(331n, 12.5)).toEqual({ minor: 41n, rounded: true }); // 41.375 rounds down
  });

  it('keeps a percentage to four decimal places', () => {
    expect(percentOf(FEE, 33.3333)).toEqual({ minor: 159_999_840n, rounded: false });
    expect(percentOf(1_000_000n, 33.33335)).toEqual({ minor: 333_334n, rounded: true }); // kept as 33.3334
  });

  it('gives every instalment of the demo fee', () => {
    expect([10, 20, 30, 30, 10].map((p) => minorToDecimal(percentOf(FEE, p).minor, 2))).toEqual(['480000.00', '960000.00', '1440000.00', '1440000.00', '480000.00']);
  });

  it('works for currencies with 0, 2 and 3 minor digits', () => {
    expect(instalmentAmount(fee({ feeMinor: 4_800_000n, digits: 0, currency: 'JPY' }))).toEqual({ ok: true, method: 'percentage', minor: 960_000n, rounded: false });
    expect(instalmentAmount(fee())).toEqual({ ok: true, method: 'percentage', minor: 96_000_000n, rounded: false });
    expect(instalmentAmount(fee({ feeMinor: 1_000_005n, digits: 3, currency: 'KWD', term: { amount: null, currency: null, percentage: 10 } }))).toEqual({
      ok: true,
      method: 'percentage',
      minor: 100_001n,
      rounded: true,
    });
  });

  it('refuses a percentage above 100', () => {
    expect(() => percentOf(FEE, 101)).toThrow(RangeError);
  });
});

describe('an instalment', () => {
  it('uses a fixed amount in the fee’s currency as stated', () => {
    expect(instalmentAmount(fee({ term: { amount: 960000, currency: 'SAR', percentage: null } }))).toEqual({ ok: true, method: 'amount', minor: 96_000_000n, rounded: false });
    expect(instalmentAmount(fee({ term: { amount: 1250.5, currency: 'SAR', percentage: null } }))).toEqual({ ok: true, method: 'amount', minor: 125_050n, rounded: false });
    expect(instalmentAmount(fee({ digits: 3, currency: 'KWD', term: { amount: 1.255, currency: 'KWD', percentage: null } }))).toEqual({ ok: true, method: 'amount', minor: 1255n, rounded: false });
  });

  it('refuses a fixed amount with more decimal places than the currency holds, rather than round it', () => {
    expect(instalmentAmount(fee({ term: { amount: 1250.505, currency: 'SAR', percentage: null } }))).toEqual({ ok: false, reason: 'too_precise' });
    expect(instalmentAmount(fee({ digits: 0, currency: 'JPY', term: { amount: 10.5, currency: 'JPY', percentage: null } }))).toEqual({ ok: false, reason: 'too_precise' });
    // Beside a percentage, the project manager chooses; the amount still cannot be used as stated.
    const both = fee({ term: { amount: 960000.005, currency: 'SAR', percentage: 20 } });
    expect(instalmentAmount(both)).toEqual({ ok: false, reason: 'choose_method' });
    expect(instalmentAmount({ ...both, method: 'amount' })).toEqual({ ok: false, reason: 'too_precise' });
    expect(instalmentAmount({ ...both, method: 'percentage' })).toMatchObject({ ok: true, minor: 96_000_000n });
  });

  it('refuses an amount in another currency, or in none', () => {
    expect(instalmentAmount(fee({ term: { amount: 1000, currency: 'USD', percentage: null } }))).toEqual({ ok: false, reason: 'currency_differs' });
    expect(instalmentAmount(fee({ term: { amount: 1000, currency: null, percentage: null } }))).toEqual({ ok: false, reason: 'currency_unknown' });
  });

  it('asks the project manager to choose when the percentage and the amount disagree', () => {
    const both = fee({ term: { amount: 900000, currency: 'SAR', percentage: 20 } });
    expect(instalmentAmount(both)).toEqual({ ok: false, reason: 'choose_method' });
    expect(instalmentAmount({ ...both, method: 'percentage' })).toEqual({ ok: true, method: 'percentage', minor: 96_000_000n, rounded: false });
    expect(instalmentAmount({ ...both, method: 'amount' })).toEqual({ ok: true, method: 'amount', minor: 90_000_000n, rounded: false });
    // When they agree, there is nothing to choose, and the figure is the amount the contract states.
    expect(instalmentAmount(fee({ term: { amount: 960000, currency: 'SAR', percentage: 20 } }))).toEqual({ ok: true, method: 'amount', minor: 96_000_000n, rounded: false });
    // 12.5% of 333 halalas rounds to 42, but a stated 0.42 is exact: nothing was rounded.
    expect(instalmentAmount({ feeMinor: 333n, digits: 2, currency: 'SAR', term: { amount: 0.42, currency: 'SAR', percentage: 12.5 } })).toEqual({
      ok: true,
      method: 'amount',
      minor: 42n,
      rounded: false,
    });
  });

  it('gives no basis for a figure it cannot work with exactly, rather than failing', () => {
    expect(instalmentAmount(fee({ term: { amount: null, currency: null, percentage: 1e-7 } }))).toEqual({ ok: false, reason: 'no_basis' });
    expect(instalmentAmount(fee({ term: { amount: null, currency: null, percentage: 101 } }))).toEqual({ ok: false, reason: 'no_basis' });
    expect(instalmentAmount(fee({ term: { amount: 1e21, currency: 'SAR', percentage: null } }))).toEqual({ ok: false, reason: 'no_basis' });
    // Beside an unusable figure, nothing is used until the project manager chooses the usable one.
    const both = fee({ term: { amount: 960000, currency: 'SAR', percentage: 1e-7 } });
    expect(instalmentAmount(both)).toEqual({ ok: false, reason: 'no_basis' });
    expect(instalmentAmount({ ...both, method: 'amount' })).toEqual({ ok: true, method: 'amount', minor: 96_000_000n, rounded: false });
    expect(instalmentAmount({ ...both, method: 'percentage' })).toEqual({ ok: false, reason: 'no_basis' });
    expect(() => percentOf(FEE, 1e-7)).toThrow(RangeError);
  });

  it('shows the project manager both figures when they must choose', () => {
    // 20% of the fee is SAR 960,000; the term states SAR 900,000.
    expect(methodChoice(fee({ term: { amount: 900000, currency: 'SAR', percentage: 20 } }))).toEqual({ percentage: 96_000_000n, amount: 90_000_000n });
    // An amount that cannot be used as stated is still a choice, with no figure of its own.
    expect(methodChoice(fee({ term: { amount: 1000, currency: 'USD', percentage: 20 } }))).toEqual({ percentage: 96_000_000n, amount: null });
    // Nothing to choose: one figure, both the same, or no fee to work from.
    expect(methodChoice(fee())).toBeNull();
    expect(methodChoice(fee({ term: { amount: 960000, currency: 'SAR', percentage: 20 } }))).toBeNull();
    expect(methodChoice(fee({ feeMinor: null, term: { amount: 900000, currency: 'SAR', percentage: 20 } }))).toBeNull();
  });

  it('says what is missing', () => {
    expect(instalmentAmount(fee({ feeMinor: null }))).toEqual({ ok: false, reason: 'no_fee' });
    expect(instalmentAmount(fee({ term: { amount: null, currency: null, percentage: null } }))).toEqual({ ok: false, reason: 'no_basis' });
    expect(instalmentAmount(fee({ method: 'amount' }))).toEqual({ ok: false, reason: 'no_basis' });
  });
});

describe('when a payment falls due', () => {
  it('counts calendar days unless the period the quote counts is in working days', () => {
    expect(dueUnitFromQuote('The Client shall pay each valid invoice within forty-five (45) days of receipt.', 45)).toBe('calendar_days');
    expect(dueUnitFromQuote('within thirty (30) working days of receipt')).toBe('working_days');
    expect(dueUnitFromQuote('within 30 business days')).toBe('working_days');
    expect(dueUnitFromQuote('خلال ثلاثين يوم عمل من استلام الفاتورة')).toBe('working_days');
    expect(dueUnitFromQuote('خلال خمسة وأربعين يومًا من الاستلام')).toBe('calendar_days');
  });

  it('reads the unit from the period counted, not from another mention of working days', () => {
    expect(dueUnitFromQuote('The Client shall pay within thirty (30) days of receipt; if that day is not a working day, payment is due on the next working day.', 30)).toBe('calendar_days');
    expect(dueUnitFromQuote('يدفع العميل خلال ثلاثين (٣٠) يومًا من الاستلام، وإذا لم يكن ذلك اليوم يوم عمل فيُستحق الدفع في يوم العمل التالي.', 30)).toBe('calendar_days');
  });

  it('leaves the unit to the project manager when the quote does not settle it', () => {
    expect(dueUnitFromQuote('The Client shall pay each valid invoice promptly.')).toBeNull();
    expect(dueUnitFromQuote('within one month of receipt')).toBeNull();
    expect(dueUnitFromQuote('within thirty (31) days of receipt')).toBeNull();
    expect(dueUnitFromQuote('within 30 days of receipt, or 10 working days after approval')).toBeNull();
    // The quote and the payment term disagree on the number of days.
    expect(dueUnitFromQuote('within forty-five (45) days of receipt', 30)).toBeNull();
  });

  it('finds the sentence that says within how many days an invoice is paid, in both languages', () => {
    const found = (text: string) => payPeriodMentions(text).map((m) => [m.days, m.unit, text.slice(m.start, m.end)]);
    const pays = 'The Client shall pay each instalment within thirty (30) days of receiving the invoice.';
    expect(found(`The fee is SAR 900,000. ${pays} The Supplier sends it by email.`)).toEqual([[30, 'calendar_days', pays]]);
    for (const [text, days, unit] of [
      ['Invoices are payable within 45 working days after receipt.', 45, 'working_days'],
      ['يدفع العميل كل دفعة خلال ثلاثين (٣٠) يومًا من استلام الفاتورة.', 30, 'calendar_days'],
      ['تُسدَّد الفواتير خلال ستين يوم عمل من تاريخ استلامها.', 60, 'working_days'],
    ] as const)
      expect(found(text)).toEqual([[days, unit, text]]);
  });

  it('takes no other days for the days to pay', () => {
    for (const text of [
      'The Supplier shall deliver the first designs within thirty (30) days of the start of work.',
      'If the Client has not paid an invoice within 60 days, the Supplier may suspend the work.',
      'The Supplier shall pay liquidated damages within ten days of the invoice for them.',
      'The Client shall pay each invoice within thirty (31) days of receiving it.',
      'The Client shall pay each invoice promptly.',
      'The Client shall issue an interim payment certificate within fourteen (14) days of each application.',
      'يسدد المورد غرامة التأخير خلال عشرة أيام من استلام الفاتورة.',
    ])
      expect(payPeriodMentions(text), text).toEqual([]);
  });

  it('flags Saturday 24 April 2027, 45 days after the invoice was received on 10 March, and does not move it', () => {
    expect(paymentDue('2027-03-10', 45, 'calendar_days', cal)).toEqual({ on: '2027-04-24', nonWorking: true });
    expect(weekdayOf('2027-04-24')).toBe(6);
  });

  it('counts working days on the project’s calendar', () => {
    expect(paymentDue('2027-03-10', 10, 'working_days', cal)).toEqual({ on: '2027-03-24', nonWorking: false });
    expect(paymentDue('2027-03-31', 45, 'calendar_days', cal)).toEqual({ on: '2027-05-15', nonWorking: true });
  });
});
