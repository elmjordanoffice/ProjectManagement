/**
 * The quotes facts rest on and the reading they come from, shared by the review of what was read
 * and by the contract's dates and money. Only the managers read them; row-level security keeps it so.
 */
import { sql, type Tx } from '@almodeer/db';
import type { DocumentKind } from '@almodeer/domain';

export interface CitationView {
  /** The quote's own id, which a link to a fact names (FactLink.citationIds). */
  citationId: string;
  passageId: string;
  documentId: string;
  documentTitle: string;
  documentKind: DocumentKind;
  /** The language of the passage's document, so the app marks the quote's language for screen readers. */
  language: 'en' | 'ar';
  clauseRef: string | null;
  heading: string | null;
  page: number;
  quote: string;
  /** Where the quote sits in the passage text, so the app can highlight it. */
  start: number;
  end: number;
  passageText: string;
}

/** The project's latest reading: the latest that finished, or the latest started. */
export async function latestRun(tx: Tx, projectId: string, succeeded: boolean): Promise<string | null> {
  const rows = await tx.execute<{ id: string }>(
    succeeded
      ? sql`select id from extraction_run where project_id = ${projectId} and status = 'succeeded' order by finished_at desc nulls last limit 1`
      : sql`select id from extraction_run where project_id = ${projectId} order by created_at desc limit 1`,
  );
  return rows.rows[0]?.id ?? null;
}

/** The quotes each subject rests on, in reading order: the contract first, then its annexes and the rest. */
export async function citationsFor(
  tx: Tx,
  type: 'contract_item' | 'finding' | 'question' | 'contract_setup' | 'due_rule' | 'register_entry' | 'stakeholder' | 'communication_item' | 'decision',
  ids: string[],
): Promise<Map<string, CitationView[]>> {
  const out = new Map<string, CitationView[]>();
  if (ids.length === 0) return out;
  const rows = (
    await tx.execute<{
      citation_id: string; subject_id: string; passage_id: string; document_id: string; title: string; kind: DocumentKind; language: 'en' | 'ar'; clause_ref: string | null;
      heading: string | null; page_start: number; quote: string; start_offset: number; end_offset: number; text: string;
    }>(sql`select c.id as citation_id, c.subject_id, c.passage_id, p.document_id, d.title, d.kind, d.language, p.clause_ref, p.heading, p.page_start, c.quote, c.start_offset, c.end_offset, p.text
           from citation c join passage p on p.id = c.passage_id join source_document d on d.id = p.document_id
           where c.subject_type = ${type} and c.subject_id = any(${sql.param(ids)}::uuid[])
           order by array_position(array['contract','annex','rfp','proposal','minutes','message','other','answer']::document_kind[], d.kind), d.created_at, p.ordinal, c.start_offset`)
  ).rows;
  for (const r of rows) {
    const list = out.get(r.subject_id) ?? [];
    list.push({
      citationId: r.citation_id,
      passageId: r.passage_id, documentId: r.document_id, documentTitle: r.title, documentKind: r.kind, language: r.language, clauseRef: r.clause_ref,
      heading: r.heading, page: r.page_start, quote: r.quote, start: r.start_offset, end: r.end_offset, passageText: r.text,
    });
    out.set(r.subject_id, list);
  }
  return out;
}
