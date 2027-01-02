/** The checks of a page that has one thing in hand: what is answered leaves, all else stays to be read, and the next one takes its place. */
import type { Locator, Page } from '@playwright/test';
import { routes, type Box, type Goes } from '../../app/src/today/hand/ways.ts';
import { boxes, comesAway, places } from './boxes.ts';
import { hold, nothingLeft, pick, settle, step, type Check, type Lang } from './held.ts';

/** What is in hand, by its first words, and what else of the page is there, each with where it stands and how strong it is itself. */
const now = (page: Page) =>
  page.evaluate(() => {
    const kept = [...document.querySelectorAll<HTMLElement>('#main [data-kept]')].filter((node) => !node.closest('[data-flight]'));
    const seen = (node: HTMLElement) => (getComputedStyle(node).display === 'contents' ? (node.firstElementChild as HTMLElement | null) : node);
    // A button that comes to lie under the pointer takes its colour by the real clock, and nothing moves by that.
    const coloured = (one: Animation) => one instanceof CSSTransition && /color$/.test(one.transitionProperty);
    const placed = (node: HTMLElement) => (({ left: l, top: t, right: r, bottom: b }) => ({ l, t, r, b }))(node.getBoundingClientRect());
    const { left: x, top: y, width, height } = document.querySelector('#main [data-testid="tile-lead"]')?.getBoundingClientRect() ?? new DOMRect();
    return {
      says: document.querySelector('#main [data-testid="tile-lead"] [role="heading"]')?.textContent ?? null,
      hand: kept.find((node) => node.dataset.as === 'hand')?.dataset.kept ?? null,
      others: kept.flatMap((node) => (node.dataset.as === 'hand' || !seen(node) ? [] : [{ id: `${node.dataset.as} ${node.dataset.kept}`, strong: Number(getComputedStyle(seen(node)!).opacity), box: placed(seen(node)!) }])),
      at: { x, y, width, height },
      moves: document.getAnimations().some((one) => !coloured(one) && !!(one.effect as KeyframeEffect | null)?.target?.closest('#main [data-kept], #main [data-flight]')),
    };
  });
type Now = Awaited<ReturnType<typeof now>>;

/** How much there is to read in the place of what is in hand: how many of its points are as light as words on the dark tile are. */
async function reads(page: Page, { x, y, width, height }: Now['at']): Promise<number> {
  const clip = { x: x + 24, y: Math.max(0, y) + 24, width: width - 48, height: Math.min(height, page.viewportSize()!.height - y) - 48 };
  const picture = `data:image/png;base64,${(await page.screenshot({ clip, scale: 'css' })).toString('base64')}`;
  return page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const drawn = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    drawn.drawImage(image, 0, 0);
    const { data } = drawn.getImageData(0, 0, image.width, image.height);
    let words = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [red, green, blue] = [data[i]!, data[i + 1]!, data[i + 2]!];
      if (Math.min(red, green, blue) > 110 && Math.max(red, green, blue) - Math.min(red, green, blue) < 40) words += 1;
    }
    return words;
  }, picture);
}

const main = (page: Page) => page.locator('#main');
const named = (tile: Locator, words: RegExp) => tile.getByRole('button', { name: words }).or(tile.getByRole('radio', { name: words })).first();
/** The first thing of the morning is late work, and its orange button asks both of those who have it. */
const go = (page: Page) => main(page).getByTestId('tile-lead').locator('[data-go]');
const undo = (page: Page, lang: Lang) => main(page).getByRole('button', { name: new RegExp(pick(lang, '^Undo', '^تراجع')) }).first();
/** What moves the page is here once it has had a moment to itself. */
const ready = (page: Page) => page.waitForTimeout(500);
/** The page has gone on, and its movement has begun: everything knows its size by then. */
const begun = async (page: Page, was: Now) => {
  await page.waitForFunction((says) => document.querySelector('#main [data-testid="tile-lead"] [role="heading"]')?.textContent !== says, was.says);
  await page.waitForTimeout(150);
};

