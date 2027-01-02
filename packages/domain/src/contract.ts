/**
 * What Deputy reads out of a contract (Phase 1a): the items, the findings about them, and the
 * questions only the PM can answer. Each item's fields are defined once here and used by the AI
 * layer's output schema, the database, the review screens and the evaluation set.
 */
import { z } from 'zod';

export const CONTRACT_ITEM_KINDS = ['scope', 'deliverable', 'acceptance_criterion', 'milestone', 'payment_term', 'penalty', 'obligation', 'party', 'agreement'] as const;
export type ContractItemKind = (typeof CONTRACT_ITEM_KINDS)[number];

export const REVIEW_STATUSES = ['proposed', 'confirmed', 'corrected', 'rejected'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const ITEM_ORIGINS = ['extracted', 'answered', 'manual'] as const;
export type ItemOrigin = (typeof ITEM_ORIGINS)[number];

export const FINDING_KINDS = ['gap', 'contradiction', 'ambiguity'] as const;
export type FindingKind = (typeof FINDING_KINDS)[number];

export const SEVERITIES = ['high', 'medium', 'low'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const FINDING_STATUSES = ['open', 'resolved', 'dismissed'] as const;
export type FindingStatus = (typeof FINDING_STATUSES)[number];

export const QUESTION_STATUSES = ['open', 'answered', 'dismissed'] as const;
export type QuestionStatus = (typeof QUESTION_STATUSES)[number];

/** Which side of the contract owes something. */
export const SIDES = ['client', 'supplier', 'both', 'other'] as const;
export type Side = (typeof SIDES)[number];

/** Which side a party to the contract is (docs/delivery-and-agile.md section 4.5). */
export const PARTY_SIDES = ['client', 'supplier', 'other'] as const;

export const OBLIGATION_KINDS = ['report', 'notice', 'approval', 'provide', 'confidentiality', 'other'] as const;
export const PENALTY_KINDS = ['delay', 'performance', 'other'] as const;
export const RATE_PERIODS = ['day', 'week', 'month', 'occurrence'] as const;

/** Why a rejection or a "needs confirmation" mark was given. The app explains each in both languages. */
export const REJECTION_REASONS = ['quote_not_found', 'quote_too_short', 'quote_elided', 'unknown_passage', 'no_citation', 'invalid_value'] as const;
export type RejectionReason = (typeof REJECTION_REASONS)[number];

export const CONFIRMATION_REASONS = ['number_not_in_quote', 'date_not_in_quote'] as const;
export type ConfirmationReason = (typeof CONFIRMATION_REASONS)[number];

export const REVIEW_REJECTION_REASONS = ['not_in_contract', 'wrong_reading', 'duplicate', 'not_relevant'] as const;
export type ReviewRejectionReason = (typeof REVIEW_REJECTION_REASONS)[number];

const text = (description: string) => z.string().describe(description);
const maybeText = (description: string) => z.string().nullable().describe(description);
const maybeNumber = (description: string) => z.number().nullable().describe(description);
const maybeDate = (description: string) => z.string().nullable().describe(`${description} As YYYY-MM-DD, or null when the contract gives no calendar date.`);

/** The fields of each kind of item. Text fields are written in the contract's own language. */
export const ITEM_FIELDS = {
  scope: z.object({
    statement: text('What is included in, or excluded from, the work, in one sentence.'),
    boundary: z.enum(['included', 'excluded']),
  }),
  deliverable: z.object({
    title: text('The deliverable, as the contract names it.'),
    description: maybeText('What it must contain, if the contract says.'),
    dueDate: maybeDate('The calendar date it is due.'),
    dueRule: maybeText('When it is due, if given as a rule ("45 days after the start date").'),
  }),
  acceptance_criterion: z.object({
    deliverable: maybeText('The deliverable it applies to, as the contract names it; null if it applies to all.'),
    criterion: text('What must be true for acceptance.'),
    measurable: z.boolean().describe('True when a person could check it without judgement (a number, a test, a list).'),
  }),
  milestone: z.object({
    title: text('The milestone, as the contract names it.'),
    date: maybeDate('Its calendar date.'),
    dateRule: maybeText('Its date, if given as a rule.'),
  }),
  payment_term: z.object({
    trigger: text('What makes the payment due ("on acceptance of the design document").'),
    amount: maybeNumber('The amount, if stated as an amount.'),
    currency: maybeText('ISO 4217 currency code of the amount (SAR, AED, USD).'),
    percentage: maybeNumber('The share of the total fee in per cent, if stated as a share (30 for 30%).'),
    daysToPay: maybeNumber('Days allowed to pay after the invoice or trigger.'),
  }),
  penalty: z.object({
    kind: z.enum(PENALTY_KINDS),
    trigger: text('What causes the penalty.'),
    ratePercent: maybeNumber('The rate in per cent (0.5 for 0.5%).'),
    ratePer: z.enum(RATE_PERIODS).nullable().describe('The period or event the rate applies to.'),
    rateBase: maybeText('What the rate is a share of ("the total fee", "the instalment").'),
    capPercent: maybeNumber('The cap in per cent of the base, if any.'),
    capAmount: maybeNumber('The cap as an amount, if any.'),
    currency: maybeText('ISO 4217 code for capAmount.'),
  }),
  obligation: z.object({
    owedBy: z.enum(SIDES),
    kind: z.enum(OBLIGATION_KINDS),
    description: text('What must be done, in one sentence.'),
    dueRule: maybeText('When it must be done.'),
    recurrence: maybeText('How often, if it repeats ("every two weeks", "monthly").'),
    noticeDays: maybeNumber('A notice or response period in days, if stated.'),
  }),
  party: z.object({
    name: text('The party’s name, as the contract writes it.'),
    side: z.enum(PARTY_SIDES).describe('Which side it is: the client the work is done for, the supplier that does it, or another party.'),
  }),
  agreement: z.object({
    subject: maybeText('What the agreement is for, as the contract names it: the project, product or service. Null if it names none.'),
    startDate: maybeDate('The day the agreement or its work starts.'),
    startRule: maybeText('When it starts, if given as a rule ("on signature").'),
    finishDate: maybeDate('The day by which the contract says the work must be complete.'),
    finishRule: maybeText('When the work must be complete, if given as a rule.'),
  }),
} satisfies Record<ContractItemKind, z.ZodObject>;

export type ItemFields<K extends ContractItemKind = ContractItemKind> = z.infer<(typeof ITEM_FIELDS)[K]>;

export type AnyItem = { [K in ContractItemKind]: { kind: K; fields: ItemFields<K> } }[ContractItemKind];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The years a project's days may lie in. A day far outside them is a slip of the hand, and what is counted from it may have no date at all. */
const YEARS = { from: '1900', to: '2199' } as const;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value) || value.slice(0, 4) < YEARS.from || value.slice(0, 4) > YEARS.to) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

