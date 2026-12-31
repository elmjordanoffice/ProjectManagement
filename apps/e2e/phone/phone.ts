/**
 * A phone, worked the way a person who can't see it works it: by the words that a screen reader finds. So whatever is pressed here
 * has its words in the place where they are read out. The two kinds of phone are in android.ts and iphone.ts.
 */
export const APP = 'app.almodeer';
/** What the system knows the app's own pages by. The page's address, as in the browser, comes right after it. */
export const PAGES = 'almodeer://';

/** One thing on the screen: its words, what it is, and where. `holds`: what is written in it, where it is a field. */
export interface Spot {
  says: string;
  holds: string;
  kind: string;
  x: number;
  y: number;
  /** Its upper and its lower edge. */
  top: number;
  foot: number;
}

/** What the system keeps of the screen for itself, counted as the spots are. */
export interface Kept {
  /** Down to here stand the clock and the battery, and nothing of ours. */
  head: number;
  /** The keyboard begins here, while it is open. */
  keys: number | null;
  /** So many make one point of our own pages. */
  dense: number;
}

/** How long the app took over each picture it drew while the page moved, in milliseconds. */
export interface Frames {
  /** How many pictures took this long. */
  took: Map<number, number>;
  /** How many the phone itself calls late, by the pace of its own screen. */
  late: number;
}

export interface Phone {
  /** This machine, as the phone finds it. */
  host: string;
  /** Puts the app on it, as new, and forgets what it said before. */
  install(file: string, look: { dark: boolean }): void;
  /** Gets ready what the walk itself needs on the phone, so that none of it counts as the app's time. */
  ready?(): Promise<unknown>;
  /** Opens the app from nothing, at the address of a page where there is one, and says how long the system took. */
  openApp(address?: string): string | Promise<string>;
  /** The clock of the phone when it was asked to open the app, in milliseconds. */
  opened(): number;
  /** Whether the phone itself still answers. One that isn't real can end by itself, which says nothing of the app. */
  there(): boolean;
  /** What can be read on the screen now, in the order of the page. */
  onScreen(): Promise<Spot[]>;
  /** The screen as a PNG. */
  picture(): Buffer;
  height(): number;
  kept(): Kept | Promise<Kept>;
  /** Lets the system's keyboard come as well while words are written from outside, where the phone else leaves it away. */
  keys?(on: boolean): void;
  tap(x: number, y: number): void | Promise<void>;
  /** Draws a finger over the page, from one height to another. */
  draw(from: number, to: number): void | Promise<void>;
  type(words: string): void | Promise<void>;
  /** The system's own way back, where the phone has one that needs nothing on the page. */
  back?(): void;
  /** Whether the system's keyboard stands open, where that can be told. */
  keyboard?(): boolean;
  /** The system's own switch for more contrast, which makes the glass solid. */
  firm(on: boolean): void;
  /** Runs a finger quickly down the page and up again, and says how the app kept pace, where the phone counts that. */
  run?(): Frames;
  /** Whether the app is in front, or else what is. */
  inFront(): string | Promise<string>;
  /** Puts a file among the phone's own. */
  download(from: string, name: string): void;
  /** What to press in the system's window for a file that it doesn't show at once. */
  files(lang: 'en' | 'ar'): string[];
  /** The words of the button that closes the system's window over the app, where a file is shown in one. */
  done?(lang: 'en' | 'ar'): string;
  /** What the app itself had to say, its errors above all, and why the system ended it if it did. */
  said(): string;
  /** What the app's main thread was doing each time the system waited for it in vain. */
  stood?(): string[];
  /** How often the system ended the app since it was installed, because it broke off or didn't answer, where that can be told at once. */
  ended?(): number;
  /** Lets go of the phone. */
  end?(): void;
}

export const wait = (ms: number) => new Promise((then) => setTimeout(then, ms));

