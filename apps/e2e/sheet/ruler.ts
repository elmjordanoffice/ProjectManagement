/** The checks of the days that go under the mark of a ruler (`smooth.ts`): with the hand, on from it, and to every other day that is given. */
import type { Page } from '@playwright/test';
import { hold, settle, step, STEP, type Check, type Lang } from './held.ts';

/** The first ruler of the sheet as it is drawn now, counted from its reading side. */
const days = (page: Page) =>
  page.evaluate(() => {
    const slider = document.querySelector<HTMLElement>('[role="slider"]')!;
    const box = slider.getBoundingClientRect();
    const right = document.documentElement.dir === 'rtl';
    const at = (node: Element) => {
      const { left, right: end } = node.getBoundingClientRect();
      const middle = (left + end) / 2;
      return right ? box.right - middle : middle - box.left;
    };
    const words = [...slider.querySelectorAll<HTMLElement>('[data-word]')].map((node) => ({ key: node.dataset.word!, at: at(node.firstElementChild!), seen: Number(getComputedStyle(node).opacity) }));
    const [ticks, mark] = slider.querySelectorAll('svg');
    return {
      width: box.width,
      /** The numbers in sight, by the day they say, and every other word. */
      numbers: Object.fromEntries(words.filter(({ key, seen }) => key.startsWith('day:') && seen > 0).map(({ key, at }) => [key, at])),
      words,
      ticks: at(ticks!.querySelector('path')!),
      mark: at(mark!.querySelector('path')!),
      // What is given, and what the ruler says over the days.
      now: Number(slider.getAttribute('aria-valuenow')),
      moving: slider.getAnimations({ subtree: true }).length,
      said: slider.parentElement!.textContent ?? '',
    };
  });
type Days = Awaited<ReturnType<typeof days>>;

/** How far the days went between two pictures, by a number that is in both; null where they have none in common. */
const went = (a: Days, b: Days): number | null => {
  const key = Object.keys(a.numbers).find((one) => one in b.numbers);
  return key ? b.numbers[key]! - a.numbers[key]! : null;
};
/** The day under the mark, with parts of a day, by the numbers in sight. */
const under = ({ numbers, mark }: Days): number => {
  const [key, at] = Object.entries(numbers)[0]!;
  return Number(key.slice(4)) + (mark - at) / 12;
};
const isOff = (day: number) => [5, 6].includes(new Date(Math.round(day) * 86_400_000).getUTCDay());

/** A finger, or the mouse, that comes down on the first ruler `from` points past its middle and can be moved toward its end. */
async function handOn(page: Page, lang: Lang, touch: boolean, from = 0) {
  const slider = page.getByRole('slider').first();
  await slider.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await hold(page);
  const box = (await slider.boundingBox())!;
  const [way, y] = [lang === 'ar' ? -1 : 1, box.y + 40];
  const x = (by: number) => box.x + box.width / 2 + way * by;
  const cdp = await page.context().newCDPSession(page);
  const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', by = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x(by), y }] });
  const hand = {
    down: async (by: number) => {
      if (touch) return void (await finger('touchStart', by));
      await page.mouse.move(x(by), y);
      await page.mouse.down();
    },
    move: async (by: number) => void (await (touch ? finger('touchMove', by) : page.mouse.move(x(by), y))),
    up: async () => {
      await (touch ? finger('touchEnd') : page.mouse.up());
      await page.waitForTimeout(40);
    },
  };
  await hand.down(from);
  return hand;
}

