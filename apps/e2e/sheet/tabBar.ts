/** The checks of the dark place in a phone's tab bar, which flows to the tab that is pressed and goes along with a thumb. */
import type { Page } from '@playwright/test';
import { hold, nothingLeft, pick, settle, step, type Check } from './held.ts';

interface Bar {
  /** The dark place: where it is across the window, how high it is, and whether it is on its way. */
  x: number;
  end: number;
  high: number;
  flows: boolean;
  /** Each tab as it is pressed and read out, and whether it is the one. */
  tabs: { x: number; end: number; on: boolean }[];
  /** How light each tab's words are, 1 on the dark. */
  lit: number[];
  reached: boolean;
}
const bar = (page: Page): Promise<Bar> =>
  page.evaluate(() => {
    const nav = document.querySelector('[role="navigation"]')!;
    const at = (node: Element) => {
      const { left: x, right: end, height: high } = node.getBoundingClientRect();
      return { x, end, high };
    };
    const live = [...nav.querySelectorAll('a[href]')];
    const tabs = live.map((tab) => ({ ...at(tab), on: tab.hasAttribute('aria-current') }));
    const over = nav.querySelector<HTMLElement>('[data-leaving]');
    if (!over) {
      const { x, end, high } = tabs.find((tab) => tab.on)!;
      return { x, end, high, flows: false, tabs, lit: tabs.map((tab) => Number(tab.on)), reached: false };
    }
    const [one, two, ...rest] = [...over.children];
    const [first, second] = [at(one!), at(two!)];
    // The middle comes third, and then each tab's words, on the light and on the dark, with a number that some have.
    const words = rest.slice(1).filter((node) => node.childElementCount > 1);
    return {
      x: Math.min(first.x, second.x),
      end: Math.max(first.end, second.end),
      high: first.high,
      flows: true,
      tabs,
      lit: words.filter((_, i) => i % 2 === 1).map((node) => Number(getComputedStyle(node).opacity)),
      reached: !over.inert || over.getAttribute('aria-hidden') !== 'true' || !!over.querySelector('a[href], [role="link"]') || document.elementsFromPoint(first.x + 20, one!.getBoundingClientRect().top + 20).some((node) => over.contains(node)),
    };
  });
const tab = (page: Page, i: number) => page.getByRole('navigation').getByRole('link').nth(i);
/** What makes it flow has come, and from here on it goes by the check's own clock. */
const ready = async (page: Page) => {
  await page.waitForTimeout(400);
  await page.getByRole('navigation').dispatchEvent('pointerdown');
  await page.waitForTimeout(400);
  await hold(page);
};
/** The most an end of it goes in a frame. */
const MOST = 45;

/** Goes on until it is there, and says what is wrong with a frame. */
async function flows(page: Page, to: number): Promise<string | null> {
  let last = await bar(page);
  const wide = last.tabs[to]!.end - last.tabs[to]!.x;
  for (let frame = 0; frame < 60; frame += 1) {
    const now = await bar(page);
    if (now.tabs.findIndex((one) => one.on) !== to) return 'the bar doesn’t say where the person is from the first frame';
    if (!now.flows) {
      if (frame < 12) return `it is over in frame ${frame}`;
      return Math.abs(now.x - last.x) > 0.6 || Math.abs(now.end - last.end) > 0.6 ? 'it jumps as it arrives' : null;
    }
    if (now.reached) return `frame ${frame}: what lies over the bar can be reached`;
    const far = Math.max(Math.abs(now.x - last.x), Math.abs(now.end - last.end));
    if (far > MOST) return `frame ${frame}: an end goes ${Math.round(far)} points`;
    if (now.end - now.x < Math.min(wide, now.high) - 0.6) return `frame ${frame}: it is ${Math.round(now.end - now.x)} points wide`;
    if (now.high < now.tabs[0]!.end - now.tabs[0]!.x - 20 && now.high < 47) return `frame ${frame}: it is ${Math.round(now.high)} points high`;
    const wrong = now.tabs.findIndex((one, i) => {
      const middle = (one.x + one.end) / 2;
      return now.lit[i]! > 0.95 ? middle < now.x || middle > now.end : now.lit[i]! < 0.05 && middle - 12 > now.x && middle + 12 < now.end;
    });
    if (wrong >= 0) return `frame ${frame}: the words of tab ${wrong + 1} don’t go with the ground they stand on`;
    last = now;
    await step(page);
  }
  return 'it never comes to rest';
}

/** A finger on the bar: down on one tab, over others, and off again, as a browser gets it. */
const thumb = async (page: Page, tabs: readonly number[]) => {
  const send = await page.context().newCDPSession(page);
  const spots = await Promise.all(tabs.map(async (i) => {
    const { x, y, width, height } = (await tab(page, i).boundingBox())!;
    return { x: x + width / 2, y: y + height / 2 };
  }));
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) => send.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
  return {
    async goes() {
      await touch('touchStart', spots[0]!);
      for (let i = 1; i < spots.length; i += 1)
        for (let part = 1; part <= 6; part += 1) {
          const [a, b] = [spots[i - 1]!, spots[i]!];
          await touch('touchMove', { x: a.x + ((b.x - a.x) * part) / 6, y: a.y });
          await step(page);
        }
      // The browser hands touches on with its own pictures, which the held clock knows nothing of.
      await page.evaluate(() => new Promise((then) => requestAnimationFrame(() => requestAnimationFrame(then))));
      for (let i = 0; i < 12; i += 1) await step(page);
    },
    letsGo: () => touch('touchEnd'),
  };
};

