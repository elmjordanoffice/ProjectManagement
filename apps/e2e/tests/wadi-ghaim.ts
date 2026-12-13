/**
 * Wadi Ghaim refill app for the end-to-end runs (docs/delivery-and-agile.md sections 22.1 and 22.2):
 * the server's fixture script plays its history through the routes on the end-to-end database, as
 * `pnpm db:seed` does, and the journeys find it by its code. Demo data, fictional and written by us.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { APIRequestContext, Page } from '@playwright/test';
import { E2E_DB } from '../server-env';
import { DEMO, trpc } from './helpers';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

export const WGR = 'WGR';

/** Plays the fixture on the end-to-end database. */
export function playWadiGhaim(): void {
  execFileSync('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', 'scripts/fixture-wadi-ghaim.ts'], { cwd: root, env: { ...process.env, PG_DATABASE: E2E_DB }, stdio: 'inherit' });
}

/** Wadi Ghaim refill app's id, as the person signed in on the request context reads the projects. */
export async function wadiGhaimId(request: APIRequestContext): Promise<string | null> {
  const projects = await trpc<{ id: string; code: string }[]>(request, 'projects.list', {}, 'query');
  return projects.find((p) => p.code === WGR)?.id ?? null;
}

/** Plays the fixture unless it has been played already, and gives the project's id. */
export async function ensureWadiGhaim(request: APIRequestContext): Promise<string> {
  const known = await wadiGhaimId(request);
  if (known) return known;
  playWadiGhaim();
  return (await wadiGhaimId(request))!;
}

/** Opens the app on Wadi Ghaim refill app: the project the app shows first is the one kept for the organisation. */
export async function onWadiGhaim(page: Page, projectId: string): Promise<void> {
  await page.addInitScript(([org, id]) => localStorage.setItem(`almodeer.project:${org}`, id), [DEMO.org, projectId] as const);
}

/** Moves the server's pinned day, as the database's clock moves for a journey: development and tests only. */
export async function moveDay(request: APIRequestContext, day: string): Promise<void> {
  const res = await request.post('/api/dev/today', { data: { day } });
  if (!res.ok()) throw new Error(`Could not move the pinned day: ${res.status()}`);
}