/** Follows the days until they stand, and says what is wrong with a frame. */
async function runs(page: Page, most: number): Promise<{ wrong: string } | { last: Days; frames: number }> {
  let last = await days(page);
  for (let frame = 0; frame < 90; frame += 1) {
    if (!last.moving) return { last, frames: frame };
    await step(page);
    const now = await days(page);
    const far = went(last, now);
    if (far !== null && Math.abs(far) > most) return { wrong: `frame ${frame}: the days go ${Math.round(far)} points` };
    if (Math.abs(now.mark - last.mark) > 0.1) return { wrong: `frame ${frame}: the mark moves` };
    last = now;
  }
  return { wrong: 'they never come to rest' };
}
/** What is wrong with a ruler that stands: the day that is given is under its mark, and it is drawn as it always is. */
function stands({ numbers, words, mark, now, width }: Days, at: number): string | null {
  const today = Math.round(new Date('2027-03-10').getTime() / 86_400_000);
  if (now !== at) return `${now} days from today is given, not ${at}`;
  if (Math.abs(under({ numbers, mark } as Days) - today - now) > 0.05) return 'the day under the mark is another one than is given';
  return words.some(({ seen, at: place }) => seen !== 1 || place < 0 || place > width) ? 'something is left of the way' : null;
}
const FIRST = 35;

const ruler = { story: 'chain/ruler' } as const;
const hands = [
  ['a finger', { ...ruler, width: 390, touch: true }],
  ['the mouse', { ...ruler, width: 1440 }],
] as const;

