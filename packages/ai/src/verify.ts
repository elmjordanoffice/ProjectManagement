/**
 * Checks every citation the model gives against the passage it names (docs/architecture.md
 * section 5.2). A citation whose quote is not in its passage word for word is dropped and
 * recorded; an item left with no verified citation is rejected and never shown as a fact. Numbers
 * and dates must appear in a verified quote, or the item is marked as needing confirmation. What
 * names a web or e-mail address that the documents don't hold is rejected.
 */
import { createHash } from 'node:crypto';
import { addressesMissing, dateAppears, datesIn, findQuote, foldPlain, numberAppears, numbersGiven } from '@almodeer/documents';
import {
  fieldsAreValid,
  offsetsIn,
  sentenceSpan,
  valuesToCheck,
  type AnyItem,
  type ConfirmationReason,
  type ContractItemKind,
  type FindingKind,
  type RejectionReason,
  type Severity,
} from '@almodeer/domain';
import type { RenderedDocuments } from './prompts';

export interface VerifiedCitation {
  passageId: string;
  documentId: string;
  /** The quote exactly as it appears in the stored passage. */
  quote: string;
  start: number;
  end: number;
}

export type VerifiedItem = AnyItem & { citations: VerifiedCitation[]; needsConfirmation: ConfirmationReason | null };

export interface VerifiedFinding {
  kind: FindingKind;
  severity: Severity;
  title: string;
  explanation: string;
  citations: VerifiedCitation[];
}

export interface VerifiedQuestion {
  question: string;
  why: string;
  citations: VerifiedCitation[];
}

/** Something the model gave that was not accepted. Kept with the run; counted in evaluation. */
export interface Rejection {
  subject: ContractItemKind | 'finding' | 'question' | 'citation';
  reason: RejectionReason;
  /** The model's output for it, kept in the database with the run (never logged). */
  raw: unknown;
}

interface RawCitation {
  passage: string;
  quote: string;
}

const QUOTE_REASON: Record<'not_found' | 'too_short' | 'elided', RejectionReason> = {
  not_found: 'quote_not_found',
  too_short: 'quote_too_short',
  elided: 'quote_elided',
};

/** Whether what was written names an address that stands nowhere in the documents. */
const sendsElsewhere = (written: unknown, rendered: RenderedDocuments): boolean => addressesMissing(Object.values(written as object).join('\n'), rendered.text).length > 0;

/** Keeps the citations whose quote is word for word in the passage they name; records why each other one was dropped. */
export function verifyCitations(raw: RawCitation[], rendered: RenderedDocuments, rejected: Rejection[]): VerifiedCitation[] {
  const out: VerifiedCitation[] = [];
  for (const c of raw) {
    const passage = rendered.passages.get(c.passage.trim().toUpperCase());
    if (!passage) {
      rejected.push({ subject: 'citation', reason: 'unknown_passage', raw: c });
      continue;
    }
    const match = findQuote(passage.text, c.quote);
    if (!match.ok) {
      rejected.push({ subject: 'citation', reason: QUOTE_REASON[match.reason], raw: c });
      continue;
    }
    if (out.some((v) => v.passageId === passage.id && v.start === match.start && v.end === match.end)) continue;
    out.push({ passageId: passage.id, documentId: passage.documentId, quote: passage.text.slice(match.start, match.end), start: match.start, end: match.end });
  }
  return out;
}

/** A count of days as a contract writes it: "45 days", "forty-five (45) days", and "within thirty days" in words alone. */
const daysCounted = (n: number) => (texts: string[]) => texts.some((t) => offsetsIn(t).offsets.some((o) => o.n === n));

interface Value {
  reason: ConfirmationReason;
  /** Whether it stands in any of these texts. */
  stands: (texts: string[]) => boolean;
  /** The same with the unit it is counted in, where it has one. */
  counted?: (texts: string[]) => boolean;
}

/** Each value of an item that has to stand in its quotes. */
function valuesOf(item: AnyItem): Value[] {
  const { numbers, days, dates } = valuesToCheck(item);
  return [
    ...numbers.map((n) => ({ reason: 'number_not_in_quote' as const, stands: (texts: string[]) => numberAppears(n, texts) })),
    ...days.map((n) => ({ reason: 'number_not_in_quote' as const, stands: (texts: string[]) => numberAppears(n, texts) || daysCounted(n)(texts), counted: daysCounted(n) })),
    ...dates.map((d) => ({ reason: 'date_not_in_quote' as const, stands: (texts: string[]) => dateAppears(d, texts) })),
  ];
}

const confirmationNeeded = (item: AnyItem, citations: VerifiedCitation[]): ConfirmationReason | null => {
  const quotes = citations.map((c) => c.quote);
  return valuesOf(item).find((v) => !v.stands(quotes))?.reason ?? null;
};

/** A word, to its last letter or figure: what ends a sentence is not part of it. */
const WORDS = /\S*[\p{L}\p{M}\p{N}%)]/gu;

/**
 * A quote can stop just short of what its own sentence says: "M4 Release for testing" of "M4 Release for testing: 22 June 2027." It is
 * taken on to the value, so whoever checks the fact sees the two together and isn't told that the contract's words lack it. Only where
 * the sentence gives no other date, or no other figure: beside another, the value could be another thing's, and somebody has to look.
 */
