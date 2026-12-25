import type pg from 'pg';

/**
 * The keys of stored files that stand somewhere in the database, in any column or inside any document, where the list of
 * what holds a file (`file_key_column`) doesn't look. It must be none: such a file can be taken out of storage while it is needed.
 */
export async function namedUnknown(owner: pg.Client): Promise<string[]> {
  const tables = (await owner.query<{ name: string }>("select table_name as name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'")).rows;
  const where = new Map<string, string>();
  for (const { name } of tables) {
    const found = await owner.query<{ key: string }>(`select distinct m[1] as key from public."${name}" t, regexp_matches(to_jsonb(t)::text, '([0-9a-f]{8}-[0-9a-f-]{27}/[0-9a-f]{64})', 'g') m`);
    for (const { key } of found.rows) where.set(key, name);
  }
  if (where.size === 0) throw new Error('no stored file is named at all, so this proves nothing');
  const held = new Set((await owner.query<{ key: string }>('select app.file_keys_in_use($1) as key', [[...where.keys()]])).rows.map(({ key }) => key));
  return [...where].filter(([key]) => !held.has(key)).map(([, name]) => name);
}