/** All that was on its way has gone from the page. The message at its foot goes by the real clock, and may be leaving meanwhile. */
const atRest = (page: Page) =>
  page.waitForFunction(() => !document.querySelector('#main [data-leaving], #main [data-flight]'), undefined, { timeout: 1000 }).then(
    () => true,
    () => false,
  );

/** In how many points of the page under its heading a whole tile is seen that isn't the dark one. */
const around = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector('#main')!;
    const lead = main.querySelector('[data-testid="tile-lead"]');
    const seen = (node: Element | null): number => (!node || node === main ? 1 : Number(getComputedStyle(node).opacity) * seen(node.parentElement));
    const isGround = (node: Element) => {
      const { backgroundColor, borderTopLeftRadius, clipPath } = getComputedStyle(node);
      const { width, height } = node.getBoundingClientRect();
      return clipPath === 'none' && /^rgb\(/.test(backgroundColor) && parseFloat(borderTopLeftRadius) >= 16 && width > 140 && height > 64 && seen(node) > 0.5;
    };
    const can = document.head.appendChild(document.createElement('style'));
    can.textContent = '* { pointer-events: auto !important; }';
    const inert = [...document.querySelectorAll<HTMLElement>('[inert]')];
    for (const one of inert) one.inert = false;
    const { left, right } = main.getBoundingClientRect();
    const top = (lead?.getBoundingClientRect().top ?? 0) + 20;
    let points = 0;
    for (let x = left + 20; x < right; x += 40) {
      for (let y = top; y < innerHeight; y += 40) {
        const ground = document.elementsFromPoint(x, y).find((node) => main.contains(node) && isGround(node));
        // The dark place is that of what is in hand, and of what was answered there and still lies under it.
        const of = ground?.closest<HTMLElement>('[data-kept]');
        if (ground && (of ? of.dataset.as !== 'hand' : !/^rgb\((\d|[1-3]\d), /.test(getComputedStyle(ground).backgroundColor))) points += 1;
      }
    }
    for (const one of inert) one.inert = true;
    can.remove();
    return points;
  });

/** Within this many frames all of it is over: 350 thousandths of a second. */
const LAST = 21;

/** What a press sets going, seen in every frame from the first until the page is at rest: whole boxes, each with its own words. */
async function inWholeBoxes(page: Page): Promise<string | null> {
  for (let frame = 0; frame <= LAST; frame += 1) {
    const wrong = await boxes(page);
    if (wrong) return `frame ${frame}: ${wrong}`;
    await step(page);
  }
  return null;
}

/** The last frame of a fold, which goes the end of its way more slowly than anybody sees. */
const FOLDED = 30;

/**
 * What a press opens in a tile or shuts again: in every frame each line, field and button of it is whole or not there, and all
 * that stands beside the tile and under it goes with the tile's foot.
 */
async function foldsWhole(page: Page, press: () => Promise<void>): Promise<string | null> {
  const frames = [await places(page)];
  await press();
  await page.waitForTimeout(100);
  for (let frame = 0; frame <= FOLDED; frame += 1) {
    const wrong = await boxes(page);
    if (wrong) return `frame ${frame}: ${wrong}`;
    frames.push(await places(page));
    await step(page);
  }
  await settle(page);
  return comesAway([...frames, await places(page)]);
}

/** The tiles that have no way to where they stand now but through another, or over what is in hand. They come up there instead. */
function crossed(was: Now, last: Now): Set<string> {
  const tiles = (one: Now) => one.others.filter(({ id }) => id.startsWith('tile '));
  const before = new Map(tiles(was).map(({ id, box }) => [id, box]));
  const place = ({ at: { x, y, width, height } }: Now): Box => ({ l: x, t: y, r: x + width, b: y + height });
  const back = tiles(last).find(({ id }) => id === `tile ${was.hand}`);
  const go = new Map(tiles(last).map(({ id, box }): [string, Goes] => [id, [before.get(id) ?? box, box]]));
  const have = routes(go, back ? [[place(last), place(last)], [place(was), back.box]] : [[place(was), place(last)]]);
  return new Set([...go.keys()].filter((id) => !have.has(id)));
}

