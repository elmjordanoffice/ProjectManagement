/**
 * Walks through the phone app on an Android phone, a real one or the emulator, or on an iPhone in Apple's simulator, against our own
 * server with the demo's made-up data.
 *
 *   pnpm exec tsx apps/e2e/phone/walk.ts <app.apk or Almodeer.app> --lang ar --look dark --to pictures
 *
 * The app has to be built for this server's address as the phone finds it (EXPO_PUBLIC_API_URL=http://10.0.2.2:8788 for the
 * emulator, http://localhost:8788 for the simulator; .github/workflows/phone.yml). It signs in by the list for development, which
 * only a server that was started for it has. What happens is said in words: each step, how long it took, and all that a screen
 * reader finds. The pictures are for the eye.
 *
 * A step that fails ends nothing: the next one begins at the address of its own page, so that one walk shows all that is wrong.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { frameWords, headlines, interpolate, messages, partsWords, planHomeWords, serverPageWords, taskPanelWords } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { PORT, SERVER_ENV } from '../server-env';
import { DEMO } from '../tests/helpers';
import { android } from './android';
import { iphone } from './iphone';
import { APP, hands, wait } from './phone';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { lang: { type: 'string', default: 'en' }, look: { type: 'string', default: 'light' }, to: { type: 'string', default: 'pictures' } } });
const [file] = positionals;
if (!file) throw new Error('Name the app’s file.');
const phone = file.endsWith('.apk') ? android : iphone;
const { find, press, gone, write, bring } = hands(phone);
const lang = values.lang === 'ar' ? 'ar' : 'en';
const dark = values.look === 'dark';
const HERE = `${phone.host}:${PORT}`;
/** The project manager of the demo. */
const WHO = 'layla@sarab.example';
/** Her co-manager, who works on the same project somewhere else meanwhile. */
const OTHER = 'hana@sarab.example';
/** What they work on. Names say the same in both languages. */
const PROJECT = 'Qamar patient portal';
/** A late task of theirs. */
const TASK = 'Write the solution design document';
/** The one that is late the longest, with which her day begins. */
const FIRST = 'UX design and clickable prototype';
/** The contract among their documents, which stands there as its own first page. */
const PAPER = 'Services agreement';
const DRAFT = 'We could split it in two';
/** Sent under a name that no file of the system has to survive but ours: Arabic letters, spaces and its own marks. */
const FILE = 'محضر اجتماع «التسليم» 14 مارس.png';
/** The system's own window may leave out what kind of file it is, or say it apart. */
const FILE_THERE = FILE.replace(/\.png$/, '');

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
const fails: string[] = [];
/** The step before this one failed, so the phone may stand anywhere: this one began at its own page. */
let lost = false;
/** How often the system had ended the app by the step before. */
let ends = 0;
interface How {
  /** The page it begins on, where the steps before it don't lead there. */
  at?: string | (() => Promise<string>);
  /** Its picture is also looked at larger, for the letters. */
  letters?: boolean;
}
/** One step, told as it is taken: what it is, how long it took, and what is on the screen then. */
async function step(name: string, does: () => Promise<unknown>, { at, letters = false }: How = {}): Promise<void> {
  const from = Date.now();
  let failed: unknown = null;
  const begin = async () => {
    if (!lost || !at) return;
    const address = typeof at === 'string' ? at : await at();
    console.log(`\nThe next step begins at ${address}. ${await phone.openApp(address)}`);
  };
  await begin()
    .then(does)
    .catch((error: unknown) => (failed = error));
  const took = ((Date.now() - from) / 1000).toFixed(1);
  const ended = phone.there() ? (phone.ended?.() ?? 0) : ends;
  // Whatever stood on the screen before that.
  if (ended > ends) failed = new Error(`The system ended the app, and says why at the end of this log.${failed instanceof Error ? ` ${failed.message}` : ''}`);
  ends = ended;
  if (failed && !phone.there()) throw new Error(`The phone is gone, at “${name}” after ${took} s.`);
  // What was coming has come.
  await wait(700);
  const named = `${String(++pictures).padStart(2, '0')}-${name.replaceAll(' ', '-')}.png`;
  const shot = phone.picture();
  for (const folder of letters || failed ? ['', 'letters'] : ['']) {
    mkdirSync(path.join(values.to, folder), { recursive: true });
    writeFileSync(path.join(values.to, folder, named), shot);
  }
  console.log(`\n${failed ? 'FAILED' : 'ok'}  ${name}  ${took} s  (${named})`);
  lost = failed !== null;
  if (failed) {
    const why = failed instanceof Error ? failed.message : String(failed);
    fails.push(`${name}: ${why.split('\n')[0]}`);
    console.log(`      ${why}`);
  }
  for (const { says, holds, kind } of await phone.onScreen().catch(() => [])) console.log(`      ${kind.padEnd(12)} ${says}${holds && holds !== says ? `: ${holds}` : ''}`);
}

