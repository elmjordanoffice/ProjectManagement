/** The checks of what moves with Deputy: its stone on the way to its panel, and the line under the words that answer (`smooth.ts`). */
import type { Page } from '@playwright/test';
import { hold, nothingLeft, pick, settle, step, STEP, type Check } from './held.ts';

interface Spot {
  x: number;
  y: number;
}
/** Across, or up and down, whichever is more. */
const far = (a: Spot, b: Spot) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Where Deputy's stone is seen: on its way, in what opens the panel and in the panel, and how strongly. */
interface Stones {
  goes: Spot | null;
  /** What is on its way can be pressed, or found. */
  reached: boolean;
  homes: Spot[];
  here: (Spot & { seen: number }) | null;
}
const stones = (page: Page): Promise<Stones> =>
  page.evaluate(() => {
    const spot = (node: Element) => {
      const { left, top, width, height } = node.querySelector('svg')!.getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    };
    const goes = [...document.querySelectorAll<HTMLElement>('body > [data-leaving]')].find((node) => node.firstElementChild?.tagName === 'svg');
    const here = document.querySelector('[data-stone="here"]');
    const at = goes && spot(goes);
    return {
      goes: at ?? null,
      reached: !!goes && (!goes.inert || goes.getAttribute('aria-hidden') !== 'true' || goes.contains(document.elementFromPoint(at!.x, at!.y))),
      homes: [...document.querySelectorAll('[data-stone="home"]')].filter((node) => node.getClientRects().length).map(spot),
      here: here && { ...spot(here), seen: Number(getComputedStyle(here).opacity) },
    };
  });

const opener = (page: Page) => page.locator('[aria-keyshortcuts="Meta+J Control+J"]').first();
/** Today with everything at rest, and the code of the stone's way there. */
const ready = async (page: Page) => {
  await page.waitForTimeout(700);
  await page.mouse.wheel(0, 1);
  await page.waitForTimeout(1600);
  await hold(page);
};
const opens = async (page: Page) => {
  await opener(page).click();
  await page.locator('[data-stone="here"]').waitFor({ state: 'attached' });
  await page.waitForTimeout(60);
};
const shuts = async (page: Page) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(60);
};
/** Follows it until it has come, and says what is wrong with a frame. */
async function follows(page: Page, from: Spot): Promise<{ wrong: string } | { last: Spot }> {
  let last = from;
  for (let frame = 0; frame < 90; frame += 1) {
    const { goes, reached, here } = await stones(page);
    if (!goes) return frame > 8 ? { last } : { wrong: `it is over in frame ${frame}` };
    if (reached) return { wrong: `frame ${frame}: what is on its way can be reached` };
    // As it lands the one lies on the other.
    if (here && here.seen > 0 && far(goes, here) > 0.6) return { wrong: `frame ${frame}: there are two of it` };
    const by = far(goes, last);
    if (by > (frame ? STEP.phone : 1)) return { wrong: `frame ${frame}: it goes ${Math.round(by)} points` };
    last = goes;
    await step(page);
  }
  // A browser says that a movement is over as it next draws, which a busy machine may do late.
  return (await nothingLeft(page)) ? { last } : { wrong: 'it never comes to rest' };
}
/** Of those that open the panel, the one it goes between. */
const nearest = (homes: Spot[], to: Spot) => [...homes].sort((a, b) => far(a, to) - far(b, to))[0]!;

const computer = { story: 'frame/today', width: 1440 };
const phone = { story: 'frame/today', width: 390, touch: true };
const both = [
  ['on a computer', computer],
  ['on a phone', phone],
] as const;

