/** The checks of what moves as the app is used, beside those of its boxes and folds (`smooth.ts`). */
import type { Page } from '@playwright/test';
import { hold, nothingLeft, pick, settle, step, STEP, type Check, type Lang } from './held.ts';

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

/** The milestone's panel, as it is drawn now: how far each part of it has come. */
interface Reaching {
  /** How much of the way the line to its stone has run, and how large the stone is. */
  line: number;
  stone: number;
  /** What has come of it, each with how strong it is and how far from the stone it stands. */
  next: { strong: number; far: number }[];
  /** The line that goes out: how far, how thin, how strong, and how many are seen. */
  out: { far: number; thin: number; strong: number }[];
}
const reaching = (page: Page): Promise<Reaching> =>
  page.evaluate(() => {
    const panel = document.querySelector('[role="dialog"], [role="complementary"]')!;
    const middle = (node: Element) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    };
    const line = panel.querySelector('[data-reach="line"]');
    const stone = panel.querySelector('[data-reach="stone"]');
    const from = stone ? middle(stone) : { x: 0, y: 0 };
    const scale = (node: Element) => new DOMMatrix(getComputedStyle(node).transform);
    return {
      line: line ? scale(line).d : 1,
      stone: stone ? scale(stone).a : 1,
      next: [...panel.querySelectorAll('[data-reach="next"], [data-reach="mark"]')].map((node) => ({ strong: Number(getComputedStyle(node).opacity), far: Math.hypot(middle(node).x - from.x, middle(node).y - from.y) })),
      out: [...document.querySelectorAll<HTMLElement>('body > [data-leaving] > div')].flatMap((ring) => {
        if (ring.style.borderRadius !== '50%') return [];
        const strong = Number(getComputedStyle(ring).opacity);
        return strong ? [{ strong, far: ring.getBoundingClientRect().width / 2, thin: parseFloat(getComputedStyle(ring).borderTopWidth) * scale(ring).a }] : [];
      }),
    };
  });
/** Goes on until nothing moves any more, and says what is wrong with a frame. */
async function reached(page: Page): Promise<string | null> {
  let last = await reaching(page);
  if (last.stone !== 0) return 'the stone is full before the line has run';
  if (!last.next.length || last.next.some(({ strong }) => strong)) return 'what comes of it is seen before the stone is full';
  for (let frame = 1; frame < 120; frame += 1) {
    await step(page);
    if (await page.evaluate(() => !document.querySelector('[data-leaving]'))) return frame > 40 ? null : `it is over in frame ${frame}`;
    const now = await reaching(page);
    if (now.line < last.line - 0.001) return `frame ${frame}: the line runs back`;
    if (now.stone > 0 && now.line < 1) return `frame ${frame}: the stone fills before the line is there`;
    if (now.stone < 0.9 && now.next.some(({ strong }) => strong)) return `frame ${frame}: something is said before the stone is full`;
    if (now.next.some(({ strong }, i) => strong < last.next[i]!.strong - 0.001)) return `frame ${frame}: something is stronger, then weaker`;
    if (now.out.length > 1) return `frame ${frame}: ${now.out.length} lines go out`;
    const [out, was] = [now.out[0], last.out[0]];
    if (out && was && out.far < was.far) return `frame ${frame}: the line comes back`;
    if (out && (out.thin > 2.05 || out.thin < 0.95)) return `frame ${frame}: the line is ${out.thin.toFixed(2)} points thin`;
    if (out && now.next.some(({ strong, far }) => strong > 0 && far > out.far + 8)) return `frame ${frame}: something is seen before the line has come by`;
    last = now;
  }
  return 'it never comes to rest';
}
/** All of the panel stands there, as if nothing had moved. */
const stands = async (page: Page) => {
  const { line, stone, next, out } = await reaching(page);
  if (line !== 1 || stone !== 1 || out.length || next.some(({ strong }) => strong !== 1)) return 'part of it isn’t there';
  return page.evaluate(() => (document.querySelector('[data-leaving]') ? 'something of it is left' : null));
};
/** The client's answer is recorded in the panel. */
const accepts = async (page: Page, lang: Lang) => {
  await page.locator('[role="dialog"] input, [role="complementary"] input').first().fill('2027-03-10');
  await page.getByRole('radio', { name: pick(lang, 'Letter', 'خطاب'), exact: true }).click();
  await hold(page);
  await page.getByRole('button', { name: pick(lang, 'Save the answer', 'حفظ الإجابة'), exact: true }).click();
  // The server has answered, and the panel has read what stands now.
  await page.waitForSelector('[data-reach="next"]');
};

const dates = (page: Page, lang: Lang) => page.locator('[role="dialog"], [role="complementary"]').getByRole('button', { name: pick(lang, 'Dates', 'المواعيد') });

