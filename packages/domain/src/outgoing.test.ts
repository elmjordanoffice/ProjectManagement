import { describe, expect, it } from 'vitest';
import type { FactLink } from './factLink';
import { minorToDecimal } from './money';
import { OUTCOMES_BY_KIND, composePaymentRequest, outgoingFactLinks, PaymentRequestContent, type PaymentComposeInput } from './outgoing';

const id = (n: number) => `01a2309f-0000-7000-8000-${String(n).padStart(12, '0')}`;
const instalment: FactLink = { id: id(1), key: 'payment_term:acceptance of the solution design document', hash: 'a'.repeat(64), label: 'Acceptance of the solution design document' };
const payTerm: FactLink = { id: id(9), key: 'payment_term:each valid invoice', hash: 'b'.repeat(64), label: 'Each valid invoice' };

/** Payment request 1 of the demo: Salma accepted the solution design in the app on 10 March 2027. */
const demo: PaymentComposeInput = {
  milestone: { taskId: id(2), label: 'Solution design accepted' },
  acceptance: { id: id(3), status: 'accepted', on: '2027-03-10', evidence: 'in_app', answeredBy: 'Salma Rahman', silenceCitationIds: [] },
  event: null,
  instalment: { link: instalment, citationIds: [id(4)], amount: null, currency: null, percentage: 20 },
  fee: { minor: 480_000_000n, digits: 2, currency: 'SAR', citationId: id(5) },
  vat: { basis: 'excluded', citationId: id(6) },
  due: { term: payTerm, days: 45, unit: 'calendar_days', citationIds: [id(7)] },
  note: '',
};

describe('composing a payment request', () => {
  it('composes Payment request 1 for SAR 960,000.00 from the demo inputs', () => {
    const result = composePaymentRequest(demo);
    if (!result.ok) throw new Error(result.reason);
    expect(result.content).toEqual({
      kind: 'payment_request',
      milestone: { taskId: id(2), label: 'Solution design accepted' },
      acceptance: { id: id(3), status: 'accepted', on: '2027-03-10', evidence: 'in_app', answeredBy: 'Salma Rahman', silenceCitationIds: [] },
      event: null,
      basis: {
        method: 'percentage',
        percentage: 20,
        instalment,
        instalmentCitationIds: [id(4)],
        feeMinor: '480000000',
        currency: 'SAR',
        digits: 2,
        feeCitationId: id(5),
      },
      amountMinor: '96000000',
      rounded: false,
      vat: { basis: 'excluded', citationId: id(6) },
      due: { term: payTerm, days: 45, unit: 'calendar_days', citationIds: [id(7)] },
      note: '',
    });
    expect(minorToDecimal(BigInt(result.content.amountMinor), result.content.basis.digits)).toBe('960000.00');
  });

  it('relies on the instalment and on the payment term that gives the period, so a correction to either is noticed', () => {
    const result = composePaymentRequest(demo);
    if (!result.ok) throw new Error(result.reason);
    expect(outgoingFactLinks(result.content, null)).toEqual([instalment, payTerm]);
    // A term that gives both the instalment and the period is listed once.
    const same = composePaymentRequest({ ...demo, due: { ...demo.due!, term: instalment } });
    if (!same.ok) throw new Error(same.reason);
    expect(outgoingFactLinks(same.content, null)).toEqual([instalment]);
  });

  it('also relies on the silence clause of a delivery counted as accepted, so a correction to clause 7.3 is noticed', () => {
    const silence: FactLink = { id: id(10), key: 'acceptance_criterion:silence', hash: 'c'.repeat(64), label: 'Silence counts as acceptance' };
    const deemed = composePaymentRequest({ ...demo, acceptance: { ...demo.acceptance!, status: 'deemed', on: '2027-03-31', evidence: 'other', answeredBy: null, silenceCitationIds: [id(8)] } });
    if (!deemed.ok) throw new Error(deemed.reason);
    expect(outgoingFactLinks(deemed.content, silence)).toEqual([instalment, payTerm, silence]);
    expect(() => outgoingFactLinks(deemed.content, null)).toThrow(RangeError);
    // An acceptance given by the client relies on no silence clause.
    const accepted = composePaymentRequest(demo);
    if (!accepted.ok) throw new Error(accepted.reason);
    expect(outgoingFactLinks(accepted.content, silence)).toEqual([instalment, payTerm]);
  });

  it('composes from an event the project manager entered, for an instalment with no acceptance', () => {
    const signature = composePaymentRequest({
      ...demo,
      milestone: null,
      acceptance: null,
      event: { on: '2027-01-10', note: 'Agreement signed by both parties' },
      instalment: { ...demo.instalment, percentage: 10 },
    });
    expect(signature).toMatchObject({ ok: true, content: { amountMinor: '48000000', event: { on: '2027-01-10' } } });
  });

  it('records a delivery counted as accepted under the silence clause', () => {
    const deemed = composePaymentRequest({ ...demo, acceptance: { ...demo.acceptance!, status: 'deemed', on: '2027-03-31', evidence: 'other', answeredBy: null, silenceCitationIds: [id(8)] } });
    expect(deemed).toMatchObject({ ok: true, content: { acceptance: { status: 'deemed', silenceCitationIds: [id(8)] } } });
  });

  it('says why it cannot compose yet', () => {
    expect(composePaymentRequest({ ...demo, fee: null })).toEqual({ ok: false, reason: 'no_fee' });
    expect(composePaymentRequest({ ...demo, due: null })).toEqual({ ok: false, reason: 'no_payment_period' });
    expect(composePaymentRequest({ ...demo, instalment: { ...demo.instalment, amount: 900000, currency: 'SAR' } })).toEqual({ ok: false, reason: 'choose_method' });
    expect(composePaymentRequest({ ...demo, instalment: { ...demo.instalment, amount: 900000, currency: 'SAR' }, method: 'amount' })).toMatchObject({
      ok: true,
      content: { amountMinor: '90000000', basis: { method: 'amount' } },
    });
  });
});