const phone = { story: 'moments/tabs', width: 390, height: 700 };
export const tabBar: Check[] = [
  {
    ...phone,
    name: 'moment: the tab bar’s dark place flows to the tab that is pressed',
    run: async (page) => {
      await ready(page);
      for (const to of [2, 1, 3, 0]) {
        await tab(page, to).click();
        const wrong = await flows(page, to);
        if (wrong) return `to tab ${to + 1}: ${wrong}`;
      }
      return (await nothingLeft(page)) ? null : 'something of it is left';
    },
  },
  {
    ...phone,
    name: 'moment: the tab bar’s dark place turns round where it is as another tab is pressed',
    run: async (page) => {
      await ready(page);
      await tab(page, 3).click();
      for (let i = 0; i < 6; i += 1) await step(page);
      const was = await bar(page);
      await tab(page, 0).click();
      const now = await bar(page);
      if (!was.flows || Math.abs(was.x - now.x) > 0.6 || Math.abs(was.end - now.end) > 0.6) return 'it jumps as it turns round';
      return flows(page, 0);
    },
  },
  {
    ...phone,
    name: 'moment: a thumb takes the tab bar’s dark place along, and the tab it leaves it on is opened',
    run: async (page) => {
      await ready(page);
      const goes = await thumb(page, [0, 1, 2]);
      await goes.goes();
      const under = await bar(page);
      if (!under.flows || !under.tabs[0]!.on) return 'it doesn’t go with the thumb, or opens a tab before it is let go';
      if (Math.abs(under.x - under.tabs[2]!.x) > 1.5) return `it is ${Math.round(under.x - under.tabs[2]!.x)} points from the thumb`;
      await goes.letsGo();
      await page.waitForTimeout(100);
      if (!(await bar(page)).tabs[2]!.on) return 'the tab it was let go on isn’t opened';
      await settle(page);
      const back = await thumb(page, [2, 1, 2]);
      await back.goes();
      await back.letsGo();
      await page.waitForTimeout(100);
      await settle(page);
      const { tabs, x } = await bar(page);
      if (!tabs[2]!.on || Math.abs(x - tabs[2]!.x) > 0.6) return 'let go where it was, it isn’t as it was';
      return (await nothingLeft(page)) ? null : 'something of it is left';
    },
  },
  {
    ...phone,
    still: true,
    name: 'moment: the tab bar’s dark place is at once on the tab that is pressed, with less motion',
    run: async (page) => {
      await ready(page);
      await tab(page, 2).click();
      const now = await bar(page);
      return now.flows || !now.tabs[2]!.on ? 'it isn’t there at once' : null;
    },
  },
  {
    ...phone,
    width: 320,
    text: 200,
    name: 'the names in the tab bar stand whole and apart on a narrow phone with letters twice their size',
    run: async (page, lang) => {
      await page.waitForTimeout(400);
      for (const to of [0, 1, 2, 3]) {
        await tab(page, to).click();
        await page.waitForTimeout(700);
        const wrong = await page.evaluate((report) => {
          const names = [...document.querySelectorAll('[role="navigation"] a[href]')].map((tab) => {
            const words = [...tab.querySelectorAll('*')].findLast((node) => !node.childElementCount && node.textContent && !node.closest('[data-count]'))!;
            const range = document.createRange();
            range.selectNodeContents(words);
            const [name, place] = [range.getBoundingClientRect(), tab.getBoundingClientRect()];
            return { said: words.textContent!, x: name.left, end: name.right, foot: name.bottom, place, on: tab.hasAttribute('aria-current') };
          });
          const pane = document.querySelector('[role="navigation"]')!.getBoundingClientRect();
          if (!names.some((one) => one.said === report)) return `there is no ${report}`;
          for (const { said, x, end, foot, place, on } of names) {
            // Its letters end some way over the foot of their line, where the dark is as wide as this.
            const [round, up] = [place.height / 2, place.bottom - foot + 6];
            const bend = on ? round - Math.sqrt(round ** 2 - (round - up) ** 2) : 0;
            if (x < place.left + bend || end > place.right - bend) return `${said} is wider than its place`;
            if (x < pane.left + 4 || end > pane.right - 4) return `${said} touches the bar’s edge`;
          }
          const inLine = names.toSorted((a, b) => a.x - b.x);
          const close = inLine.find((one, i) => i > 0 && one.x - inLine[i - 1]!.end < 3);
          return close ? `${close.said} touches the name before it` : null;
        }, pick(lang, 'Report', 'التقارير'));
        if (wrong) return `on tab ${to + 1}: ${wrong}`;
      }
      return null;
    },
  },
];
