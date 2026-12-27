/** The checks of a stack of questions whose front card is answered, brought forward, taken back or taken along by a thumb. */
import type { Page } from '@playwright/test';
import { finger } from './finger.ts';
import { hold, nothingLeft, settle, step, type Check } from './held.ts';

interface Seen {
  x: number;
  y: number;
  end: number;
  foot: number;
}
interface Stack {
  /** The front card: which it is, where it is seen, how well any of its words can be read, and whether a press on it meets it. */
  front: (Seen & { id: string; reads: number; takes: boolean; whole: number }) | null;
  /** The next one as it is seen under a thumb. */
  under: Seen | null;
  /** Those behind it, the nearest last. */
  waits: (Seen & { id: string })[];
  /** Cards on their way out, and how strong each is. */
  goes: (Seen & { strong: number })[];
  said: number | null;
  reached: boolean;
}
const stack = (page: Page): Promise<Stack> =>
  page.evaluate(() => {
    const at = (node: Element) => {
      const { left: x, top: y, right: end, bottom: foot } = node.getBoundingClientRect();
      return { x, y, end, foot };
    };
    const strong = (node: Element) => Number(getComputedStyle(node).opacity);
    const first = document.querySelector<HTMLElement>('[data-deals="waits"], [data-deals="front"]');
    const deck = first?.dataset.deals === 'front' ? first.parentElement!.parentElement! : first!.parentElement!;
    const [front, under, said] = ['front', 'under', 'said'].map((place) => deck.querySelector<HTMLElement>(`[data-deals="${place}"]`));
    const face = front?.querySelector(':scope > [data-leaving]');
    const words = [...(front?.firstElementChild?.children ?? [])];
    const answer = front?.querySelector(':scope > :not([data-leaving]) [data-answer]');
    const goes = [...deck.children].filter((node): node is HTMLElement => node instanceof HTMLElement && node.hasAttribute('data-leaving'));
    const met = () => {
      const { x, y, end, foot } = at(answer!);
      return front!.contains(document.elementFromPoint((x + end) / 2, (y + foot) / 2));
    };
    return {
      front: front && answer ? { ...at(front), id: front.dataset.dealt!, reads: Math.max(face ? strong(face) : 0, Math.min(...words.map(strong))), takes: met(), whole: strong(front) } : null,
      under: under ? at(under) : null,
      waits: [...deck.querySelectorAll<HTMLElement>('[data-deals="waits"]')].map((node) => ({ ...at(node), id: node.dataset.dealt! })),
      goes: goes.map((node) => ({ ...at(node), strong: strong(node) })),
      said: said ? strong(said) : null,
      reached: [...deck.querySelectorAll<HTMLElement>('[data-leaving]')].some((node) => !node.inert || node.getAttribute('aria-hidden') !== 'true' || node.matches('[data-dealt]') || !!node.querySelector('[data-dealt]')),
    };
  });

const front = (page: Page) => page.locator('[data-deals="front"]').first();
const answer = (page: Page) => front(page).locator('[data-answer]').first();
/** The card right behind the front one of the first stack. */
const next = (page: Page) => page.locator('[data-deals="waits"]').nth(1);

/** What moves its cards has come, it stands in the middle of the window, and from here on it goes by the check's own clock. */
const ready = async (page: Page) => {
  await page.waitForTimeout(500);
  await front(page).dispatchEvent('pointerdown');
  await page.waitForTimeout(400);
  await front(page).evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(100);
  await hold(page);
};

/** The most an edge goes in a frame. */
const MOST = 30;
const apart = (a: Seen, b: Seen) => Math.max(...(['x', 'y', 'end', 'foot'] as const).map((edge) => Math.abs(a[edge] - b[edge])));

/** Goes on until the stack is at rest with this card at its front, and says what is wrong with a frame. */
async function deals(page: Page, to: string, before: Stack | null = null): Promise<string | null> {
  let last = before;
  for (let frame = 0; frame < 70; frame += 1) {
    const now = await stack(page);
    const one = now.front;
    if (one?.id !== to) return `frame ${frame}: the card that is asked for doesn’t stand at the front`;
    if (!one.takes) return `frame ${frame}: a press doesn’t meet it`;
    if (now.reached) return `frame ${frame}: what is on its way out can be reached`;
    if (one.reads < 0.45) return `frame ${frame}: nothing in it can be read`;
    const was = last?.front?.id === to ? last.front : last?.waits.find(({ id }) => id === to);
    // One that comes to the front is seen from its head on: its foot was hidden behind the card before it.
    const far = was ? Math.max(Math.abs(one.x - was.x), Math.abs(one.end - was.end), Math.abs(one.y - was.y)) : 0;
    if (far > MOST) return `frame ${frame}: it goes ${Math.round(far)} points`;
    for (const card of now.waits) {
      const there = last?.waits.find(({ id }) => id === card.id);
      if (there && Math.abs(card.y - there.y) > MOST) return `frame ${frame}: a card behind it goes ${Math.round(Math.abs(card.y - there.y))} points`;
    }
    const rests = frame > 12 && !now.goes.length && !now.under && last && apart(one, last.front!) === 0 && one.whole === 1;
    if (rests && frame > 40) return one.reads === 1 ? null : 'its words never are all there';
    last = now;
    await step(page);
  }
  return 'it never comes to rest';
}

