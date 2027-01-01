/**
 * Documents that leave the project (docs/living-plans.md 7). Gate 3a has one kind, the payment
 * request, composed entirely by code (6.2). A document refers to quotes by citation and never holds
 * their words: they are filled in when it is shown or exported, under the reader's own access. The
 * schemas are strict, so a field they do not name (a quote, say) is refused rather than stored.
 * The links to the facts a document rests on do carry the reading's words, in their keys and
 * labels, so they are for managers only: the database leaves them out of what anyone else reads.
 */
import { z } from 'zod';
import { ACCEPTANCE_EVIDENCE } from './acceptance';
import { isIsoDate } from './contract';
import { FactLinkSchema, type FactLink } from './factLink';
import { instalmentAmount, type InstalmentProblem } from './payments';

export const OUTGOING_KINDS = ['payment_request', 'change_request', 'report', 'minutes'] as const;
export type OutgoingKind = (typeof OUTGOING_KINDS)[number];

export const OUTGOING_STATUSES = ['draft', 'approved', 'sent', 'cancelled'] as const;
export type OutgoingStatus = (typeof OUTGOING_STATUSES)[number];

export const OUTGOING_OUTCOMES = ['paid', 'signed', 'declined', 'withdrawn'] as const;
export type OutgoingOutcome = (typeof OUTGOING_OUTCOMES)[number];

/** The outcomes each kind can have once sent. Reports and minutes have none. */
export const OUTCOMES_BY_KIND: Record<OutgoingKind, readonly OutgoingOutcome[]> = {
  payment_request: ['paid'],
  change_request: ['signed', 'declined', 'withdrawn'],
  report: [],
  minutes: [],
};

const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const minorDigits = z.string().regex(/^\d{1,18}$/);
/** The quotes a figure or a date rests on; none for what a manager typed without a clause (contract items added by hand). */
const citationIds = z.array(z.uuid()).max(4);

export const PaymentRequestContent = z
  .strictObject({
    kind: z.literal('payment_request'),
    /** The milestone of the Project plan the payment is for, when it is tied to one. */
    milestone: z.strictObject({ taskId: z.uuid(), label: z.string().min(1).max(300) }).nullable(),
    /** The acceptance that released the instalment. */
    acceptance: z
      .strictObject({
        id: z.uuid(),
        status: z.enum(['accepted', 'deemed']),
        on: isoDate,
        evidence: z.enum(ACCEPTANCE_EVIDENCE),
        /** The client representative who accepted in the app, by name. */
        answeredBy: z.string().max(200).nullable(),
        /** The clause that counts silence as acceptance, for an acceptance counted that way. */
        silenceCitationIds: z.array(z.uuid()).max(4),
      })
      .nullable(),
    /**
     * Or the day of the event, which the project manager entered (signature, Go-live, the end of the warranty). What they wrote of it
     * stays with the managers, beside the document; one approved before that was so still holds it, and nothing shows it from here.
     */
    event: z.strictObject({ on: isoDate, note: z.string().max(500).optional() }).nullable(),
    basis: z.strictObject({
      method: z.enum(['percentage', 'amount']),
      percentage: z.number().min(0).max(100).nullable(),
      instalment: FactLinkSchema,
      instalmentCitationIds: citationIds,
      feeMinor: minorDigits,
      currency: z.string().regex(/^[A-Z]{3}$/),
      digits: z.number().int().min(0).max(3),
      feeCitationId: z.uuid().nullable(),
    }),
    amountMinor: minorDigits,
    /** True when the amount was rounded to the smallest unit, which the document says. */
    rounded: z.boolean(),
    vat: z.strictObject({ basis: z.enum(['excluded', 'included', 'not_stated']), citationId: z.uuid().nullable() }),
    /** The payment period, with a link to the payment term it comes from (clause 8.3 in the demo), so a correction to it is noticed. */
    due: z.strictObject({
      term: FactLinkSchema,
      days: z.number().int().min(0).max(3650),
      unit: z.enum(['calendar_days', 'working_days']),
      citationIds,
    }),
    note: z.string().max(2000),
  })
  .refine((c) => (c.acceptance === null) !== (c.event === null), 'A payment request follows either an acceptance or an event, not both');

