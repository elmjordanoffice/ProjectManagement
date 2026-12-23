/**
 * Writes the shells of the fixture projects the sponsor's journeys use (apps/e2e/fixtures/second-
 * project.ts): no route creates a project in this phase, so the database's owner writes them, as the
 * demo is seeded. Their Schedule is then made through the API. Development and CI only.
 */
import pg from 'pg';
import { roleUrl } from '../../../packages/db/scripts/env';
import { insertShells } from '../../e2e/fixtures/second-project';

if (process.env.NODE_ENV === 'production') throw new Error('The fixture projects are for development and CI only.');
const client = new pg.Client({ connectionString: process.env.DATABASE_OWNER_URL ?? roleUrl('owner') });
await client.connect();
try {
  await insertShells((text, params) => client.query(text, params as unknown[]));
  console.log('Wrote the fixture projects’ shells.');
} finally {
  await client.end();
}
