/**
 * Steps everything that opens and shuts a sixtieth of a second at a time, in both languages, and looks at every frame.
 *
 *   node sheet/smooth.ts              every check
 *   node sheet/smooth.ts fold         those whose name holds the word
 *   node sheet/smooth.ts moment:      what moves as the app is used (`moments.ts`, `deputy.ts`, `ruler.ts`)
 *
 * A box and its words are one thing: they are as strong as each other in every frame, and no edge jumps. It goes the way it
 * came, can be turned round on its way, and while it leaves it takes no press, is out of reach, and has given the keyboard
 * back. What stands under a fold moves out of the way and back, from exactly where it stood to exactly where it stays.
 * With less motion there is one short fade. A button that is still being answered moves nothing. The run fails where any of it is not so.
 */
import { chromium, type Browser, type Locator, type Page } from '@playwright/test';
import { buildSheet } from './build.ts';
import { cards } from './cards.ts';
import { deputy } from './deputy.ts';
import { hands } from './hands.ts';
import { hold, nothingLeft, pick, settle, step, STEP, type Check, type Lang } from './held.ts';
import { moments } from './moments.ts';
import { morning } from './morning.ts';
import { rulers } from './ruler.ts';
import { tabBar } from './tabBar.ts';
import { trying } from './trying.ts';
import { atRest, openStory, steady } from './picture.ts';

interface Box {
  x: number;
  y: number;
  end: number;
  foot: number;
  /** The glass, the words and the rim. */
  layers: number[];
  leaving: boolean;
  /** What a press on the middle of it would meet is in it. */
  takes: boolean;
  reached: boolean;
}

/** The last box that opened, as it is drawn now. */
const box = (page: Page): Promise<Box | null> =>
  page.evaluate(() => {
    const last = [...document.querySelectorAll('[data-glass="panel"], [data-glass="plain"], [data-solid]')].at(-1);
    const pane = last?.matches('[data-solid]') ? last : last?.parentElement;
    if (!pane || getComputedStyle(pane).visibility === 'hidden') return null;
    // One that is only being measured is nowhere yet, and isn't seen.
    for (let node = pane.parentElement; node; node = node.parentElement) if (getComputedStyle(node).opacity === '0') return null;
    const { left: x, top: y, right: end, bottom: foot } = pane.getBoundingClientRect();
    const gone = pane.closest<HTMLElement>('[data-leaving]');
    const under = document.elementFromPoint((x + end) / 2, Math.min((y + foot) / 2, (y + window.innerHeight) / 2));
    return {
      ...{ x, y, end, foot },
      layers: [...pane.children].map((layer) => Number(getComputedStyle(layer).opacity)),
      leaving: !!gone,
      takes: pane.contains(under),
      reached: !!gone && (!gone.inert || gone.getAttribute('aria-hidden') !== 'true' || [...gone.querySelectorAll('[id], [role], [data-testid]')].some((node) => node instanceof HTMLElement)),
    };
  });

/** It has been laid out and stands in its place, however busy the machine is. */
const there = async (page: Page) => {
  for (let i = 0; i < 100 && (await box(page))?.leaving !== false; i += 1) await page.waitForTimeout(10);
};

const apart = (a: Box, b: Box) => Math.max(...(['x', 'y', 'end', 'foot'] as const).map((edge) => Math.abs(a[edge] - b[edge])));
const strength = ({ layers }: Box) => layers[0] ?? 1;

/** Goes on until nothing moves, and says what is wrong with a frame. */
async function watched(page: Page, most: number, way: 'opens' | 'goes', before?: Box): Promise<string | null> {
  let last = before ?? null;
  for (let frame = 0; frame < 60; frame += 1) {
    const now = await box(page);
    if (!now) return way === 'goes' ? (frame > 3 ? null : `it is gone in frame ${frame}`) : `nothing is there in frame ${frame}`;
    if (new Set(now.layers.map((layer) => layer.toFixed(2))).size > 1) return `frame ${frame}: its glass and its words are ${now.layers.map((layer) => layer.toFixed(2)).join(', ')} strong`;
    if (last && apart(now, last) > most) return `frame ${frame}: an edge goes ${Math.round(apart(now, last))} points`;
    if (last && Math.abs(strength(now) - strength(last)) > 0.4) return `frame ${frame}: it goes from ${strength(last).toFixed(2)} to ${strength(now).toFixed(2)} at once`;
    if (way === 'goes' && !now.leaving) return `frame ${frame}: it is still there`;
    if (now.leaving && now.takes) return `frame ${frame}: a press meets it while it leaves`;
    if (now.leaving && now.reached) return `frame ${frame}: it can be reached while it leaves`;
    if (way === 'opens' && last && frame > 40 && apart(now, last) === 0) return strength(now) === 1 ? null : 'it never is all there';
    last = now;
    await step(page);
  }
  return way === 'opens' ? 'it never comes to rest' : 'it never goes';
}

const keyboardOn = (page: Page, button: string) => page.evaluate((css) => document.activeElement?.closest(css) !== null, button);

interface Opens {
  story: string;
  width: number;
  height?: number;
  /** What opens it. */
  button: (lang: Lang) => string;
  /** It stands open as the page is drawn. */
  open?: boolean;
  shut?: (page: Page, lang: Lang) => Promise<void>;
}