async function goesOn(page: Page, was: Now): Promise<string | null> {
  const stays = new Set(was.others.map(({ id }) => id));
  const faint = new Map<string, string>();
  const first = await now(page);
  const seen: number[] = [];
  const stand: number[] = [];
  if (!first.moves) return 'nothing moves';
  for (let frame = 0; frame <= LAST; frame += 1) {
    const { says, others, at } = await now(page);
    if (says !== first.says) return `frame ${frame}: something else is in hand`;
    for (const { id, strong } of others) if (stays.has(id) && strong < 1 && !faint.has(id)) faint.set(id, `frame ${frame}: “${id}”, which stays, is ${strong.toFixed(2)} strong`);
    const wrong = await boxes(page);
    if (wrong) return `frame ${frame}: ${wrong}`;
    if (frame % 3 === 0) seen.push(await reads(page, at));
    stand.push(await around(page));
    await step(page);
  }
  await step(page);
  const last = await now(page);
  if (last.moves || !(await atRest(page))) return 'it isn’t over after 0.35 seconds';
  const may = crossed(was, last);
  const fades = [...faint].find(([id]) => !may.has(id));
  if (fades) return fades[1];
  const bare = Math.min(...stand);
  // On a phone the next thing is a line of a list, and grows over what little of the page is in view.
  if (page.viewportSize()!.width >= 700 && bare < Math.min(stand[0]!, await around(page)) * 0.3) return `frame ${stand.indexOf(bare)}: all but nothing stands round what is in hand`;
  const least = Math.min(...seen);
  // Against what was there or what has come, whichever is less to read: the bars of a drawing are as light as words, and many more points.
  return least < Math.min(seen[0]!, await reads(page, last.at)) * 0.2 ? `frame ${seen.indexOf(least) * 3}: there is all but nothing to read in the place of what is in hand` : null;
}

const answered: Check['run'] = async (page) => {
  await ready(page);
  const was = await now(page);
  await hold(page);
  await go(page).click();
  await begun(page, was);
  return goesOn(page, was);
};

const takenBack: Check['run'] = async (page, lang) => {
  await ready(page);
  const was = await now(page);
  await hold(page);
  await go(page).click();
  await begun(page, was);
  await settle(page);
  const next = await now(page);
  await undo(page, lang).click();
  await begun(page, next);
  const wrong = await goesOn(page, next);
  if (wrong) return wrong;
  const again = await now(page);
  return again.says !== was.says ? 'it isn’t in hand again' : again.others.map(({ id }) => id).join() !== was.others.map(({ id }) => id).join() ? 'the others don’t stand as they did' : null;
};

/** What stands beside the thing in hand is put off and taken back: the thing in hand stays, and all that goes to another place has to get round it. */
const putOff: Check['run'] = async (page, lang) => {
  await ready(page);
  const was = await now(page);
  await hold(page);
  await named(main(page), new RegExp(pick(lang, '^Not this week$', '^ليس هذا الأسبوع$'))).click();
  await undo(page, lang).waitFor();
  await page.waitForTimeout(150);
  const wrong = await goesOn(page, was);
  if (wrong) return `put off, ${wrong}`;
  await settle(page);
  const next = await now(page);
  await undo(page, lang).click();
  await begun(page, next);
  const back = await goesOn(page, next);
  return back && `taken back, ${back}`;
};

/**
 * By the real clock: in no frame is any of it moved by the browser alone, which goes on while the page is busy, so that words
 * would leave the tile that the page draws.
 */