const met = { story: 'p2-task/meets', width: 1440 };
const milestone: Check[] = [
  {
    ...met,
    name: 'moment: a milestone is met, and what comes of it is seen as the line passes',
    run: async (page, lang) => {
      await accepts(page, lang);
      return (await reached(page)) ?? stands(page);
    },
  },
  {
    ...met,
    width: 390,
    height: 844,
    name: 'moment: a milestone is met on a phone',
    run: async (page, lang) => {
      await accepts(page, lang);
      return (await reached(page)) ?? stands(page);
    },
  },
  {
    ...met,
    name: 'moment: any press ends the milestone’s, and counts',
    run: async (page, lang) => {
      await accepts(page, lang);
      for (let i = 0; i < 20; i += 1) await step(page);
      const fold = dates(page, lang);
      const was = await fold.getAttribute('aria-expanded');
      await fold.click();
      if ((await fold.getAttribute('aria-expanded')) === was) return 'the press is lost';
      return stands(page);
    },
  },
  {
    ...met,
    still: true,
    name: 'moment: with less motion what comes of a milestone only fades in',
    run: async (page, lang) => {
      await accepts(page, lang);
      const now = await reaching(page);
      if (now.out.length || now.line !== 1 || now.stone !== 1) return 'something else moves';
      if (now.next.some(({ strong }) => strong)) return 'it doesn’t fade';
      await step(page, 75);
      if ((await reaching(page)).next.some(({ strong }) => Math.abs(strong - 0.5) > 0.02)) return 'it isn’t half as strong halfway';
      await step(page, 80);
      return stands(page);
    },
  },
  {
    story: 'p2-task/marks',
    width: 1440,
    name: 'moment: a milestone marked as met fills, once',
    run: async (page, lang) => {
      const marks = async (as: string) => {
        await page.getByRole('button', { name: pick(lang, 'More', 'المزيد'), exact: true }).last().click();
        await page.getByRole('menuitem', { name: as, exact: true }).or(page.getByRole('menuitemradio', { name: as, exact: true })).click();
      };
      await hold(page);
      await marks(pick(lang, 'Done', 'مكتملة'));
      await page.waitForSelector('[data-reach="next"]');
      const wrong = (await reached(page)) ?? (await stands(page));
      if (wrong) return wrong;
      // Something else of it changes: that is no milestone met.
      await dates(page, lang).click();
      return (await reaching(page)).out.length ? 'it is told twice' : null;
    },
  },
];

/** The tile of the late work, as it is drawn now: the question on its way to the faces it is asked of. */
interface Asking {
  /** Each drop, whole: its three pieces together. */
  drops: Place[];
  /** The ticks on the faces, and how strong each is. */
  ticks: (Place & { strong: number })[];
  /** What was done, in words, and how strong that is; none before there is anything to say. */
  said: number | null;
  /** The button, and how strong it is; none while the question is out. */
  button: (Place & { strong: number }) | null;
}
const asking = (page: Page): Promise<Asking> =>
  page.evaluate(() => {
    const placeOf = (node: Element) => {
      const { left: x, top: y, right: end, bottom: foot } = node.getBoundingClientRect();
      return { x, y, end, foot };
    };
    const strong = (node: Element) => Number(getComputedStyle(node).opacity);
    const all = [...document.querySelectorAll<HTMLElement>('#main [data-leaving] > div')].filter((node) => node.style.width === '52px' && strong(node) > 0).map(placeOf);
    const drops = Array.from({ length: all.length / 3 }, (_, i) => all.slice(i * 3, i * 3 + 3)).map((three) => ({ x: Math.min(...three.map(({ x }) => x)), y: Math.min(...three.map(({ y }) => y)), end: Math.max(...three.map(({ end }) => end)), foot: Math.max(...three.map(({ foot }) => foot)) }));
    const done = document.querySelector('#main [data-settles="part"]:first-child:has(~ [data-settles="each"])');
    const button = [...document.querySelectorAll('#main [data-settles="each"] [data-go]')][0];
    return {
      drops,
      ticks: [...document.querySelectorAll('#main [data-tick]')].map((node) => ({ ...placeOf(node), strong: strong(node) })),
      said: done ? strong(done) : null,
      button: button ? { ...placeOf(button), strong: strong(button) } : null,
    };
  });
const middle = ({ x, y, end, foot }: Place): Place => ({ x: (x + end) / 2, y: (y + foot) / 2, end: (x + end) / 2, foot: (y + foot) / 2 });