/** The content of an outgoing document. Gate 3b widens it to one shape per kind. */
export type OutgoingContent = z.infer<typeof PaymentRequestContent>;

export interface PaymentComposeInput {
  milestone: OutgoingContent['milestone'];
  acceptance: OutgoingContent['acceptance'];
  event: OutgoingContent['event'];
  /** The payment term the instalment comes from, picked by the manager. */
  instalment: { link: FactLink; citationIds: readonly string[]; amount: number | null; currency: string | null; percentage: number | null };
  /** The project manager's choice when the term gives a percentage and an amount that disagree. */
  method?: 'percentage' | 'amount';
  /** The fee confirmed in "About the contract", with its quote's citation where it was read from one; null until it is confirmed. */
  fee: { minor: bigint; digits: number; currency: string; citationId: string | null } | null;
  vat: OutgoingContent['vat'];
  /** The payment period confirmed in "About the contract" (clause 8.3 in the demo), with the payment term it comes from; null until it is confirmed. */
  due: { term: FactLink; days: number; unit: 'calendar_days' | 'working_days'; citationIds: readonly string[] } | null;
  note: string;
}

/** Why a payment request cannot be composed yet: the instalment's problems, or no confirmed payment period. */
export type ComposeProblem = InstalmentProblem | 'no_payment_period';

/** Composes a payment request from the confirmed fee, the instalment and the payment period. */
export function composePaymentRequest(input: PaymentComposeInput): { ok: true; content: OutgoingContent } | { ok: false; reason: ComposeProblem } {
  const { fee, instalment } = input;
  const amount = instalmentAmount({
    feeMinor: fee?.minor ?? null,
    digits: fee?.digits ?? null,
    currency: fee?.currency ?? null,
    term: { amount: instalment.amount, currency: instalment.currency, percentage: instalment.percentage },
    method: input.method,
  });
  if (!amount.ok) return { ok: false, reason: amount.reason };
  if (!fee) return { ok: false, reason: 'no_fee' };
  if (!input.due) return { ok: false, reason: 'no_payment_period' };
  const content = PaymentRequestContent.parse({
    kind: 'payment_request',
    milestone: input.milestone,
    acceptance: input.acceptance,
    event: input.event,
    basis: {
      method: amount.method,
      percentage: instalment.percentage,
      instalment: instalment.link,
      instalmentCitationIds: [...instalment.citationIds],
      feeMinor: fee.minor.toString(),
      currency: fee.currency,
      digits: fee.digits,
      feeCitationId: fee.citationId,
    },
    amountMinor: amount.minor.toString(),
    rounded: amount.rounded,
    vat: input.vat,
    due: { term: input.due.term, days: input.due.days, unit: input.due.unit, citationIds: [...input.due.citationIds] },
    note: input.note,
  });
  return { ok: true, content };
}

/**
 * The facts a document relies on: the instalment, the payment term that gives the payment period
 * and, for a delivery counted as accepted, the clause that makes silence count (clause 7.3 in the
 * demo). Each must still be current before it is approved or marked sent. The silence clause's
 * link is the one the acceptance kept when it was counted as accepted. One fact can be more than
 * one of these, and is listed once.
 */
export function outgoingFactLinks(content: OutgoingContent, acceptanceSilence: FactLink | null): FactLink[] {
  const deemed = content.acceptance?.status === 'deemed';
  if (deemed && !acceptanceSilence) throw new RangeError('A delivery counted as accepted keeps the clause that makes silence count');
  const links = [content.basis.instalment, content.due.term, ...(deemed && acceptanceSilence ? [acceptanceSilence] : [])];
  return links.filter((link, i) => links.findIndex((l) => l.id === link.id) === i);
}