const oneClock =
  (press: (page: Page, lang: Lang) => Locator): Check['run'] =>
  async (page, lang) => {
    await ready(page);
    const it = press(page, lang);
    await it.scrollIntoViewIfNeeded();
    await it.evaluate((button) => {
      button.addEventListener(
        'click',
        () => {
          const seen = { frames: 0, over: false, wrong: null as string | null };
          Object.assign(window, { seen });
          // The page goes on once the server has the answer.
          let began = performance.now() + 3000;
          const looks = () => {
            const all = document.getAnimations().filter((one) => !(one instanceof CSSTransition || one instanceof CSSAnimation) && !!(one.effect as KeyframeEffect).target?.closest('#main'));
            const alone = all.find(({ playState }) => playState === 'running');
            if (all.length && !seen.frames) began = performance.now();
            if (all.length) seen.frames += 1;
            if (alone && !seen.wrong) seen.wrong = `“${((alone.effect as KeyframeEffect).target!.textContent ?? '').slice(0, 40)}” goes by itself after ${Math.round(performance.now() - began)} ms`;
            if (performance.now() - began < 700) requestAnimationFrame(looks);
            else seen.over = true;
          };
          requestAnimationFrame(looks);
        },
        { capture: true, once: true },
      );
    });
    await it.click();
    await page.waitForFunction(() => (window as unknown as { seen: { over: boolean } }).seen.over);
    const seen = await page.evaluate(() => (window as unknown as { seen: { frames: number; wrong: string | null } }).seen);
    return seen.wrong ?? (seen.frames < 3 ? 'nothing moves' : null);
  };

/** By the real clock: the page's own shield is what is asked. The next thing's orange button, which opens a panel, stands where the first one did. */
const twice: Check['run'] = async (page) => {
  await ready(page);
  const was = await now(page);
  await go(page).dblclick({ delay: 20 });
  await begun(page, was);
  const next = await now(page);
  await page.waitForTimeout(600);
  if (await page.getByRole('dialog').count()) return `the second press went to “${next.says}”`;
  if ((await now(page)).says !== next.says) return 'the second press answered the next one too';
  await go(page).click();
  return page.getByRole('dialog').first().waitFor({ timeout: 3000 }).then(() => null, () => 'a press of its own is lost');
};

/** By the real clock too: whatever isn't the second press of a pair is taken at once, however soon after the page went on it comes. */
const elsewhere: Check['run'] = async (page, lang) => {
  await ready(page);
  const was = await now(page);
  const goneOn = async () => {
    await go(page).click();
    await page.waitForFunction((says) => document.querySelector('#main [data-testid="tile-lead"] [role="heading"]')?.textContent !== says, was.says);
  };
  const isBack = () =>
    page.waitForFunction((says) => document.querySelector('#main [data-testid="tile-lead"] [role="heading"]')?.textContent === says, was.says, { timeout: 3000 }).then(
      () => true,
      () => false,
    );
  // Where the way back stands is seen the first time, so that the second time nothing is waited for.
  await goneOn();
  const { x, y, width, height } = (await undo(page, lang).boundingBox())!;
  await page.waitForTimeout(600);
  await undo(page, lang).click();
  if (!(await isBack())) return 'it isn’t in hand again';
  await page.waitForTimeout(600);
  await goneOn();
  await page.mouse.click(x + width / 2, y + height / 2);
  return (await isBack()) ? null : 'a press on something else is lost';
};

const still: Check['run'] = async (page) => {
  await ready(page);
  const was = await now(page);
  await hold(page);
  await go(page).click();
  await begun(page, was);
  const next = await now(page);
  if (next.moves || !(await nothingLeft(page))) return 'something moves';
  return next.others.some(({ strong }) => strong < 1) ? 'something fades' : null;
};

