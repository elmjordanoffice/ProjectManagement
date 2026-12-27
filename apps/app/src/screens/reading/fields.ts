/**
 * How each field of a fact is shown and edited. The field names and kinds come from the domain
 * schema; this file only says how a person reads and types them.
 */
import { formatDate, formatMoney, formatNumber, intlTag, pluralise, withCurrency, type Locale, type Messages } from '@almodeer/i18n';
import { ITEM_FIELDS, OBLIGATION_KINDS, PARTY_SIDES, PENALTY_KINDS, RATE_PERIODS, SIDES, isIsoDate, type AnyItem, type ContractItemKind } from '@almodeer/domain';

export type FieldType = 'text' | 'longText' | 'date' | 'number' | 'percent' | 'currency' | 'boolean' | 'enum';

const TYPES: Record<string, FieldType> = {
  statement: 'longText',
  boundary: 'enum',
  title: 'text',
  description: 'longText',
  dueDate: 'date',
  dueRule: 'text',
  deliverable: 'text',
  criterion: 'longText',
  measurable: 'boolean',
  date: 'date',
  dateRule: 'text',
  trigger: 'text',
  amount: 'number',
  currency: 'currency',
  percentage: 'percent',
  daysToPay: 'number',
  kind: 'enum',
  ratePercent: 'percent',
  ratePer: 'enum',
  rateBase: 'text',
  capPercent: 'percent',
  capAmount: 'number',
  owedBy: 'enum',
  recurrence: 'text',
  noticeDays: 'number',
  name: 'text',
  side: 'enum',
  subject: 'text',
  startDate: 'date',
  startRule: 'text',
  finishDate: 'date',
  finishRule: 'text',
};

/** The field that names the fact, shown as its title rather than as a row. */
export const TITLE_FIELD: Record<ContractItemKind, string> = {
  scope: 'statement',
  deliverable: 'title',
  acceptance_criterion: 'criterion',
  milestone: 'title',
  payment_term: 'trigger',
  penalty: 'trigger',
  obligation: 'description',
  party: 'name',
  agreement: 'subject',
};

export interface FieldSpec {
  key: string;
  type: FieldType;
  /** Null is allowed: the documents may not give a value. */
  optional: boolean;
  /** Choices, for enum fields. */
  options?: readonly string[];
}

function optionsFor(kind: ContractItemKind, key: string): readonly string[] | undefined {
  if (key === 'boundary') return ['included', 'excluded'];
  if (key === 'owedBy') return SIDES;
  if (key === 'side') return PARTY_SIDES;
  if (key === 'ratePer') return RATE_PERIODS;
  if (key === 'kind') return kind === 'penalty' ? PENALTY_KINDS : OBLIGATION_KINDS;
  return undefined;
}

/** The fields of a kind, in the schema's order. */
export function fieldSpecs(kind: ContractItemKind): FieldSpec[] {
  const shape = ITEM_FIELDS[kind].shape as Record<string, { safeParse: (v: unknown) => { success: boolean } }>;
  return Object.keys(shape).map((key) => ({
    key,
    type: TYPES[key] ?? 'text',
    optional: shape[key]!.safeParse(null).success,
    options: optionsFor(kind, key),
  }));
}

export function fieldLabel(m: Messages, kind: ContractItemKind, key: string): string {
  return (m.itemFields[kind] as Record<string, string>)[key] ?? key;
}

/** The words for an enum value. */
export function enumLabel(m: Messages, kind: ContractItemKind, key: string, value: string): string {
  const v = m.itemValues;
  const table: Record<string, string> =
    key === 'boundary' ? v.boundary : key === 'owedBy' ? v.owedBy : key === 'side' ? v.side : key === 'ratePer' ? v.ratePer : kind === 'penalty' ? v.penaltyKind : v.obligationKind;
  return table[value] ?? value;
}

function percent(locale: Locale, value: number): string {
  return new Intl.NumberFormat(intlTag(locale), { style: 'percent', maximumFractionDigits: 2 }).format(value / 100);
}

