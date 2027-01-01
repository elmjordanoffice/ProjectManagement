import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { log } from './logger';

/**
 * A demo copy only: adds the samples it does not hold yet, before its server starts. The program that makes
 * them (scripts/add-samples.ts) is in an image only when it was built for a demo copy. It runs on its own, so
 * a sample that can't be made never keeps the copy from starting: the log says so, and the copy has the others.
 */
export async function demoSamples(ownerUrl: string, program = fileURLToPath(new URL('./add-samples.js', import.meta.url))): Promise<void> {
  if (!existsSync(program)) return;
  const code = await new Promise<number | null>((resolve) => {
    spawn(process.execPath, [program], { env: { ...process.env, DATABASE_OWNER_URL: ownerUrl }, stdio: 'inherit' })
      .on('error', () => resolve(null))
      .on('exit', resolve);
  });
  if (code !== 0) log('warn', 'start.samples_not_added', { code });
}
