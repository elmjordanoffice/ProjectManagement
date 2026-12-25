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
    Object.assign(window, {
      step: (by: number) => {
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
        return new Promise((then) => setTimeout(then, 0));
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