const nearest = (now: Stack) => now.waits.at(-1)!.id;
const desktop = { story: 'look-parts/stacks', width: 1440 };
const phone = { story: 'look-parts/stacks', width: 390, height: 844 };

const answered: Check['run'] = async (page) => {
  await ready(page);
  const was = await stack(page);
  await answer(page).click();
  const now = await stack(page);
  if (now.goes.length !== 1 || apart(now.goes[0]!, was.front!) > 0.6) return 'the answered card doesn’t set off from where it stood';
  const rises: number[] = [];
  let [up, strong] = [now.goes[0]!.y, 1];
  for (let frame = 0; frame < 30; frame += 1) {
    const { goes, said } = await stack(page);
    if (!goes.length) break;
    if (goes[0]!.y > up + 0.01 || goes[0]!.strong > strong + 0.001) return `frame ${frame}: the answered card comes back`;
    [up, strong] = [goes[0]!.y, goes[0]!.strong];
    if (strong === 0) rises.push(frame);
    if (said === null) return 'what was done isn’t said';
    await step(page);
  }
  if (rises[0] === undefined || rises[0] > 24) return 'the answered card isn’t gone after 0.4 seconds';
  const wrong = await deals(page, nearest(was));
  return wrong ?? ((await nothingLeft(page)) ? null : 'something of it is left');
};

const brought: Check['run'] = async (page) => {
  await ready(page);
  const was = await stack(page);
  await next(page).click({ position: { x: 60, y: 14 } });
  const wrong = await deals(page, nearest(was), was);
  if (wrong) return wrong;
  // Pressed again on its way, the one that is next by then comes from where it is.
  await next(page).click({ position: { x: 60, y: 14 } });
  for (let i = 0; i < 7; i += 1) await step(page);
  const half = await stack(page);
  await next(page).click({ position: { x: 60, y: 14 }, force: true });
  return (await deals(page, nearest(half), half)) ?? ((await nothingLeft(page)) ? null : 'something of it is left');
};

const back: Check['run'] = async (page) => {
  await ready(page);
  const was = await stack(page);
  await answer(page).click();
  for (let i = 0; i < 9; i += 1) await step(page);
  const [going] = (await stack(page)).goes;
  // The words stand at the foot of the stack, and may have come from below the window.
  await page.locator('[data-deals="said"]').first().locator('[role="button"], button').first().dispatchEvent('click');
  const now = await stack(page);
  if (now.front?.id !== was.front!.id) return 'the same card isn’t there again at once';
  if (Math.abs(now.front.y - going!.y) > 1.5 || Math.abs(now.front.whole - going!.strong) > 0.12) return `it doesn’t turn round where it was: ${Math.round(now.front.y - going!.y)} points off, ${now.front.whole.toFixed(2)} strong after ${going!.strong.toFixed(2)}`;
  return (await deals(page, was.front!.id, now)) ?? ((await nothingLeft(page)) ? null : 'something of it is left');
};

const refused: Check['run'] = async (page) => {
  await ready(page);
  const was = await stack(page);
  await answer(page).click();
  await page.locator('#main').getByRole('alert').first().waitFor();
  const now = await stack(page);
  if (now.front?.id !== was.front!.id) return 'the card whose answer was refused isn’t at the front again';
  if (now.said !== null) return 'it is said to be recorded';
  const wrong = await deals(page, was.front!.id, now);
  if (wrong) return wrong;
  await page.mouse.move(0, 0);
  await page.waitForTimeout(300);
  if (await answer(page).evaluate((node, other) => getComputedStyle(node).backgroundColor !== getComputedStyle(document.querySelector(other)!).backgroundColor, '[data-deals="front"] [data-answer]:last-child')) return 'the refused answer is still lit';
  return (await nothingLeft(page)) ? null : 'something of it is left';
};

