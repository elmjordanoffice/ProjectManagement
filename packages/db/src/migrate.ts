import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';
import { clientConfig, type Connection } from './connection';

/** A change to the database that could not be made. The cause says what the database refused, with values from its rows, so it is not for a log. */
export class MigrationError extends Error {
  constructor(
    readonly file: string,
    override readonly cause: unknown,
  ) {
    super(`Migration ${file} failed: ${(cause as Error).message}`);
  }
}

export const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations');

/** The names of the migrations in a folder, in the order they are applied. */
export const migrationFiles = async (dir: string = MIGRATIONS): Promise<string[]> => (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();

/** What a migration found that whoever deploys should know of: in words, and as the counts and ids that a log may keep. */
export interface MigrationNote {
  file: string;
  words: string;
  facts: Record<string, string | number>;
}

/**
 * Applies pending SQL migrations in order, each in its own transaction. Run as the owner role.
 * `dir` is for a bundled copy of this code (the container's start step), which no longer sits next to the migrations.
 * `hear` is given what a migration raises as a warning with facts, once that migration is kept.
 */
export async function migrate(to: Connection, dir: string = MIGRATIONS, hear?: (note: MigrationNote) => void): Promise<string[]> {
  const client = new pg.Client(clientConfig(to));
  const notes: Omit<MigrationNote, 'file'>[] = [];
  client.on('notice', ({ severity, message, detail }) => {
    if (severity === 'WARNING' && detail?.startsWith('{')) notes.push({ words: message ?? '', facts: JSON.parse(detail) as MigrationNote['facts'] });
  });
  await client.connect();
  const applied: string[] = [];
  try {
    await client.query(
      'create table if not exists public.schema_migration (name text primary key, applied_at timestamptz not null default now())',
    );
    const done = new Set((await client.query<{ name: string }>('select name from public.schema_migration')).rows.map((r) => r.name));
    const files = await migrationFiles(dir);
    for (const file of files) {
      if (done.has(file)) continue;
      const body = await readFile(path.join(dir, file), 'utf8');
      await client.query('begin');
      try {
        await client.query(body);
        await client.query('insert into public.schema_migration (name) values ($1)', [file]);
        await client.query('commit');
        applied.push(file);
        for (const note of notes.splice(0)) hear?.({ file, ...note });
      } catch (error) {
        await client.query('rollback');
        throw new MigrationError(file, error);
      }
    }
  } finally {
    await client.end();
  }
  return applied;
}
