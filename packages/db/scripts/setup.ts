/**
 * Creates the database roles and the database for local work and CI, then migrates it.
 * Development only: production roles and passwords are created by the hosting setup.
 * Usage: pnpm db:setup [--database name] [--reset]
 */
import pg from 'pg';
import { migrate } from '../src/migrate';
import { env, roleUrl } from './env';

const args = process.argv.slice(2);
const dbArg = args.indexOf('--database');
const database = dbArg >= 0 ? args[dbArg + 1]! : env.database;
const reset = args.includes('--reset');

if (process.env.NODE_ENV === 'production') {
  throw new Error('db:setup is for development and CI only.');
}
if (!/^[a-z_][a-z0-9_]*$/.test(database)) throw new Error('Invalid database name');

/**
 * Waits a moment for connections that are closing. A pool says it has ended before its connections have, and one cut off
 * then is an error that a test run stops for. Whoever still holds one after two seconds is cut off.
 */
async function connectionsGone(admin: pg.Client, name: string): Promise<void> {
  for (const until = Date.now() + 2_000; Date.now() < until; await new Promise((resolve) => setTimeout(resolve, 20))) {
    const open = await admin.query("select 1 from pg_stat_activity where datname = $1 and backend_type = 'client backend' limit 1", [name]);
    if (open.rowCount === 0) return;
  }
}

export async function setup(name: string, fresh: boolean): Promise<void> {
  const admin = new pg.Client({ connectionString: env.superuserUrl });
  await admin.connect();
  try {
    for (const role of ['owner', 'app', 'auth'] as const) {
      const r = `almodeer_${role}`;
      const exists = await admin.query('select 1 from pg_roles where rolname = $1', [r]);
      if (exists.rowCount === 0) {
        await admin.query(`create role ${r} login password '${r}' nobypassrls`);
      }
    }
    if (fresh) {
      await connectionsGone(admin, name);
      await admin.query(`drop database if exists ${name} with (force)`);
    }
    const db = await admin.query('select 1 from pg_database where datname = $1', [name]);
    if (db.rowCount === 0) await admin.query(`create database ${name} owner almodeer_owner`);
  } finally {
    await admin.end();
  }
  const applied = await migrate(roleUrl('owner', name), undefined, ({ file, words, facts }) => console.warn(`${file}: ${words} ${JSON.stringify(facts)}`));
  console.log(`Database ${name}: ${applied.length ? `applied ${applied.join(', ')}` : 'up to date'}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await setup(database, reset);
}
