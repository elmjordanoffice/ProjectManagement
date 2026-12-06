/**
 * Checks every citation the model gives against the passage it names (docs/architecture.md
 * section 5.2). A citation whose quote is not in its passage word for word is dropped and
 * recorded; an item left with no verified citation is rejected and never shown as a fact. Numbers
 * and dates must appear in a verified quote, or the item is marked as needing confirmation.
 */
import { createHash } from 'node:crypto';
import { dateAppears, findQuote, foldPlain, numberAppears } from '@almodeer/documents';
import {
  fieldsAreValid,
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

function confirmationNeeded(item: AnyItem, citations: VerifiedCitation[]): ConfirmationReason | null {
  const quotes = citations.map((c) => c.quote);
  const { numbers, dates } = valuesToCheck(item);
  if (numbers.some((n) => !numberAppears(n, quotes))) return 'number_not_in_quote';
  if (dates.some((d) => !dateAppears(d, quotes))) return 'date_not_in_quote';
  return null;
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
  for (const entry of raw) {
    const { citations: rawCitations, ...item } = entry;
    if (!fieldsAreValid(item as AnyItem)) {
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
      for (const c of citations) if (!existing.citations.some((e) => e.passageId === c.passageId && e.start === c.start)) existing.citations.push(c);
      existing.needsConfirmation = confirmationNeeded(existing, existing.citations);
      continue;
    }
    const verified = { ...(item as AnyItem), citations, needsConfirmation: null } as VerifiedItem;
    verified.needsConfirmation = confirmationNeeded(verified, citations);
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
