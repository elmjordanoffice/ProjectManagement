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

/** One thing on the screen: its words, what it is, and where. */
export interface Spot {
  says: string;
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
    return [{ says, kind: said('class').split('.').at(-1)!, x: Math.round((left + right!) / 2), y: Math.round((top! + bottom!) / 2) }];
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

export const wait = (ms: number) => new Promise((then) => setTimeout(then, ms));

/** Waits for words to be on the screen, and gives them. `further`: they may stand further down the page, which is moved up meanwhile. */
export async function find(words: string, { within = 30_000, further = false } = {}): Promise<Spot> {
  const until = Date.now() + within;
  for (let i = 1; ; i++) {
    const all = await onScreen();
    const spot = all.find(({ says }) => says === words) ?? all.find(({ says }) => says.includes(words));
    if (spot) return spot;
    if (Date.now() > until) throw new Error(`“${words}” didn't come within ${within / 1000} seconds`);
    if (further && i % 3 === 0) shell('input swipe 540 1500 540 900 300');
    await wait(300);
  }
}

export async function press(words: string): Promise<void> {
  const { x, y } = await find(words, { further: true });
  shell(`input tap ${x} ${y}`);
}

/** Opens the app from nothing, and gives how long the system took to have its first picture. */
export function openApp(): number {
  shell(`am force-stop ${APP}`);
  return Number(/TotalTime: (\d+)/.exec(shell(`am start -W -n ${APP}/.MainActivity`))?.[1] ?? NaN);
}

/** What the app itself had to say, its errors above all, and why the system ended it if it did. */
export const said = (): string => adb('logcat', '-d', '-v', 'brief', 'ReactNativeJS:V', 'ReactNative:W', 'AndroidRuntime:E', 'libc:F', 'DEBUG:F', '*:S').toString().trim();
export const forget = (): void => void adb('logcat', '-c');
