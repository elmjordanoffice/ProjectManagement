/** The checks of the first look at Today on a new day (`today/morning/`), beside those of the other moments (`moments.ts`). */
import type { Page } from '@playwright/test';
import { hold, nothingLeft, settle, step, STEP, type Check } from './held.ts';

interface Place {
  x: number;
  y: number;
  end: number;
  foot: number;
}
/** What passes over the page now: its lenses, how far their nine parts are from one another, and what stands under them. */
interface Passing {
  lenses: Place[];
  torn: number;
  /** How strong the page's own words are, and what the lens gathers into. */
  page: number;
  into: number;
  /** It can be pressed, or found. */
  reached: boolean;
}
const INTO = { desktop: '#main :is(button, [role="button"]):has([data-stone="home"])', phone: '[role="navigation"] > *' } as const;
type On = keyof typeof INTO;

const passing = (page: Page, on: On): Promise<Passing> =>
  page.evaluate((into) => {
    const over = document.querySelector<HTMLElement>('#main > [data-leaving]');
    const parts = [...(over?.querySelectorAll('canvas') ?? [])];
    const nines = Array.from({ length: parts.length / 9 }, (_, i) => parts.slice(i * 9, i * 9 + 9));
    const box = (node: Element) => {
      const { left: x, top: y, right: end, bottom: foot } = node.getBoundingClientRect();
      return { x, y, end, foot };
    };
    let torn = 0;
    const lenses = nines.map((nine) => {
      const at = nine.map(box);
      for (const i of [0, 1, 3, 4, 6, 7]) torn = Math.max(torn, Math.abs(at[i + 1]!.x - at[i]!.end));
      for (const i of [0, 1, 2, 3, 4, 5]) torn = Math.max(torn, Math.abs(at[i + 3]!.y - at[i]!.foot));
      // Its shadow is drawn 48 points round it, scaled as its corners are.
      const round = (48 * (at[0]!.end - at[0]!.x)) / nine[0]!.offsetWidth;
      return { x: at[0]!.x + round, y: at[0]!.y + round, end: at[8]!.end - round, foot: at[8]!.foot - round };
    });
    const strong = (node: Element | null): number => (node ? Number(getComputedStyle(node).opacity) * strong(node.parentElement) : 1);
    return {
      lenses,
      torn,
      page: strong(document.querySelector('#main h1, #main [role="heading"]')),
      into: strong(document.querySelector(into)),
      reached: !!over && (!over.inert || over.getAttribute('aria-hidden') !== 'true' || lenses.some(({ x, y, end, foot }) => document.elementsFromPoint((x + end) / 2, (y + foot) / 2).some((node) => over.contains(node)))),
    };
  }, INTO[on]);

const KEPT = '.today.morning';
const kept = (page: Page) => page.evaluate((name) => Object.keys(localStorage).filter((key) => key.endsWith(name)).map((key) => localStorage.getItem(key)), KEPT);

/** The page in a window of another shape, then as it was: Today looks at the day again. */
async function looksAgain(page: Page, before?: () => Promise<void>): Promise<void> {
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: 760, height });
  await page.waitForTimeout(150);
  await before?.();
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(200);
}
/** A new day: what passes over it is there, and stands still at its start. */
const dawns = (page: Page) =>
  looksAgain(page, async () => {
    await page.evaluate((name) => Object.keys(localStorage).filter((key) => key.endsWith(name)).forEach((key) => localStorage.removeItem(key)), KEPT);
    await hold(page);
  });

