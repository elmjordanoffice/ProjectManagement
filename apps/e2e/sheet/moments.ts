/** The checks of what moves as the app is used, beside those of its boxes and folds (`smooth.ts`). */
import type { Page } from '@playwright/test';
import { hold, nothingLeft, pick, settle, step, STEP, type Check } from './held.ts';

interface Place {
  x: number;
  y: number;
  end: number;
  foot: number;
}
const apart = (a: Place, b: Place) => Math.max(...(['x', 'y', 'end', 'foot'] as const).map((edge) => Math.abs(a[edge] - b[edge])));
const furthest = (a: Place[], b: Place[]) => (a.length === b.length ? Math.max(0, ...a.map((one, i) => apart(one, b[i]!))) : Infinity);

/** Both pages and what travels between them, as they are drawn now. */
interface Crossing {
  comes: number;
  goes: number | null;
  ticks: Place[];
  /** The page that goes can be pressed, or found. */
  reached: boolean;
}
const crossing = (page: Page): Promise<Crossing> =>
  page.evaluate(() => {
    const strong = (node: Element) => Number(getComputedStyle(node).opacity);
    const all = [...document.querySelectorAll<HTMLElement>('[data-leaving]')];
    const flies = all.find((node) => node.style.position === 'fixed');
    const gone = all.find((node) => node !== flies);
    return {
      comes: strong(document.querySelector('#main')!),
      goes: gone ? strong(gone) : null,
      ticks: [...(flies?.children ?? [])].map((tick) => {
        const { left: x, top: y, right: end, bottom: foot } = tick.getBoundingClientRect();
        return { x, y, end, foot };
      }),
      reached: !!gone && (!gone.inert || gone.getAttribute('aria-hidden') !== 'true' || [...gone.querySelectorAll('[id], [role], [data-testid]')].some((node) => node instanceof HTMLElement) || document.elementsFromPoint(700, 300).some((node) => gone.contains(node))),
    };
  });
/** Where the page itself draws the late days, and whether they are seen there. */
const late = (page: Page, css: string) =>
  page.evaluate((marks) => [...document.querySelectorAll(`#main ${marks}`)].map((node) => {
    const { left: x, top: y, right: end, bottom: foot } = node.getBoundingClientRect();
    const { visibility, opacity } = getComputedStyle(node.closest('[data-late-days]') ?? node);
    return { x, y, end, foot, seen: visibility === 'visible' && opacity === '1' };
  }), css);
const TICKS = '[data-late-days] rect';
const ENDS = '[data-late-end]';

const goTo = async (page: Page, to: '/plan' | '/today') => {
  await page.locator(to === '/plan' ? 'a[href="/plan"]' : 'a[href="/today"], a[href="/today/all"]').first().click();
  // The page that comes has said where the days are, and what travels to them is on its way.
  await page.waitForTimeout(300);
};

/** Goes on until one page has taken the other's place, and says what is wrong with a frame. */
async function crosses(page: Page, before?: Crossing): Promise<{ wrong: string } | { first: Crossing; last: Crossing }> {
  let last = before ?? (await crossing(page));
  const first = await crossing(page);
  let lastTicks = first;
  for (let frame = 0; frame < 60; frame += 1) {
    const now = await crossing(page);
    if (now.goes === null) return frame > 8 ? { first, last: lastTicks } : { wrong: `it is over in frame ${frame}` };
    if (now.reached) return { wrong: `frame ${frame}: the page that goes can still be reached` };
    if (frame > 0 && (now.comes < last.comes - 0.001 || now.goes > last.goes! + 0.001)) return { wrong: `frame ${frame}: a page is stronger, then weaker` };
    if (now.goes > 0.5 && now.comes > 0.5) return { wrong: `frame ${frame}: both pages are read at once` };
    if (now.goes > 0 && now.goes < 1 && !now.ticks.length === first.ticks.length > 0) return { wrong: `frame ${frame}: nothing travels any more` };
    const far = last.ticks.length && now.ticks.length ? furthest(last.ticks, now.ticks) : 0;
    if (far > STEP.phone) return { wrong: `frame ${frame}: a tick goes ${Math.round(far)} points` };
    if (now.ticks.length) lastTicks = now;
    last = now;
    await step(page);
  }
  return { wrong: 'it never comes to rest' };
}
const leftOver = async (page: Page, css: string) => {
  await settle(page);
  if (!(await nothingLeft(page)) || (await crossing(page)).comes !== 1) return 'something of it is left';
  return (await late(page, css)).every(({ seen }) => seen) ? null : 'the late days are not seen where they landed';
};
/** All the ticks of a task together, from the first to the last of them. */
const together = (ticks: Place[]): Place => ({ x: Math.min(...ticks.map(({ x }) => x)), y: Math.min(...ticks.map(({ y }) => y)), end: Math.max(...ticks.map(({ end }) => end)), foot: Math.max(...ticks.map(({ foot }) => foot)) });