const middle = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => ({ x: x + width / 2, y: y + height / 2 });
const escape = (page: Page) => page.keyboard.press('Escape');
const boxes: Record<string, Opens> = {
  'a panel beside the page': { story: 'frame/today', width: 1440, button: () => '[aria-keyshortcuts="Meta+J Control+J"]' },
  'a sheet on a phone': {
    story: 'parts/panel',
    width: 390,
    height: 844,
    open: true,
    button: (lang) => `[role="button"]:has-text("${pick(lang, 'Open the panel', 'فتح اللوحة')}"), button:has-text("${pick(lang, 'Open the panel', 'فتح اللوحة')}")`,
    shut: async (page, lang) => page.locator(`[role="dialog"] [aria-label="${pick(lang, 'Close', 'إغلاق')}"]`).click(),
  },
  'a menu': { story: 'frame/today', width: 1440, button: () => '[aria-haspopup="menu"]:has-text("LH")' },
  'the search': { story: 'frame/today', width: 1440, button: () => '[aria-keyshortcuts="Meta+K Control+K"]' },
  'the card of a source': { story: 'parts/sources', width: 1200, button: () => '[aria-haspopup="dialog"]' },
};

const ready = async (page: Page, { open }: Opens) => {
  await hold(page);
  if (!open) return;
  await escape(page);
  await settle(page);
};

const opensAndGoes: Check[] = Object.entries(boxes).map(([name, of]) => ({
  name: `${name} opens and goes as one thing`,
  ...of,
  run: async (page, lang) => {
    const most = of.width < 600 ? STEP.phone : STEP.desktop;
    await ready(page, of);
    const button = page.locator(of.button(lang)).first();
    await button.click();
    await there(page);
    const opening = await watched(page, most, 'opens');
    if (opening) return `opening, ${opening}`;
    await settle(page);
    const before = (await box(page))!;
    await (of.shut ?? escape)(page, lang);
    if (!(await keyboardOn(page, of.button(lang).replace(/:has-text\([^)]*\)/g, '')))) return 'the keyboard is not back on what opened it as it starts to leave';
    const going = await watched(page, most, 'goes', before);
    return going ? `going, ${going}` : null;
  },
}));

/** What is drawn or measured in a box while it moves is work the movement has to wait for. */
const drawnBefore: Check = {
  name: 'what stands in a menu is drawn before it moves, and is left alone while it does',
  story: 'frame/today',
  width: 1440,
  run: async (page) => {
    await page.evaluate(() => {
      const changed: string[] = [];
      Object.assign(window, { changed });
      const animate = Element.prototype.animate;
      let watches: MutationObserver | null = null;
      Element.prototype.animate = function (...of: Parameters<typeof animate>) {
        const box = document.querySelector('[role="menu"]');
        if (box && !watches) {
          watches = new MutationObserver((all) => changed.push(...all.map(({ type, target }) => `${type} in "${(target.textContent ?? '').slice(0, 40)}"`)));
          watches.observe(box, { childList: true, characterData: true, subtree: true });
        }
        return animate.apply(this, of);
      };
    });
    await page.locator('[aria-haspopup="menu"]').first().click();
    await page.waitForTimeout(800);
    if (!(await page.getByRole('menu').count())) return 'the menu is not open';
    const changed = await page.evaluate(() => (window as unknown as { changed: string[] }).changed);
    return changed.length ? `${changed.length} changes while it opens, the first ${changed[0]}` : null;
  },
};

const turnedRound: Check[] = Object.entries(boxes).map(([name, of]) => ({
  name: `${name} is turned round on its way`,
  ...of,
  run: async (page, lang) => {
    const most = of.width < 600 ? STEP.phone : STEP.desktop;
    await ready(page, of);
    const button = page.locator(of.button(lang)).first();
    await button.click();
    for (let i = 0; i < 9; i += 1) await step(page);
    await (of.shut ?? escape)(page, lang);
    for (let i = 0; i < 4; i += 1) await step(page);
    const before = await box(page);
    if (!before?.leaving) return 'it is not on its way out after four frames';
    await button.dispatchEvent('click');
    await there(page);
    const again = await watched(page, most, 'opens', before);
    if (again) return again;
    // Deputy's stone may still be on its way to the panel by then, and is gone when it has arrived.
    if (await page.locator('[data-leaving]').locator('[data-glass], [data-solid]').count()) return 'what it took over from is still there';
    await settle(page);
    return (await nothingLeft(page)) ? null : 'something is still on its way out';
  },
}));

const calm: Check[] = Object.entries(boxes).map(([name, of]) => ({
  name: `${name} only fades with less motion`,
  ...of,
  still: true,
  run: async (page, lang) => {
    await ready(page, of);
    await page.locator(of.button(lang)).first().click();
    await there(page);
    const opening = await watched(page, 0.5, 'opens');
    if (opening) return `opening, ${opening}`;
    await settle(page);
    const before = (await box(page))!;
    await (of.shut ?? escape)(page, lang);
    const going = await watched(page, 0.5, 'goes', before);
    return going ? `going, ${going}` : null;
  },
}));

/**
 * Two presses that come as soon after each other as a hand or a script makes them. The page's own clock goes on more slowly
 * meanwhile, so a busy machine presses as quickly as a quiet one; where it still took too long, `says` starts it over.
 */
