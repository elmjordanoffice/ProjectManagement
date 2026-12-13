/**
 * Writes Wadi Ghaim refill app's history up to Sprint 4 on 10 March 2027 (apps/server/test/fixtures/
 * wadi-ghaim.ts): the project, its people, outline, baseline, releases, backlog and four sprints,
 * played day by day through the database's own functions as each person, with the status rule run
 * after each day's changes. The ceremonies follow with fixture-wadi-ghaim-ceremonies.ts. Run with the
 * server's own environment and the database owner's connection. Development and CI only.
 */
import pg from 'pg';
import { createDb, createPool } from '@almodeer/db';
import { roleUrl } from '../../../packages/db/scripts/env';
import { loadEnv } from '../src/env';
import { playWadiGhaim } from '../test/fixtures/wadi-ghaim';

if (process.env.NODE_ENV === 'production') throw new Error('The demo fixtures are for development and CI only.');
const env = loadEnv(process.env);
const owner = new pg.Client({ connectionString: process.env.DATABASE_OWNER_URL ?? roleUrl('owner') });
await owner.connect();
const pool = createPool(env.DATABASE_URL);
try {
  const ids = await playWadiGhaim({ db: createDb(pool), owner: (text, params) => owner.query(text, params) }, 'demo');
  console.log(`Played Wadi Ghaim refill app’s history to 10 March 2027: project ${ids.project}.`);
} finally {
  await owner.end();
  await pool.end();
}