const both = { story: 'moments/crossing', width: 1440 };
const between: Check[] = [
  {
    ...both,
    name: 'moment: the late days go from Today to the Schedule and back',
    run: async (page) => {
      await hold(page);
      const days = await late(page, TICKS);
      if (days.length < 20) return `Today has ${days.length} late days`;
      await goTo(page, '/plan');
      const there = await crosses(page);
      if ('wrong' in there) return `there, ${there.wrong}`;
      if (furthest(there.first.ticks, days) > 1) return 'they don’t start where they stand on Today';
      const over = await leftOver(page, ENDS);
      if (over) return `there, ${over}`;
      const ends = await late(page, ENDS);
      const [one, two] = [there.last.ticks.slice(0, 24), there.last.ticks.slice(24)].map(together);
      if (furthest([one!, two!], ends.slice(0, 2)) > 1.5) return 'they don’t lie where their bars end';
      await goTo(page, '/today');
      const back = await crosses(page);
      if ('wrong' in back) return `back, ${back.wrong}`;
      if (furthest(back.last.ticks, days) > 1.5) return 'they don’t come back to where they stood';
      const left = await leftOver(page, TICKS);
      return left && `back, ${left}`;
    },
  },
  {
    ...both,
    name: 'moment: the way to the Schedule is turned round halfway',
    run: async (page) => {
      await hold(page);
      await goTo(page, '/plan');
      for (let i = 0; i < 7; i += 1) await step(page);
      const { comes, goes, ticks } = await crossing(page);
      await goTo(page, '/today');
      const now = await crossing(page);
      if (Math.abs(now.goes! - comes) > 0.01 || Math.abs(now.comes - goes!) > 0.01) return `the pages go from ${comes.toFixed(2)} and ${goes!.toFixed(2)} to ${now.goes!.toFixed(2)} and ${now.comes.toFixed(2)} at once`;
      if (furthest(ticks, now.ticks) > 1) return 'the ticks don’t turn round where they are';
      const back = await crosses(page, now);
      if ('wrong' in back) return back.wrong;
      return leftOver(page, TICKS);
    },
  },
  {
    ...both,
    name: 'moment: what comes can be pressed at once',
    run: async (page, lang) => {
      await hold(page);
      await goTo(page, '/plan');
      await step(page);
      const table = page.locator('#main').getByRole('button', { name: pick(lang, 'Table', 'قائمة المهام'), exact: true });
      await table.click();
      if ((await table.getAttribute('aria-pressed')) !== 'true') return 'the press is lost';
      if ((await crossing(page)).ticks.length) return 'the ticks still fly over what was pressed';
      return leftOver(page, TICKS);
    },
  },
  {
    ...both,
    still: true,
    name: 'moment: with less motion the Schedule only fades in',
    run: async (page) => {
      await hold(page);
      await goTo(page, '/plan');
      const now = await crossing(page);
      if (now.goes !== null || now.ticks.length) return 'something else is seen';
      if (now.comes !== 0) return 'it doesn’t fade';
      await step(page, 75);
      const half = await crossing(page);
      if (Math.abs(half.comes - 0.5) > 0.02) return `it is ${half.comes} strong halfway`;
      await step(page, 80);
      return (await crossing(page)).comes === 1 ? null : 'it isn’t there after 150 milliseconds';
    },
  },
  {
    ...both,
    width: 390,
    height: 844,
    name: 'moment: on a phone the pages only fade',
    run: async (page) => {
      await hold(page);
      await goTo(page, '/plan');
      const there = await crosses(page);
      if ('wrong' in there) return there.wrong;
      if (there.first.ticks.length) return 'something flies over a phone';
      return leftOver(page, ENDS);
    },
  },
];

/** The page's own orange button, and how strongly what it was before is still seen over it. */
const orange = (page: Page, words: string) =>
  page.evaluate((said) => {
    const button = [...document.querySelectorAll('#main button, #main [role="button"]')].find((node) => new RegExp(said).test(node.textContent ?? '') && !node.closest('[data-leaving]'));
    const was = button?.querySelector(':scope > [data-leaving]');
    return { is: !!button?.matches('[data-go]'), was: was ? Number(getComputedStyle(was).opacity) : 0 };
  }, words);
const ASKS = { en: '^Ask .*Yousef', ar: '^سؤال .*Yousef' } as const;
/** The late task is opened over Today, and has the one orange action from then on. */
const opensLate = async (page: Page) => {
  await page.locator('#main').getByRole('button', { name: /solution design document/ }).first().click();
  await page.waitForSelector('[role="dialog"] [data-go], [role="complementary"] [data-go]');
};
/** A panel's way out, and a little more, on the clock. */
const PANEL_GOES = 600;

const handedOver: Check[] = [
  {
    ...both,
    name: 'moment: the page’s orange button fades as a panel has its own, and comes back when the panel has gone',
    run: async (page, lang) => {
      if (!(await orange(page, ASKS[lang])).is) return 'the page has no orange button';
      await hold(page);
      await opensLate(page);
      const faded = async (to: boolean) => {
        const first = await orange(page, ASKS[lang]);
        if (first.is !== to || first.was !== 1) return `it doesn’t start as it was, ${first.was}`;
        await step(page, 75);
        const half = (await orange(page, ASKS[lang])).was;
        if (Math.abs(half - 0.5) > 0.02) return `it is ${half} strong halfway`;
        await step(page, 80);
        return (await orange(page, ASKS[lang])).was ? 'it has not gone after 150 milliseconds' : null;
      };
      const there = await faded(false);
      if (there) return `there, ${there}`;
      await page.keyboard.press('Escape');
      if ((await orange(page, ASKS[lang])).is) return 'it is back while the panel is still seen';
      await page.waitForTimeout(PANEL_GOES);
      const back = await faded(true);
      return back && `back, ${back}`;
    },
  },
  {
    ...both,
    still: true,
    name: 'moment: with less motion the page’s orange button only changes',
    run: async (page, lang) => {
      await hold(page);
      await opensLate(page);
      const { is, was } = await orange(page, ASKS[lang]);
      return is || was ? 'it is still seen as it was' : null;
    },
  },
];

export const moments: Check[] = [...between, ...handedOver];