const SOON = 120;
const SLOWER = 6;
async function soon(page: Page, presses: () => Promise<unknown>, says: (came: boolean) => Promise<string | null | undefined>): Promise<string | null> {
  await page.evaluate((slower) => {
    const when: number[] = [];
    Object.assign(window, { when });
    const start = performance.now();
    const slowed = (at: number) => start + (at - start) / slower;
    const now = performance.now.bind(performance);
    const stamp = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp')!.get!;
    performance.now = () => slowed(now());
    Object.defineProperty(Event.prototype, 'timeStamp', { get: function (this: Event) { return slowed(stamp.call(this) as number); } });
    addEventListener('mouseup', (e) => when.push(e.timeStamp), true);
  }, SLOWER);
  for (let i = 0; i < 40; i += 1) {
    await presses();
    const between = await page.evaluate(() => (window as unknown as { when: number[] }).when.splice(0).reduce((a, b) => b - a));
    await settle(page);
    const wrong = await says(between < SOON);
    if (wrong !== undefined) return wrong;
    await settle(page);
  }
  return `the machine never pressed twice within ${SOON} milliseconds`;
}

const twice: Check[] = Object.entries(boxes).map(([name, of]) => ({
  name: `${name} stays open after a double press`,
  ...of,
  run: async (page, lang) => {
    await ready(page, of);
    const at = middle((await page.locator(of.button(lang)).first().boundingBox())!);
    const both = () => page.mouse.dblclick(at.x, at.y, { delay: 30 });
    return soon(page, both, async (came) => {
      const now = await box(page);
      const open = now !== null && !now.leaving && strength(now) === 1;
      if (came) return open ? null : 'the second half of the press closed it';
      if (open) await (of.shut ?? escape)(page, lang);
      return undefined;
    });
  },
}));

