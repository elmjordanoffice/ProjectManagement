/**
 * Writes the recordings the end-to-end server replays when the project manager asks Deputy to read
 * the demo documents. The answers are the HAND-WRITTEN ones in fixtures/demo-reading.ts, recorded
 * under the model name "hand-written-e2e-fixture", which the server is told to use. The documents
 * are loaded from the freshly seeded database exactly as the server loads them, so the recordings'
 * keys match the server's requests.
 *
 *   tsx scripts/ai-recordings.ts <database url> <recordings dir>
 */
import pg from 'pg';
import { readDocuments, RecordingProvider, type AiProvider, type AiRequest, type AiResponse, type SourceDocument } from '@almodeer/ai';
import { DEMO_READING } from '../fixtures/demo-reading';

const E2E_MODEL = 'hand-written-e2e-fixture';
const DEMO_PROJECT = '01a2309e-27e8-727b-948b-9670cde03c71';

class HandWritten implements AiProvider {
  readonly name = 'hand-written';
  readonly model = E2E_MODEL;

  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    const answer = DEMO_READING[request.task as keyof typeof DEMO_READING];
    if (!answer) throw new Error(`No hand-written answer for ${request.task}`);
    return {
      output: request.schema.parse(answer(request.documents)),
      model: this.model,
      usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
      replayed: false,
    };
  }
}

async function demoDocuments(url: string): Promise<SourceDocument[]> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    // The same order and fields as reading.start and the pipeline's loadDocuments.
    const docs = (
      await client.query<{ id: string; title: string; kind: SourceDocument['kind']; language: 'en' | 'ar' }>(
        `select id, title, kind, language from source_document where project_id = $1 and status = 'parsed'
         order by array_position(array['contract','annex','rfp','proposal','minutes','message','other','answer']::document_kind[], kind), created_at`,
        [DEMO_PROJECT],
      )
    ).rows;
    const passages = (
      await client.query<{ id: string; document_id: string; clause_ref: string | null; heading: string | null; page_start: number; text: string }>(
        `select id, document_id, clause_ref, heading, page_start, text from passage where document_id = any($1::uuid[]) order by document_id, ordinal`,
        [docs.map((d) => d.id)],
      )
    ).rows;
    return docs.map((d) => ({
      id: d.id,
      title: d.title,
      kind: d.kind,
      language: d.language,
      passages: passages.filter((p) => p.document_id === d.id).map((p) => ({ id: p.id, clauseRef: p.clause_ref, heading: p.heading, pageStart: p.page_start, text: p.text })),
    }));
  } finally {
    await client.end();
  }
}

const [url, dir] = process.argv.slice(2);
if (!url || !dir) throw new Error('Usage: tsx scripts/ai-recordings.ts <database url> <recordings dir>');
const documents = await demoDocuments(url);
const reading = await readDocuments(new RecordingProvider(new HandWritten(), dir), documents, 'en', { effort: 'high' });
process.stdout.write(
  `Recorded hand-written answers: ${reading.items.length} facts, ${reading.findings.length} issues, ${reading.questions.length} questions, ${reading.rejected.length} rejected.\n`,
);
