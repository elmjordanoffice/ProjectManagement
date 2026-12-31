/** An Android phone on a line (`adb`), a real one or the emulator. */
import { execFileSync } from 'node:child_process';
import { APP, bare, PAGES, wait, type Frames, type Kept, type Phone, type Spot } from './phone';

const adb = (...args: string[]): Buffer => execFileSync('adb', args, { maxBuffer: 64_000_000, timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'] });
const shell = (command: string): string => adb('shell', command).toString();

const LETTERS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (text: string) => text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, ten, sixteen, name) => (ten ? String.fromCodePoint(Number(ten)) : sixteen ? String.fromCodePoint(parseInt(sixteen, 16)) : (LETTERS[name] ?? all)));
const read = (text: string) => bare(plain(text));

/** What the system's own description of the screen says is on it, in the order of the page. */
export function spots(xml: string): Spot[] {
  return [...xml.matchAll(/<node ([^>]*)>/g)].flatMap(([, node = '']) => {
    const said = (name: string) => new RegExp(`(?:^| )${name}="([^"]*)"`).exec(node)?.[1] ?? '';
    const [left, top, right, bottom] = [...said('bounds').matchAll(/-?\d+/g)].map(Number);
    const says = read(said('content-desc') || said('text'));
    if (!says || left === undefined || !(right! > left) || !(bottom! > top!)) return [];
    const kind = said('class').split('.').at(-1)!;
    return [{ says, holds: kind === 'EditText' ? read(said('text')) : '', kind, x: Math.round((left + right!) / 2), y: Math.round((top! + bottom!) / 2), top: top!, foot: bottom! }];
  });
}

