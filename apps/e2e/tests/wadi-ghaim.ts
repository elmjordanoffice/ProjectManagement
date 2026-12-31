/**
 * Wadi Ghaim refill app for the end-to-end runs (docs/delivery-and-agile.md sections 22.1 and 22.2):
 * the server's fixture script plays its history and then its ceremonies through the routes on the
 * end-to-end database, as `pnpm db:seed` does, and the journeys find it by its code and open the app
 * on it as choosing it from the switcher does (new-projects.ts's onProject). Demo data, fictional and
 * written by us.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { APIRequestContext } from '@playwright/test';
import { E2E_DB } from '../server-env';
import { forgetStatusAfter } from './database-clock';
import { trpc, USERS } from './helpers';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** The project's code, as the fixture creates it. */
export const WGR = 'WGR';

/** Plays the project's history and its ceremonies onto the end-to-end database as it stands. */
export function playWadiGhaim(): void {
  execFileSync('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', 'scripts/fixture-wadi-ghaim.ts'], { cwd: root, env: { ...process.env, PG_DATABASE: E2E_DB }, stdio: 'inherit' });
}

/** Wadi Ghaim refill app's id, as the person signed in on the request context reads the projects, or null while it is not there. */
export async function wadiGhaimId(request: APIRequestContext): Promise<string | null> {
  const projects = await trpc<{ id: string; code: string }[]>(request, 'projects.list', undefined, 'query');
  return projects.find((p) => p.code === WGR)?.id ?? null;
}

/** Plays the fixture once, when the project is not there yet, and gives the project's id; `request` is signed in as someone on it. */
export async function ensureWadiGhaim(request: APIRequestContext): Promise<string> {
  const known = await wadiGhaimId(request);
  if (known) return known;
  playWadiGhaim();
  return (await wadiGhaimId(request))!;
}

/**
 * Moves the server's pinned day, as the database's clock moves for a journey: the end-to-end server
 * alone offers it (ALMODEER_DEV_CLOCK), to someone signed in. A request context nobody is signed in on
 * signs in as Layla Haddad first.
 */
export async function moveDay(request: APIRequestContext, day: string): Promise<void> {
  let res = await request.post('/api/dev/today', { data: { day } });
  if (res.status() === 401) {
    const signedIn = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
    if (!signedIn.ok()) throw new Error(`Could not sign in to move the pinned day: ${signedIn.status()}`);
    res = await request.post('/api/dev/today', { data: { day } });
  }
  if (!res.ok()) throw new Error(`Could not move the pinned day: ${res.status()}`);
}

/** The same for a picture, whose day may be before the one of the picture taken last: no project keeps a status from a day that is then still to come. */
export async function dayIs(request: APIRequestContext, day: string): Promise<void> {
  await moveDay(request, day);
  await forgetStatusAfter(day);
}