type By = 'a finger' | 'the mouse' | 'a key';
interface Point {
  x: number;
  y: number;
}
/** Presses without waiting until the page has heard of it, as a hand does; `count` is what the browser would count it as. */
async function presses(page: Page, by: By) {
  const browser = await page.context().newCDPSession(page);
  return ({ x, y }: Point, count = 1): Promise<unknown> => {
    if (by === 'a finger') return Promise.all([browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }), browser.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]);
    if (by === 'the mouse') return Promise.all((['mousePressed', 'mouseReleased'] as const).map((type) => browser.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: count })));
    const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 };
    return Promise.all([browser.send('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...enter }), browser.send('Input.dispatchKeyEvent', { type: 'keyUp', ...enter })]);
  };
}

/**
 * The page is busy for this long, as a slow phone is, and draws nothing meanwhile: from the moment that a box is in it, or as
 * soon as it has drawn the box once. Gives what waits for that moment.
 */
const BUSY = 400;
async function busy(page: Page, from: 'there' | 'drawn' = 'there'): Promise<() => Promise<unknown>> {
  await page.evaluate(([busy, from]) => {
    const works = () => {
      console.log('busy');
      for (const start = performance.now(); performance.now() - start < busy; );
    };
    const boxes = '[data-glass="panel"], [data-glass="plain"], [data-solid]';
    const before = new Set(document.querySelectorAll(boxes));
    new MutationObserver((_, watches) => {
      if ([...document.querySelectorAll(boxes)].every((one) => before.has(one))) return;
      watches.disconnect();
      if (from === 'there') return works();
      // What is sent while a frame is being made comes when it has been.
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = works;
      requestAnimationFrame(() => port2.postMessage(null));
    }).observe(document.body, { childList: true, subtree: true });
  }, [BUSY, from] as const);
  const now = page.waitForEvent('console', (said) => said.text() === 'busy');
  return () => now;
}

const slow: Check[] = Object.entries(boxes).flatMap(([name, of]) =>
  (['a finger', 'the mouse', 'a key'] as const).map((by) => ({
    name: `${name} stays open after a double press by ${by} that a slow page was late to answer`,
    ...of,
    touch: true,
    run: async (page: Page, lang: Lang) => {
      await ready(page, of);
      const button = page.locator(of.button(lang)).first();
      const at = middle((await button.boundingBox())!);
      if (by === 'a key') await button.focus();
      const press = await presses(page, by);
      const isBusy = await busy(page);
      const first = press(at);
      await isBusy();
      await page.waitForTimeout(100);
      await Promise.all([first, press(at, 2)]);
      await settle(page);
      const now = await box(page);
      return now && !now.leaving && strength(now) === 1 ? null : 'the second half of the press closed it';
    },
  })),
);

/** What opens each of these stands where something in it can be pressed. */
const over: [string, Pick<Check, 'story' | 'width' | 'height'>, (lang: Lang) => string, (page: Page, lang: Lang) => Locator, string][] = [
  ['a sheet on a phone', { story: 'p1-sponsor/decide', width: 390, height: 844 }, (lang) => pick(lang, 'How we know', 'كيف عرفنا ذلك'), (page, lang) => page.getByRole('button', { name: pick(lang, 'How this status is set', 'كيف تُحدَّد هذه الحالة') }), 'aria-expanded'],
  ['a panel over the page', { story: 'parts/underchoice', width: 1440 }, (lang) => pick(lang, 'Choose the words', 'اختيار النص'), (page) => page.getByRole('radio').last(), 'aria-checked'],
];
/** How far from there it is pressed, in points, what the browser counts it as, and whether that is a press of its own or the second half of a double one. */
const counted = [
  { far: 12, count: 1, takes: true, as: 'takes the first press in it, however soon it comes' },
  { far: 12, count: 2, takes: false, as: 'takes no second half of a double press' },
  { far: 4, count: 1, takes: false, as: 'takes no second half of a double press by a hand that shakes' },
  { far: 12, count: 0, takes: false, as: 'takes no second half of a double press by a finger' },
];
const atOnce: Check[] = over.flatMap(([name, story, opener, inside, says]) =>
  counted.map(({ far, count, takes, as }) => ({
    name: `${name} ${as}`,
    ...story,
    still: true,
    touch: true,
    run: async (page: Page, lang: Lang) => {
      await hold(page);
      const button = page.getByRole('button', { name: opener(lang), exact: true }).first();
      // It may stand below the window, and be brought up as it is pressed.
      await button.click();
      const from = middle((await button.boundingBox())!);
      await settle(page);
      const control = inside(page, lang);
      const its = (await control.boundingBox())!;
      const [x, y] = [middle(its).x - from.x, middle(its).y - from.y];
      const to = { x: from.x + (x * far) / Math.hypot(x, y), y: from.y + (y * far) / Math.hypot(x, y) };
      if (to.x < its.x || to.x > its.x + its.width || to.y < its.y || to.y > its.y + its.height) return `nothing can be pressed ${far} points from what opened it`;
      await escape(page);
      await settle(page);
      const press = async ({ x, y }: typeof to, clickCount: number) => {
        if (!count) return page.touchscreen.tap(x, y);
        await page.mouse.move(x, y);
        await page.mouse.down({ clickCount });
        await page.mouse.up({ clickCount });
      };
      return soon(
        page,
        async () => {
          await press(from, 1);
          await page.waitForFunction(({ x, y }) => document.elementFromPoint(x, y)?.closest('[role="dialog"]'), to);
          await press(to, count);
        },
        async (came) => {
          const did = (await control.getAttribute(says)) === 'true';
          if (came) return did === takes ? null : did ? 'it does what it says' : 'it does nothing';
          await escape(page);
          return undefined;
        },
      );
    },
  })),
);

/** What is in it when a slow page has opened it: a press that was made before anybody could see it does nothing, and the next one does. */
const slowInside: Check[] = over.flatMap(([name, story, opener, inside, says]) =>
  ([true, false] as const).flatMap((still) =>
    (['a finger', 'the mouse', 'a key'] as const).map((by) => ({
      name: `${name}${still ? ', with less motion,' : ''} takes no press by ${by} from before a slow page has drawn it, and the next one soon after it has`,
      ...story,
      still,
      touch: true,
      run: async (page: Page, lang: Lang) => {
        const button = page.getByRole('button', { name: opener(lang), exact: true }).first();
        const control = inside(page, lang);
        await button.click();
        const from = middle((await button.boundingBox())!);
        await control.waitFor();
        await atRest(page);
        const to = middle((await control.boundingBox())!);
        await escape(page);
        await nothingLeft(page);
        const press = await presses(page, by);
        if (by === 'a key') await button.focus();
        const isBusy = await busy(page);
        const first = press(from);
        await isBusy();
        await page.waitForTimeout(100);
        await Promise.all([first, press(to, 2)]);
        // A sheet is on its way for a while yet, and what is pressed has to be in its place.
        const node = await control.elementHandle().catch(() => null);
        const there = await page.waitForFunction(([one, { x, y }]) => one?.contains(document.elementFromPoint(x, y)), [node, to] as const).then(
          () => true,
          () => false,
        );
        await page.waitForTimeout(200);
        if (!(await control.count())) return 'it is shut again';
        if (!there) return 'it never comes to its place';
        if ((await control.getAttribute(says)) === 'true') return 'what was in it is pressed before anybody could see it';
        if (by === 'a key') await control.focus();
        await press(to);
        await page.waitForTimeout(200);
        return (await control.getAttribute(says)) === 'true' ? null : 'the next press on it is lost';
      },
    })),
  ),
);

/** On a slow page the second frame is late. What the first one shows can be pressed all the same. */
const slowAfter: Check[] = over.flatMap(([name, story, opener, inside, says]) =>
  (['a finger', 'the mouse'] as const).map((by) => ({
    name: `${name} takes a press by ${by} on what is in sight while a slow page is late to go on`,
    ...story,
    still: true,
    touch: true,
    run: async (page: Page, lang: Lang) => {
      const button = page.getByRole('button', { name: opener(lang), exact: true }).first();
      const control = inside(page, lang);
      await button.click();
      const from = middle((await button.boundingBox())!);
      await control.waitFor();
      await atRest(page);
      const to = middle((await control.boundingBox())!);
      await escape(page);
      await nothingLeft(page);
      const press = await presses(page, by);
      const isBusy = await busy(page, 'drawn');
      const first = press(from);
      await isBusy();
      await page.waitForTimeout(200);
      await Promise.all([first, press(to)]);
      await page.waitForTimeout(200);
      return (await control.getAttribute(says)) === 'true' ? null : 'the press is lost';
    },
  })),
);

/** Until its size is known it has no place, and is kept from sight in a corner of the window. */
const nowhere: Check = {
  name: 'a menu that has no place yet takes no press',
  story: 'parts/comes',
  width: 1440,
  run: async (page, lang) => {
    await page.getByRole('button', { name: pick(lang, 'Open the guide', 'فتح الدليل'), exact: true }).click();
    await page.evaluate(() => window.dispatchEvent(new Event('it-comes')));
    const more = page.locator('[role="dialog"] [aria-haspopup="menu"]').first();
    await more.waitFor();
    await atRest(page);
    await page.evaluate(() => {
      const all: { at: string; takes: boolean }[] = [];
      Object.assign(window, { all });
      new MutationObserver(() => {
        const menu = document.querySelector<HTMLElement>('[role="menu"]');
        if (!menu) return;
        const { left, top, width, height } = menu.getBoundingClientRect();
        // Where it is laid out, however far its movement has come.
        const at = { x: 0, y: 0 };
        for (let node: HTMLElement | null = menu; node; node = node.offsetParent as HTMLElement | null) [at.x, at.y] = [at.x + node.offsetLeft, at.y + node.offsetTop];
        all.push({ at: `${at.x} ${at.y}`, takes: menu.contains(document.elementFromPoint(left + width / 2, top + height / 2)) });
      }).observe(document.body, { childList: true, subtree: true, attributes: true });
    });
    await more.click();
    await page.getByRole('menuitem').first().waitFor();
    await atRest(page);
    const all = await page.evaluate(() => (window as unknown as { all: { at: string; takes: boolean }[] }).all);
    const nowhereYet = all.filter(({ at }) => at !== all.at(-1)!.at);
    if (!nowhereYet.length) return 'it was never without a place, so nothing was tried';
    if (nowhereYet.some(({ takes }) => takes)) return 'a press would have met it before anybody saw it';
    return all.at(-1)!.takes ? null : 'it takes no press where it stands';
  },
};

const another: Check = {
  name: 'a panel takes the place of another',
  story: 'p2-task/open',
  width: 1440,
  run: async (page) => {
    await hold(page);
    const before = await box(page);
    if (!before) return 'no panel is open';
    await page.locator('[aria-keyshortcuts="Meta+J Control+J"]').first().click();
    const now = (await box(page))!;
    if (apart(before, now) > 1 || strength(now) < 1) return 'the box does not stay';
    await settle(page);
    return (await nothingLeft(page)) ? null : 'the first one is still there';
  },
};

const sheet = boxes['a sheet on a phone']!;
/** The middle of the short line at the top of a sheet. */
const handle = async (page: Page) => {
  const at = (await page.locator('[role="dialog"] button, [role="dialog"] [role="button"]').first().boundingBox())!;
  return { x: middle(at).x, y: at.y + 10 };
};

const thrown: Check = {
  name: 'a sheet goes on from where a finger let go of it, as fast as the finger went',
  ...sheet,
  run: async (page) => {
    await hold(page);
    const { x, y } = await handle(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let by = 15; by <= 150; by += 15) await page.mouse.move(x, y + by);
    const held = (await box(page))!;
    if (Math.abs(held.y - 150 - 101) > 24) return `it doesn't follow the finger: its head is at ${Math.round(held.y)}`;
    // About as fast as a thumb.
    for (let by = 165; by <= 240; by += 15) {
      await page.mouse.move(x, y + by);
      await page.waitForTimeout(12);
    }
    const before = (await box(page))!;
    await page.mouse.up();
    return watched(page, STEP.phone, 'goes', before);
  },
};

const whole: Check = {
  name: 'a sheet goes to the whole screen and back without being laid out on the way',
  ...sheet,
  run: async (page) => {
    for (const way of ['up', 'down'] as const) {
      const { x, y } = await handle(page);
      const from = y;
      const seen = page.evaluate(
        () =>
          new Promise<{ top: number; height: number; foot: number }[]>((then) => {
            const all: { top: number; height: number; foot: number }[] = [];
            const start = performance.now();
            const look = () => {
              const dialog = document.querySelector('[role="dialog"]')!;
              const { top, height } = dialog.getBoundingClientRect();
              const foot = [...dialog.querySelectorAll('button, [role="button"]')].at(-1)!.getBoundingClientRect().bottom;
              all.push({ top, height, foot });
              if (performance.now() - start < 700) requestAnimationFrame(look);
              else then(all);
            };
            requestAnimationFrame(look);
          }),
      );
      await page.mouse.click(x, y);
      const all = await seen;
      const heights = new Set(all.map(({ height }) => Math.round(height)));
      if (heights.size > 2) return `going ${way} it is ${heights.size} heights`;
      const off = all.find(({ foot }) => Math.abs(foot - all[0]!.foot) > 1);
      if (off) return `going ${way} its foot leaves its place by ${Math.round(off.foot - all[0]!.foot)} points`;
      const far = (await handle(page)).y - from;
      if (way === 'up' ? far > -20 : far < 20) return `it doesn't go ${way}`;
    }
    return null;
  },
};

/* ---------------------------------------------------------------- folds */

interface Folds {
  story: string;
  width: number;
  height?: number;
  before?: (page: Page) => Promise<void>;
  /** The row or button it opens under. */
  button: (lang: Lang) => string;
}

const folds: Record<string, Folds> = {
  'a phase in the list of tasks': { story: 'p2-tasks/list', width: 1440, button: () => '[role="row"] [aria-expanded="false"]' },
  'a part of a task on a phone': { story: 'p2-task/more', width: 390, height: 844, before: escape, button: () => '[role="dialog"] h3 [aria-expanded="false"]' },
  'the finished projects in the menu': {
    story: 'frame/projects',
    width: 1440,
    button: () => '[role="menuitem"][aria-expanded]',
  },
  'the facts that are confirmed': { story: 'p4-facts/some', width: 1440, button: (lang) => `[aria-expanded]:has-text("${pick(lang, 'confirmed', 'مؤكدة')}")` },
  'why a point is asked': { story: 'p4-plan/charter', width: 1440, button: (lang) => `[aria-expanded]:has-text("${pick(lang, 'Why', 'السبب')}")` },
  'a slide that holds too much': { story: 'p4-kickoff/long', width: 1440, button: () => '[role="listitem"] [aria-expanded="false"]' },
  'what Deputy did': { story: 'frame/deputy', width: 1440, button: (lang) => `[role="complementary"] [aria-expanded]:has-text("${pick(lang, 'What Deputy did', 'ما أنجزه النائب')}")` },
};

/** Where what stands under the fold is, how far down what the fold holds is seen, and how strong it is. */
const stand = (page: Page) =>
  page.evaluate(() => {
    const button = document.querySelector('[data-pressed-here]')!;
    const fold = [...document.querySelectorAll('*')].find((node) => getComputedStyle(node).clipPath.startsWith('inset') && node.getAnimations().length > 0 && node.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_PRECEDING);
    const foot = fold ? fold.getBoundingClientRect().bottom - Math.max(0, parseFloat(getComputedStyle(fold).clipPath.split(' ')[2] ?? '0')) : null;
    return { next: document.querySelector('[data-next-here]')!.getBoundingClientRect().top, foot, seen: fold ? Number(getComputedStyle(fold).opacity) : null };
  });

const foldChecks: Check[] = Object.entries(folds).map(([name, of]) => ({
  name: `the fold of ${name} moves what is under it`,
  ...of,
  run: async (page, lang) => {
    await hold(page);
    await of.before?.(page);
    await settle(page);
    const button = page.locator(of.button(lang)).first();
    await button.scrollIntoViewIfNeeded();
    await button.evaluate((node) => {
      node.setAttribute('data-pressed-here', '');
      const foot = node.getBoundingClientRect().bottom;
      const after = [...document.querySelectorAll('[aria-expanded], [role="menuitem"], a[href], button')].find((one) => node.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING && one.getBoundingClientRect().top >= foot);
      after!.setAttribute('data-next-here', '');
    });
    const pressed = page.locator('[data-pressed-here]');
    for (const way of ['opens', 'shuts'] as const) {
      const from = await stand(page);
      await pressed.dispatchEvent('click');
      await page.waitForTimeout(40);
      let last = await stand(page);
      if (Math.abs(last.next - from.next) > 1.5) return `it ${way}: what is under it goes ${Math.round(last.next - from.next)} points at once`;
      const steps: number[] = [];
      for (let frame = 0; frame < 40; frame += 1) {
        await step(page);
        const now = await stand(page);
        steps.push(now.next - last.next);
        if (now.foot !== null && now.seen && now.foot > now.next + 1.5) return `it ${way}, frame ${frame}: what it holds is seen through what is under it`;
        last = now;
      }
      const far = Math.abs(steps.reduce((sum, one) => sum + one, 0));
      // The fastest frame of the spring goes an eighth of the way; one that goes much further is a jump.
      const jump = steps.find((one) => Math.abs(one) > far / 6 + 2);
      if (jump !== undefined) return `it ${way}: what is under it jumps ${Math.round(jump)} of ${Math.round(far)} points in a frame`;
      const rest = await stand(page);
      await settle(page);
      const end = await stand(page);
      if (Math.abs(end.next - rest.next) > 1.5) return `it ${way}: it isn't where it stays when the movement ends`;
      if (!(await nothingLeft(page))) return `it ${way}: what was in it is still there`;
    }
    return null;
  },
}));

/** How far down the tile beside the first one of a page is seen, and where what stands under their row begins. */
const row = (page: Page) =>
  page.evaluate(() => {
    const [first, next, ...others] = [...document.querySelectorAll('[data-testid^="tile"]')];
    const { top, bottom } = next!.getBoundingClientRect();
    if (Math.abs(first!.getBoundingClientRect().top - top) > 2) throw new Error('nothing stands beside the first tile');
    const under = Math.min(...others.map((one) => one.getBoundingClientRect().top).filter((at) => at > top + 40));
    const cut = [next!, ...next!.querySelectorAll('*'), next!.parentElement!].filter((one) => one.getAnimations().length > 0 && Math.abs(one.getBoundingClientRect().bottom - bottom) < 1).map((one) => parseFloat(getComputedStyle(one).clipPath.split(' ')[2] ?? '0'));
    return { foot: bottom - Math.max(0, ...cut), under };
  });

const beside: Check = {
  name: 'the fold in one tile takes the foot of the tile beside it along',
  story: 'p1-party/delivery',
  width: 1440,
  run: async (page, lang) => {
    await hold(page);
    await settle(page);
    const from = await row(page);
    await page.locator(`button:has-text("${pick(lang, 'List what is wrong', 'ذكر العيوب')}")`).first().click();
    await page.waitForTimeout(40);
    let last = await row(page);
    if (Math.abs(last.foot - from.foot) > 1.5) return `its foot goes ${Math.round(last.foot - from.foot)} points at once`;
    for (let frame = 0; frame < 40; frame += 1) {
      await step(page);
      last = await row(page);
      if (last.foot > last.under) return `frame ${frame}: it is ${Math.round(last.foot - last.under)} points under the next row`;
    }
    return last.foot > from.foot + 20 ? null : 'it stays as short as it was';
  },
};

/** What a question asked about goes on being asked from the first touch of it, though what the project reads again puts another piece first. */
const held = ([1440, 390] as const).flatMap((width) =>
  [false, true].map((touched): Check => ({
    name: `a question ${touched ? 'that is being answered stays' : 'nobody has touched goes to what comes first'}, ${width} wide`,
    story: 'p1-mine/turning',
    width,
    still: true,
    run: async (page, lang) => {
      const main = page.getByRole('main');
      const phone = width === 390;
      const where = phone ? page.getByRole('dialog').last() : main;
      const way = main.getByRole('button', { name: pick(lang, 'Say when it will be done', 'تحديد موعد إنجازها') }).first();
      const box = where.getByRole('textbox').last();
      const help = pick(lang, 'The interface specification.', 'مواصفات الواجهات.');
      if (touched) {
        if (phone) await way.click();
        await where.getByRole('button', { name: pick(lang, 'I need help', 'طلب مساعدة') }).click();
        await box.fill(help);
      }
      await page.evaluate(() => window.dispatchEvent(new Event('news')));
      await page.waitForTimeout(600);
      if (touched && (await box.inputValue({ timeout: 1000 }).catch(() => '')) !== help) return 'the words typed are gone';
      // On a phone the way to the question is named after its piece, and the question opens over the page.
      const says = phone && !touched ? await way.getAttribute('aria-label') : await (phone ? where : main.locator('[data-testid^="tile"]', { has: page.getByRole('radiogroup') }).last()).innerText();
      const [late, first] = ['Write the solution design document', 'Write the operations handbook'].map((name) => says!.indexOf(name));
      const [here, there] = touched ? [late!, first!] : [first!, late!];
      return here >= 0 && (there < 0 || here < there) ? null : `it asks about the ${touched ? 'one that comes first now' : 'one that came first before'}`;
    },
  })),
);

/** Where each message stands and how strong it is. */
const messages = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[aria-live="polite"][style*="absolute"] > *, [aria-live="polite"] > [data-leaving]')].map((one) => ({
      says: one.textContent ?? '',
      y: one.getBoundingClientRect().top,
      strength: Number(getComputedStyle(one).opacity),
      leaving: one.inert && one.getAttribute('aria-hidden') === 'true',
    })),
  );

