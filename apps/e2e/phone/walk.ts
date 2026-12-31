/**
 * Walks through the phone app on an Android phone, a real one or the emulator, against our own server with the demo's made-up data.
 *
 *   pnpm exec tsx apps/e2e/phone/walk.ts <app.apk> --lang ar --look dark --to pictures
 *
 * The app has to be built for this server's address as the emulator sees it (EXPO_PUBLIC_API_URL=http://10.0.2.2:8788;
 * .github/workflows/phone.yml). It signs in by the list for development, which only a server that was started for it has. What
 * happens is said in words: each step, how long it took, and all that a screen reader finds. The pictures are for the eye.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { messages, serverPageWords } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { PORT, SERVER_ENV } from '../server-env';
import { APP, find, forget, install, onScreen, openApp, picture, press, said, shell, wait } from './device';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { lang: { type: 'string', default: 'en' }, look: { type: 'string', default: 'light' }, to: { type: 'string', default: 'pictures' } } });
const [apk] = positionals;
if (!apk) throw new Error('Name the app’s file.');
const lang = values.lang === 'ar' ? 'ar' : 'en';
const dark = values.look === 'dark';
const HERE = `10.0.2.2:${PORT}`;
/** The project manager of the demo. */
const WHO = 'layla@sarab.example';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** Our server, as the browser tests start it, with no pages of its own. */
async function serve(): Promise<() => void> {
  resetDatabase();
  const { WEB_DIST: _, ...env } = SERVER_ENV;
  const server = spawn('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', 'src/index.ts'], { cwd: root, env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'inherit'], detached: true });
  for (let i = 0; ; i++) {
    if (await fetch(`http://localhost:${PORT}/healthz`).then((answer) => answer.ok, () => false)) break;
    if (i > 120) throw new Error('The server didn’t start.');
    await wait(500);
  }
  return () => process.kill(-server.pid!);
}

let pictures = 0;
/** One step, told as it is taken: what it is, how long it took, and what is on the screen then. `letters`: its picture is also looked at larger, for the letters. */
async function step(name: string, does: () => Promise<unknown>, { letters = false } = {}): Promise<void> {
  const from = Date.now();
  let failed: unknown = null;
  await does().catch((error: unknown) => (failed = error));
  const took = ((Date.now() - from) / 1000).toFixed(1);
  // What was coming has come.
  await wait(700);
  const file = `${String(++pictures).padStart(2, '0')}-${name.replaceAll(' ', '-')}.png`;
  const shot = picture();
  for (const folder of letters || failed ? ['', 'letters'] : ['']) {
    mkdirSync(path.join(values.to, folder), { recursive: true });
    writeFileSync(path.join(values.to, folder, file), shot);
  }
  console.log(`\n${failed ? 'FAILED' : 'ok'}  ${name}  ${took} s  (${file})`);
  for (const { says, kind } of await onScreen()) console.log(`      ${kind.padEnd(12)} ${says}`);
  if (failed) throw failed;
}

const w = serverPageWords(lang);
const m = messages(lang);

const stop = await serve();
let well = false;
try {
  console.log(install(apk).trim());
  shell(`pm clear ${APP}`);
  shell(`cmd uimode night ${dark ? 'yes' : 'no'}`);
  forget();

  await step('sign in', async () => {
    console.log(`The system had the app’s first picture after ${openApp()} ms.`);
    await find(HERE, { within: 60_000, further: true });
    // The app begins in the phone's language, which is English here.
    if (lang === 'ar') await press('العربية');
    await find(w.another, { further: true });
  }, { letters: true });

  await step('which server', async () => {
    await press(w.another);
    await find(w.address);
  }, { letters: true });

  await step('today', async () => {
    await press(w.stayAt(HERE).replace(/[\u2066-\u2069]/g, ''));
    const people = ((await (await fetch(`http://localhost:${PORT}/api/config`)).json()) as { devUsers: { email: string; name: string }[] }).devUsers;
    await press(people.find(({ email }) => email === WHO)!.name);
    await find(m.nav.overview, { within: 60_000 });
    // The words of the page itself, and not the shapes that hold their place.
    await wait(4_000);
  }, { letters: true });
  well = true;
} catch (error) {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
} finally {
  console.log(`\nWhat the app itself said:\n${said() || '(nothing)'}`);
  stop();
}
process.exit(well ? 0 : 1);
