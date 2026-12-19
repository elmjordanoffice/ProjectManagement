/**
 * The quotes facts rest on and the reading they come from, shared by the review of what was read
 * and by the contract's dates and money. Only the managers read them; row-level security keeps it so.
 */
import { sql, type Tx } from '@almodeer/db';
import { PROMPT_VERSIONS } from '@almodeer/ai';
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

/**
 * Queues a reading of every parsed document of the project, answers included, as the person in the
 * transaction, in their language. Says why not when a reading is already under way or nothing is
 * parsed yet; Deputy being set up is the caller's to check.
 */
export async function queueReading(tx: Tx, orgId: string, projectId: string): Promise<{ runId: string } | { refused: 'readingInProgress' | 'noDocuments' }> {
  // Two requests at once queue one reading: the second waits here and then finds the first's.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${projectId} || ':reading', 0))`);
  const busy = (await tx.execute(sql`select 1 from extraction_run where project_id = ${projectId} and status in ('queued', 'running')`)).rows.length > 0;
  if (busy) return { refused: 'readingInProgress' };
  const docs = (
    await tx.execute<{ id: string }>(
      sql`select id from source_document where project_id = ${projectId} and status = 'parsed' and purpose = 'source'
          order by array_position(array['contract','annex','rfp','proposal','minutes','message','other','answer']::document_kind[], kind), created_at`,
    )
  ).rows.map((r) => r.id);
  if (docs.length === 0) return { refused: 'noDocuments' };
  const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
  await tx.execute(sql`insert into extraction_run (id, org_id, project_id, document_ids, language, prompt_versions, requested_by)
                       values (${id}, ${orgId}, ${projectId}, ${sql.param(docs)}::uuid[], (select locale from app_user where id = app.user_id()),
                               ${JSON.stringify(PROMPT_VERSIONS)}::jsonb, app.user_id())`);
  await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${orgId}, 'read_documents', ${id}, app.user_id())`);
  return { runId: id };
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
