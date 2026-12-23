/**
 * Ask's evidence (docs/knowledge-and-archive.md section 18.2): what the asker's own search returns
 * for the question's words and Deputy's search terms, run as the asker, so it holds nothing the
 * asker could not open (decision D5). One project's memory for "This project"; every project they
 * have a role on, the organisation's lessons and the Library, through app.search_everywhere, for "All
 * my projects".
 *
 * Ask draws on contract passages, confirmed register entries, decisions, change requests, the
 * documents sent as their reader reads them, the organisation's copy of other projects' lessons and
 * the Library's items. It never draws on stakeholder rows, the reading's issues
 * (Deputy's own words), task comments or the conversation's messages, and search never returns check-ins, stand-up answers,
 * retrospective notes, people prompts, the private review or transcripts (decision E82): those are
 * about people or are the managers' working notes. Drafts are not records yet, so they are left out.
 *
 * A message is left out before anything is read of it, of what the asker is shown beneath "nothing found"
 * too: when something said matters it has become a record, and that is what Ask cites (decision E158).
 */
import { sql, type Tx } from '@almodeer/db';
import { fitItems, type AskItem } from '@almodeer/ai';
import { termFields, type TermFields } from '../knowledge/terms';

/** What a row of the evidence is, as the answer's source chip shows it. */
export const ASK_SOURCE_KINDS = ['passage', 'entry', 'decision', 'change_request', 'outgoing', 'org_lesson', 'library'] as const;
export type AskSourceKind = (typeof ASK_SOURCE_KINDS)[number];

/** One item of the evidence as the asker's search found it, with what the source chip needs. */
export interface AskSource {
  kind: AskSourceKind;
  id: string;
  /** A passage's document; otherwise null. */
  refId: string | null;
  /** A passage's document kind, an entry's kind, a decision's kind, a document's kind, a Library item's kind. */
  sub: string | null;
  /** Null for the Library, which belongs to no project. */
  projectId: string | null;
  projectName: string | null;
  archived: boolean;
  title: string;
  /** A term's own names, so its chip reads in the asker's language; left out for anything else. What Deputy reads keeps the title. */
  fields?: TermFields;
  /** A passage's clause, an entry's or change request's number. */
  label: string | null;
  date: string | null;
}

export type AskFound = Found & {
  /** The words of the search that found it first: the question's, or one of Deputy's terms. */
  words: string;
};

type Found = {
  project_id: string | null;
  project_name: string | null;
  project_code: string | null;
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
    case 'org_lesson':
      return 'lesson shared with the organisation';
    case 'library':
      return `Library ${f.sub ?? 'item'}`;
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
  // The organisation's copy of a lesson carries the day it was recorded.
  for (const r of rows) if (r.kind === 'org_lesson' && r.sub) out.set(r.id, r.sub);
  return out;
}

export interface Evidence {
  items: AskItem[];
  /** By the item's prompt id (S1…), what its chip shows. */
  sources: Map<string, AskSource>;
}

/**
 * The search Ask runs, as the asker: the question's words and each of Deputy's terms, through
 * app.search_everywhere in the question's scope, the rows `keep` admits merged by their places (see
 * buildEvidence). Ask's "nothing found" shows these beneath it (gate item 22), every row found, so the
 * asker sees what was searched for them rather than what their own words alone find.
 */
export async function searchAsAsked(
  tx: Tx,
  scope: { projectId: string | null },
  question: string,
  terms: readonly string[],
  keep: (f: Found) => boolean = () => true,
): Promise<AskFound[]> {
  const found = new Map<string, { row: AskFound; score: number }>();
  for (const words of [question, ...terms]) {
    const rows = (
      await tx.execute<Found>(
        sql`select project_id, project_name, project_code, archived, kind, id, ref_id, title, body, label, state, sub, rank
            from app.search_everywhere(${words}, ${scope.projectId}::uuid)`,
      )
    ).rows
      .filter((r) => r.kind !== 'message' && keep(r))
      .sort((a, b) => b.rank - a.rank || a.id.localeCompare(b.id));
    rows.forEach((row, place) => {
      const key = `${row.kind}:${row.id}`;
      const seen = found.get(key);
      if (seen) seen.score += 1 / (place + 1);
      else found.set(key, { row: { ...row, words }, score: 1 / (place + 1) });
    });
  }
  return [...found.values()]
    .sort((a, b) => b.score - a.score || Number(a.row.archived) - Number(b.row.archived) || a.row.id.localeCompare(b.row.id))
    .map((f) => f.row);
}

/**
 * Searches as the asker with the question's words and each term, and keeps the best items. One
 * search's ranks cannot be compared with another's, so each item scores by its place in each search
 * that found it (1 for the first, 1/2 for the second…), summed: the best of every term comes before
 * the many items a broad term finds, and an item several searches find rises.
 */
export async function buildEvidence(tx: Tx, scope: { projectId: string | null }, question: string, terms: readonly string[]): Promise<Evidence> {
  const ordered = await searchAsAsked(tx, scope, question, terms, drawable);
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
  const names = await termFields(tx, items.flatMap((it) => (byId.get(it.id)!.kind === 'library' && byId.get(it.id)!.sub === 'term' ? [it.id] : [])));
  for (const it of items) {
    const f = byId.get(it.id)!;
    sources.set(it.ref, {
      kind: f.kind as AskSourceKind,
      id: f.id,
      refId: f.kind === 'passage' ? f.ref_id : null,
      sub: f.kind === 'org_lesson' ? 'lesson' : f.sub,
      projectId: f.project_id,
      projectName: f.project_name,
      archived: f.archived,
      title: f.title,
      ...(names.has(f.id) ? { fields: names.get(f.id)! } : {}),
      label: f.label,
      date: it.date,
    });
  }
  return { items, sources };
}