/** The server doesn't take it: the thing stays, and says so. */
const refused = (way: (page: Page) => Promise<void>): Check['run'] => async (page, lang) => {
  await ready(page);
  const was = await now(page);
  await way(page);
  await main(page).getByTestId('tile-lead').getByRole('alert').first().waitFor();
  await page.waitForTimeout(400);
  const after = await now(page);
  if (after.says !== was.says) return 'what was refused has left all the same';
  if (after.others.map(({ id }) => id).join() !== was.others.map(({ id }) => id).join()) return 'the others have moved up';
  if (await undo(page, lang).count()) return 'it is said to be done';
  return after.moves || !(await nothingLeft(page)) ? 'something moves' : null;
};
const asks = (page: Page) => go(page).click();
const answers = async (page: Page) => {
  const all = main(page).getByTestId('tile-lead').locator('[data-answer]');
  await all.first().click();
  await main(page).getByRole('alert').first().waitFor();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(300);
  const [first, last] = await Promise.all([all.first(), all.last()].map((one) => one.evaluate((node) => getComputedStyle(node).backgroundColor)));
  if (first !== last) throw new Error('the refused answer is still lit');
};

/** What can be done with a delivery is known once it is read, and counting it as accepted then stands first. Until then nothing is there to press that another way would take the place of. */
const unread: Check['run'] = async (page, lang) => {
  const hand = main(page).getByTestId('tile-lead');
  const counts = hand.getByRole('button', { name: pick(lang, 'Count it as accepted', 'عدّه مقبولًا'), exact: true });
  await ready(page);
  if (await counts.count()) return 'it is read already, so nothing is asked here';
  const early = (await hand.getByRole('button').allInnerTexts()).filter(Boolean);
  if (early.length) return `“${early.join('”, “')}” can be pressed before it is known what can be done`;
  await main(page).getByRole('heading', { level: 1 }).click();
  await counts.waitFor({ timeout: 5000 });
  return (await go(page).innerText()) === (await counts.innerText()) ? null : 'counting it as accepted isn’t the orange button';
};

/** The client's report is offered once the client is known. It comes beside a heading that has the room for it, so nothing on the page moves then. */
const comesLate: Check['run'] = async (page, lang) => {
  const report = main(page).getByRole('button', { name: new RegExp(pick(lang, '^Report to', '^تقرير إلى')) });
  await ready(page);
  if (await report.count()) return 'the client is known already, so nothing is asked here';
  const was = await places(page);
  await main(page).getByRole('heading', { level: 1 }).click();
  await report.waitFor({ timeout: 5000 });
  const is = await places(page);
  const moved = was.find((one) => !is.some((other) => other.id === one.id && (['l', 't', 'r', 'b'] as const).every((side) => Math.abs(other[side] - one[side]) < 0.5)));
  if (moved || is.length !== was.length) return `“${moved?.id ?? 'a new tile'}” stands elsewhere once the report is offered`;
  await report.scrollIntoViewIfNeeded();
  return boxes(page);
};

/** The last of five waits as a line, by its record's name. One press, and it asks what its own tile asks, with every answer there is. */
const brought: Check['run'] = async (page, lang) => {
  await ready(page);
  const was = await now(page);
  await hold(page);
  await main(page).locator('[data-as="line"]').last().click();
  await begun(page, was);
  const wrong = await inWholeBoxes(page);
  if (wrong) return wrong;
  await settle(page);
  const hand = main(page).getByTestId('tile-lead');
  if ((await now(page)).says !== pick(lang, 'How did this decision turn out?', 'كيف كانت نتيجة هذا القرار؟')) return `“${(await now(page)).says}” is in hand`;
  if ((await hand.locator('[data-answer]').count()) !== 4) return 'it hasn’t its four answers';
  if (!(await hand.getByRole('link', { name: pick(lang, 'Open the decision', 'فتح القرار') }).count())) return 'the decision can’t be opened from it';
  await hand.locator('[data-answer]').first().click();
  await page.waitForFunction((says) => document.querySelector('#main [data-testid="tile-lead"] [role="heading"]')?.textContent !== says, pick(lang, 'How did this decision turn out?', 'كيف كانت نتيجة هذا القرار؟'));
  return (await now(page)).says === was.says ? null : 'what was in hand before it isn’t in hand again';
};