/** One press asks, and the server has said that they were asked. */
const asks = async (page: Page) => {
  await page.locator('#main [data-go]').first().click();
  await page.waitForSelector('#main [data-tick]');
};
/** Goes on until every drop has landed, and says what is wrong with a frame. */
async function sent(page: Page, before: Place, faces: number): Promise<string | null> {
  let last = await asking(page);
  if (last.drops.length !== faces || last.ticks.length !== faces) return `${last.drops.length} drops go to ${last.ticks.length} faces`;
  if (apart(together(last.drops), before) > 1.5) return 'they don’t start as the button';
  if (last.ticks.some(({ strong }) => strong) || last.said) return 'it is said to be asked before anything has moved';
  for (let frame = 1; frame < 120; frame += 1) {
    await step(page);
    const now = await asking(page);
    if (now.ticks.some(({ strong }, i) => strong < last.ticks[i]!.strong - 0.001) || (now.said ?? 0) < (last.said ?? 0) - 0.001) return `frame ${frame}: something is stronger, then weaker`;
    if (now.drops.length === last.drops.length) {
      const far = furthest(last.drops.map(middle), now.drops.map(middle));
      if (far > STEP.phone) return `frame ${frame}: a drop goes ${Math.round(far)} points`;
    }
    if (!now.drops.length) {
      if (frame < 20) return `it is over in frame ${frame}`;
      const lands = last.drops.at(-1)!;
      return now.ticks.some((tick) => apart(middle(tick), middle(lands)) < 2) ? null : 'the last of them doesn’t land on its face';
    }
    last = now;
  }
  return 'it never comes to rest';
}
/** Everybody was asked, and nothing is left of the way there. */
const asked = async (page: Page, faces: number) => {
  await settle(page);
  if (!(await nothingLeft(page))) return 'something of it is left';
  const { ticks, said, button } = await asking(page);
  return ticks.length === faces && ticks.every(({ strong }) => strong === 1) && said === 1 && !button ? null : 'what was done isn’t all there';
};
const theButton = async (page: Page) => (await asking(page)).button!;

const question = { story: 'p1-today/ask', width: 1440 };
const toBoth = async (page: Page) => {
  await hold(page);
  const button = await theButton(page);
  await asks(page);
  return (await sent(page, button, 2)) ?? asked(page, 2);
};
const questions: Check[] = [
  { ...question, name: 'moment: a question goes to both of them', run: toBoth },
  { ...question, width: 390, height: 844, name: 'moment: a question goes to both of them on a phone', run: toBoth },
  {
    ...question,
    story: 'p1-today/trouble',
    name: 'moment: a question to one of them goes to that face alone',
    run: async (page) => {
      await hold(page);
      const button = await theButton(page);
      await asks(page);
      return (await sent(page, button, 1)) ?? asked(page, 1);
    },
  },
  {
    ...question,
    name: 'moment: a question taken back on its way turns round',
    run: async (page, lang) => {
      await hold(page);
      const button = await theButton(page);
      await asks(page);
      for (let i = 0; i < 24; i += 1) await step(page);
      const before = await asking(page);
      await page.locator('#main').getByRole('button', { name: pick(lang, 'Undo', 'تراجع'), exact: true }).first().click();
      await page.waitForSelector('#main [data-go]');
      let last = await asking(page);
      if (last.drops.length !== before.drops.length || furthest(last.drops, before.drops) > 1.5) return 'the drops don’t turn round where they are';
      for (let frame = 1; frame < 120; frame += 1) {
        await step(page);
        const now = await asking(page);
        if (!now.drops.length) break;
        if (now.drops.length === last.drops.length && furthest(last.drops.map(middle), now.drops.map(middle)) > STEP.phone) return `frame ${frame}: a drop jumps`;
        last = now;
      }
      if (apart(together(last.drops), button) > 3) return 'they don’t become the button again';
      await settle(page);
      const { ticks, button: now } = await asking(page);
      return ticks.length || now?.strong !== 1 || !(await nothingLeft(page)) ? 'the question doesn’t stand there as it did' : null;
    },
  },
  {
    ...question,
    name: 'moment: a question on its way leaves the tile to be pressed',
    run: async (page, lang) => {
      await hold(page);
      await asks(page);
      for (let i = 0; i < 8; i += 1) await step(page);
      await page.locator('#main').getByRole('button', { name: pick(lang, 'See what waits', 'عرض ما ينتظر') }).first().click();
      return page.waitForSelector('[role="dialog"], [role="complementary"]', { timeout: 3000 }).then(() => null, () => 'the press is lost');
    },
  },
  {
    ...question,
    still: true,
    name: 'moment: with less motion a question’s ticks and words only fade in',
    run: async (page) => {
      await hold(page);
      await asks(page);
      const first = await asking(page);
      if (first.drops.length) return 'something moves';
      if (first.said !== 0 || first.ticks.some(({ strong }) => strong)) return 'it doesn’t fade';
      await step(page, 75);
      const half = await asking(page);
      if ([half.said!, ...half.ticks.map(({ strong }) => strong)].some((strong) => Math.abs(strong - 0.5) > 0.02)) return 'it isn’t half as strong halfway';
      await step(page, 80);
      return asked(page, 2);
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

export const moments: Check[] = [...between, ...milestone, ...questions, ...handedOver];
