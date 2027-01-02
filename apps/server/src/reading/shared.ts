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

/**
 * The reading that holds: the newest that finished. This is the one place that says so for the server; the database says the same in
 * app.confirmed_facts, app.my_party_terms and the check of an acceptance by silence.
 */
const holding = (projectId: string) => sql`(select id from extraction_run where project_id = ${projectId} and status = 'succeeded' order by finished_at desc nulls last, id desc limit 1)`;

/** The reading that holds, or null before any has finished. */
export async function latestRun(tx: Tx, projectId: string): Promise<string | null> {
  return (await tx.execute<{ id: string | null }>(sql`select ${holding(projectId)} as id`)).rows[0]!.id;
}

/**
 * Whether an item of the contract still counts: the reading that holds found it, or somebody added it by hand. What an earlier
 * reading found keeps its confirmation, and doesn't count: the reading that holds found the same again, or the contract no longer
 * says it. `item` is what the query calls `contract_item`.
 */
export const inForce = (projectId: string, item = sql`contract_item`) => sql`(${item}.origin = 'manual' or ${item}.run_id = ${holding(projectId)})`;

/** Whether an item is a fact as the contract stands: confirmed, and still in force. Every list of facts asks this. */
export const confirmedNow = (projectId: string, item = sql`contract_item`) => sql`(${item}.review_status in ('confirmed', 'corrected') and ${inForce(projectId, item)})`;

/**
 * The reading whose facts are shown and checked: the latest that finished. Before any has, it is the one under way, from
 * the moment its facts are found, so nobody waits for the rest of it to begin.
 */
export async function shownRun(tx: Tx, projectId: string): Promise<string | null> {
  const rows = await tx.execute<{ id: string }>(
    sql`select id from extraction_run
        where project_id = ${projectId} and (status = 'succeeded' or (status in ('queued', 'running') and step <> 'extract'))
        order by status = 'succeeded' desc, finished_at desc nulls last, created_at desc limit 1`,
  );
  return rows.rows[0]?.id ?? null;
}

/** Runs what copies decisions from one reading into another. The audit trail already holds them (app.audit_reading). */
export async function carrying(tx: Tx, copy: () => Promise<void>): Promise<void> {
  await tx.execute(sql`select set_config('app.carrying', 'on', true)`);
  await copy();
  await tx.execute(sql`select set_config('app.carrying', '', true)`);
}

/**
 * Queues a reading of every parsed document of the project, the answers that still stand included, as the person in the
 * transaction, in their language. Where the latest reading stopped partway and was of these same
 * documents, the new one goes on from there with its facts, and pays for no step twice. Says why not when a reading is already under way or nothing is
 * parsed yet; Deputy being set up is the caller's to check.
 */
export async function queueReading(tx: Tx, orgId: string, projectId: string): Promise<{ runId: string } | { refused: 'readingInProgress' | 'noDocuments' }> {
  // Two requests at once queue one reading: the second waits here and then finds the first's.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${projectId} || ':reading', 0))`);
  const busy = (await tx.execute(sql`select 1 from extraction_run where project_id = ${projectId} and status in ('queued', 'running')`)).rows.length > 0;
  if (busy) return { refused: 'readingInProgress' };
  const docs = (
    await tx.execute<{ id: string }>(
      sql`select id from source_document d where project_id = ${projectId} and status = 'parsed' and purpose = 'source'
            and (kind <> 'answer' or exists (select 1 from question q where q.answer_document_id = d.id))
          order by array_position(array['contract','annex','rfp','proposal','minutes','message','other','answer']::document_kind[], kind), created_at`,
    )
  ).rows.map((r) => r.id);
  if (docs.length === 0) return { refused: 'noDocuments' };
  const latest = (
    await tx.execute<{ id: string; step: string; same: boolean }>(
      sql`select id, step, document_ids @> ${sql.param(docs)}::uuid[] and document_ids <@ ${sql.param(docs)}::uuid[] as same
          from extraction_run where project_id = ${projectId} and status = 'succeeded' order by finished_at desc nulls last limit 1`,
    )
  ).rows[0];
  const stopped = latest && latest.step !== 'done' && latest.same ? latest : null;
  const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
  await tx.execute(sql`insert into extraction_run (id, org_id, project_id, document_ids, language, prompt_versions, requested_by, step, continues)
                       values (${id}, ${orgId}, ${projectId}, ${sql.param(docs)}::uuid[], coalesce((select locale from app_user where id = app.user_id()), 'en'),
                               ${JSON.stringify(PROMPT_VERSIONS)}::jsonb, app.user_id(), ${stopped?.step ?? 'extract'}, ${stopped?.id ?? null})`);
  if (stopped) await copyFound(tx, stopped.id, id);
  await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${orgId}, 'read_documents', ${id}, app.user_id())`);
  return { runId: id };
}

/**
 * Gives a reading what the one it goes on from had found: its facts as they were read, and its issues where they were
 * looked for, each with its quotes. The decisions made on them come over when it finishes (pipeline.ts, carryReviews).
 */
async function copyFound(tx: Tx, from: string, to: string): Promise<void> {
  await tx.execute(sql`insert into contract_item (id, org_id, project_id, run_id, kind, ordinal, fields, origin, needs_confirmation, same_as)
                       select app.uuidv7(), org_id, project_id, ${to}, kind, ordinal, coalesce(extracted_fields, fields), origin, needs_confirmation, same_as from contract_item where run_id = ${from}`);
  await tx.execute(sql`insert into finding (id, org_id, project_id, run_id, ordinal, kind, severity, title, explanation)
                       select app.uuidv7(), org_id, project_id, ${to}, ordinal, kind, severity, title, explanation from finding where run_id = ${from}`);
  // Both number what they found in the order it was read, so a quote finds its new subject by its number.
  for (const [type, table] of [['contract_item', sql`contract_item`], ['finding', sql`finding`]] as const) {
    await tx.execute(sql`insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
                         select app.uuidv7(), c.org_id, c.project_id, c.subject_type, n.id, c.passage_id, c.quote, c.start_offset, c.end_offset
                         from citation c join ${table} o on o.id = c.subject_id and o.run_id = ${from} join ${table} n on n.run_id = ${to} and n.ordinal = o.ordinal
                         where c.subject_type = ${type}`);
  }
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
