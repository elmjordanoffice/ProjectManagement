/**
 * Knowledge on Qamar lab results app for the end-to-end runs (docs/knowledge-and-archive.md sections
 * 13 to 15 and 21.2): QLR is played first as its own fixture plays it, then the server's knowledge
 * fixture shares its lessons and fills the Library, onto the end-to-end database, with the template
 * file stored where the end-to-end server reads it. Demo data, fictional and written by us.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { APIRequestContext } from '@playwright/test';
import { E2E_DB, SERVER_ENV } from '../server-env';
import { trpc, USERS } from './helpers';
import { ensureQamarLab } from './qamar-lab';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

function playKnowledge(): void {
  execFileSync('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', 'scripts/fixture-knowledge.ts'], {
    cwd: root,
    env: { ...process.env, PG_DATABASE: E2E_DB, FILE_STORAGE_DIR: SERVER_ENV.FILE_STORAGE_DIR!, FILE_ENCRYPTION_KEY: SERVER_ENV.FILE_ENCRYPTION_KEY! },
    stdio: 'inherit',
  });
}

/**
 * QLR with its knowledge, played once: the request is signed in as Hana Aziz, its project manager, and
 * left so. Gives QLR's id.
 */
export async function ensureKnowledge(request: APIRequestContext): Promise<string> {
  const signedIn = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } });
  if (!signedIn.ok()) throw new Error(`Could not sign in as Hana: ${signedIn.status()}`);
  const project = await ensureQamarLab(request);
  const library = await trpc<{ counts: { guide: number } }>(request, 'knowledge.library', undefined, 'query');
  if (library.counts.guide === 0) playKnowledge();
  return project;
}

/** The organisation's lessons as a member reads them, by title. */
export async function orgLessonIds(request: APIRequestContext): Promise<Map<string, string>> {
  const page = await trpc<{ lessons: { id: string; title: string }[] }>(request, 'lessons.organisation', {}, 'query');
  return new Map(page.lessons.map((l) => [l.title, l.id]));
}

export const L1 = 'Hosting approval took seven weeks, not ten working days.';
/** What a manager of the Qamar patient portal calls the risk they make of L1: what may happen there. */
export const L1_RISK = 'Hosting approval may take weeks longer than the contract gives';
export const L2 = 'Arabic test scripts came late.';
export const GUIDE = 'Getting a hosting environment approved at Qamar Health Cluster';