async function passes(page: Page, on: On): Promise<string | null> {
  await dawns(page);
  let last = await passing(page, on);
  if (last.lenses.length !== (on === 'phone' ? 2 : 1)) return `${last.lenses.length} lenses pass over the page`;
  const most = { x: 0, y: 0 };
  for (let frame = 0; frame < 60; frame += 1) {
    const now = await passing(page, on);
    if (now.page !== 1) return `frame ${frame}: the page’s words are ${now.page} strong`;
    if (now.lenses.length === 0) {
      if (frame < 40) return `it is over in frame ${frame}`;
      if (now.into !== 1) return 'what it gathers into isn’t whole again';
      break;
    }
    if (now.reached) return `frame ${frame}: what lies over the page can be reached`;
    if (now.torn > 0.6) return `frame ${frame}: its parts are ${now.torn.toFixed(1)} points from one another`;
    for (const [i, lens] of now.lenses.entries()) {
      const far = Math.max(...(['x', 'y', 'end', 'foot'] as const).map((edge) => Math.abs(lens[edge] - last.lenses[i]![edge])));
      if (far > STEP.phone) return `frame ${frame}: an edge goes ${Math.round(far)} points`;
      most.x = Math.max(most.x, lens.end - lens.x);
      most.y = Math.max(most.y, lens.foot - lens.y);
    }
    if (now.into < last.into - 0.001) return `frame ${frame}: what it gathers into is stronger, then weaker`;
    last = now;
    await step(page);
  }
  if (last.lenses.length === 0 || !(await nothingLeft(page))) return 'something of it is left';
  if (on === 'desktop' ? most.y < 800 || most.x > 400 : most.x < 370 || most.y > 260) return `it is ${Math.round(most.x)} by ${Math.round(most.y)} at its largest`;
  const places = await page.locator(on === 'phone' ? '[role="navigation"]' : INTO.desktop).first().boundingBox();
  const [end] = last.lenses;
  if (Math.abs(end!.x - places!.x) > 2 || Math.abs(end!.y - places!.y) > 2 || Math.abs(end!.end - places!.x - places!.width) > 2) return 'it doesn’t end where Deputy is asked';
  if ((await kept(page)).join() !== '2027-03-10') return 'the day isn’t remembered';
  await looksAgain(page);
  return (await passing(page, on)).lenses.length ? 'it comes a second time on the same day' : null;
}

const today = { story: 'moments/crossing', width: 1440 };
const phone = { story: 'moments/tabs', width: 390, height: 844 };
export const morning: Check[] = [
  { ...today, name: 'moment: on a new day a clear lens passes over Today once and gathers into where Deputy is asked', run: (page) => passes(page, 'desktop') },
  { ...phone, name: 'moment: on a new day a lens falls over a phone’s Today and parts into the bar and Deputy’s round', run: (page) => passes(page, 'phone') },
  {
    ...phone,
    name: 'moment: what the morning’s lens gathers into can be pressed before it is seen',
    run: async (page) => {
      await dawns(page);
      for (let i = 0; i < 12; i += 1) await step(page);
      const was = await passing(page, 'phone');
      if (was.lenses.length !== 2 || was.into !== 0) return 'the lens isn’t on its way';
      const tab = page.getByRole('navigation').getByRole('link').nth(1);
      await tab.click();
      if ((await tab.getAttribute('aria-current')) !== 'page') return 'the press is lost';
      const now = await passing(page, 'phone');
      if (now.lenses.length || now.into !== 1) return 'the press doesn’t end it';
      await settle(page);
      return (await nothingLeft(page)) ? null : 'something of it is left';
    },
  },
  {
    ...today,
    name: 'moment: a key ends the morning’s lens',
    run: async (page) => {
      await dawns(page);
      for (let i = 0; i < 20; i += 1) await step(page);
      if ((await passing(page, 'desktop')).lenses.length !== 1) return 'the lens isn’t on its way';
      await page.keyboard.press('Tab');
      const now = await passing(page, 'desktop');
      return now.lenses.length || now.into !== 1 ? 'the key doesn’t end it' : null;
    },
  },
  {
    ...today,
    still: true,
    name: 'moment: with less motion nothing passes over Today on a new day',
    run: async (page) => {
      await dawns(page);
      const now = await passing(page, 'desktop');
      if (now.lenses.length || now.page !== 1 || now.into !== 1) return 'something is seen';
      return (await kept(page)).join() === '2027-03-10' ? null : 'the day isn’t remembered';
    },
  },
];
