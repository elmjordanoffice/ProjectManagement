import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** A fresh database with the demo organisation for every run, and a check that the web app is built. */
export default function globalSetup(): void {
  if (!existsSync(path.join(root, 'apps/app/dist/index.html'))) {
    throw new Error('Build the web app first: pnpm build:web');
  }
  const env = { ...process.env, PG_DATABASE: 'almodeer_e2e' };
  const db = (script: string, ...args: string[]) =>
    execFileSync('pnpm', ['--filter', '@almodeer/db', 'exec', 'tsx', script, ...args], { cwd: root, env, stdio: 'inherit' });
  db('scripts/setup.ts', '--database', 'almodeer_e2e', '--reset');
  db('scripts/seed.ts');
}
