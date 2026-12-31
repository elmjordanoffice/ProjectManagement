/** The checks of a change that is tried by hand in What if: on a slow machine too, what is said of it is said of one and the same change. */
import type { Page } from '@playwright/test';
import { pick, type Check, type Lang } from './held.ts';

/** What the page says of the change, piece by piece, apart from the drawing under the hand. */
export interface Said {
  asks: string;
  answers: string;
  listed: string;
  all: string;
}
export interface Moment extends Said {
  t: number;
  /** What the handle is set to. */
  hand: number;
}

/** From here on the page keeps what it says in each frame in which that is another than before. */
const watch = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector('#main')!;
    const slider = main.querySelector('[role="slider"]')!;
    const group = slider.closest('[role="group"]')!;
    const drawing = [...group.children].find((node) => node.contains(slider))!;
    const read = (node: Element | null | undefined) => {
      if (!node) return '';
      const words = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, (text) => (drawing.contains(text) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
      const all: string[] = [];
      while (words.nextNode()) all.push(words.currentNode.textContent!);
      return all.join(' ').replace(/[\u2060\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
    };
    const said = () => ({
      t: performance.now(),
      hand: Number(slider.getAttribute('aria-valuenow')),
      asks: group.getAttribute('aria-label')!.replace(/[\u2060\u2066-\u2069]/g, ''),
      answers: read(main.querySelector('[aria-busy] h2, [aria-busy] [role="heading"]')),
      listed: read(main.querySelector('[aria-current]:not([role="slider"])')),
      all: read(main),
    });
    const kept = ((window as unknown as { kept: unknown[] }).kept = [said()]);
    let other = false;
    new MutationObserver(() => (other = true)).observe(main, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-valuenow', 'aria-label'] });
    const frame = () => {
      if (other) kept.push(said());
      other = false;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
export const kept = (page: Page): Promise<Moment[]> => page.evaluate(() => (window as unknown as { kept: Moment[] }).kept);

/** What the page says of each length once it is worked out, learned with the keys, and then what it says in each frame while a hand pulls the handle about on a machine six times slower. */
export async function pulled(page: Page, lang: Lang, rate = 6): Promise<{ rests: Map<number, Said>; frames: Moment[]; held: Moment; letGo: Moment }> {
  const slider = page.locator('#main').getByRole('slider');
  await slider.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await watch(page);
  const last = async () => (await kept(page)).at(-1)!;
  const rests = new Map<number, Said>();
  await slider.focus();
  for (const key of [...Array<string>(6).fill('ArrowDown'), ...Array<string>(14).fill('ArrowUp'), ...Array<string>(8).fill('ArrowDown')]) {
    await page.keyboard.press(key);
    await page.locator('#main [aria-busy="true"]').first().waitFor({ state: 'attached' });
    await page.locator('#main [aria-busy="true"]').first().waitFor({ state: 'detached' });
    await page.waitForTimeout(80);
    const now = await last();
    rests.set(now.hand, now);
  }
  const box = (await slider.boundingBox())!;
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate });
  const knob = (await slider.locator('> div').first().boundingBox())!;
  const [y, way] = [knob.y + knob.height / 2, lang === 'ar' ? -1 : 1];
  let x = knob.x + knob.width / 2;
  const from = (await kept(page)).length;
  await page.mouse.move(x, y);
  await page.mouse.down();
  const goes = async (by: number, times: number) => {
    for (let i = 0; i < times; i += 1) {
      x = Math.min(box.x + box.width - 4, Math.max(box.x + 4, x + by * way));
      await page.mouse.move(x, y);
      // As fast as a hand is heard, sixty times a second, and not as fast as a script can call: that leaves no time to draw anything in between.
      await page.waitForTimeout(16);
    }
  };
  await goes(5, 7);
  await goes(-4, 22);
  await goes(6, 12);
  await page.waitForTimeout(1500);
  const held = await last();
  await page.mouse.up();
  await page.waitForTimeout(1500);
  const letGo = await last();
  await session.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  return { rests, frames: (await kept(page)).slice(from), held, letGo };
}

/** Which of the lengths tried a frame speaks of, in all that it says. */
const speaksOf = (rests: Map<number, Said>, { all }: Said) => [...rests].find(([, one]) => one.all === all)?.[0];

const together = async (page: Page, lang: Lang): Promise<string | null> => {
  const { rests, frames, held, letGo } = await pulled(page, lang);
  const hands = new Set(frames.map(({ hand }) => hand));
  if (hands.size < 5) return `the hand came to ${hands.size} lengths, and that is too few to say anything`;
  const unknown = [...hands].filter((days) => !rests.has(days));
  if (unknown.length) return `the hand came to ${unknown.join(', ')}, which wasn’t looked at before`;
  const apart = frames.find((one) => speaksOf(rests, one) === undefined);
  if (apart) return `with ${apart.hand} under the hand it asks “${apart.asks}” and says “${apart.answers}”${apart.listed ? ` and “${apart.listed}”` : ''}, which are no answers to one another`;
  for (const [when, one] of [['held still', held], ['let go', letGo]] as const) if (speaksOf(rests, one) !== one.hand) return `${when} on ${one.hand} it still says “${one.answers}”`;
  return new Set(frames.map(({ answers }) => answers)).size > 2 ? null : `the answer doesn’t follow the hand: ${pick(lang, 'it says', 'تقول')} “${held.answers}” all the while`;
};

const longer = { story: 'p2-whatif/duration', run: together };
export const trying: Check[] = [
  { ...longer, width: 1440, height: 1000, name: 'moment: while a change is tried by hand on a slow machine, all that is said is said of one change' },
  { ...longer, width: 390, height: 844, name: 'moment: while a change is tried by hand on a slow phone, all that is said is said of one change' },
];