/** What one thing of a morning is answered with: what is chosen first, and then the press that sends it. */
interface Turn {
  /** Words of its record, which stand in the dark tile while it is in hand. */
  of: string;
  chooses: (tile: Locator, lang: Lang) => Locator;
  /** The reason it asks for. */
  why?: string;
  sends: (tile: Locator, lang: Lang) => Locator;
}

/** A morning from its first thing to its last, each answered by its own buttons: what comes is the one whose turn it is, as soon as the one before has left. */
const inTurn = (turns: readonly Turn[], last: string): Check['run'] => async (page, lang) => {
  const hand = main(page).getByTestId('tile-lead');
  const isInHand = async (of: string) => ((await hand.innerText()).replace(/[\s\u2060]+/g, ' ').includes(of) ? null : `“${of}” isn’t in hand, but “${(await now(page)).says}”`);
  await ready(page);
  await hold(page);
  for (const { of, chooses, why, sends } of turns) {
    const wrong = await isInHand(of);
    if (wrong) return wrong;
    const cut = await foldsWhole(page, async () => {
      await chooses(hand, lang).click();
      await sends(hand, lang).waitFor();
    });
    if (cut) return `as the answer to “${of}” is chosen, ${cut}`;
    if (why) await hand.getByRole('textbox').fill(why);
    const was = await now(page);
    // At a person's pace: a press on the same spot within 400 thousandths of a second of what left is held back.
    await page.waitForTimeout(400);
    await sends(hand, lang).click();
    await begun(page, was);
    const slow = await goesOn(page, was);
    if (slow) return `after “${of}”: ${slow}`;
    await settle(page);
  }
  return isInHand(last);
};

const accepts = (of: string): Turn => ({ of, chooses: (tile, lang) => named(tile, lang === 'ar' ? /^قبوله/ : /^Accept it/), sends: (tile, lang) => named(tile, lang === 'ar' ? /^قبول التسليم/ : /^Accept the delivery/) });
const client = inTurn([accepts('Solution design'), accepts('Clickable prototype')], 'Client review of the design');
const toLayla = (tile: Locator, lang: Lang) => named(tile, lang === 'ar' ? /^إرساله إلى/ : /^Send to Layla/);
const sponsor = inTurn(
  [
    { of: 'Which release do we give the hospital', chooses: (tile) => named(tile, /^Give the whole portal on 22 June/), why: 'Messaging has to be tested once.', sends: toLayla },
    { of: 'Add a second developer', chooses: (tile, lang) => named(tile, lang === 'ar' ? /^اعتماد/ : /^Approve/), sends: toLayla },
  ],
  'Fewer calls to the hospital’s desk',
);

/** What the tile in hand opens further in its place. */
const further =
  (words: { en: RegExp; ar: RegExp }): Check['run'] =>
  async (page, lang) => {
    await ready(page);
    await hold(page);
    return foldsWhole(page, () => named(main(page), words[lang]).click());
  };

/** A fold of any page, both ways, by its button. */
const bothWays =
  (button: Record<Lang, string>): Check['run'] =>
  async (page, lang) => {
    await ready(page);
    await hold(page);
    const press = main(page).locator(`[aria-expanded]:has-text("${button[lang]}")`).first();
    await press.scrollIntoViewIfNeeded();
    for (const way of ['open', 'shut']) {
      const wrong = await foldsWhole(page, () => press.click());
      if (wrong) return `on its way ${way}, ${wrong}`;
      // A press on the same spot is one of its own only after a moment.
      await page.waitForTimeout(400);
    }
    return null;
  };

/** On All my projects what was asked keeps its place: its tile grows by what is said, and what stood beside the button goes where that was. */
const across: Check['run'] = async (page, lang) => {
  await ready(page);
  await hold(page);
  await go(page).click();
  await undo(page, lang).waitFor();
  const asked = await inWholeBoxes(page);
  if (asked) return asked;
  await settle(page);
  await undo(page, lang).click();
  await go(page).waitFor();
  const wrong = await inWholeBoxes(page);
  return wrong && `taken back, ${wrong}`;
};

