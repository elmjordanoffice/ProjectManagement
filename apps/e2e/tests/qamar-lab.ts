/**
 * Qamar lab results app for the end-to-end runs (docs/knowledge-and-archive.md sections 21.1 and 21.2):
 * the server's fixture script plays its history through the routes on the end-to-end database, as
 * `pnpm db:seed` does, storing its files where the end-to-end server reads them, and the journeys find
 * it by its code. Demo data, fictional and written by us.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { APIRequestContext } from '@playwright/test';
import { E2E_DB, SERVER_ENV } from '../server-env';
import { trpc } from './helpers';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** The project's code, as the fixture creates it. */
export const QLR = 'QLR';

/** Plays the project's history onto the end-to-end database as it stands, its files into the end-to-end server's file store. */
export function playQamarLab(): void {
  execFileSync('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', 'scripts/fixture-qamar-lab.ts'], {
    cwd: root,
    env: { ...process.env, PG_DATABASE: E2E_DB, FILE_STORAGE_DIR: SERVER_ENV.FILE_STORAGE_DIR!, FILE_ENCRYPTION_KEY: SERVER_ENV.FILE_ENCRYPTION_KEY! },
    stdio: 'inherit',
  });
}

/** Qamar lab results app's id, as the person signed in on the request context reads the projects, or null while it is not there. */
export async function qamarLabId(request: APIRequestContext): Promise<string | null> {
  const projects = await trpc<{ id: string; code: string }[]>(request, 'projects.list', undefined, 'query');
  return projects.find((p) => p.code === QLR)?.id ?? null;
}

/** Plays the fixture once, when the project is not there yet, and gives the project's id; `request` is signed in as someone on it. */
export async function ensureQamarLab(request: APIRequestContext): Promise<string> {
  const known = await qamarLabId(request);
  if (known) return known;
  playQamarLab();
  return (await qamarLabId(request))!;
}
