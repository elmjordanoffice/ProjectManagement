import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { APIRequestContext, Page } from '@playwright/test';
import { SERVER_ENV } from '../server-env';
import { DEMO, trpc } from './helpers';

/**
 * Wadi Ghaim refill app on the end-to-end database (docs/delivery-and-agile.md section 22.2): its
 * history up to Sprint 4 on 10 March 2027, then its ceremonies, each played through the server's own
 * scripts with the server's environment, as the fixture scripts are run in development.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** The project's code, as the fixture creates it. */
export const WGR = 'WGR';

function script(name: string): void {
  execFileSync('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', `scripts/${name}`], {
    cwd: root,
    env: { ...process.env, ...SERVER_ENV, PG_DATABASE: 'almodeer_e2e' },
    stdio: 'inherit',
  });
}

/** The project's id as a person who reads it lists it, or null while it is not there. */
export async function wadiGhaimId(request: APIRequestContext): Promise<string | null> {
  const projects = await trpc<{ id: string; code: string }[]>(request, 'projects.list', undefined, 'query');
  return projects.find((p) => p.code === WGR)?.id ?? null;
}

/** Plays the project's history and its ceremonies onto the database as it stands. */
export function playWadiGhaim(): void {
  script('fixture-wadi-ghaim-records.ts');
  script('fixture-wadi-ghaim-ceremonies.ts');
}

/** Plays the fixture once, when the project is not there yet; `request` is signed in as someone on it. */
export async function ensureWadiGhaim(request: APIRequestContext): Promise<string> {
  const found = await wadiGhaimId(request);
  if (found) return found;
  playWadiGhaim();
  return (await wadiGhaimId(request))!;
}

/** Makes Wadi Ghaim the project the app opens on, before the app first loads. */
export async function openOnProject(page: Page, projectId: string): Promise<void> {
  await page.addInitScript(([org, id]) => localStorage.setItem(`almodeer.project:${org}`, id), [DEMO.org, projectId] as const);
}