const stone: Check[] = [
  ...both.map(([where, page]): Check => ({
    ...page,
    name: `moment: Deputy’s stone goes from its button to the title of its panel and back, ${where}`,
    run: async (page) => {
      await ready(page);
      await opens(page);
      const { goes, homes } = await stones(page);
      if (!goes) return 'it doesn’t go';
      const home = nearest(homes, goes);
      const there = await follows(page, home);
      if ('wrong' in there) return `there, ${there.wrong}`;
      await settle(page);
      const { here } = await stones(page);
      if (!here || here.seen !== 1) return 'the panel is without its stone';
      if (far(there.last, here) > 1.5) return `it lands ${Math.round(far(there.last, here))} points beside the panel’s own`;
      if (!(await nothingLeft(page))) return 'something of it is left';
      await shuts(page);
      const back = await follows(page, here);
      if ('wrong' in back) return `back, ${back.wrong}`;
      if (far(back.last, home) > 1.5) return `it lands ${Math.round(far(back.last, home))} points beside the button’s own`;
      await settle(page);
      return (await nothingLeft(page)) ? null : 'something of it is left on the way back';
    },
  })),
  ...both.map(([where, page]): Check => ({
    ...page,
    name: `moment: Deputy’s stone is turned round halfway, ${where}`,
    run: async (page) => {
      await ready(page);
      await opens(page);
      for (let i = 0; i < 7; i += 1) await step(page);
      const { goes, homes } = await stones(page);
      if (!goes) return 'it is over already';
      const home = nearest(homes, goes);
      await shuts(page);
      const back = await follows(page, goes);
      if ('wrong' in back) return back.wrong;
      if (far(back.last, home) > 1.5) return 'it doesn’t come back to its button';
      await settle(page);
      return (await nothingLeft(page)) ? null : 'something of it is left';
    },
  })),
  {
    ...phone,
    name: 'moment: a finger on Deputy’s sheet ends the stone’s way, and the sheet has it',
    run: async (page) => {
      await ready(page);
      await opens(page);
      for (let i = 0; i < 6; i += 1) await step(page);
      await page.locator('[data-stone="here"]').dispatchEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true });
      for (let i = 0; i < 7; i += 1) await step(page);
      if (!(await nothingLeft(page))) return 'it still goes';
      return (await stones(page)).here?.seen === 1 ? null : 'the sheet is without its stone';
    },
  },
  {
    ...computer,
    name: 'moment: what is asked while Deputy’s panel opens is asked',
    run: async (page, lang) => {
      await ready(page);
      await opens(page);
      await step(page);
      await page.keyboard.press('ControlOrMeta+j');
      await page.waitForTimeout(60);
      if ((await opener(page).getAttribute('aria-expanded')) === 'true') return 'a second press of its keys is lost';
      await opens(page);
      const field = page.getByRole('complementary').getByRole('textbox');
      await field.fill(pick(lang, 'What is late?', 'ما المتأخر؟'));
      if (!(await stones(page)).goes) return 'the stone is there before the panel is';
      return (await field.inputValue()) ? null : 'what is typed is lost';
    },
  },
  ...both.map(([where, page]): Check => ({
    ...page,
    still: true,
    name: `moment: with less motion Deputy’s stone is where it belongs at once, ${where}`,
    run: async (page) => {
      await ready(page);
      await opens(page);
      const { goes, here } = await stones(page);
      if (goes || here?.seen !== 1) return 'it goes, or isn’t there';
      await settle(page);
      await shuts(page);
      if ((await stones(page)).goes) return 'it goes back';
      await settle(page);
      return (await nothingLeft(page)) ? null : 'something of it is left';
    },
  })),
];

/** The panel that is searched in as it is drawn now, and what answers in it. */
const answering = (page: Page) =>
  page.evaluate(() => {
    const box = document.querySelector<HTMLElement>('[role="region"]:has([data-answers]), [role="region"][aria-busy="true"]')!;
    const words = [...box.children].filter((node): node is HTMLElement => node instanceof HTMLElement && !node.hasAttribute('data-leaving'));
    const layers = [...box.querySelectorAll<HTMLElement>(':scope > [data-leaving]')];
    const lines = [...(layers.find((node) => !node.textContent)?.children ?? [])].map((node) => {
      const { left, right, bottom, width } = node.getBoundingClientRect();
      return { left, right, bottom, width };
    });
    const pane = [...document.querySelectorAll('[data-glass="panel"]')].find((node) => node.parentElement!.contains(box));
    const foot = pane?.parentElement?.querySelector('[role="region"] ~ *') ?? box.nextElementSibling ?? null;
    return {
      strength: Number(getComputedStyle(words[0]!).opacity),
      down: words[0]!.getBoundingClientRect().top - box.getBoundingClientRect().top,
      lines,
      drawn: [...box.querySelectorAll<HTMLElement>('[data-answers]')].map((node) => getComputedStyle(node).backgroundSize),
      under: [...box.querySelectorAll('[data-answers]')].flatMap((node) => [...node.getClientRects()].map(({ left, right, bottom, width }) => ({ left, right, bottom, width }))),
      // The panel itself, and the lowest that is drawn in it.
      pane: pane?.getBoundingClientRect().bottom ?? null,
      foot: foot?.getBoundingClientRect().bottom ?? null,
      reached: layers.some((node) => !node.inert || node.getAttribute('aria-hidden') !== 'true'),
    };
  });
