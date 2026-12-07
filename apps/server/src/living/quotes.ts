/**
 * Quotes the manager picks from the contract for the contract basics and for a rule from a clause.
 * A quote is stored only when it is in its passage word for word, at the offsets found there, as a
 * citation of the row it supports (the database checks it again: app.check_citation and
 * app.check_own_citations).
 */
import { findQuote } from '@almodeer/documents';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';

export type PassageRow = {
  id: string;
  text: string;
  clause_ref: string | null;
  language: 'en' | 'ar';
  document_title: string;
};

/** A passage of one of the project's documents, or a refusal. */
export async function passageOf(tx: Tx, projectId: string, passageId: string): Promise<PassageRow> {
  const row = (
    await tx.execute<PassageRow>(
      sql`select p.id, p.text, p.clause_ref, d.language, d.title as document_title
          from passage p join source_document d on d.id = p.document_id
          where p.id = ${passageId} and d.project_id = ${projectId}`,
    )
  ).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

/** The quote exactly as the passage has it, with its offsets, or a refusal naming why. */
export function exactQuote(passage: PassageRow, quote: string): { quote: string; start: number; end: number } {
  const found = findQuote(passage.text, quote);
  if (!found.ok) throw new TRPCError({ code: 'BAD_REQUEST', message: found.reason === 'too_short' ? 'quoteTooShort' : 'quoteNotFound' });
  return { quote: passage.text.slice(found.start, found.end), start: found.start, end: found.end };
}

/**
 * Stores a quote as a citation of a row, before the row itself is written. The same quote of the
 * same row is stored once: confirming again with it keeps its id, so documents that cite it still do.
 */
export async function storeQuote(
  tx: Tx,
  projectId: string,
  subject: { type: 'contract_setup' | 'due_rule'; id: string },
  passage: PassageRow,
  quote: string,
): Promise<string> {
  const exact = exactQuote(passage, quote);
  const existing = (
    await tx.execute<{ id: string }>(
      sql`select id from citation where subject_type = ${subject.type} and subject_id = ${subject.id} and passage_id = ${passage.id}
            and start_offset = ${exact.start} and end_offset = ${exact.end} limit 1`,
    )
  ).rows[0];
  if (existing) return existing.id;
  return (
    await tx.execute<{ id: string }>(
      sql`insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
          values (app.uuidv7(), app.org_id(), ${projectId}, ${subject.type}, ${subject.id}, ${passage.id}, ${exact.quote}, ${exact.start}, ${exact.end})
          returning id`,
    )
  ).rows[0]!.id;
}

const BOUNDARY = /[.;!?\n؛؟]/;
/** A quote shown around a figure stays short enough to read at a glance. */
const AROUND = 160;

/**
 * The sentence a span sits in, exactly as the passage has it: from the punctuation before it to the
 * punctuation after it. A long sentence is cut at the nearest spaces, so the quote is still the
 * passage's own words and still contains the span.
 */
export function sentenceAround(text: string, start: number, end: number): string {
  const endsSentence = (i: number) => BOUNDARY.test(text[i]!) && (i + 1 >= text.length || /\s/.test(text[i + 1]!));
  let left = 0;
  for (let i = start - 1; i >= 0; i--) {
    if (endsSentence(i)) {
      left = i + 1;
      break;
    }
  }
  let right = text.length;
  for (let j = end; j < text.length; j++) {
    if (endsSentence(j)) {
      right = j + 1;
      break;
    }
  }
  if (start - left > AROUND) {
    const space = text.indexOf(' ', start - AROUND);
    if (space >= 0 && space < start) left = space + 1;
  }
  if (right - end > AROUND) {
    const space = text.lastIndexOf(' ', end + AROUND);
    if (space >= end) right = space;
  }
  return text.slice(left, right).trim();
}
