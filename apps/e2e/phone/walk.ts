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
import { headlines, interpolate, messages, serverPageWords, taskPanelWords } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { PORT, SERVER_ENV } from '../server-env';
import { DEMO } from '../tests/helpers';
import { APP, back, download, find, forget, gone, inFront, install, onScreen, openApp, picture, press, said, shell, there, wait, write } from './device';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { lang: { type: 'string', default: 'en' }, look: { type: 'string', default: 'light' }, to: { type: 'string', default: 'pictures' } } });
const [apk] = positionals;
if (!apk) throw new Error('Name the app’s file.');
const lang = values.lang === 'ar' ? 'ar' : 'en';
const dark = values.look === 'dark';
const HERE = `10.0.2.2:${PORT}`;
/** The project manager of the demo. */
const WHO = 'layla@sarab.example';
/** Her co-manager, who works on the same project somewhere else meanwhile. */
const OTHER = 'hana@sarab.example';
/** A late task of theirs, whose name says the same in both languages. */
const TASK = 'Write the solution design document';
const DRAFT = 'We could split it in two';
/** Sent under a name that no file of the system has to survive but ours: Arabic letters, spaces and its own marks. */
const FILE = 'محضر اجتماع «التسليم» 14 مارس.png';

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
  if (failed && !there()) throw new Error(`The phone is gone, at “${name}” after ${took} s.`);
  // What was coming has come.
  await wait(700);
  const file = `${String(++pictures).padStart(2, '0')}-${name.replaceAll(' ', '-')}.png`;
  const shot = picture();
  for (const folder of letters || failed ? ['', 'letters'] : ['']) {
    mkdirSync(path.join(values.to, folder), { recursive: true });
    writeFileSync(path.join(values.to, folder, file), shot);
  }
  console.log(`\n${failed ? 'FAILED' : 'ok'}  ${name}  ${took} s  (${file})`);
  for (const { says, holds, kind } of await onScreen()) console.log(`      ${kind.padEnd(12)} ${says}${holds && holds !== says ? `: ${holds}` : ''}`);
  if (failed) throw failed;
}

/** Asks our server as somebody else, from another computer. */
async function other(email: string) {
  const at = `http://localhost:${PORT}`;
  const head = { origin: at, 'content-type': 'application/json' };
  const cookie = (await fetch(`${at}/api/auth/dev/sign-in`, { method: 'POST', headers: head, body: JSON.stringify({ email }) })).headers
    .getSetCookie()
    .map((one) => one.split(';')[0])
    .join('; ');
  const ask = async <T>(name: string, input: unknown, does = false): Promise<T> => {
    const written = JSON.stringify({ json: input });
    const answer = await fetch(`${at}/trpc/${name}${does ? '' : `?input=${encodeURIComponent(written)}`}`, { method: does ? 'POST' : 'GET', headers: { ...head, cookie, 'x-almodeer-org': DEMO.org }, ...(does ? { body: written } : {}) });
    if (!answer.ok) throw new Error(`${name}: ${answer.status} ${await answer.text()}`);
    return ((await answer.json()) as { result: { data: { json: T } } }).result.data.json;
  };
  return ask;
}

const w = serverPageWords(lang);
const m = messages(lang);
/** The first of the large words of sign-in. */
const headline = headlines.signIn.always({ locale: lang }).lines[0]!;
const task = taskPanelWords(lang, SERVER_ENV.ALMODEER_TODAY!);

/** From Today to the task, as a person goes. */
async function toTask(): Promise<void> {
  await press(m.nav.spaces.plan, { whole: true });
  // The page they stand on until the next one comes may speak of the Schedule too.
  await press(m.nav.plan, { whole: true });
  await press(TASK);
  await find(task.said.write);
}

const stop = await serve();
let well = false;
try {
  console.log(install(apk).trim());
  shell(`pm clear ${APP}`);
  shell(`cmd uimode night ${dark ? 'yes' : 'no'}`);
  forget();

  await step('sign in', async () => {
    console.log(`The system had the app’s first picture after ${openApp()} ms.`);
    // The app begins in the phone's own language, and the way to the other one stands on the first screen, with nothing moved.
    await find(lang === 'ar' ? 'English' : 'العربية', { within: 60_000 });
    await find(headline);
  }, { letters: true });

  await step('the other language and back', async () => {
    await press(lang === 'ar' ? 'English' : 'العربية');
    await press(lang === 'ar' ? 'العربية' : 'English');
    await find(headline);
    await find(HERE, { further: true });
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

  await step('a task', async () => {
    await toTask();
    await wait(1_500);
  }, { letters: true });

  await step('the way back', async () => {
    back();
    await gone(task.said.write);
    // The page it was opened from, and not the phone's own first screen.
    await find(TASK);
    if (inFront() !== APP) throw new Error(`${inFront()} is in front`);
  });

  await step('a change somebody else makes', async () => {
    const hana = await other(OTHER);
    const { tasks } = await hana<{ tasks: { id: string; version: number; name: string }[] }>('plan.get', { projectId: DEMO.project });
    const { id, version, name } = tasks.find(({ name }) => name === TASK)!;
    await hana('plan.updateTask', { taskId: id, version, name: `${name}, second round` }, true);
    // Nothing is pressed or moved here.
    await find(`${TASK}, second round`, { within: 15_000 });
  });

  await step('a draft', async () => {
    await press(TASK);
    await write(task.said.write, DRAFT);
    await wait(2_000);
  }, { letters: true });

  await step('the app is stopped and opened again', async () => {
    console.log(`The system had the app’s first picture after ${openApp()} ms.`);
    await find(m.nav.overview, { within: 60_000 });
  });

  await step('the draft is still there', async () => {
    await toTask();
    const { holds } = await find(task.said.write);
    if (!holds.includes(DRAFT)) throw new Error(`the field holds “${holds}”`);
  });

  await step('a file is chosen', async () => {
    download(path.join(root, 'apps/app/assets/brand/logo.png'), FILE);
    await press(task.said.attach);
    // The system's own window, in the phone's language. A file that has only just come may stand among the downloads alone.
    await find(FILE, { within: 10_000 }).catch(async () => {
      await press(lang === 'ar' ? 'عرض الجذور' : 'Show roots');
      await press(lang === 'ar' ? 'عمليات التنزيل' : 'Downloads');
    });
    await press(FILE);
    await find(task.said.write);
    await find(FILE);
  });

  await step('the comment is sent with it', async () => {
    await press(task.said.send);
    await find(DRAFT, { further: true });
    await find(FILE, { further: true });
  }, { letters: true });

  await step('the file is opened', async () => {
    await press(interpolate(m.task.activity.download, { name: FILE, size: '' }).trim());
    await wait(4_000);
    console.log(`In front now: ${inFront()}`);
  });

  await step('signed out', async () => {
    // Whatever shows the file goes first.
    if (inFront() !== APP) back();
    back();
    // The button at the head of the page, and not a task of hers.
    await press(lang === 'ar' ? 'LH، Layla Haddad' : 'LH, Layla Haddad');
    await press(m.account.signOut);
    await find(w.another, { further: true });
  });

  await step('and opened again', async () => {
    openApp();
    await find(w.another, { within: 60_000, further: true });
  });
  well = true;
} catch (error) {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
} finally {
  if (there()) console.log(`\nWhat the app itself said:\n${said() || '(nothing)'}`);
  stop();
}
process.exit(well ? 0 : there() ? 1 : 3);