describe('the stored content', () => {
  const content = (composePaymentRequest(demo) as { ok: true; content: unknown }).content as Record<string, unknown>;

  it('refuses any field the schema does not name, such as a quote', () => {
    expect(PaymentRequestContent.safeParse(content).success).toBe(true);
    expect(PaymentRequestContent.safeParse({ ...content, quote: 'The total fee is SAR 4,800,000' }).success).toBe(false);
    const basis = content.basis as Record<string, unknown>;
    expect(PaymentRequestContent.safeParse({ ...content, basis: { ...basis, feeQuote: 'The total fee is SAR 4,800,000' } }).success).toBe(false);
    expect(PaymentRequestContent.safeParse({ ...content, vat: { basis: 'excluded', citationId: null, quote: 'excluding VAT' } }).success).toBe(false);
  });

  it('needs exactly one of an acceptance and an event', () => {
    expect(PaymentRequestContent.safeParse({ ...content, event: { on: '2027-03-10', note: '' } }).success).toBe(false);
    expect(PaymentRequestContent.safeParse({ ...content, acceptance: null }).success).toBe(false);
  });

  it('needs the payment term behind the payment period', () => {
    const due = content.due as Record<string, unknown>;
    expect(PaymentRequestContent.safeParse({ ...content, due: { days: due.days, unit: due.unit, citationIds: due.citationIds } }).success).toBe(false);
    expect(PaymentRequestContent.safeParse({ ...content, due: { ...due, term: { ...payTerm, hash: 'not a fingerprint' } } }).success).toBe(false);
  });

  it('holds amounts as whole minor units, and real dates', () => {
    expect(PaymentRequestContent.safeParse({ ...content, amountMinor: '960000.00' }).success).toBe(false);
    expect(PaymentRequestContent.safeParse({ ...content, acceptance: { ...(content.acceptance as object), on: '2027-02-30' } }).success).toBe(false);
  });

  it('allows the outcome that fits each kind', () => {
    expect(OUTCOMES_BY_KIND.payment_request).toEqual(['paid']);
    expect(OUTCOMES_BY_KIND.report).toEqual([]);
  });
});