const told: Check[] = [false, true].map((still) => ({
  name: `a message comes from under its place and leaves without moving the others at once${still ? ', with less motion' : ''}`,
  story: 'parts/told',
  width: 1440,
  still,
  run: async (page, lang) => {
    await hold(page);
    const first = pick(lang, 'Dana', 'دانة');
    let last: Awaited<ReturnType<typeof messages>> = [];
    const goes = async (): Promise<string | null> => {
      for (let frame = 0; frame < 45; frame += 1) {
        const now = await messages(page);
        for (const one of now) {
          const was = last.find(({ says }) => says === one.says);
          if (!was && one.strength > 0.1) return `frame ${frame}: "${one.says}" is there at once`;
          if (was && !still && Math.abs(one.y - was.y) > STEP.desktop) return `frame ${frame}: "${one.says}" goes ${Math.round(one.y - was.y)} points`;
          if (was && Math.abs(one.strength - was.strength) > 0.4) return `frame ${frame}: "${one.says}" goes from ${was.strength} to ${one.strength}`;
        }
        const lost = last.find(({ says, strength }) => strength > 0.4 && !now.some((one) => one.says === says));
        if (lost) return `frame ${frame}: "${lost.says}" is gone at once`;
        last = now;
        await step(page);
      }
      return null;
    };
    for (const name of [pick(lang, 'Ask Dana', 'سؤال دانة'), pick(lang, 'Tell the board', 'إبلاغ المجلس')]) {
      await page.locator(`[role="button"]:has-text("${name}"), button:has-text("${name}")`).first().click();
      const wrong = await goes();
      if (wrong) return `"${name}": ${wrong}`;
    }
    if (last.length !== 2 || last.some(({ strength }) => strength < 1)) return `${last.length} of 2 messages are there`;
    const undo = page.locator('[aria-live="polite"]').getByRole('button', { name: pick(lang, 'Undo', 'تراجع') });
    await undo.last().click();
    if (!(await messages(page)).some(({ leaving }) => leaving)) return 'one that was let go of can still be reached';
    const wrong = await goes();
    if (wrong) return `let go of, ${wrong}`;
    return last.every(({ says }) => says.includes(first)) && last.length > 0 ? null : `these are left: ${last.map(({ says }) => says).join(', ')}`;
  },
}));

