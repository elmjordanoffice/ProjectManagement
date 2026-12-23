import { sql, type Tx } from '@almodeer/db';

/** A term's own names; a page shows the one in its reader's language (`termName` in packages/i18n). */
export interface TermFields {
  english: string;
  arabic: string;
}

/** The names of the terms among these Library items, read as the caller. */
export async function termFields(tx: Tx, ids: readonly string[]): Promise<Map<string, TermFields>> {
  if (ids.length === 0) return new Map();
  const rows = (
    await tx.execute<{ id: string; english: string | null; arabic: string | null }>(
      sql`select id, fields->>'english' as english, fields->>'arabic' as arabic from knowledge_item where kind = 'term' and id = any(${sql.param([...ids])}::uuid[])`,
    )
  ).rows;
  return new Map(rows.map((r) => [r.id, { english: r.english ?? '', arabic: r.arabic ?? '' }]));
}