function reaching(item: AnyItem, citation: VerifiedCitation, text: string): VerifiedCitation {
  const { numbers, days, dates } = valuesToCheck(item);
  const [from, to] = sentenceSpan(text, citation.start, citation.end);
  const sentence = text.slice(from, to);
  const own = { number_not_in_quote: new Set([...numbers, ...days].map(String)), date_not_in_quote: new Set(dates) };
  const alone = { number_not_in_quote: [...numbersGiven(sentence)].every((n) => own.number_not_in_quote.has(n)), date_not_in_quote: [...datesIn(sentence)].every((d) => own.date_not_in_quote.has(d)) };
  let { start, end } = citation;
  for (const value of valuesOf(item)) {
    if (value.stands([text.slice(start, end)]) || !alone[value.reason] || !value.stands([sentence])) continue;
    const on = [...text.slice(end, to).matchAll(WORDS)].map((m): [number, number] => [start, end + m.index + m[0].length]);
    const back = [...text.slice(from, start).matchAll(/\S+/g)].map((m): [number, number] => [from + m.index, end]).reverse();
    const first = (has?: Value['stands']) => has && [...on, ...back].find(([a, b]) => has([text.slice(a, b)]));
    [start, end] = first(value.counted) ?? first(value.stands) ?? [start, end];
  }
  return start === citation.start && end === citation.end ? citation : { ...citation, start, end, quote: text.slice(start, end) };
}

/** The citations of an item, each taken on to what its sentence says of it where none of them has it yet. */
function withValues(item: AnyItem, citations: VerifiedCitation[], texts: ReadonlyMap<string, string>): VerifiedCitation[] {
  for (const [i, c] of citations.entries()) {
    if (!confirmationNeeded(item, citations)) break;
    citations = citations.with(i, reaching(item, c, texts.get(c.passageId) ?? c.quote));
  }
  return citations;
}

/** JSON with object keys sorted, so the same value always gives the same text (Postgres jsonb reorders keys). */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** A key that treats two items as the same when their kind and fields match after folding. */
export function itemKey(item: AnyItem): string {
  return `${item.kind}:${foldPlain(canonicalJson(item.fields)).toLowerCase()}`;
}

/**
 * A fingerprint of a fact's fields exactly as they stand, in hex. A link to a fact keeps it, so a
 * correction (which keeps the fact's id and key) shows as a change (docs/living-plans.md 4.4).
 */
export function factHash(item: AnyItem): string {
  return createHash('sha256').update(canonicalJson({ kind: item.kind, fields: item.fields })).digest('hex');
}

export function verifyItems(raw: (AnyItem & { citations: RawCitation[] })[], rendered: RenderedDocuments): { items: VerifiedItem[]; rejected: Rejection[] } {
  const rejected: Rejection[] = [];
  const byKey = new Map<string, VerifiedItem>();
  const texts = new Map([...rendered.passages.values()].map((p) => [p.id, p.text]));
  for (const entry of raw) {
    const { citations: rawCitations, ...item } = entry;
    if (!fieldsAreValid(item as AnyItem) || sendsElsewhere(item.fields, rendered)) {
      rejected.push({ subject: item.kind, reason: 'invalid_value', raw: entry });
      continue;
    }
    if (rawCitations.length === 0) {
      rejected.push({ subject: item.kind, reason: 'no_citation', raw: entry });
      continue;
    }
    const before = rejected.length;
    const citations = verifyCitations(rawCitations, rendered, rejected);
    if (citations.length === 0) {
      const reason = rejected[rejected.length - 1]?.reason ?? 'quote_not_found';
      rejected.splice(before);
      rejected.push({ subject: item.kind, reason, raw: entry });
      continue;
    }
    const key = itemKey(item as AnyItem);
    const existing = byKey.get(key);
    if (existing) {
      for (const c of withValues(existing, citations, texts)) if (!existing.citations.some((e) => e.passageId === c.passageId && e.start === c.start)) existing.citations.push(c);
      existing.needsConfirmation = confirmationNeeded(existing, existing.citations);
      continue;
    }
    const verified = { ...(item as AnyItem), citations: withValues(item as AnyItem, citations, texts), needsConfirmation: null } as VerifiedItem;
    verified.needsConfirmation = confirmationNeeded(verified, verified.citations);
    byKey.set(key, verified);
  }
  return { items: [...byKey.values()], rejected };
}

export function verifyFindings(
  raw: { kind: FindingKind; severity: Severity; title: string; explanation: string; citations: RawCitation[] }[],
  rendered: RenderedDocuments,
): { findings: VerifiedFinding[]; rejected: Rejection[] } {
  const rejected: Rejection[] = [];
  const findings: VerifiedFinding[] = [];
  for (const f of raw) {
    if (sendsElsewhere([f.title, f.explanation], rendered)) {
      rejected.push({ subject: 'finding', reason: 'invalid_value', raw: f });
      continue;
    }
    const citations = verifyCitations(f.citations, rendered, rejected);
    const passages = new Set(citations.map((c) => c.passageId));
    const needed = f.kind === 'contradiction' ? 2 : 1;
    if (passages.size < needed) {
      rejected.push({ subject: 'finding', reason: f.citations.length === 0 ? 'no_citation' : 'quote_not_found', raw: f });
      continue;
    }
    findings.push({ ...f, citations });
  }
  return { findings, rejected };
}

export function verifyQuestions(raw: { question: string; why: string; citations: RawCitation[] }[], rendered: RenderedDocuments): { questions: VerifiedQuestion[]; rejected: Rejection[] } {
  const rejected: Rejection[] = [];
  const questions: VerifiedQuestion[] = [];
  for (const q of raw) {
    if (sendsElsewhere([q.question, q.why], rendered)) {
      rejected.push({ subject: 'question', reason: 'invalid_value', raw: q });
      continue;
    }
    const citations = verifyCitations(q.citations, rendered, rejected);
    // A question may arise from what the documents leave out, but if it cites, a citation must hold.
    if (q.citations.length > 0 && citations.length === 0) {
      rejected.push({ subject: 'question', reason: 'quote_not_found', raw: q });
      continue;
    }
    questions.push({ ...q, citations });
  }
  return { questions, rejected };
}
