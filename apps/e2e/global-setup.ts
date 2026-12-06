import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Where the end-to-end server finds the hand-written answers it replays (playwright.config.ts). */
const AI_RECORDINGS = path.join(root, 'apps/e2e/.data/ai');

/**
 * A fresh database with the demo organisation for every run, a check that the web app is built, and
 * the hand-written reading answers recorded against the freshly seeded documents.
 */
export default function globalSetup(): void {
  if (!existsSync(path.join(root, 'apps/app/dist/index.html'))) {
    throw new Error('Build the web app first: pnpm build:web');
  }
  const env = { ...process.env, PG_DATABASE: 'almodeer_e2e' };
  const db = (script: string, ...args: string[]) =>
    execFileSync('pnpm', ['--filter', '@almodeer/db', 'exec', 'tsx', script, ...args], { cwd: root, env, stdio: 'inherit' });
  db('scripts/setup.ts', '--database', 'almodeer_e2e', '--reset');
  db('scripts/seed.ts');
  rmSync(AI_RECORDINGS, { recursive: true, force: true });
  const owner = `postgres://almodeer_owner:almodeer_owner@${process.env.PG_HOST ?? 'localhost:5432'}/almodeer_e2e`;
  execFileSync('pnpm', ['--filter', '@almodeer/e2e', 'exec', 'tsx', 'scripts/ai-recordings.ts', owner, AI_RECORDINGS], { cwd: root, env, stdio: 'inherit' });
}
