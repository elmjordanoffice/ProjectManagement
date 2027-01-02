/**
 * The container's command (Dockerfile). `node dist/start.js` prepares the database (deploy.ts) when it is
 * given the owner's address, then runs the server in this same process. Given a word, it does one thing:
 *
 *   prepare                 makes the database ready for this version, and ends: once before several servers
 *   serve                   runs a server, and leaves the database as it is
 *   worker                  runs the background worker alone
 *   copy-files <from> <to>  copies the uploaded files between `disk` and `s3`, and ends (fileStore.ts)
 *   seal-again              seals the uploaded files that FILE_ENCRYPTION_OTHER_KEY opens with FILE_ENCRYPTION_KEY, and ends (fileStore.ts)
 *   unused-files [remove]   says how many stored files nothing in the database names, and removes them only with that word (unusedFiles.ts)
 *
 * The build puts this file next to the server bundle, with the migrations beside it. NODE_ENV is decided
 * first, as in index.ts.
 */
import './node-env';
import { mkdirSync, readFileSync } from 'node:fs';
import { createDb, createPool } from '@almodeer/db';
import { connectionFor, migrationsFolder, missingMigrations, reach } from './database';
import { COMMANDS, DeployError, prepareDatabase, startPlan, type Command } from './deploy';
import { loadEnv, requireSignIn } from './env';
import { copyFiles, diskStore, fileStoreFrom, objectStore, sealFilesAgain } from './fileStore';
import { demoSamples } from './demoSamples';
import { handOver } from './handOver';
import { log } from './logger';
import { orSayWhy } from './plain';
import { unusedFiles } from './unusedFiles';

/**
 * Started as root, the server runs as the image's service user (ALMODEER_SERVICE_USER) instead.
 * The file storage directory may be a disk the host mounts at start, owned by root, so it is made
 * and handed to that user first, with what an earlier image's user left in it. Started as any other user, it stays that user, and the directory
 * must be one that user may write to.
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
    handOver(storageDir, uid, gid);
  }
  process.initgroups!(user, gid);
  process.setgid!(gid);
  process.setuid!(uid);
  process.env.HOME = home;
}

const say = (words: string) => process.stdout.write(`${words}\n`);

/** Copies every uploaded file from one place to the other. Safe to stop and to run again, also while people work: what is there already stays. */
async function copy(from: string | undefined, to: string | undefined): Promise<void> {
  const places = { disk: diskStore, s3: objectStore };
  if (!from || !to || from === to || !(from in places) || !(to in places)) {
    throw new DeployError('Say where the files are and where they go: copy-files disk s3, or copy-files s3 disk.');
  }
  const env = loadEnv();
  const [source, target] = [places[from as keyof typeof places](env), places[to as keyof typeof places](env)];
  await Promise.all([source.check(), target.check()]);
  const done = await copyFiles(source, target, ({ copied, already }) => {
    if ((copied + already) % 500 === 0) say(`Files copied so far: ${copied}. There already: ${already}.`);
  });
  say(`Files copied: ${done.copied}. There already: ${done.already}. None was removed from where it was.`);
  if (done.unreadable.length > 0) {
    throw new DeployError(`${done.unreadable.length} files could not be read and were not copied. They are damaged, or were kept with another FILE_ENCRYPTION_KEY:\n${done.unreadable.join('\n')}`);
  }
}

/** Seals every uploaded file with the key in use. Safe to stop and to run again, also while people work. */
async function sealAgain(): Promise<void> {
  const env = loadEnv();
  if (!env.FILE_ENCRYPTION_OTHER_KEY) {
    throw new DeployError('FILE_ENCRYPTION_OTHER_KEY is not set. Set FILE_ENCRYPTION_KEY to the new key and FILE_ENCRYPTION_OTHER_KEY to the one the files were kept with until now, as docs/deploy.md says.');
  }
  const files = fileStoreFrom(env);
  await files.check();
  const done = await sealFilesAgain(files, ({ sealed, already }) => {
    if ((sealed + already) % 500 === 0) say(`Files sealed with the new key so far: ${sealed}. Already: ${already}.`);
  });
  say(`Files sealed with the new key: ${done.sealed}. Already: ${done.already}.`);
  if (done.unreadable.length > 0) {
    throw new DeployError(`${done.unreadable.length} files open with neither key, and were left as they are. They are damaged, or were kept with a third one:\n${done.unreadable.join('\n')}`);
  }
  say('Every file opens with FILE_ENCRYPTION_KEY alone. Take FILE_ENCRYPTION_OTHER_KEY out of the settings and start the server again.');
}

/** Says how many stored files nothing in this database names. It takes them out only when it is told to in so many words. */
async function unused(order: string | undefined): Promise<void> {
  if (order !== undefined && order !== 'remove') throw new DeployError('Say unused-files to be told of the stored files that nothing here names, or unused-files remove to take them out.');
  const env = loadEnv();
  const asked = await reach('DATABASE_URL', env.DATABASE_URL);
  const behind = (await missingMigrations(asked).finally(() => asked.end())).length > 0;
  if (behind) throw new DeployError('The database is not ready for this version of Almodeer. Run the prepare command first.');
  const files = fileStoreFrom(env);
  await files.check();
  const pool = createPool(connectionFor('DATABASE_URL', env.DATABASE_URL), 1);
  const { words, refused } = await unusedFiles(createDb(pool), files, order === 'remove').finally(() => pool.end());
  if (refused) throw new DeployError(words);
  say(words);
}

const [word = 'start', ...rest] = process.argv.slice(2);

await orSayWhy(async () => {
  if (!COMMANDS.includes(word as Command)) throw new DeployError(`There is no command ${word}. The commands are ${COMMANDS.join(', ')}.`);
  const command = word as Command;
  const plan = startPlan(process.env, command);
  if (command === 'worker') plan.serverEnv.ALMODEER_WORKER = 'only';
  // Copying needs the bucket, whichever of the two the server uses until then.
  if (command === 'copy-files') plan.serverEnv.FILE_STORAGE = 's3';
  // The server's own checks of its settings, such as its refusals in production, before the database is touched.
  if (command !== 'prepare') {
    const env = loadEnv({ ...process.env, ...plan.serverEnv });
    if (!['copy-files', 'seal-again', 'unused-files'].includes(command) && env.NODE_ENV === 'production') requireSignIn(env);
  }
  if (plan.ownerUrl) await prepareDatabase({ ...plan, ownerUrl: plan.ownerUrl }, migrationsFolder);
  if (command === 'prepare') {
    log('info', 'start.prepared');
    process.exit(0);
  }
  Object.assign(process.env, plan.serverEnv);
  // The server has no use for the owner's address, and what it does not hold can't be taken from it.
  delete process.env.DATABASE_OWNER_URL;
  const env = loadEnv();
  becomeServiceUser(process.env.ALMODEER_SERVICE_USER, env.FILE_STORAGE === 'disk' || command === 'copy-files' ? env.FILE_STORAGE_DIR : undefined);
  if (command === 'copy-files') {
    await copy(rest[0], rest[1]);
    process.exit(0);
  }
  if (command === 'seal-again') {
    await sealAgain();
    process.exit(0);
  }
  if (command === 'unused-files') {
    await unused(rest[0]);
    process.exit(0);
  }
  if (plan.seedDemo && plan.ownerUrl) await demoSamples(plan.ownerUrl);
});

// Not a plain import: the server bundle is its own file, loaded once the database is ready.
await import(new URL('./index.js', import.meta.url).href);
