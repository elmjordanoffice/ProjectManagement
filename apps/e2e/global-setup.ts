import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * Makes the end-to-end database afresh and seeds it with the demo organisation, then records the
 * demo's first status snapshot as the server's rule computes it. The server may already be running
 * (Playwright starts it before the global setup): its connections to the old database are closed,
 * and it reconnects to the new one.
 */
export function resetDatabase(): void {
  const env = { ...process.env, PG_DATABASE: 'almodeer_e2e' };
  const run = (pkg: string, script: string, ...args: string[]) =>
    execFileSync('pnpm', ['--filter', pkg, 'exec', 'tsx', script, ...args], { cwd: root, env, stdio: 'inherit' });
  run('@almodeer/db', 'scripts/setup.ts', '--database', 'almodeer_e2e', '--reset');
  run('@almodeer/db', 'scripts/seed.ts');
  run('@almodeer/server', 'scripts/seed-status.ts');
}

/** A fresh database with the demo organisation for every run, and a check that the web app is built. */
export default function globalSetup(): void {
  if (!existsSync(path.join(root, 'apps/app/dist/index.html'))) {
    throw new Error('Build the web app first: pnpm build:web');
  }
  resetDatabase();
}