interface Place {
  x: number;
  y: number;
  end: number;
  foot: number;
}

/** A button and what stands round it, as drawn, and what is told of them. */
const standing = (page: Page, kind: string) =>
  page.evaluate((id) => {
    const place = (el: Element): Place => {
      const { left: x, top: y, right: end, bottom: foot } = el.getBoundingClientRect();
      return { x, y, end, foot };
    };
    const row = document.querySelector(`[data-testid="waits:${id}"]`)!;
    const button = row.querySelector('button, [role="button"]')!;
    const letters = document.createRange();
    letters.selectNodeContents(button.querySelector('[dir]')!);
    const { left: x, top: y, right: end, bottom: foot } = letters.getBoundingClientRect();
    const turns = button.getAnimations({ subtree: true }).map((one) => (one.effect as KeyframeEffect).target!);
    return {
      around: [row, button, ...row.querySelectorAll('button ~ *, [role="button"] ~ *, [data-testid] > [dir]')].map(place),
      button: place(button),
      words: { x, y, end, foot },
      // A line that runs is seen only inside its own place.
      turning: turns.filter((el) => el.closest('[aria-hidden="true"]')).map((el) => place(el.parentElement!.matches('[aria-hidden="true"]') ? el.parentElement! : el)),
      busy: button.getAttribute('aria-busy'),
    };
  }, kind);

