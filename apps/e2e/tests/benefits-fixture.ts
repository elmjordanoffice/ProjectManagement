/**
 * Benefits after go-live on Qamar lab results app for the end-to-end runs (docs/closure-and-portfolio.md
 * sections 12.1 and 12.2): QLR is played first as its own fixture and its knowledge play it, then the
 * server's benefits fixture adds B1 to B3, how each is measured, their values, B2's verdict and the import
 * of February's values, onto the end-to-end database, with the values file stored where the end-to-end
 * server reads it. Demo data, fictional and written by us.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { APIRequestContext } from '@playwright/test';
import { E2E_DB, SERVER_ENV } from '../server-env';
import { trpc, trpcStatus, USERS } from './helpers';
import { ensureKnowledge } from './knowledge-fixture';
import { moveDay } from './wadi-ghaim';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

function playBenefits(): void {
  execFileSync('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', 'scripts/fixture-benefits.ts'], {
    cwd: root,
    env: { ...process.env, PG_DATABASE: E2E_DB, FILE_STORAGE_DIR: SERVER_ENV.FILE_STORAGE_DIR!, FILE_ENCRYPTION_KEY: SERVER_ENV.FILE_ENCRYPTION_KEY! },
    stdio: 'inherit',
  });
}

export type Benefit = { id: string; label: string | null; title: string };

/** QLR live again, with its guests, where an earlier journey or picture archived it, as Hana restores it: left signed in as Hana. */
export async function restored(request: APIRequestContext, project: string, note: string): Promise<void> {
  const p = await trpc<{ archived: unknown }>(request, 'projects.get', { projectId: project }, 'query');
  if (!p.archived) return;
  // Its deletion may have been asked for, which only an owner cancels; refused when none was.
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS.faris.email } });
  await trpcStatus(request, 'retention.cancelDeletion', { projectId: project }, 'mutation');
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } });
  const sheet = await trpc<{ guests: { userId: string }[] }>(request, 'archive.restoreSheet', { projectId: project }, 'query');
  await trpc(request, 'archive.restore', { projectId: project, note, guests: sheet.guests.map((g) => g.userId), managerId: null }, 'mutation');
}

/**
 * QLR with its knowledge and its benefits, played once, on Wednesday 10 March 2027: the request is signed
 * in as Hana Aziz, its project manager, and left so. They can be played onto a live project alone, so it is restored first where
 * something before archived it: whoever asks for it archived archives it. Gives QLR's id and its benefits by number.
 */
export async function ensureBenefits(request: APIRequestContext): Promise<{ project: string; benefits: Record<'B1' | 'B2' | 'B3', string> }> {
  const project = await ensureKnowledge(request);
  await moveDay(request, '2027-03-10');
  const signedIn = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } });
  if (!signedIn.ok()) throw new Error(`Could not sign in as Hana: ${signedIn.status()}`);
  const list = async () => (await trpc<{ benefits: Benefit[] }>(request, 'benefits.list', { projectId: project }, 'query')).benefits;
  if ((await list()).length === 0) {
    await restored(request, project, 'Reopened to record its benefits.');
    playBenefits();
  }
  const by = Object.fromEntries((await list()).map((b) => [b.label, b.id])) as Record<'B1' | 'B2' | 'B3', string>;
  return { project, benefits: by };
}

export const B1_TITLE = 'Fewer calls to clinics asking for results.';
export const B2_TITLE = 'Patients see their results sooner.';
export const B3_TITLE = 'Clinic staff print fewer results.';
export const VALUES_FILE = path.join(root, 'apps/e2e/fixtures/qlr-benefit-values.xlsx');