/** One field's value in words, or null when the documents give none. */
export function formatField(m: Messages, locale: Locale, item: AnyItem, key: string): string | null {
  const fields = item.fields as Record<string, unknown>;
  const value = fields[key];
  if (value === null || value === undefined || value === '') return null;
  const type = TYPES[key] ?? 'text';
  switch (type) {
    case 'date':
      return typeof value === 'string' && isIsoDate(value) ? formatDate(locale, value, 'long') : String(value);
    case 'boolean':
      return value ? m.review.yes : m.review.no;
    case 'enum':
      return enumLabel(m, item.kind, key, String(value));
    case 'percent':
      return typeof value === 'number' ? percent(locale, value) : String(value);
    case 'number': {
      if (typeof value !== 'number') return String(value);
      if (key === 'daysToPay' || key === 'noticeDays') return pluralise(locale, m.itemValues.days, value);
      const currency = key === 'capAmount' || key === 'amount' ? fields.currency : null;
      if (typeof currency === 'string' && /^[A-Z]{3}$/.test(currency)) {
        try {
          return formatMoney(locale, value, currency);
        } catch {
          return withCurrency(locale, formatNumber(locale, value), currency);
        }
      }
      return formatNumber(locale, value);
    }
    default:
      return String(value);
  }
}

/** The rows to show under a fact's title: every field with a value, except the title itself and a currency already shown with its amount. */
export function fieldRows(m: Messages, locale: Locale, item: AnyItem): { key: string; label: string; value: string; text: boolean }[] {
  const fields = item.fields as Record<string, unknown>;
  const amountShown = typeof fields.amount === 'number' || typeof fields.capAmount === 'number';
  return fieldSpecs(item.kind)
    .filter((f) => f.key !== TITLE_FIELD[item.kind] && !(f.key === 'currency' && amountShown))
    .flatMap((f) => {
      const value = formatField(m, locale, item, f.key);
      return value === null ? [] : [{ key: f.key, label: fieldLabel(m, item.kind, f.key), value, text: f.type === 'text' || f.type === 'longText' }];
    });
}


/** The fields as the editor holds them: every value as typed text. */
export type Draft = Record<string, string | boolean>;

export function toDraft(item: AnyItem): Draft {
  const fields = item.fields as Record<string, unknown>;
  const draft: Draft = {};
  for (const f of fieldSpecs(item.kind)) {
    const v = fields[f.key];
    draft[f.key] = f.type === 'boolean' ? Boolean(v) : v === null || v === undefined ? '' : String(v);
  }
  return draft;
}

export type DraftErrors = Record<string, string>;

/** Turns the editor's text back into fields, or says which fields need fixing. */
export function fromDraft(m: Messages, kind: ContractItemKind, draft: Draft): { fields: Record<string, unknown> } | { errors: DraftErrors } {
  const fields: Record<string, unknown> = {};
  const errors: DraftErrors = {};
  for (const f of fieldSpecs(kind)) {
    const raw = draft[f.key];
    if (f.type === 'boolean') {
      fields[f.key] = Boolean(raw);
      continue;
    }
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (text === '') {
      if (f.optional) fields[f.key] = null;
      else errors[f.key] = m.review.required;
      continue;
    }
    switch (f.type) {
      case 'date':
        if (isIsoDate(text)) fields[f.key] = text;
        else errors[f.key] = m.review.invalidDate;
        break;
      case 'number':
      case 'percent': {
        const n = Number(text.replace(/[,\s٬]/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace('٫', '.'));
        if (!Number.isFinite(n) || n < 0) errors[f.key] = m.review.invalidNumber;
        else if (f.type === 'percent' && n > 100) errors[f.key] = m.review.invalidPercent;
        else fields[f.key] = n;
        break;
      }
      case 'currency':
        if (/^[A-Za-z]{3}$/.test(text)) fields[f.key] = text.toUpperCase();
        else errors[f.key] = m.review.invalidCurrency;
        break;
      default:
        fields[f.key] = text;
    }
  }
  return Object.keys(errors).length > 0 ? { errors } : { fields };
}