const WAITS = ['go', 'goArrow', 'goSmall', 'second', 'secondShort', 'secondSmall', 'act', 'actSmall', 'goWide'] as const;
const within = (a: Place, b: Place) => a.x >= b.x - 0.5 && a.end <= b.end + 0.5 && a.y >= b.y - 0.5 && a.foot <= b.foot + 0.5;
const meets = (a: Place, b: Place) => a.x < b.end - 0.5 && a.end > b.x + 0.5 && a.y < b.foot - 0.5 && a.foot > b.y + 0.5;

/** A button that is still being answered shows it, and neither it nor anything round it moves or is told otherwise. */
const waits = ([900, 390] as const).map((width): Check => ({
  name: `a button that waits, ${width} wide`,
  story: 'parts/waits',
  width,
  height: 1400,
  run: async (page) => {
    for (const kind of WAITS) {
      const row = page.getByTestId(`waits:${kind}`);
      const [before, told] = [await standing(page, kind), await row.ariaSnapshot()];
      if (before.turning.length) return `${kind} turns before it is pressed`;
      await row.getByRole('button').first().click();
      await page.mouse.move(0, 0);
      await page.waitForTimeout(800);
      const [now, tells] = [await standing(page, kind), await row.ariaSnapshot()];
      if (now.turning.length !== 1 || now.busy !== 'true') return `${kind} doesn’t show that it waits`;
      const moved = Math.max(...before.around.map((was, i) => Math.max(...(['x', 'y', 'end', 'foot'] as const).map((edge) => Math.abs(was[edge] - now.around[i]![edge])))));
      if (now.around.length !== before.around.length || moved > 0.5) return `${kind}, or what stands round it, moves ${moved.toFixed(1)} points as it waits`;
      if (Math.abs(now.words.end - now.words.x - (before.words.end - before.words.x)) > 0.5 || !within(now.words, now.button)) return `the words of ${kind} are not whole as it waits`;
      const [turning] = now.turning;
      if (!within(turning!, now.button) || (!kind.startsWith('act') && meets(turning!, now.words))) return `what turns in ${kind} lies on its words or over its edge`;
      if (told !== tells) return `${kind} is told as ${tells} and not as ${told}`;
    }
    return null;
  },
}));