const answers = async (page: Page) => {
  await page.evaluate(() => window.dispatchEvent(new Event('answer')));
  await page.locator('[data-answers]').first().waitFor({ state: 'attached' });
  await page.waitForTimeout(40);
};

const answer: Check[] = [
  ...([1440, 390] as const).map((width): Check => ({
    story: 'frame/search-comes',
    width,
    ...(width < 600 ? { touch: true } : null),
    name: `moment: a line is drawn under the words that answer, in the order they are read, ${width} wide`,
    run: async (page, lang) => {
      await page.waitForTimeout(1200);
      await hold(page);
      const small = (await answering(page)).pane;
      await answers(page);
      let last = await answering(page);
      if (last.lines.length < 2) return `${last.lines.length} lines are drawn`;
      if (small !== null && Math.abs(last.pane! - small) > 1) return `the panel grows ${Math.round(last.pane! - small)} points at once`;
      for (let frame = 0; frame < 90; frame += 1) {
        const now = await answering(page);
        if (!now.lines.length) break;
        if (now.reached) return `frame ${frame}: what is drawn over the answer can be reached`;
        if (now.drawn.some((size) => size !== '0px 0px' && size !== '0px')) return `frame ${frame}: the line is there twice`;
        if (now.strength < last.strength - 0.001 || now.down > last.down + 0.1) return `frame ${frame}: the answer goes back`;
        if (now.pane !== null && (now.pane < last.pane! - 0.5 || now.pane - last.pane! > STEP.phone)) return `frame ${frame}: the panel grows ${Math.round(now.pane - last.pane!)} points`;
        if (now.foot !== null && now.pane !== null) {
          // On a phone it takes the whole window, and its foot goes down in it.
          const by = now.foot - (width < 600 ? 0 : now.pane) - (last.foot! - (width < 600 ? 0 : last.pane!));
          if (Math.abs(by) > (width < 600 ? STEP.phone : 1.5)) return `frame ${frame}: the foot of the panel goes ${Math.round(by)} points by itself`;
        }
        for (const [i, line] of now.lines.entries()) {
          if (line.width < last.lines[i]!.width - 0.1) return `frame ${frame}: a line grows shorter`;
          if (i > 0 && line.width > 0.5 && now.lines[i - 1]!.width < now.under[i - 1]!.width - 1) return `frame ${frame}: a line begins before the one above it is there`;
          // It begins where its words are read from.
          if (line.width > 0.5 && Math.abs(pick(lang, 'left', 'right') === 'left' ? line.left - now.under[i]!.left : line.right - now.under[i]!.right) > 1) return `frame ${frame}: a line begins elsewhere than its words`;
        }
        last = now;
        await step(page);
      }
      if (last.lines.some((line, i) => Math.abs(line.width - last.under[i]!.width) > 24)) return 'a line isn’t whole when it is over';
      await settle(page);
      if (!(await nothingLeft(page))) return 'something of it is left';
      const end = await answering(page);
      return end.drawn.every((size) => size.startsWith('100%')) && end.strength === 1 && end.down === last.down ? null : 'the answer doesn’t stand as the page has it';
    },
  })),
  {
    story: 'frame/search-comes',
    width: 1440,
    name: 'moment: an answer can be pressed as soon as it is there',
    run: async (page, lang) => {
      await page.waitForTimeout(1200);
      await hold(page);
      await answers(page);
      for (let i = 0; i < 3; i += 1) await step(page);
      const helped = page.getByRole('button', { name: pick(lang, 'It helped', 'إجابة مفيدة'), exact: true });
      await helped.focus();
      return (await helped.evaluate((node) => node === document.activeElement && !node.closest('[inert]'))) ? null : 'it can’t be reached yet';
    },
  },
  {
    story: 'frame/search-comes',
    width: 1440,
    still: true,
    name: 'moment: with less motion an answer only fades in, with its line under it',
    run: async (page) => {
      await page.waitForTimeout(1200);
      await hold(page);
      await answers(page);
      const first = await answering(page);
      if (first.lines.length || !first.drawn.every((size) => size.startsWith('100%'))) return 'the line is drawn';
      if (first.strength > 0.01) return `it starts ${first.strength} strong`;
      await step(page, 75);
      const half = await answering(page);
      if (Math.abs(half.strength - 0.5) > 0.02 || half.down !== first.down || half.pane !== first.pane) return `it is ${half.strength} strong halfway, or moves`;
      await settle(page);
      return (await nothingLeft(page)) && (await answering(page)).strength === 1 ? null : 'something of it is left';
    },
  },
];

export const deputy: Check[] = [...stone, ...answer];
