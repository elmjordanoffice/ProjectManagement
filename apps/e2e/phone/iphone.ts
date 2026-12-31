/**
 * An iPhone in Apple's simulator, on a Mac. What the simulator's own tool (`simctl`) can't do, a finger on the glass and the words
 * that a screen reader finds, hand/Hand.swift does: a test that Apple's test runner keeps open, and that takes one wish after the
 * other out of a folder, as a program in the simulator reads the Mac's own files.
 */
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP, bare, PAGES, wait, type Kept, type Phone, type Spot } from './phone';

const simctl = (...args: string[]): string => execFileSync('xcrun', ['simctl', ...args], { maxBuffer: 64_000_000, timeout: 180_000, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const quietly = (...args: string[]): void => {
  try {
    simctl(...args);
  } catch {
    // It wasn't there, or wasn't open.
  }
};
/** The simulated phone that runs now. */
const running = (): string | undefined => (Object.values((JSON.parse(simctl('list', 'devices', 'booted', '-j')) as { devices: Record<string, { udid: string }[]> }).devices).flat())[0]?.udid;

const own = mkdtempSync(path.join(tmpdir(), 'hand-'));
let hand: ChildProcess | null = null;
/** The folder of the hand that works now, and how many wishes lie there. */
let folder = own;
let wishes = 0;

/** The runner says a lot, and only what it said last is of use, where it ends by itself. */
const HAND_LOG = 'hand.log';

function start(): void {
  folder = mkdtempSync(path.join(own, 'wishes-'));
  wishes = 0;
  const project = path.join(path.dirname(fileURLToPath(import.meta.url)), 'hand/Hand.xcodeproj');
  const log = openSync(HAND_LOG, 'w');
  hand = spawn('xcodebuild', ['test', '-project', project, '-scheme', 'Hand', '-destination', `id=${running()}`, '-derivedDataPath', path.join(own, 'built')], { env: { ...process.env, TEST_RUNNER_HAND: folder }, stdio: ['ignore', log, log] });
}

interface Wish {
  does: 'look' | 'tap' | 'draw' | 'type' | 'open' | 'front' | 'kept' | 'end';
  x?: number;
  y?: number;
  to?: number;
  words?: string;
}
interface Seen {
  height: number;
  things: { label: string; value: string; kind: string; x: number; y: number; top: number; foot: number }[];
}

async function ask<T>(wish: Wish, within = 120_000): Promise<T> {
  if (!hand) start();
  const number = ++wishes;
  const [asked, answered] = [`wish-${number}.json`, `answer-${number}.json`].map((name) => path.join(folder, name)) as [string, string];
  // It appears there whole.
  writeFileSync(`${asked}.part`, JSON.stringify(wish));
  renameSync(`${asked}.part`, asked);
  // The first wish waits until the hand itself is built.
  const from = Date.now();
  const until = from + (number === 1 ? 900_000 : within);
  while (!existsSync(answered)) {
    if (hand!.exitCode !== null || Date.now() > until) {
      // The next wish gets another one.
      if (hand!.exitCode !== null) hand = null;
      throw new Error(`The hand doesn't answer. The last it said:\n${readFileSync(HAND_LOG, 'utf8').split('\n').slice(-60).join('\n')}`);
    }
    await wait(30);
  }
  if (number === 1) console.log(`The hand itself was built and ready after ${Math.round((Date.now() - from) / 1000)} s, which is no part of the app's time.`);
  const { gives, wrong } = JSON.parse(readFileSync(answered, 'utf8')) as { gives: T; wrong: string[] };
  if (wrong.length) throw new Error(wrong.join('\n'));
  return gives;
}

let tall = 0;
let since = new Date();
let opened = 0;

async function onScreen(): Promise<Spot[]> {
  for (let i = 0; i < 6; i++) {
    try {
      const { height, things } = await ask<Seen>({ does: 'look' });
      tall = height;
      return things.flatMap(({ label, value, kind, x, y, top, foot }, at): Spot[] => {
        const says = bare(label || value);
        // A frame says what the one thing in it says.
        const again = things[at + 1];
        if (!says || (kind === 'other' && again && bare(again.label || again.value) === says)) return [];
        return [{ says, holds: kind === 'field' ? bare(value) : '', kind, x: Math.round(x), y: Math.round(y), top, foot }];
      });
    } catch (error) {
      if (i === 5 || hand?.exitCode !== null) throw error;
      // The app was only just coming.
      await wait(500);
    }
  }
  return [];
}

const local = (at: Date) => new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 19).replace('T', ' ');

export const iphone: Phone = {
  // The simulator is a program on this machine.
  host: 'localhost',
  install: (file, { dark }) => {
    quietly('uninstall', 'booted', APP);
    // An iPhone keeps an app's part of its safe when the app goes.
    simctl('keychain', 'booted', 'reset');
    simctl('ui', 'booted', 'appearance', dark ? 'dark' : 'light');
    simctl('install', 'booted', file);
    since = new Date();
  },
  ready: () => ask<boolean>({ does: 'front' }),
  openApp: async (address) => {
    quietly('terminate', 'booted', APP);
    // The simulator goes by the Mac's own clock.
    opened = Date.now();
    // The simulator's own tool would only ask the person whether the app may be opened.
    if (address) await ask<void>({ does: 'open', words: PAGES + address });
    else simctl('launch', 'booted', APP);
    return `The system had started the app after ${Date.now() - opened} ms.`;
  },
  opened: () => opened,
  there: () => {
    try {
      return running() !== undefined;
    } catch {
      return false;
    }
  },
  onScreen,
  picture: () => {
    const file = path.join(own, 'picture.png');
    simctl('io', 'booted', 'screenshot', '--type=png', file);
    return readFileSync(file);
  },
  height: () => tall,
  kept: async () => ({ ...(await ask<Omit<Kept, 'dense'>>({ does: 'kept' })), dense: 1 }),
  tap: (x, y) => ask<void>({ does: 'tap', x, y }),
  draw: (from, to) => ask<void>({ does: 'draw', x: 100, y: from, to }),
  type: (words) => ask<void>({ does: 'type', words }),
  firm: (on) => void simctl('ui', 'booted', 'increase_contrast', on ? 'enabled' : 'disabled'),
  inFront: async () => ((await ask<boolean>({ does: 'front' })) ? APP : 'something else'),
  download: (from, name) => {
    // Where the Files app keeps what is “On My iPhone”.
    const store = /group\.com\.apple\.FileProvider\.LocalStorage\s+(\/.*)/.exec(simctl('get_app_container', 'booted', 'com.apple.DocumentsApp', 'groups'))?.[1];
    if (!store) throw new Error('The Files app has no place of its own.');
    const place = path.join(store.trim(), 'File Provider Storage');
    mkdirSync(place, { recursive: true });
    copyFileSync(from, path.join(place, name));
  },
  files: (lang) => (lang === 'ar' ? ['استعراض', 'على الـ iPhone'] : ['Browse', 'On My iPhone']),
  done: (lang) => (lang === 'ar' ? 'تم' : 'Done'),
  said: () => {
    const all = simctl('spawn', 'booted', 'log', 'show', '--info', '--style', 'compact', '--start', local(since), '--predicate', 'process == "Almodeer" AND (messageType == error OR messageType == fault OR subsystem == "com.facebook.react.log")').trim().split('\n');
    // The system says some things a hundred times over.
    const what = (line: string) => line.replace(/^[\d-]+ [\d:.]+ (\w+ +)\S+/, '$1');
    const lines = [...new Set(all.map(what))].map((said) => {
      const times = all.filter((line) => what(line) === said);
      return times.length > 1 ? `${times[0]}  (${times.length} times)` : times[0]!;
    });
    const reports = path.join(homedir(), 'Library/Logs/DiagnosticReports');
    const ends = existsSync(reports) ? readdirSync(reports).filter((name) => name.startsWith('Almodeer')) : [];
    return [...lines.slice(-60), ...ends.map((name) => `\n${name}\n${readFileSync(path.join(reports, name), 'utf8').slice(0, 6_000)}`)].join('\n');
  },
  end: () => {
    if (hand?.exitCode !== null) return;
    writeFileSync(path.join(folder, `wish-${++wishes}.json`), JSON.stringify({ does: 'end' }));
  },
};
