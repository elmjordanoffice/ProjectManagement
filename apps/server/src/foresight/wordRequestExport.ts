/**
 * A request for word to another party (docs/foresight.md section 8; decision E102), laid out as the frozen copy
 * every outgoing document has: Word or PDF, in English or Arabic, from the records its content names, with no
 * quote and no person of ours apart from who approved it. A closure pack prints it as its other documents
 * (docs/closure-and-portfolio.md section 4.5), so a sent request for word can be handed over.
 */
import { sql, type Tx } from '@almodeer/db';
import { formatDate, interpolate, messages, wordRequest, type Locale } from '@almodeer/i18n';
import type { ExportDoc } from '../exports/render';
import { clockIn, dayOrNone } from '../plan/clock';

/** What a request for word holds, as Not heard yet composes it (apps/server/src/routers/notHeard.ts). */
export interface WordRequestContent {
  /** Its name then. A message kept before they named it has none. */
  project?: string;
  party: { id: string; name: string };
  records: { kind: string; id: string; name: string; on: string; lastWordOn: string | null; clause: string | null }[];
}

export type WordRequestRow = {
  id: string;
  project_id: string;
  sequence: number;
  title: string;
  language: Locale;
  status: 'draft' | 'approved' | 'sent' | 'cancelled';
  content: WordRequestContent;
  sent_on: string | null;
  approved_by: string | null;
  /** The project's day it was approved. */
  approved_on: string | null;
  project: string;
  code: string;
  organisation: string;
  /** The latest approval is of exactly this content. */
  matches: boolean;
};

/** A request for word the caller reads as a manager, under row-level security; undefined otherwise. */
export async function readWordRequest(tx: Tx, id: string, pinned: string | undefined): Promise<WordRequestRow | undefined> {
  const row = (
    await tx.execute<Omit<WordRequestRow, 'approved_on'> & { approved_at: Date | null; time_zone: string }>(
      sql`select o.id, o.project_id, o.sequence, o.title, o.language::text as language, o.status::text as status, o.content, o.sent_on::text, u.name as approved_by,
                 o.approved_at, pr.time_zone, pr.name as project, pr.code, g.name as organisation,
                 coalesce((select a.content_hash from outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1) = o.content_hash, false) as matches
          from outgoing o join project pr on pr.id = o.project_id join organisation g on g.id = o.org_id left join app_user u on u.id = o.approved_by
          where o.id = ${id} and o.kind::text = 'word_request' and app.manages_project(o.project_id)`,
    )
  ).rows[0];
  if (!row) return undefined;
  const { approved_at, time_zone, ...rest } = row;
  return { ...rest, approved_on: dayOrNone(clockIn(time_zone, pinned), approved_at) };
}

/** The request's frozen copy in one language: who it is to, and what the message said (`wordRequest`), signed by whoever approved it where the reader may know. */
export function layoutWordRequest(
  row: Pick<WordRequestRow, 'status' | 'content' | 'sent_on' | 'approved_by' | 'approved_on' | 'project' | 'code' | 'organisation'>,
  language: Locale,
): ExportDoc {
  const m = messages(language);
  const doc = m.outgoingDoc;
  const said = wordRequest(language, row.content, row.approved_by);
  const paragraph = (text: string) => ({ type: 'paragraph' as const, text, sources: null });
  const date = (iso: string) => formatDate(language, iso, 'long');
  const status =
    row.status === 'sent' && row.sent_on
      ? interpolate(doc.sent, { date: date(row.sent_on) })
      : row.status === 'approved' && row.approved_on
        ? interpolate(doc.approved, { name: row.approved_by ?? '', date: date(row.approved_on) })
        : doc.draft;
  return {
    language,
    title: said.subject,
    meta: [`${doc.project}: ${row.project} (${row.code})`, `${doc.from}: ${row.organisation}`, `${doc.to}: ${row.content.party.name}`, status],
    sections: [
      {
        heading: '',
        blocks: [
          ...said.before.map(paragraph),
          { type: 'list', items: said.lines.map((text) => ({ text, sources: null })) },
          ...said.after.flatMap((text) => text.split('\n')).map(paragraph),
        ],
      },
    ],
    footer: m.exports.preparedWith,
    landscape: false,
  };
}