/** Says how long the app itself took to its first page, by the phone's own clock, and where that time went. A phone that isn't real gives a hint of it, no more. */
async function tellOpened(): Promise<void> {
  const said = () => [...phone.said().matchAll(/The first page stood at (\d+)(?: \| before it, in ms: (.*))?/g)].map(([, at, way = '']) => ({ took: Number(at) - phone.opened(), way })).find(({ took }) => took >= 0);
  let first = said();
  for (let i = 0; !first && i < 4; i++) {
    await wait(1_000);
    first = said();
  }
  if (!first) return console.log("The app didn't say when its first page stood.");
  const { took, way } = first;
  console.log(`From the wish to open the app to its first page: ${took} ms.`);
  for (const [, what, ago] of way.matchAll(/([^|]+) (-?\d+)(?: \| |$)/g)) console.log(`  ${String(took - Number(ago)).padStart(6)} ms  ${what}`);
}

/** Waits for the day itself, and not the shapes that hold its place, and says how long it took. */
async function theDay(since: number): Promise<void> {
  await find(FIRST, { within: 60_000 });
  console.log(`The day stood ${((Date.now() - since) / 1000).toFixed(1)} s later.`);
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

/** Where the tasks are, and the same with the task open. */
const SCHEDULE = '/plan/schedule';
const atTask = async () => `${SCHEDULE}?task=${(await theTask()).id}`;
/** The task as it is now, and the one who asks for it. */
async function theTask() {
  const hana = await other(OTHER);
  const { tasks } = await hana<{ tasks: { id: string; version: number; name: string }[] }>('plan.get', { projectId: DEMO.project });
  return { hana, ...tasks.find(({ name }) => name.startsWith(TASK))! };
}

/** Whether her words stand in the field. */
const drafted = async () => (await find(task.said.write)).holds.includes(DRAFT);
/** Writes them there, and waits until they are all in it. */
async function draft(): Promise<void> {
  await write(task.said.write, DRAFT);
  for (let i = 0; !(await drafted()); i++) {
    if (i > 15) throw new Error(`After it was written the field holds “${(await find(task.said.write)).holds}”`);
    await wait(1_000);
  }
}

/** From Today to the task, as a person goes. */
async function toTask(): Promise<void> {
  await press(m.nav.spaces.plan, { whole: true });
  // The page they stand on until the next one comes may speak of the Schedule too.
  await press(m.nav.plan, { whole: true });
  await press(TASK);
  await find(task.said.write);
}

const stop = await serve();
try {
  phone.install(file, { dark });
  await phone.ready?.().catch((error: unknown) => console.log(String(error)));

  await step('sign in', async () => {
    console.log(await phone.openApp());
    // The app begins in the phone's own language, and the way to the other one stands on the first screen, with nothing moved.
    await find(lang === 'ar' ? 'English' : 'العربية', { within: 60_000 });
    await find(headline);
  }, { letters: true });
  await tellOpened();

  await step('the other language and back', async () => {
    await press(lang === 'ar' ? 'English' : 'العربية');
    await press(lang === 'ar' ? 'العربية' : 'English');
    await find(headline);
    await find(HERE, { further: true });
    await find(w.another, { further: true });
  }, { at: '/sign-in', letters: true });

  await step('which server', async () => {
    await press(w.another);
    await find(w.address);
  }, { at: '/sign-in', letters: true });

  await step('today', async () => {
    if (!lost) await press(w.stayAt(HERE).replace(/[\u2066-\u2069]/g, ''));
    const people = ((await (await fetch(`http://localhost:${PORT}/api/config`)).json()) as { devUsers: { email: string; name: string }[] }).devUsers;
    await press(people.find(({ email }) => email === WHO)!.name);
    await theDay(Date.now());
  }, { at: '/sign-in', letters: true });

  await step('a task', async () => {
    await toTask();
    await wait(1_500);
  }, { at: '/today', letters: true });

  await step('the way back', async () => {
    await find(task.said.write);
    if (phone.back) phone.back();
    else await press(partsWords(lang).close, { whole: true });
    await gone(task.said.write);
    // The page it was opened from, and not the phone's own first screen.
    await find(TASK);
    const front = await phone.inFront();
    if (front !== APP) throw new Error(`${front} is in front`);
  }, { at: atTask });

  await step('a change somebody else makes', async () => {
    const { hana, id, version, name } = await theTask();
    await hana('plan.updateTask', { taskId: id, version, name: `${name}, second round` }, true);
    // Nothing is pressed or moved here.
    await find(`${TASK}, second round`, { within: 15_000 });
  }, { at: SCHEDULE });

  await step('a draft', async () => {
    await press(TASK);
    await draft();
  }, { at: SCHEDULE, letters: true });

  await step('the sheet over the keyboard', async () => {
    phone.keys?.(true);
    await press(task.said.write, { further: false });
    await wait(1_500);
    const [{ head, keys, dense }, handle, field] = [await phone.kept(), await find(partsWords(lang).taller), await find(task.said.write)];
    const at = (y: number) => Math.round((y / dense) * 10) / 10;
    console.log(`The clock's place ends at ${at(head)}, the sheet begins at ${at(handle.top)}, its field ends at ${at(field.foot)}, and the keyboard begins at ${keys === null ? 'no height, as it is closed' : at(keys)}.`);
    if (keys === null) throw new Error('No keyboard came');
    if (at(handle.top - head) < 7) throw new Error('The sheet stands higher than under the clock');
    if (field.foot > keys) throw new Error('The keyboard covers the field that is written in');
  }, { at: atTask, letters: true });
  phone.keys?.(false);

  await step('the app is stopped and opened again', async () => {
    const from = Date.now();
    console.log(await phone.openApp());
    await theDay(from);
  });
  await tellOpened();

  await step('the draft is still there', async () => {
    await toTask();
    const { holds } = await find(task.said.write);
    if (!holds.includes(DRAFT)) throw new Error(`the field holds “${holds}”`);
  }, { at: '/today' });

  // Until the file is pressed there, all that happens is the system's own: what our app does with it begins with the step after.
  const toFiles = async () => {
    await press(task.said.attach);
    // In the phone's language. A file that has only just come may stand among the downloads alone.
    await find(FILE_THERE, { within: 10_000 }).catch(async () => {
      for (const words of phone.files(lang)) await press(words, { further: false });
    });
    await find(FILE_THERE);
  };
  await step('the system window for files', async () => {
    phone.download(path.join(root, 'apps/app/assets/brand/logo.png'), FILE);
    await toFiles();
  }, { at: atTask });

  let chosen = false;
  await step('a file is chosen', async () => {
    if (lost) await toFiles();
    await press(FILE_THERE, { further: false });
    await find(task.said.write);
    await find(FILE);
    chosen = true;
  }, { at: atTask });

  // What went wrong before says so itself. Here it is about the sending, with words and with whatever file there is.
  await step('the comment is sent with it', async () => {
    if (!(await drafted())) {
      console.log('Her words weren’t in the field, and are written again.');
      await draft();
    }
    await press(task.said.send);
    await find(DRAFT, { further: true });
    if (chosen) await find(FILE, { further: true });
    else console.log('No file was with it.');
  }, { at: atTask, letters: true });

  await step('the file is opened', async () => {
    if (!chosen) throw new Error('No file was sent.');
    // A task that was only just opened keeps what was said folded.
    if (lost) await press(task.said.title);
    await press(interpolate(m.task.activity.download, { name: FILE, size: '' }).trim());
    await wait(4_000);
    console.log(`In front now: ${await phone.inFront()}`);
  }, { at: atTask });

  await step('the file is closed and then the task', async () => {
    if (!lost) {
      if (phone.done) await press(phone.done(lang), { whole: true });
      else if ((await phone.inFront()) !== APP) phone.back!();
    }
    await find(task.said.write);
    if (phone.back) phone.back();
    else await press(partsWords(lang).close, { whole: true });
    await gone(task.said.write);
  }, { at: atTask });

  // Glass has to hold its words over anything: here over the darkest thing there is by day, and over the lightest by night.
  const tries = planHomeWords(lang, SERVER_ENV.ALMODEER_TODAY!).act.try;
  const over = dark ? { what: 'light', page: '/plan/documents', first: PAPER, foot: FILE, head: PAPER, to: 0.2 } : { what: 'dark', page: '/plan', first: tries, foot: tries, head: tries, to: 0.07 };
  await step(`the bar at the foot over something ${over.what}`, async () => {
    if (!lost) await phone.openApp(over.page);
    await find(over.first, { within: 60_000 });
    await bring(over.foot, 0.93);
  }, { at: over.page, letters: true });

  await step(`the bar at the head over something ${over.what}`, () => bring(over.head, over.to), { at: over.page, letters: true });

  await step(`a menu over something ${over.what}`, async () => {
    const { x, y } = await find(PROJECT);
    await phone.tap(x, y);
    await find(frameWords(lang).menu.settings);
  }, { at: over.page, letters: true });

  // What the page costs while it runs under the bars. With more contrast asked for the bars are plain, without the light and the shadows,
  // but the system draws every letter with an edge then. Of two rounds the second counts, when everything has been drawn once. The third
  // line shows whether the phone itself got slower or faster meanwhile.
  const { run } = phone;
  if (run) {
    await step('the page runs under the bars', async () => {
      if (!lost) await phone.openApp('/today');
      await find(FIRST, { within: 60_000 });
      for (const [glass, firm] of [['as they are', false], ['plain', true], ['as they are, again', false]] as const) {
        phone.firm(firm);
        await wait(2_000);
        run();
        const { took, late } = run();
        const each = [...took].sort(([one], [other]) => one - other).flatMap(([ms, many]) => Array<number>(many).fill(ms));
        if (!each.length) throw new Error('The phone counted no pictures.');
        const at = (part: number) => each[Math.min(each.length - 1, Math.floor(each.length * part))];
        const over = each.filter((ms) => ms > 16).length;
        console.log(`The bars ${glass}: ${each.length} pictures, ${over} of them (${Math.round((over / each.length) * 100)}%) later than 16 ms; half within ${at(0.5)} ms, nine of ten within ${at(0.9)} ms, the slowest ${each.at(-1)} ms. The phone itself calls ${late} late.`);
      }
    }, { at: '/today' });
    phone.firm(false);
  }

  await step('the bars with more contrast asked for', async () => {
    phone.firm(true);
    await phone.openApp(over.page);
    await find(over.first, { within: 60_000 });
    await bring(over.foot, 0.93);
  }, { letters: true });

  await step('signed out', async () => {
    phone.firm(false);
    if (!lost) await phone.openApp('/today');
    // The button at the head of the page, and not a task of hers.
    await press(lang === 'ar' ? 'LH، Layla Haddad' : 'LH, Layla Haddad');
    await press(m.account.signOut);
    await find(w.another, { further: true });
  }, { at: '/today' });

  await step('and opened again', async () => {
    await phone.openApp();
    await find(w.another, { within: 60_000, further: true });
  });
  await tellOpened();
} catch (error) {
  // Only the phone itself, or what this walk needs from outside, ends it.
  fails.push('the walk itself');
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
} finally {
  if (phone.there()) console.log(`\nWhat the app itself said:\n${[phone.said() || '(nothing)', ...(phone.stood?.() ?? [])].join('\n')}`);
  phone.end?.();
  stop();
}
if (fails.length) console.error(`\n${fails.length} of ${pictures} steps failed:\n${fails.map((one) => `  ${one}`).join('\n')}`);
process.exit(!fails.length ? 0 : phone.there() ? 1 : 3);