const taken: Check['run'] = async (page) => {
  await ready(page);
  const was = await stack(page);
  const { x, y, end } = was.front!;
  const [middle, high] = [(x + end) / 2, y + 40];
  const thumb = await finger(page);
  // Up or down it is the page that goes.
  await thumb.down({ x: middle, y: high });
  await thumb.to({ x: middle, y: high + 24 }, 4);
  await thumb.to({ x: middle + 60, y: high + 24 }, 4);
  if (apart((await stack(page)).front!, was.front!) > 0.6) return 'a finger that goes down first takes the card';
  await thumb.up();
  for (const side of [-1, 1]) {
    await thumb.down({ x: middle, y: high });
    await thumb.to({ x: middle + side * 9, y: high }, 1);
    await thumb.to({ x: middle + side * 89, y: high }, 8);
    const pulled = await stack(page);
    const gone = (pulled.front!.x + pulled.front!.end) / 2 - middle;
    if (Math.abs(gone - side * 80) > 1.5) return `the card is ${Math.round(gone - side * 80)} points from the thumb`;
    if (!pulled.under || pulled.under.y >= was.front!.y || pulled.under.y <= was.waits.at(-1)!.y) return 'the next one doesn’t come up as far as it has gone';
    if (pulled.front!.id !== was.front!.id) return 'another card stands at the front before it is let go';
    // Rested there, it isn’t thrown.
    await page.waitForTimeout(140);
    await thumb.up();
    const wrong = await deals(page, was.front!.id, pulled);
    if (wrong) return `let go before the middle: ${wrong}`;
    const now = await stack(page);
    if (apart(now.front!, was.front!) > 0.6 || now.under) return 'let go before the middle, it isn’t as it was';
  }
  await thumb.down({ x: middle, y: high });
  await thumb.to({ x: middle - 9, y: high }, 1);
  await thumb.to({ x: middle - 9 - (end - x) * 0.6, y: high }, 12);
  const { under } = await stack(page);
  await thumb.up();
  await page.waitForTimeout(60);
  const now = await stack(page);
  if (now.front?.id !== nearest(was)) return 'let go past the middle, the next one isn’t at the front';
  if (Math.abs(now.front.y - under!.y) > 4) return `the next one jumps ${Math.round(now.front.y - under!.y)} points as it is let go`;
  return (await deals(page, nearest(was), now)) ?? ((await nothingLeft(page)) ? null : 'something of it is left');
};

const calm: Check['run'] = async (page) => {
  await ready(page);
  const was = await stack(page);
  await answer(page).click();
  const first = await stack(page);
  if (first.goes.length) return 'the answered card moves, with less motion asked for';
  for (let frame = 0; frame < 12; frame += 1) {
    const now = await stack(page);
    if (now.front?.id !== nearest(was) || !now.front.takes) return `frame ${frame}: the next card isn’t there to be pressed`;
    if (apart(now.front, first.front!) > 0.6) return `frame ${frame}: it moves`;
    if (frame === 11 && now.front.whole !== 1) return 'it isn’t all there after 0.18 seconds';
    await step(page);
  }
  await settle(page);
  return (await nothingLeft(page)) ? null : 'something of it is left';
};

const mouse: Check['run'] = async (page) => {
  await ready(page);
  const was = await stack(page);
  const { x, y, end } = was.front!;
  await page.mouse.move((x + end) / 2, y + 40);
  await page.mouse.down();
  await page.mouse.move((x + end) / 2 + 200, y + 40, { steps: 6 });
  const now = await stack(page);
  await page.mouse.up();
  return apart(now.front!, was.front!) > 0.6 ? 'a mouse drags the card' : null;
};

export const cards: Check[] = [
  { ...desktop, name: 'moment: an answered card leaves whole, and the next one comes from where it waited', run: answered },
  { ...phone, name: 'moment: an answered card leaves whole, and the next one comes from where it waited, on a phone', run: answered },
  { ...desktop, name: 'moment: a card behind comes to the front as it is pressed, and turns round on its way', run: brought },
  { ...phone, name: 'moment: a card behind comes to the front as it is pressed, and turns round on its way, on a phone', run: brought },
  { ...desktop, name: 'moment: an answered card that is taken back turns round where it is', run: back },
  { ...phone, name: 'moment: an answered card that is taken back turns round where it is, on a phone', run: back },
  { story: 'p1-today/refused', width: 390, height: 844, name: 'moment: a card whose answer the server refuses comes back, with the reason', run: refused },
  { ...phone, name: 'moment: a thumb takes the front card along, back or to the end', run: taken },
  { ...desktop, name: 'moment: a mouse leaves the front card where it is', run: mouse },
  { ...desktop, still: true, name: 'moment: an answered card gives its place to the next one in one short fade, with less motion', run: calm },
];
