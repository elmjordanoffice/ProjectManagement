/**
 * The container's command (Dockerfile): prepares the database (deploy.ts), then starts the server
 * in this same process. The build puts this file next to the server bundle, with the migrations
 * beside it. NODE_ENV is decided first, as in index.ts.
 */
import './node-env';
import { chownSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DeployError, prepareDatabase, startPlan } from './deploy';
import { loadEnv } from './env';

/**
 * Started as root, the server runs as the image's service user (ALMODEER_SERVICE_USER) instead.
 * The file storage directory may be a disk the host mounts at start, owned by root, so it is made
 * and handed to that user first.
 */
function becomeServiceUser(user: string | undefined, storageDir: string | undefined): void {
  if (!user || process.getuid?.() !== 0) return;
  const entry = readFileSync('/etc/passwd', 'utf8')
    .split('\n')
    .map((line) => line.split(':'))
    .find((fields) => fields[0] === user);
  if (!entry) throw new DeployError(`The service user ${user} (ALMODEER_SERVICE_USER) is not in this image.`);
  const [uid, gid, home] = [Number(entry[2]), Number(entry[3]), entry[5]!];
  if (storageDir) {
    mkdirSync(storageDir, { recursive: true });
    chownSync(storageDir, uid, gid);
  }
  process.initgroups!(user, gid);
  process.setgid!(gid);
  process.setuid!(uid);
  process.env.HOME = home;
}

try {
  const plan = startPlan(process.env);
  // The server's own checks of its settings, such as its refusals in production, before the database is touched.
  loadEnv({ ...process.env, ...plan.serverEnv });
  await prepareDatabase(plan, fileURLToPath(new URL('./migrations', import.meta.url)));
  Object.assign(process.env, plan.serverEnv);
  becomeServiceUser(process.env.ALMODEER_SERVICE_USER, process.env.FILE_STORAGE_DIR);
} catch (error) {
  if (!(error instanceof DeployError)) throw error;
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
}

// Not a plain import: the server bundle is its own file, loaded once the database is ready.
await import(new URL('./index.js', import.meta.url).href);
