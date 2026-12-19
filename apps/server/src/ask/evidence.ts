/**
 * Ask's evidence (docs/knowledge-and-archive.md section 18.2): what the asker's own search returns
 * for the question's words and Deputy's search terms, run as the asker, so it holds nothing the
 * asker could not open (decision D5). One project's memory for "This project"; every project they
 * have a role on, through app.search_everywhere, for "All my projects".
 *
 * Ask draws on contract passages, confirmed register entries, decisions, change requests and the
 * documents sent as their reader reads them. It never draws on stakeholder rows, the reading's issues
 * (Deputy's own words) or task comments, and search never returns check-ins, stand-up answers,
 * retrospective notes, people prompts, the private review or transcripts (decision E82): those are
 * about people or are the managers' working notes. Drafts are not records yet, so they are left out.
 */
import { sql, type Tx } from '@almodeer/db';
import { fitItems, type AskItem } from '@almodeer/ai';

/** What a row of the evidence is, as the answer's source chip shows it. */
export const ASK_SOURCE_KINDS = ['passage', 'entry', 'decision', 'change_request', 'outgoing'] as const;
export type AskSourceKind = (typeof ASK_SOURCE_KINDS)[number];

/** One item of the evidence as the asker's search found it, with what the source chip needs. */
export interface AskSource {
  kind: AskSourceKind;
  id: string;
  /** A passage's document; otherwise null. */
  refId: string | null;
  /** A passage's document kind, an entry's kind, a decision's kind, a document's kind. */
  sub: string | null;
  projectId: string;
  projectName: string;
  archived: boolean;
  title: string;
  /** A passage's clause, an entry's or change request's number. */
  label: string | null;
  date: string | null;
}

type Found = {
  project_id: string;
  project_name: string;
  archived: boolean;
  kind: string;
  id: string;
  ref_id: string | null;
  title: string;
  body: string | null;
  label: string | null;
  state: string | null;
  sub: string | null;
  rank: number;
};

/** What each kind is called in the prompt. */
function kindWords(f: Found): string {
  switch (f.kind) {
    case 'passage':
      return `${f.sub ?? 'document'} passage`;
    case 'entry':
      return f.sub ?? 'register entry';
    case 'change_request':
      return 'change request';
    case 'outgoing':
      return 'document sent';
    default:
      return f.kind;
  }
}

/** Whether a row found may be drawn on (the module's comment says why). */
function drawable(f: Found): boolean {
  if (!(ASK_SOURCE_KINDS as readonly string[]).includes(f.kind)) return false;
  if (f.kind === 'entry') return f.state !== 'draft';
  if (f.kind === 'outgoing') return f.state === 'sent';
  return true;
}

/** Each row's date, computed by code from its own columns, read as the asker. */
async function datesOf(tx: Tx, rows: readonly Found[]): Promise<Map<string, string>> {
  const ids = (kind: string) => rows.filter((r) => r.kind === kind).map((r) => r.id);
  const out = new Map<string, string>();
  const read = async (query: ReturnType<typeof sql>) => {
    for (const r of (await tx.execute<{ id: string; on: string | null }>(query)).rows) if (r.on) out.set(r.id, r.on);
  };
  const entries = ids('entry');
  if (entries.length) await read(sql`select id, coalesce(raised_on, confirmed_at::date)::text as on from register_entry where id = any(${sql.param(entries)}::uuid[])`);
  const decisions = ids('decision');
  if (decisions.length) await read(sql`select id, coalesce(decided_on, raised_on)::text as on from decision where id = any(${sql.param(decisions)}::uuid[])`);
  const requests = ids('change_request');
  if (requests.length) await read(sql`select id, received_on::text as on from change_request where id = any(${sql.param(requests)}::uuid[])`);
  const sent = ids('outgoing');
  if (sent.length) await read(sql`select id, sent_on::text as on from outgoing where id = any(${sql.param(sent)}::uuid[])`);
  return out;
}

export interface Evidence {
  items: AskItem[];
  /** By the item's prompt id (S1…), what its chip shows. */
  sources: Map<string, AskSource>;
}

/**
 * Searches as the asker with the question's words and each term, and keeps the best items: those
 * found by the most searches first, then the best ranked, active projects before archived ones.
 */
export async function buildEvidence(tx: Tx, scope: { projectId: string | null }, question: string, terms: readonly string[]): Promise<Evidence> {
  const found = new Map<string, { row: Found; hits: number; rank: number }>();
  for (const words of [question, ...terms]) {
    const rows = (
      await tx.execute<Found>(
        sql`select project_id, project_name, archived, kind, id, ref_id, title, body, label, state, sub, rank
            from app.search_everywhere(${words}, ${scope.projectId}::uuid)`,
      )
    ).rows.filter(drawable);
    for (const row of rows) {
      const key = `${row.kind}:${row.id}`;
      const seen = found.get(key);
      if (seen) {
        seen.hits++;
        seen.rank = Math.max(seen.rank, row.rank);
      } else found.set(key, { row, hits: 1, rank: row.rank });
    }
  }
  const ordered = [...found.values()]
    .sort((a, b) => Number(a.row.archived) - Number(b.row.archived) || b.hits - a.hits || b.rank - a.rank || a.row.id.localeCompare(b.row.id))
    .map((f) => f.row);
  const dates = await datesOf(tx, ordered);
  const candidates = ordered.map((f) => ({
    id: f.id,
    kind: kindWords(f),
    project: f.project_name,
    date: dates.get(f.id) ?? null,
    title: f.title,
    clause: f.kind === 'passage' ? f.label : null,
    // A passage is quoted from its own text; a record from its searchable fields, its title first.
    text: f.kind === 'passage' ? (f.body ?? '') : [f.title, f.body].filter(Boolean).join('\n'),
  }));
  const items = fitItems(candidates);
  const byId = new Map(ordered.map((f) => [f.id, f]));
  const sources = new Map<string, AskSource>();
  for (const it of items) {
    const f = byId.get(it.id)!;
    sources.set(it.ref, {
      kind: f.kind as AskSourceKind,
      id: f.id,
      refId: f.kind === 'passage' ? f.ref_id : null,
      sub: f.sub,
      projectId: f.project_id,
      projectName: f.project_name,
      archived: f.archived,
      title: f.title,
      label: f.label,
      date: it.date,
    });
  }
  return { items, sources };
}