const checks: Check[] = [...opensAndGoes, drawnBefore, ...turnedRound, ...calm, ...twice, ...slow, ...atOnce, ...slowInside, ...slowAfter, nowhere, another, thrown, whole, ...foldChecks, beside, ...held, ...waits, ...told, ...moments, ...deputy, ...rulers, ...tabBar, ...trying, ...morning, ...cards, ...hands];

async function main() {
  const asked = process.argv.slice(2);
  const sheet = await buildSheet();
  const browser: Browser = await chromium.launch(steady);
  const faults: string[] = [];
  let count = 0;
  try {
    for (const check of checks.filter(({ name }) => asked.every((word) => name.includes(word)))) {
      for (const lang of ['en', 'ar'] as const) {
        count += 1;
        const page = await openStory(browser, sheet, { story: check.story, lang, look: 'light', text: check.text ?? 100, width: check.width, height: check.height ?? 900, still: check.still ?? false, touch: check.touch, sharp: false }).catch((error: Error) => error);
        if (page instanceof Error) {
          // What is wrong in one story is said, and the others are still asked.
          faults.push(`${check.name} (${lang}): ${page.message.split('\n')[0]!}`);
          continue;
        }
        page.setDefaultTimeout(5000);
        // Whatever still passes over Today on a new day has checks of its own (`morning.ts`).
        await page.evaluate(() => window.dispatchEvent(new Event('wheel')));
        const wrong = await check.run(page, lang).catch((error: Error) => error.message.split('\n')[0]!);
        if (wrong) faults.push(`${check.name} (${lang}): ${wrong}`);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
  for (const fault of faults) console.log(fault);
  console.log(faults.length ? `${faults.length} of ${count} checks of movement fail.` : `All ${count} checks of movement pass.`);
  if (faults.length || count === 0) process.exitCode = 1;
}

await main();
