/** What the checks of movement share (`smooth.ts`): the browser's own movements are held, and go on a sixtieth of a second at a time. */
import type { Page } from '@playwright/test';
import type { View } from './options.ts';

export type Lang = View['lang'];
export interface Check {
  name: string;
  story: string;
  width: number;
  height?: number;
  still?: boolean;
  /** It has a touch screen, as a phone and a tablet have. */
  touch?: boolean;
  /** The reader's text size, in per cent. */
  text?: number;
  /** What is wrong, in words; nothing where all is well. */
  run: (page: Page, lang: Lang) => Promise<string | null>;
}

export const pick = (lang: Lang, en: string, ar: string) => (lang === 'ar' ? ar : en);
const FRAME = 1000 / 60;
/** An edge goes no further than this between two frames, on a phone and on a computer. */
export const STEP = { phone: 64, desktop: 24 } as const;

/** From here on the browser's own movements stand still, and go on by `step`. One that the app has halted stays where it is until the app lets it go on. */
export const hold = (page: Page) =>
  page.evaluate(() => {
    const held = new Map<Animation, boolean>();
    const { animate } = Element.prototype;
    const { pause } = Animation.prototype;
    Element.prototype.animate = function (...of: Parameters<typeof animate>) {
      const one = animate.apply(this, of);
      pause.call(one);
      one.currentTime = 0;
      held.set(one, true);
      return one;
    };
    Animation.prototype.play = function () {
      held.set(this, true);
    };
    Animation.prototype.pause = function () {
      pause.call(this);
      held.set(this, false);
    };
    const ahead = (by: number) => {
      for (const [one, goes] of [...held]) {
        const end = Number(one.effect?.getComputedTiming().endTime ?? 0);
        const next = Number(one.currentTime ?? 0) + by;
        if (one.playState === 'idle') held.delete(one);
        if (one.playState === 'idle' || !goes) continue;
        if (next < end) one.currentTime = next;
        else {
          held.delete(one);
          one.finish();
        }
      }
      // What goes by one clock (`kit/frame/inStep.ts`) is set to it in the page's next frame.
      return new Promise((then) => requestAnimationFrame(() => setTimeout(then, 0)));
    };
    Object.assign(window, {
      step: async (by: number) => {
        // There a first frame counts for a sixtieth of a second, and no other for more than three.
        for (let [left, goes] = [by, Math.min(by, 1000 / 60)]; left > 0.001; left -= goes, goes = Math.min(left, 50)) await ahead(goes);
      },
    });
  });
export const step = (page: Page, by = FRAME) => page.evaluate((ms) => (window as unknown as { step: (by: number) => Promise<void> }).step(ms), by);
export const settle = async (page: Page) => {
  for (let i = 0; i < 8; i += 1) await step(page, 200);
};

/** All that was on its way out has gone from the page. */
export const nothingLeft = (page: Page) =>
  page.waitForFunction(() => !document.querySelector('[data-leaving]'), undefined, { timeout: 1000 }).then(
    () => true,
    () => false,
  );

export type Wash = 'blue' | 'amber' | 'both sides differ' | null;

/** Each row of the Schedule in the window by its name: the wash that lies under it, read from a picture at the start of the row and at its end in what it scrolls in, and all that is said of it. */
export async function washesOf(page: Page): Promise<Record<string, { wash: Wash; said: string }>> {
  const rows = await page.locator('main [role=list] [role=listitem]:has([data-row]), main [role=row]:has([data-row])').evaluateAll((all) => {
    const scrolls = (node: Element | null): Element => (!node ? document.documentElement : /auto|scroll/.test(getComputedStyle(node).overflowX) ? node : scrolls(node.parentElement));
    return all.flatMap((row) => {
      const { left, right } = scrolls(row.parentElement).getBoundingClientRect();
      const { top, bottom, left: from, right: to } = row.getBoundingClientRect();
      const it = row.querySelector('[data-row]')!;
      const name = it.querySelector('[lang]')?.textContent ?? '';
      const said = `${it.getAttribute('aria-label') ?? ''} ${row.textContent}`;
      // Up to a table's far edge, where its columns fade out over their last 28 points.
      const [near, far] = [3, innerWidth < 700 ? 3 : 32];
      const back = document.documentElement.dir === 'rtl';
      const [start, end] = [Math.max(from, left) + (back ? far : near), Math.min(to, right, innerWidth) - (back ? near : far)];
      return top >= 0 && bottom <= innerHeight ? [{ name, said, y: Math.round(top) + 4, start: Math.round(start), end: Math.round(end) }] : [];
    });
  });
  const picture = `data:image/png;base64,${(await page.screenshot({ scale: 'css' })).toString('base64')}`;
  const seen = await page.evaluate(
    async ({ picture, rows }) => {
      const image = new Image();
      image.src = picture;
      await image.decode();
      const drawn = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      drawn.drawImage(image, 0, 0);
      return rows.map(({ y, start, end }) => [start, end].map((x) => [...drawn.getImageData(x, y, 1, 1).data]));
    },
    { picture, rows },
  );
  const bare = (words: string) => words.replaceAll('\u00a0', ' ').replace(/[\u2060\u2066-\u2069]/g, '');
  const wash = ([red, , blue]: number[]): Wash => (blue! - red! > 7 ? 'blue' : red! - blue! > 7 ? 'amber' : null);
  return Object.fromEntries(rows.map(({ name, said }, i) => {
    const [start, end] = seen[i]!.map(wash);
    return [bare(name), { wash: start === end ? start! : 'both sides differ', said: bare(said) }];
  }));
}