/** What can be read on the screen now. The system answers only once nothing moves, so it is asked again where it doesn't. */
async function onScreen(): Promise<Spot[]> {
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

/** The system's own count of the app's pictures since it was last told to forget them. The first count is the whole app's, those after it one window's. */
export function frames(text: string): Frames {
  const took = [...(/^HISTOGRAM:(.*)$/m.exec(text)?.[1] ?? '').matchAll(/(\d+)ms=(\d+)/g)].map(([, ms, many]) => [Number(ms), Number(many)] as const);
  return { took: new Map(took.filter(([, many]) => many)), late: Number(/^Janky frames: (\d+)/m.exec(text)?.[1] ?? 0) };
}

/** So many pictures in a row that the main thread left out are worth a line: half a second. */
const HELD = 30;

/** Of each time the system waited in vain for the app: what its main thread was doing just then, as the system wrote it down. */
export function mainThread(traces: string): string[] {
  const own = traces.split(/^----- pid /m).find((one) => new RegExp(`^Cmd ?line: ${APP}$`, 'm').test(one));
  return /^"main" [\s\S]*?(?=\n\n)/m.exec(own ?? '')?.[0].split('\n').slice(0, 60) ?? [];
}

function stood(): string[] {
  try {
    const names = shell('su 0 ls /data/anr').split(/\s+/).filter((name) => name.startsWith('anr_'));
    return names.flatMap((name) => ['', `The main thread when the app didn’t answer, ${name.slice(4)}:`, ...mainThread(shell(`su 0 cat /data/anr/${name}`))]);
  } catch (error) {
    return [`What the main thread was doing can’t be read: ${String(error).split('\n')[0]}`];
  }
}

/** The system's own list of what it keeps of the screen: a line for its clock's place and one for its keyboard's. */
export function kept(windows: string, density: string): Kept {
  const place = (what: string) => {
    const [, top, foot, seen] = new RegExp(`InsetsSource id=\\w+ type=${what} frame=\\[-?\\d+,(-?\\d+)\\]\\[-?\\d+,(-?\\d+)\\].*? visible=(true|false)`).exec(windows) ?? [];
    return seen === 'true' ? { top: Number(top), foot: Number(foot) } : null;
  };
  const head = place('statusBars');
  if (!head) throw new Error('The system doesn’t say where its clock stands.');
  return { head: head.foot, keys: place('ime')?.top ?? null, dense: Number([...density.matchAll(/(\d+)\s*$/gm)].at(-1)?.[1] ?? 160) / 160 };
}

/** The screen's height in its own points. */
let tall = 0;
let opened = 0;

export const android: Phone = {
  host: '10.0.2.2',
  install: (file, { dark }) => {
    console.log(adb('install', '-r', file).toString().trim());
    shell(`pm clear ${APP}`);
    shell(`cmd uimode night ${dark ? 'yes' : 'no'}`);
    // The whole walk, and not its end alone.
    adb('logcat', '-G', '16M');
    adb('logcat', '-c');
  },
  openApp: (address) => {
    shell(`am force-stop ${APP}`);
    // Whatever else on the phone doesn't answer has a window of the system's over ours, which goes with it.
    const hung = /mCurrentFocus=.*Application Not Responding: ([\w.]+)/.exec(shell('dumpsys window displays'))?.[1];
    if (hung) {
      console.log(`${hung} didn’t answer, and was stopped.`);
      shell(`am force-stop ${hung}`);
    }
    // The phone's own shell counts no further than 32 bits.
    opened = Number(shell('date +%s%N').trim().slice(0, 13));
    const at = address ? `-a android.intent.action.VIEW -d '${PAGES}${address}' ` : '';
    return `The system had the app’s first picture after ${/TotalTime: (\d+)/.exec(shell(`am start -W ${at}-n ${APP}/.MainActivity`))?.[1] ?? '?'} ms.`;
  },
  opened: () => opened,
  there: () => {
    try {
      return adb('get-state').toString().trim() === 'device';
    } catch {
      return false;
    }
  },
  onScreen,
  picture: () => adb('exec-out', 'screencap', '-p'),
  height: () => (tall ||= Number(/(?:Override|Physical) size: \d+x(\d+)\s*$/.exec(shell('wm size').trim())?.[1] ?? 2400)),
  kept: () => kept(shell('dumpsys window displays'), shell('wm density')),
  keys: (on) => void shell(`settings put secure show_ime_with_hard_keyboard ${on ? 1 : 0}`),
  tap: (x, y) => void shell(`input tap ${x} ${y}`),
  // Slowly, so that the page doesn't run on by itself for long and pass what is looked for.
  draw: (from, to) => void shell(`input swipe 300 ${from} 300 ${to} 800`),
  type: (words) => void shell(`input text '${words.replaceAll(' ', '%s')}'`),
  back: () => void shell('input keyevent KEYCODE_BACK'),
  keyboard: () => shell('dumpsys input_method').includes('mInputShown=true'),
  firm: (on) => void shell(`settings put secure high_text_contrast_enabled ${on ? 1 : 0}`),
  run: () => {
    // Well under the phone's own clock: from there a finger pulls down what the phone has to tell, and no page moves.
    const [low, high] = [0.75, 0.3].map((part) => Math.round(android.height() * part)) as [number, number];
    const front = () => {
      const now = android.inFront();
      if (now !== APP) throw new Error(`${String(now)} is in front, so no page of ours was moved`);
    };
    front();
    shell(`dumpsys gfxinfo ${APP} reset`);
    for (const [from, to] of [[low, high], [high, low]] as const) shell(`for i in 1 2 3 4 5; do input swipe 300 ${from} 300 ${to} 250; done`);
    const counted = frames(shell(`dumpsys gfxinfo ${APP}`));
    front();
    return counted;
  },
  inFront: () => /topResumedActivity=.*? ([\w.]+)\//.exec(shell('dumpsys activity activities'))?.[1] ?? '(none)',
  download: (from, name) => void adb('push', from, `/sdcard/Download/${name}`),
  files: (lang) => (lang === 'ar' ? ['عرض الجذور', 'عمليات التنزيل'] : ['Show roots', 'Downloads']),
  said: () => {
    const lines = adb('logcat', '-d', '-v', 'time', 'ReactNativeJS:V', 'ReactNative:W', 'AndroidRuntime:E', 'libc:F', 'DEBUG:F', 'ActivityManager:E', 'Choreographer:I', '*:S').toString().trim().split('\n');
    // The app has another number each time it is opened, and its own lines name them all.
    const ours = new Set(lines.flatMap((line) => /ReactNativeJS\(\s*(\d+)\)/.exec(line)?.[1] ?? []));
    // Where the app didn't answer, the system says in the lines after it what it waited for, and what kept the phone busy.
    let more = 0;
    const kept = lines.flatMap((line) => {
      const skipped = /Choreographer\(\s*(\d+)\): Skipped (\d+) frames/.exec(line);
      if (skipped) return ours.has(skipped[1]!) && Number(skipped[2]) >= HELD ? [`${line.slice(0, 18)} The app’s main thread was held for ${Math.round((Number(skipped[2]) * 1000) / 60)} ms.`] : [];
      if (!line.includes('ActivityManager')) return line.includes('Choreographer(') ? [] : [line];
      more = line.includes('ANR in ') ? (line.includes(`ANR in ${APP}`) ? 40 : 0) : more - 1;
      return more > 0 ? [line] : [];
    });
    return kept.join('\n');
  },
  stood,
  ended: () => adb('logcat', '-d', '-v', 'brief', 'AndroidRuntime:E', 'ActivityManager:E', '*:S').toString().split(new RegExp(`ANR in ${APP}|Process: ${APP}`)).length - 1,
};
