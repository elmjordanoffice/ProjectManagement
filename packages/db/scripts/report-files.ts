/**
 * Writes the HAND-WRITTEN approved reports and live links the report-files journeys open
 * (test/report-files-fixture.ts) to the database PG_DATABASE names, once, and prints their ids and
 * tokens as one line of JSON. For development and CI only.
 */
import pg from 'pg';
import { insertReportFilesJourneyFixture, REPORT_FILES } from '../test/report-files-fixture';
import { roleUrl } from './env';

if (process.env.NODE_ENV === 'production') throw new Error('The report fixture is for development and CI only.');
const c = new pg.Client({ connectionString: process.env.DATABASE_OWNER_URL ?? roleUrl('owner') });
await c.connect();
try {
  await insertReportFilesJourneyFixture(c);
} finally {
  await c.end();
}
console.log(JSON.stringify(REPORT_FILES));