const wide = { story: 'p1-morning/whole', width: 1440 };
const phone = { story: 'p1-morning/whole', width: 390, height: 844 };

export const hands: Check[] = [
  { ...wide, name: 'morning: what is answered leaves, and the next one takes its place', run: answered },
  { ...phone, name: 'morning: what is answered leaves, and the next one takes its place, on a phone', run: answered },
  { ...wide, name: 'morning: what is taken back comes into hand again', run: takenBack },
  { ...phone, name: 'morning: what is taken back comes into hand again, on a phone', run: takenBack },
  { story: 'p1-today/asidesBehind', width: 1440, name: 'morning: what stands beside the thing in hand is put off, and what moves up goes round it', run: putOff },
  { story: 'p1-today/asidesBehind', width: 1100, name: 'morning: what stands under the thing in hand is put off, and what moves up uncovers the next', run: putOff },
  { ...wide, name: 'morning: a tile and its words are moved by one clock', run: oneClock((page) => go(page)) },
  { story: 'p4-facts/some', width: 1440, name: 'a fold and its words are moved by one clock', run: oneClock((page, lang) => main(page).locator(`[aria-expanded]:has-text("${pick(lang, 'confirmed', 'مؤكدة')}")`).first()) },
  { ...wide, name: 'morning: a double press answers one thing', run: twice },
  { ...phone, touch: true, name: 'morning: a double press answers one thing, on a phone', run: twice },
  { ...wide, name: 'morning: a press on something else is taken the moment the page has gone on', run: elsewhere },
  { ...wide, name: 'morning: how a decision turned out waits as a line, and is answered in hand', run: brought },
  { ...phone, name: 'morning: how a decision turned out waits as a line, and is answered in hand, on a phone', run: brought },
  { ...wide, still: true, name: 'morning: with less motion the page is at once what it is', run: still },
  { story: 'p1-party/morning', width: 1440, name: 'morning: the client answers the deliveries in turn, and then says when their own work will be done', run: client },
  { story: 'p1-party/morning', width: 820, name: 'morning: the client answers the deliveries in turn, on a tablet', run: client },
  { story: 'p1-sponsor/own', width: 1440, name: 'morning: the sponsor decides in turn, and records the value last', run: sponsor },
  { story: 'p1-sponsor/own', width: 820, name: 'morning: the sponsor decides in turn, on a tablet', run: sponsor },
  { story: 'p1-all/many', width: 1440, name: 'morning: what is asked on All my projects is said in a tile that stays whole', run: across },
  { story: 'p1-all/day', width: 820, name: 'morning: what is asked on All my projects is said in a tile that stays whole, on a tablet', run: across },
  { story: 'p1-mine/late', width: 1440, name: 'morning: what is asked for further down in the tile in hand comes whole', run: further({ en: /^I need help/, ar: /^طلب مساعدة/ }) },
  { story: 'p4-facts/some', width: 1440, name: 'a fold of rows is whole on its way, as is every row', run: bothWays({ en: 'confirmed', ar: 'مؤكدة' }) },
  { story: 'p4-plan/charter', width: 1440, name: 'a fold of words is whole on its way, as is every line', run: bothWays({ en: 'Why', ar: 'السبب' }) },
  { story: 'p1-morning/client', width: 1440, name: 'morning: nothing moves when the client’s report is offered a moment after the rest', run: comesLate },
  { story: 'p1-morning/client', width: 820, name: 'morning: nothing moves when the client’s report is offered a moment after the rest, on a tablet', run: comesLate },
  { story: 'p1-morning/slow', width: 1440, name: 'morning: nothing can be pressed on a delivery before it is known what can be done with it', run: unread },
  { story: 'p1-morning/fails', width: 1440, name: 'morning: what the server refuses stays in hand, with the reason', run: refused(asks) },
  { story: 'p1-today/refused', width: 390, height: 844, name: 'morning: a question whose answer the server refuses stays in hand, with the reason, on a phone', run: refused(answers) },
];
