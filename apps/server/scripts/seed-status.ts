/**
 * Records the demo's first status snapshot, after the demo is seeded (packages/db `pnpm db:seed`).
 * Development and CI only: see src/status/seed.ts.
 */
import { roleUrl } from '../../../packages/db/scripts/env';
import { recordSeededStatus } from '../src/status/seed';

if (process.env.NODE_ENV === 'production') throw new Error('The demo seed is for development and CI only.');
const run = await recordSeededStatus(process.env.DATABASE_OWNER_URL ?? roleUrl('owner'));
console.log(`Recorded the demo's first status snapshot: ${run.result.status}, since ${run.result.since}.`);