/** Without the marks that keep the direction of a name or a number, which nobody reads. */
export const bare = (text: string) => text.replace(/[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();

const same = (one: Spot[], other: Spot[]) => one.map(({ says, y }) => says + y).join() === other.map(({ says, y }) => says + y).join();

/** What a person does with a phone. */
export function hands(phone: Phone) {
  /** Moves the page by a part of the screen: up, to read on, or down again. */
  const move = async (down: boolean, part = 0.5) => {
    // Over the page's lower half a finger would write. It's said, as nobody asked for a keyboard who only reads on.
    if (phone.back && phone.keyboard?.()) {
      console.log('The keyboard stood open where the page was to be moved, and was put away.');
      phone.back();
      await wait(500);
    }
    const [low, high] = [0.68, 0.68 - part].map((y) => Math.round(phone.height() * y)) as [number, number];
    return down ? phone.draw(high, low) : phone.draw(low, high);
  };

  /**
   * Waits for words to be on the screen, and gives them. `further`: they may stand anywhere on the page, which is read on to its
   * end meanwhile, and then back to its head, for which a long page needs its time. `whole`: they stand there alone, and not in a
   * longer line.
   */
  async function find(words: string, { further = false, within = further ? 120_000 : 30_000, whole = false }: { further?: boolean; within?: number; whole?: boolean } = {}): Promise<Spot> {
    const until = Date.now() + within;
    let down = false;
    let before: Spot[] = [];
    let first = '';
    for (let i = 1; ; i++) {
      const all = await phone.onScreen();
      first ||= [...new Set(all.map(({ says }) => says))].join(' | ');
      const spot = all.find(({ says }) => says === words) ?? (whole ? undefined : all.find(({ says }) => says.includes(words)));
      if (spot) return spot;
      // What was moved or pressed meanwhile may have left the place where the words were missed.
      if (Date.now() > until) throw new Error(`“${words}” didn't come within ${within / 1000} seconds\n      At first there was: ${first || '(nothing)'}`);
      // After the first look it isn't just on its way.
      if (further && i > 1) {
        if (before.length && same(before, all)) down = !down;
        before = all;
        await move(down);
      }
      await wait(300);
    }
  }

  /**
   * Presses words, once they stand still: what comes above them while the page is filled moves them down. Without `further` nothing is
   * moved to find them, as in the system's own windows, which a finger drawn down would close.
   */
  async function press(words: string, { whole = false, further = true } = {}): Promise<void> {
    let at = await find(words, { further, whole });
    for (let i = 0; i < 10; i++) {
      await wait(250);
      const now = await find(words, { further, whole });
      if (now.x === at.x && now.y === at.y) break;
      at = now;
    }
    // What stands near an edge may lie under a bar there. If the page can move it away, it does; a bar's own words stay where they are.
    if (further && (at.y > phone.height() * 0.84 || at.y < phone.height() * 0.12)) {
      await move(at.y < phone.height() * 0.5, 0.2);
      await wait(600);
      at = await find(words, { further: true, whole });
    }
    await phone.tap(at.x, at.y);
  }

  /** Waits until words are off the screen. */
  async function gone(words: string, within = 10_000): Promise<void> {
    const until = Date.now() + within;
    while ((await phone.onScreen()).some(({ says }) => says.includes(words))) {
      if (Date.now() > until) throw new Error(`“${words}” is still there after ${within / 1000} seconds`);
      await wait(300);
    }
  }

  /** Writes in the field with this name. The system's own way to do it takes only the letters of English. */
  async function write(field: string, words: string): Promise<void> {
    await press(field);
    await wait(800);
    await phone.type(words);
  }

  /** Moves the page until words on it stand at a part of the screen's height, as near as a finger gets. */
  async function bring(words: string, to: number): Promise<void> {
    await find(words, { further: true });
    for (let i = 0; i < 5; i++) {
      await wait(500);
      const off = (await find(words, { further: true })).y / phone.height() - to;
      if (Math.abs(off) < 0.03) return;
      await move(off > 0, Math.min(0.5, Math.abs(off)));
    }
  }

  return { find, press, gone, write, bring };
}