/** A day that somebody sends. */
export const isoDay = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');

/** Checks that values the schema cannot express are sound: real dates, non-negative numbers, shares up to 100%. */
export function fieldsAreValid(item: AnyItem): boolean {
  const f = item.fields as Record<string, unknown>;
  for (const [key, value] of Object.entries(f)) {
    if (value === null) continue;
    if (/date$/i.test(key) && typeof value === 'string' && !isIsoDate(value)) return false;
    if (typeof value === 'number' && (!Number.isFinite(value) || value < 0)) return false;
    if (/percent|percentage/i.test(key) && typeof value === 'number' && value > 100) return false;
  }
  return true;
}

/** The numbers and dates in an item that must appear in its quotes to be trusted: `days` counts days, which contracts often write in words. */
export function valuesToCheck(item: AnyItem): { numbers: number[]; days: number[]; dates: string[] } {
  const numbers: (number | null)[] = [];
  const days: (number | null)[] = [];
  const dates: (string | null)[] = [];
  switch (item.kind) {
    case 'deliverable':
      dates.push(item.fields.dueDate);
      break;
    case 'milestone':
      dates.push(item.fields.date);
      break;
    case 'payment_term':
      numbers.push(item.fields.amount, item.fields.percentage);
      days.push(item.fields.daysToPay);
      break;
    case 'penalty':
      numbers.push(item.fields.ratePercent, item.fields.capPercent, item.fields.capAmount);
      break;
    case 'obligation':
      days.push(item.fields.noticeDays);
      break;
    case 'agreement':
      dates.push(item.fields.startDate, item.fields.finishDate);
      break;
    default:
      break;
  }
  return { numbers: numbers.filter((n) => n !== null), days: days.filter((n) => n !== null), dates: dates.filter((d) => d !== null) };
}

/** A short line naming the item, for lists. */
export function itemTitle(item: AnyItem): string {
  switch (item.kind) {
    case 'scope':
      return item.fields.statement;
    case 'deliverable':
    case 'milestone':
      return item.fields.title;
    case 'acceptance_criterion':
      return item.fields.criterion;
    case 'payment_term':
      return item.fields.trigger;
    case 'penalty':
      return item.fields.trigger;
    case 'obligation':
      return item.fields.description;
    case 'party':
      return item.fields.name;
    case 'agreement':
      return item.fields.subject ?? '';
  }
}

/** Parses stored fields for a kind, for data read back from the database. */
export function parseItem(kind: ContractItemKind, fields: unknown): AnyItem {
  return { kind, fields: ITEM_FIELDS[kind].parse(fields) } as AnyItem;
}