export const rulers: Check[] = [
  ...hands.map(([with_, page]): Check => ({
    ...page,
    name: `moment: the days of a ruler go with ${with_}, point for point, and nothing is given until it lets go`,
    run: async (page, lang) => {
      const first = await handOn(page, lang, with_ === 'a finger');
      await page.waitForTimeout(40);
      const start = await days(page);
      // A browser says nothing of the first fifteen points that a finger goes: it may be a press still.
      for (const by of [...(with_ === 'a finger' ? [] : [-7]), -19, -40.5, -71, -52]) {
        await first.move(by);
        await page.waitForTimeout(30);
        const now = await days(page);
        const far = went(start, now);
        if (far === null || Math.abs(far - by) > 0.6) return `the hand went ${by} points and the days ${far?.toFixed(1)}`;
        if (Math.abs(now.ticks - start.ticks - by) > 0.6) return `the days went ${by} points and their marks ${(now.ticks - start.ticks).toFixed(1)}`;
        if (Math.abs(now.mark - start.mark) > 0.1) return 'the mark moves';
        if (now.now !== FIRST) return 'a day is given before it lets go';
        if (now.moving) return 'something else moves';
      }
      // It waits before it lets go: they don’t run on, and go no further than to the nearest day.
      await page.waitForTimeout(120);
      await first.up();
      const end = await runs(page, 12);
      return 'wrong' in end ? end.wrong : stands(end.last, FIRST + 4);
    },
  })),
  ...hands.map(([with_, page]): Check => ({
    ...page,
    name: `moment: thrown by ${with_}, the days run on and stop on a working day`,
    run: async (page, lang) => {
      const hand = await handOn(page, lang, with_ === 'a finger');
      for (let i = 1; i <= 7; i += 1) {
        await hand.move(-20 * i);
        await page.waitForTimeout(8);
      }
      const let_ = under(await days(page));
      await hand.up();
      const now = await days(page);
      if (!now.moving) return 'they stop at once';
      if (now.now <= FIRST) return 'the day they will stop on isn’t given as it lets go';
      const end = await runs(page, STEP.phone);
      if ('wrong' in end) return end.wrong;
      if (under(end.last) - let_ < 1) return 'they don’t run on';
      if (isOff(under(end.last))) return 'they stop on a day off';
      return stands(end.last, now.now);
    },
  })),
  {
    ...ruler,
    width: 390,
    touch: true,
    name: 'moment: past the first day the days follow a finger less and less, and come back',
    run: async (page, lang) => {
      const hand = await handOn(page, lang, true);
      // Thirty-four days are 408 points, and more than a finger has room for in one go.
      for (let i = 1; i <= 8; i += 1) await hand.move(20 * i);
      await page.waitForTimeout(120);
      await hand.up();
      await runs(page, STEP.phone);
      await settle(page);
      const slider = page.getByRole('slider').first();
      await slider.focus();
      await page.keyboard.press('Home');
      await page.waitForTimeout(40);
      await settle(page);
      const box = (await slider.boundingBox())!;
      const cdp = await page.context().newCDPSession(page);
      const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', by = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: box.x + box.width / 2 + (lang === 'ar' ? -by : by), y: box.y + 40 }] });
      const start = await days(page);
      if (start.now !== 1) return 'its first day isn’t tomorrow';
      await finger('touchStart');
      const [near, far] = [await pulled(40), await pulled(120)];
      if (near >= 40 || near < 12 || far - near > 0.6 * 80 || far <= near) return `40 and 120 points past the end are ${near.toFixed()} and ${far.toFixed()}`;
      await page.waitForTimeout(120);
      await finger('touchEnd');
      await page.waitForTimeout(40);
      const end = await runs(page, STEP.phone);
      return 'wrong' in end ? end.wrong : stands(end.last, 1);

      async function pulled(by: number): Promise<number> {
        await finger('touchMove', by);
        await page.waitForTimeout(30);
        return went(start, await days(page))!;
      }
    },
  },
  {
    ...ruler,
    width: 1440,
    name: 'moment: a day that is pressed comes under the mark, and one that is pressed on the way there is the one that counts',
    run: async (page, lang) => {
      const hand = await handOn(page, lang, false, 96);
      await hand.up();
      const from = await days(page);
      if (from.now !== FIRST + 8) return `${from.now} is given, not the day that was pressed`;
      if (!from.moving) return 'it is there at once';
      for (let i = 0; i < 6; i += 1) await step(page);
      const way = await days(page);
      const at = Math.round(under(way) + 60 / 12) - Math.round(new Date('2027-03-10').getTime() / 86_400_000);
      await hand.down(60);
      await page.waitForTimeout(40);
      if (Math.abs(went(way, await days(page))!) > 0.6) return 'the days jump as they are held';
      await hand.up();
      const end = await runs(page, STEP.desktop);
      return 'wrong' in end ? end.wrong : stands(end.last, at);
    },
  },
  {
    ...ruler,
    width: 1440,
    name: 'moment: the keys and the buttons take the days there, however quickly they are pressed',
    run: async (page) => {
      await page.waitForTimeout(700);
      await hold(page);
      await page.getByRole('slider').first().focus();
      for (const key of ['ArrowUp', 'ArrowUp', 'PageUp', 'ArrowDown', 'PageUp']) {
        const was = await days(page);
        await page.keyboard.press(key);
        await page.waitForTimeout(30);
        const now = await days(page);
        if (Math.abs(went(was, now)!) > 1) return `the days jump ${went(was, now)!.toFixed()} points at a key`;
        if (!now.moving) return 'the days are there at once';
        await step(page);
        await step(page);
      }
      const end = await runs(page, STEP.phone);
      if ('wrong' in end) return end.wrong;
      const wrong = stands(end.last, FIRST + 15);
      if (wrong) return wrong;
      const on = page.getByRole('group').first().getByRole('button').nth(1);
      await on.click();
      await on.click();
      await page.waitForTimeout(40);
      const last = await runs(page, STEP.desktop);
      return 'wrong' in last ? last.wrong : stands(last.last, FIRST + 17);
    },
  },
  {
    ...ruler,
    width: 390,
    touch: true,
    still: true,
    name: 'moment: with less motion the days go under the mark one at a time and don’t run on',
    run: async (page, lang) => {
      const hand = await handOn(page, lang, true);
      const start = await days(page);
      for (const [by, day] of [
        [-17, 1],
        [-28, 2],
        [-50, 4],
      ] as const) {
        await hand.move(by);
        await page.waitForTimeout(30);
        const now = await days(page);
        if (Math.abs(under(now) - under(start) - day) > 0.05) return `${-by} points are ${(under(now) - under(start)).toFixed(2)} days`;
        if (now.moving) return 'something moves by itself';
      }
      await hand.up();
      const end = await days(page);
      return end.moving ? 'they run on' : stands(end, FIRST + 4);
    },
  },
];
