/**
 * An Android phone on a line (`adb`), worked the way a person who can't see it works it: by the words that a screen reader finds.
 * So whatever is pressed here has its words in the place where they are read out.
 */
import { execFileSync } from 'node:child_process';

export const APP = 'app.almodeer';

const adb = (...args: string[]): Buffer => execFileSync('adb', args, { maxBuffer: 64_000_000, timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'] });
export const shell = (command: string): string => adb('shell', command).toString();
export const install = (apk: string): string => adb('install', '-r', apk).toString();
export const picture = (): Buffer => adb('exec-out', 'screencap', '-p');

export const wait = (ms: number) => new Promise((then) => setTimeout(then, ms));

/** Whether the phone still answers. The emulator can end by itself, which says nothing of the app. */
export function there(): boolean {
  try {
    return adb('get-state').toString().trim() === 'device';
  } catch {
    return false;
  }
}

/** One thing on the screen: its words, what it is, and where. `holds`: what is written in it, where it is a field. */
export interface Spot {
  says: string;
  holds: string;
  kind: string;
  x: number;
  y: number;
}

const LETTERS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (text: string) => text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, ten, sixteen, name) => (ten ? String.fromCodePoint(Number(ten)) : sixteen ? String.fromCodePoint(parseInt(sixteen, 16)) : (LETTERS[name] ?? all)));
/** Without the marks that keep the direction of a name or a number, which nobody reads. */
const read = (text: string) => plain(text).replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();

/** What the system's own description of the screen says is on it, in the order of the page. */
export function spots(xml: string): Spot[] {
  return [...xml.matchAll(/<node ([^>]*)>/g)].flatMap(([, node = '']) => {
    const said = (name: string) => new RegExp(`(?:^| )${name}="([^"]*)"`).exec(node)?.[1] ?? '';
    const [left, top, right, bottom] = [...said('bounds').matchAll(/-?\d+/g)].map(Number);
    const says = read(said('content-desc') || said('text'));
    if (!says || left === undefined || !(right! > left) || !(bottom! > top!)) return [];
    const kind = said('class').split('.').at(-1)!;
    return [{ says, holds: kind === 'EditText' ? read(said('text')) : '', kind, x: Math.round((left + right!) / 2), y: Math.round((top! + bottom!) / 2) }];
  });
}

/** What can be read on the screen now. The system answers only once nothing moves, so it is asked again where it doesn't. */
export async function onScreen(): Promise<Spot[]> {
  for (let i = 0; i < 6; i++) {
    try {
      const xml = adb('exec-out', 'uiautomator', 'dump', '/dev/tty').toString();
      if (xml.includes('<hierarchy')) return spots(xml);
    } catch {
      // Something was still moving, or the app was only just coming.
    }
    await wait(500);
  }
  return [];
}

/** The screen's height in its own points. */
let tall = 0;
const height = (): number => (tall ||= Number(/(?:Override|Physical) size: \d+x(\d+)\s*$/.exec(shell('wm size').trim())?.[1] ?? 2400));
/** Moves the page by a part of the screen: up, to read on, or down again. */
function move(down: boolean, part = 0.3): void {
  const [from, to] = [0.62, 0.62 - part].map((y) => Math.round(height() * y));
  shell(`input swipe 300 ${down ? to : from} 300 ${down ? from : to} 300`);
}
const same = (one: Spot[], other: Spot[]) => one.map(({ says, y }) => says + y).join() === other.map(({ says, y }) => says + y).join();

/**
 * Waits for words to be on the screen, and gives them. `further`: they may stand anywhere on the page, which is read on to its
 * end meanwhile, and then back to its head. `whole`: they stand there alone, and not in a longer line.
 */
export async function find(words: string, { within = 30_000, further = false, whole = false } = {}): Promise<Spot> {
  const until = Date.now() + within;
  let down = false;
  let before: Spot[] = [];
  for (let i = 1; ; i++) {
    const all = await onScreen();
    const spot = all.find(({ says }) => says === words) ?? (whole ? undefined : all.find(({ says }) => says.includes(words)));
    if (spot) return spot;
    if (Date.now() > until) throw new Error(`“${words}” didn't come within ${within / 1000} seconds`);
    if (further && i % 2 === 0) {
      if (before.length && same(before, all)) down = !down;
      before = all;
      move(down);
    }
    await wait(300);
  }
}

/** Presses words, once they stand still: what comes above them while the page is filled moves them down. */
export async function press(words: string, { whole = false } = {}): Promise<void> {
  let at = await find(words, { further: true, whole });
  for (let i = 0; i < 10; i++) {
    await wait(250);
    const now = await find(words, { further: true, whole });
    if (now.x === at.x && now.y === at.y) break;
    at = now;
  }
  // What stands near an edge may lie under a bar there. If the page can move it away, it does; a bar's own words stay where they are.
  if (at.y > height() * 0.84 || at.y < height() * 0.12) {
    move(at.y < height() * 0.5, 0.2);
    await wait(600);
    at = await find(words, { further: true, whole });
  }
  shell(`input tap ${at.x} ${at.y}`);
}

/** Waits until words are off the screen. */
export async function gone(words: string, within = 10_000): Promise<void> {
  const until = Date.now() + within;
  while ((await onScreen()).some(({ says }) => says.includes(words))) {
    if (Date.now() > until) throw new Error(`“${words}” is still there after ${within / 1000} seconds`);
    await wait(300);
  }
}

/** Writes in the field with this name. The system's own command takes only the letters of English. */
export async function write(field: string, words: string): Promise<void> {
  await press(field);
  await wait(800);
  shell(`input text '${words.replaceAll(' ', '%s')}'`);
}

/** The system's way back: the button, or a swipe from the edge. */
export const back = (): string => shell('input keyevent KEYCODE_BACK');
/** Opens an address that belongs to the app, as a link in an email does. */
export const openAt = (address: string): string => shell(`am start -W -a android.intent.action.VIEW -d '${address}' ${APP}`);
/** Which app is in front, as the system names it. */
export const inFront = (): string => /topResumedActivity=.*? ([\w.]+)\//.exec(shell('dumpsys activity activities'))?.[1] ?? '(none)';
/** Puts a file among the phone's downloads. */
export const download = (from: string, name: string): string => adb('push', from, `/sdcard/Download/${name}`).toString();

/** Opens the app from nothing, and gives how long the system took to have its first picture. */
export function openApp(): number {
  shell(`am force-stop ${APP}`);
  return Number(/TotalTime: (\d+)/.exec(shell(`am start -W -n ${APP}/.MainActivity`))?.[1] ?? NaN);
}

/** What the app itself had to say, its errors above all, and why the system ended it if it did. */
export const said = (): string => adb('logcat', '-d', '-v', 'brief', 'ReactNativeJS:V', 'ReactNative:W', 'AndroidRuntime:E', 'libc:F', 'DEBUG:F', '*:S').toString().trim();
export const forget = (): void => void adb('logcat', '-c');
