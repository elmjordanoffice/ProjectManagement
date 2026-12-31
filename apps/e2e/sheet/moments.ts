/** The checks of what moves as the app is used, beside those of its boxes and folds (`smooth.ts`). */
import type { Page } from '@playwright/test';
import { finger } from './finger.ts';
import { hold, nothingLeft, pick, settle, step, STEP, washesOf, type Check, type Lang } from './held.ts';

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
    // The page that goes stands beside the one that comes. The dark place of a phone's tab bar is on its way meanwhile too, and isn't a page.
    const gone = all.find((node) => node !== flies && node.parentElement === document.querySelector('#main')!.parentElement);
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
/** Each late task on Today in its order there, and how many days of it are drawn. */
const lateTasks = (page: Page) => page.locator('#main [data-late-days]').evaluateAll((all) => all.map((one) => ({ id: (one as HTMLElement).dataset.lateDays!, days: one.querySelectorAll('rect').length })));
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
      const tasks = await lateTasks(page);
      await goTo(page, '/plan');
      const there = await crosses(page);
      if ('wrong' in there) return `there, ${there.wrong}`;
      if (furthest(there.first.ticks, days) > 1) return 'they don’t start where they stand on Today';
      const over = await leftOver(page, ENDS);
      if (over) return `there, ${over}`;
      if (there.last.ticks.length !== days.length) return `${days.length} days leave Today, and ${there.last.ticks.length} come`;
      let from = 0;
      for (const task of tasks) {
        const mine = there.last.ticks.slice(from, (from += task.days));
        const [end] = await late(page, `[data-line="${task.id}"] ${ENDS}`);
        if (!end) return `the bar of ${task.id} has no late end`;
        const off = furthest([together(mine)], [end]);
        if (off > 1.5) return `the ${task.days} days of ${task.id} lie ${off.toFixed(1)} points from where its bar ends`;
      }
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

/** The bar that is taken up, the two that hang on it one after the other, and one beside them that doesn't. */
const [HELD, NEXT, THEN, BESIDE] = ['Write the solution design document', 'Client review of the design', 'Solution design accepted', 'UX design and clickable prototype'];
interface Row {
  x: number;
  end: number;
  /** How strong its bar, its name and its words are, with all they stand in, and the colours that the two are written in. */
  marks: number;
  name: number;
  words: number;
  inks: string;
  /** How long its bar takes to another tone, in seconds. */
  takes: number;
  says: string;
  /** How far its bar is off the paper. */
  up: number;
}
interface Carried {
  rows: Record<string, Row>;
  /** The outline of the new days, and the shadow, on the paper. */
  left: number[];
  outline: number | null;
  ties: { to: string; step: number; x: number; end: number; strength: number }[];
  /** `holds`: its day is in it and as strong as it, so it isn't seen empty. */
  bubble: { x: number; end: number; y: number; foot: number; days: string; words: number; holds: boolean } | null;
}
const carried = (page: Page): Promise<Carried> =>
  page.evaluate((names) => {
    const strong = (node: Element | null | undefined) => (node ? Number(getComputedStyle(node).opacity) : 0);
    const whole = (node: Element | null): number => (node ? strong(node) * (node.parentElement ? whole(node.parentElement) : 1) : 1);
    const inks = (nodes: (Element | null)[]) => [...new Set(nodes.flatMap((node) => [...(node?.querySelectorAll('*') ?? [])].map((part) => getComputedStyle(part).color)))].join();
    const said = (node: Element | null | undefined) => (node?.textContent ?? '').replace(/[\u2060\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
    const lines = [...document.querySelectorAll<HTMLElement>('[data-line]')];
    const named = (line: HTMLElement | undefined) => said(line?.querySelector('[data-row]'));
    const called = (id: string) => named(lines.find((line) => line.dataset.line === id));
    const rows = names.map((name) => {
      const line = lines.find((one) => named(one) === name)!;
      const bar = line.querySelector('[data-hand="bar"]')!;
      const words = line.querySelector('[data-hand="words"]');
      // The bar itself: what it is drawn in is as wide as all of the row's marks.
      const { left: x, right: end } = bar.querySelector('path')!.getBoundingClientRect();
      const up = Number(getComputedStyle(bar.querySelector('svg')!).translate.split(' ')[1]?.replace('px', '') ?? 0);
      const title = line.querySelector('[data-row]');
      return [name, { x, end, marks: strong(bar), name: whole(title), words: words ? whole(words) : 0, inks: inks([title, words]), takes: parseFloat(getComputedStyle(bar).transitionDuration), says: said(words), up }] as const;
    });
    const ground = document.querySelector('[data-bubble="ground"]')?.getBoundingClientRect();
    const words = document.querySelector('[data-bubble="words"]');
    const day = words?.getBoundingClientRect();
    const within = (a: DOMRect, b: DOMRect) => a.left > b.left - 1 && a.right < b.right + 1 && a.top > b.top - 1 && a.bottom < b.bottom + 1;
    const layer = strong(document.querySelector('[data-ties]'));
    return {
      rows: Object.fromEntries(rows),
      left: [...document.querySelectorAll('[data-lift]')].map(strong),
      outline: document.querySelector('[data-lift="outline"]')?.getBoundingClientRect().left ?? null,
      ties: [...document.querySelectorAll<HTMLElement>('[data-tie]')].map((tie) => {
        const { left: x, right: end } = tie.getBoundingClientRect();
        return { to: called(tie.dataset.to!), step: Number(tie.dataset.step), x, end, strength: strong(tie) * layer };
      }),
      bubble: ground && words ? { x: ground.left, end: ground.right, y: ground.top, foot: ground.bottom, days: said(words.firstElementChild), words: strong(words), holds: strong(words) === 1 && within(day!, ground) && (day!.width > ground.width * 0.9 || day!.height > ground.height * 0.9) } : null,
    };
  }, [HELD, NEXT, THEN, BESIDE] as string[]);

/** The page has drawn what the hand did. */
const drawn = (page: Page) => page.waitForTimeout(80);
interface Grip {
  x: number;
  y: number;
  /** Later days are this way. */
  way: 1 | -1;
}
const lineOf = (page: Page, name: string | RegExp) => page.locator('[data-line]').filter({ has: page.locator('[data-row]', { hasText: name }) });
const gripOf = async (page: Page, lang: Lang, name: string | RegExp = HELD!): Promise<Grip> => {
  const { x, y, width, height } = (await lineOf(page, name).locator('[data-grip^="bar:"]').boundingBox())!;
  return { x: x + width / 2, y: y + height / 2, way: lang === 'ar' ? -1 : 1 };
};
const takes = async (page: Page, { x, y, way }: Grip) => {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 8 * way, y);
  await drawn(page);
};
const brings = async (page: Page, { x, y, way }: Grip, by: number) => {
  await page.mouse.move(x + by * way, y);
  await drawn(page);
};
/** Goes on until everything stands, and gives every frame of it. */
async function frames(page: Page, many: number): Promise<Carried[]> {
  const all = [await carried(page)];
  for (let i = 0; i < many; i += 1) {
    await step(page);
    all.push(await carried(page));
  }
  return all;
}
const row = (at: Carried, name: string | undefined) => at.rows[name!]!;
const jumps = (all: Carried[], name: string | undefined) => Math.max(0, ...all.slice(1).map((at, i) => Math.max(Math.abs(row(at, name).x - row(all[i]!, name).x), Math.abs(row(at, name).end - row(all[i]!, name).end))));
/** The first frame in which it has left where it stood. */
const sets = (all: Carried[], name: string | undefined) => all.findIndex((at) => Math.abs(row(at, name).x - row(all[0]!, name).x) > 0.25);
const nothingHeld = (page: Page) => page.evaluate(() => document.querySelector('[data-lift], [data-tie], [data-dims], [data-hangs], [data-bubble], [data-leaving]')?.outerHTML.slice(0, 120) ?? null);
/** Everything has come down, and is as strong as it was. */
const allDown = async (page: Page): Promise<string | null> => {
  await settle(page);
  await page.waitForTimeout(250);
  const over = await nothingHeld(page);
  if (over) return `this is left: ${over}`;
  const { rows } = await carried(page);
  const faint = Object.entries(rows).find(([, { marks, name, words, up }]) => marks !== 1 || name !== 1 || words !== 1 || up !== 0);
  return faint ? `${faint[0]} doesn’t stand as it did` : null;
};

/** The bar at the foot: where it stands, and what it says of the new days. */
const footOf = (page: Page) =>
  page.evaluate(() => {
    const node = document.querySelector('[data-testid="schedule-foot"]');
    const bar = [...(node?.querySelectorAll('*') ?? [])].map((x) => x.getBoundingClientRect()).find(({ height }) => height >= 60);
    if (!node || !bar) return null;
    return { y: Math.round(bar.top), end: Math.round(bar.bottom), says: (node.textContent ?? '').replace(/[\u2060\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim() };
  });

const plan = { story: 'moments/moving', width: 1440 };
/** The words beside a bar that are taller than their row, so that they lie on another row's. */
const crowded = (page: Page) =>
  page.evaluate(() => {
    const over = [...document.querySelectorAll<HTMLElement>('[data-line] [data-patch]')].find((node) => node.getBoundingClientRect().height > node.closest('[data-line]')!.getBoundingClientRect().height + 1);
    return over ? `“${over.textContent}” is taller than its row` : null;
  });
/** Pulled day after day, brought back and let go, the bar at the foot keeps its place, and answers what the hand does. */
const answers = (reading: 'plan' | 'today', width: number): Check => ({
  ...plan,
  width,
  name: `moment: what a bar in the hand does to the plan is said in one bar that keeps its place, ${reading === 'plan' ? 'by the plan' : 'from today'}, ${width} wide`,
  run: async (page, lang) => {
    const read = (days: string) => page.getByText(days, { exact: true }).click();
    if (reading === 'today') await read(pick(lang, 'From today', 'من اليوم'));
    await page.waitForTimeout(600);
    const grip = await gripOf(page, lang);
    // Taken up without a day to either side.
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x, grip.y + 6);
    await page.waitForTimeout(600);
    if (reading === 'plan' && (await footOf(page))) return 'it answers before the bar has come to another day';
    await brings(page, grip, 44);
    await page.waitForTimeout(600);
    const near = await footOf(page);
    await brings(page, grip, 132);
    const far = await footOf(page);
    const full = await crowded(page);
    if (full) return full;
    await brings(page, grip, 0);
    const back = await footOf(page);
    await brings(page, grip, 132);
    if (!near || !far || !back) return 'it isn’t there';
    if (near.says === far.says) return `a week on it says the same: “${near.says}”`;
    if (!back.says.startsWith(pick(lang, 'Nothing else moves', 'لا ينتقل شيء آخر'))) return `brought back it says “${back.says}”`;
    if ([far, back].some(({ y, end }) => y !== near.y || end !== near.end)) return `it stands from ${[near, far, back].map(({ y, end }) => `${y} to ${end}`).join(', then ')}`;
    await page.mouse.up();
    await page.getByText(pick(lang, 'Saved', 'حُفظ'), { exact: true }).first().waitFor();
    await page.waitForTimeout(600);
    const kept = (await footOf(page))!;
    const wide = await crowded(page);
    if (wide) return `let go, ${wide}`;
    if (kept.y !== near.y || kept.end !== near.end) return `let go it stands from ${kept.y} to ${kept.end}, and in the hand from ${near.y} to ${near.end}`;
    if (!kept.says.startsWith(far.says.slice(0, 40))) return `let go it says “${kept.says}”, and in the hand “${far.says}”`;
    const foot = page.getByTestId('schedule-foot');
    await foot.getByRole('button', { name: new RegExp(pick(lang, '^New days for', '^مواعيد جديدة')) }).click();
    const list = page.getByRole('dialog', { name: pick(lang, 'New days', 'مواعيد جديدة') });
    await list.waitFor();
    await page.keyboard.press('Escape');
    await list.waitFor({ state: 'detached' });
    await foot.getByRole('button', { name: pick(lang, 'Undo', 'تراجع'), exact: true }).click();
    await page.waitForTimeout(600);
    const after = await footOf(page);
    return after?.says.includes(kept.says.slice(0, 40)) ? 'it still answers once that was undone' : null;
  },
});
/** The plan's last work but one, on which its go-live waits, and the row that is named so and no more. */
const TESTING = 'User acceptance testing';
const ITS_ROW = new RegExp(`^[^a-z]*${TESTING}$`);
/** Work before it, which keeps its days and stands in sight beside it: only rows in sight travel. */
const STAYS = 'System testing';
interface Laid {
  /** What lies over words of its own row, or is read through the bubble as it goes. */
  over: string | null;
  /** The contract's day and today, and a bar that stays on its days. */
  contract: number;
  today: number;
  bar: number;
  /** How many movements aren't at their end yet, and how many of them are the bar's at the foot. */
  runs: number;
  foot: number;
}
/** The paper as it lies in this frame. Words that have no room beside a line stand on it, on a ground of their own, which is over the line. */
const laid = (page: Page): Promise<Laid> =>
  page.evaluate((stays) => {
    const whole = (node: Element | null): number => (node ? Number(getComputedStyle(node).opacity) * whole(node.parentElement) : 1);
    const said = (node: Element | null | undefined) => (node?.textContent ?? '').replace(/[\u2060\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
    // Only rows in sight travel: one that is under the head, or past the foot of the window, stands at its new days at once.
    const head = document.querySelector('[data-days-head]')!.getBoundingClientRect().bottom;
    const lines = [...document.querySelectorAll<HTMLElement>('[data-line]')].filter((line) => line.getBoundingClientRect().bottom > head && line.getBoundingClientRect().top < innerHeight);
    const uprights = (line: Element) => [...line.querySelectorAll('[data-lies]:not([data-marks])')];
    const over = lines.map((line) => {
      const words = line.querySelector('[data-hand="words"]');
      const patch = words?.querySelector('[data-patch]');
      if (!words || !patch || whole(patch) < 0.05) return null;
      const at = patch.getBoundingClientRect();
      const [from, to] = [at.left + 4, at.right - 4];
      const marks = [...line.querySelectorAll('[data-marks] path'), ...(getComputedStyle(words).zIndex === '1' ? [] : uprights(line))];
      const mark = marks.map((one) => one.getBoundingClientRect()).find(({ left, right, top, bottom }) => right > from + 0.5 && left < to - 0.5 && bottom > at.top && top < at.bottom);
      return mark ? `“${said(patch)}” from ${Math.round(from)} to ${Math.round(to)} has a mark from ${mark.left.toFixed(1)} to ${mark.right.toFixed(1)} on it` : null;
    });
    // The bar at the foot leaves too, and nothing is read through it that stands under the bubble.
    const goes = document.querySelector<HTMLElement>('[data-leaving]:has([data-bubble])');
    const small = Number(goes?.querySelector<HTMLElement>('[data-bubble="words"]')?.style.scale || 1);
    const through = goes && whole(goes) < 1 && small > 0.5 ? `the bubble is ${whole(goes)} strong at ${small} of its size, so what is under it is read through it` : null;
    const row = lines.find((line) => said(line.querySelector('[data-row]')).endsWith(stays))!;
    const [contract, today] = uprights(row).map((one) => (one.getBoundingClientRect().left + one.getBoundingClientRect().right) / 2);
    const runs = document.getAnimations().filter((one) => !(one instanceof CSSTransition) && one.playState !== 'finished' && one.effect?.getComputedTiming().iterations !== Infinity);
    const atFoot = runs.filter((one) => (one.effect as KeyframeEffect).target?.closest('[data-testid="schedule-foot"], [data-leaving]:not(:has([data-bubble]))'));
    return { over: over.find(Boolean) ?? through, contract: contract!, today: today!, bar: row.querySelector('[data-marks] path')!.getBoundingClientRect().left, runs: runs.length, foot: atFoot.length };
  }, STAYS);
/** The plan's last work is put so far on that the paper takes another scale once it is let go. Gives the paper as it stood before. */
const past = async (page: Page, lang: Lang): Promise<Laid> => {
  const line = lineOf(page, ITS_ROW);
  await line.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  const stood = await laid(page);
  const grip = await gripOf(page, lang, ITS_ROW);
  await takes(page, grip);
  await brings(page, grip, 110);
  await page.waitForTimeout(1200);
  await hold(page);
  return stood;
};
/** Frame by frame for a third of a second and a little. */
const until = async (page: Page): Promise<Laid[]> => {
  const all = [await laid(page)];
  for (let i = 0; i < 21; i += 1) {
    await step(page);
    all.push(await laid(page));
  }
  return all;
};
/** What is wrong on the way: words with something on them, a bar that isn't on its day of the paper, or something that still runs at the end. `foot`: the bar at the foot has to stand by then too. */
const asOne = (all: Laid[], foot = true): string | null => {
  const over = all.findIndex((at) => at.over);
  if (over >= 0) return `after ${over} frames ${all[over]!.over}`;
  const last = all.at(-1)!;
  const off = all.findIndex(({ bar, today, contract }) => Math.abs(bar - today - ((last.bar - last.today) * (contract - today)) / (last.contract - last.today)) > 1);
  if (off >= 0) return `after ${off} frames a bar isn’t on its day of the paper`;
  const runs = foot ? last.runs : last.runs - last.foot;
  return runs ? `${runs} movements still run after ${all.length - 1} frames` : null;
};
/** The same of what is undone. That it is undone is said at the foot by a message, which comes up as any other does and so takes longer than the paper; then that stands too, and everything is as it was. */
const undoneAsOne = async (page: Page, all: Laid[]): Promise<string | null> => {
  const wrong = asOne(all, false);
  if (wrong) return wrong;
  let runs = 1;
  for (let i = 0; i < 20 && runs; i += 1) {
    await settle(page);
    await page.waitForTimeout(100);
    ({ runs } = await laid(page));
  }
  return runs ? `${runs} movements never end` : allDown(page);
};
/** What stays goes whole, with its words, and nothing passes over words, from the hand's letting go until all of it stands. */
const lets = (width: number): Check => ({
  ...plan,
  width,
  height: 1100,
  name: `moment: let go past the paper’s end everything takes the new scale together, and nothing passes over the words of its row, ${width} wide`,
  run: async (page, lang) => {
    const stood = await past(page, lang);
    const before = await laid(page);
    await page.mouse.up();
    await drawn(page);
    const all = await until(page);
    const [first, last] = [all[0]!, all.at(-1)!];
    if (Math.abs(first.contract - before.contract) > 1 || Math.abs(first.bar - before.bar) > 1) return 'it leaps as it is let go';
    if (Math.abs(last.contract - before.contract) < 10) return 'the paper keeps its scale, so nothing is asked here';
    const wrong = asOne(all);
    if (wrong) return wrong;
    const press = (name: string) => page.getByTestId('schedule-foot').getByRole('button', { name, exact: true }).click();
    await press(pick(lang, 'Undo', 'تراجع'));
    await drawn(page);
    const back = await until(page);
    if (Math.abs(back.at(-1)!.contract - stood.contract) > 1) return 'undone, the paper doesn’t come back to its scale';
    const undone = await undoneAsOne(page, back);
    return undone && `undone, ${undone}`;
  },
});
/** Undone while the paper is on its way, it turns round where it is. */
const turnsBack: Check = {
  ...plan,
  height: 1100,
  name: 'moment: undone while the paper takes its new scale, everything turns round where it is',
  run: async (page, lang) => {
    const stood = await past(page, lang);
    await page.mouse.up();
    await drawn(page);
    for (let i = 0; i < 5; i += 1) await step(page);
    const there = await laid(page);
    await page.getByTestId('schedule-foot').getByRole('button', { name: pick(lang, 'Undo', 'تراجع'), exact: true }).click();
    await drawn(page);
    const all = await until(page);
    if (Math.abs(all[0]!.contract - there.contract) > 1 || Math.abs(all[0]!.bar - there.bar) > 1) return 'it leaps as it turns';
    if (Math.abs(there.contract - stood.contract) < 5) return 'the paper hadn’t set out';
    if (all.slice(1).some((at, i) => Math.abs(at.contract - all[i]!.contract) > STEP.desktop)) return 'it jumps on the way back';
    if (Math.abs(all.at(-1)!.contract - stood.contract) > 1) return 'the paper doesn’t come back to its scale';
    return undoneAsOne(page, all);
  },
};
/** With less motion the paper has its new scale at once, and every word stands. */
const atOnce: Check = {
  ...plan,
  height: 1100,
  still: true,
  name: 'moment: with less motion the paper has its new scale at once',
  run: async (page, lang) => {
    await past(page, lang);
    const before = await laid(page);
    await page.mouse.up();
    await drawn(page);
    const now = await laid(page);
    await step(page);
    const then = await laid(page);
    if (Math.abs(now.contract - before.contract) < 10) return 'the paper keeps its scale, so nothing is asked here';
    if (now.runs || now.contract !== then.contract || now.bar !== then.bar) return 'something moves';
    return now.over ?? allDown(page);
  },
};
/** On a phone: a row of the list by date, and whether it is off the paper. */
const phone = { story: 'moments/moving', width: 390, height: 844, touch: true };
const listed = (page: Page) =>
  page.evaluate(() => {
    const said = (node: Element | null | undefined) => (node?.textContent ?? '').replace(/[\u2060\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
    const whole = (node: Element | null): number => (node ? Number(getComputedStyle(node).opacity) * whole(node.parentElement) : 1);
    const rows = [...document.querySelectorAll<HTMLElement>('#main [data-row]')].map((node) => {
      const words = [...node.querySelectorAll('*')].filter((part) => [...part.childNodes].some((child) => child.nodeType === 3 && child.textContent!.trim()));
      const bar = node.querySelector('[data-marks]');
      return { id: node.dataset.row!, says: said(node), top: Math.round(node.getBoundingClientRect().top), up: !!node.closest('[data-lifted]'), hangs: !!node.closest('[data-hangs]'), words: Math.min(1, ...words.map(whole)), bar: bar && whole(bar) };
    });
    return { rows, bubble: said(document.querySelector('[data-bubble="words"]')) };
  });
/** A row in every frame of the next while: whether it is off the paper, and where it stands. */
const eachFrame = (page: Page, id: string, ms: number) =>
  page.evaluate(
    ([row, over]) =>
      new Promise<{ up: boolean; top: number }[]>((done) => {
        const [seen, from] = [[] as { up: boolean; top: number }[], performance.now()];
        const see = () => {
          const node = document.querySelector(`#main [data-row="${row}"]`);
          if (node) seen.push({ up: !!node.closest('[data-lifted]'), top: Math.round(node.getBoundingClientRect().top) });
          if (performance.now() - from < Number(over)) requestAnimationFrame(see);
          else done(seen);
        };
        see();
      }),
    [id, ms],
  );
/** Once what fades has faded, however long a busy machine takes over it. */
const faded = async (page: Page) => {
  await drawn(page);
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((one) => one instanceof CSSTransition).map((one) => one.finished)));
};
/** The row in the middle of the window, where a thumb has it. */
async function thumb(page: Page) {
  const row = page.locator('#main [data-row]').filter({ hasText: TESTING }).first();
  await row.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  const { x, y, width, height } = (await row.boundingBox())!;
  return { id: (await row.getAttribute('data-row'))!, at: { x: x + width / 2, y: y + height / 2 }, hand: await finger(page) };
}
const slides: Check[] = [
  {
    ...phone,
    name: 'moment: on a phone a row that is held lifts, takes its new day sideways, and stays under the thumb once it is let go',
    run: async (page, lang) => {
      const way = lang === 'ar' ? -1 : 1;
      const { id, at, hand } = await thumb(page);
      const mine = (now: Awaited<ReturnType<typeof listed>>) => now.rows.find((one) => one.id === id)!;
      const before = await listed(page);
      await hand.down(at);
      await page.waitForTimeout(700);
      const up = await listed(page);
      if (!mine(up).up || !up.bubble) return 'it isn’t lifted, or its day isn’t said';
      if (await footOf(page)) return 'the bar answers before it has come to another day';
      await hand.to({ x: at.x + 74 * way, y: at.y }, 8, () => page.waitForTimeout(16));
      await page.waitForTimeout(400);
      const slid = await listed(page);
      const says = (await footOf(page))?.says;
      if (slid.bubble === up.bubble || !says) return `its day is “${slid.bubble}”, and the bar says “${says}”`;
      if (mine(slid).says === mine(before).says) return 'the row doesn’t say its new day';
      if (slid.rows.some((one) => one.words !== 1)) return 'the words of a row are fainter than they were';
      if (slid.rows.map((one) => one.id).join() !== before.rows.map((one) => one.id).join()) return 'the list takes another order under the thumb';
      if (!slid.rows.some((one, i) => one.id !== id && one.says !== before.rows[i]!.says)) return 'no other row says a new day';
      await hand.to({ x: at.x + 74 * way, y: at.y - 120 }, 6, () => page.waitForTimeout(16));
      const still = await listed(page);
      if (mine(still).top !== mine(slid).top || still.bubble !== slid.bubble) return 'up and down moves it, or the page';
      const lands = eachFrame(page, id, 900);
      await hand.up();
      const [seen] = await Promise.all([lands, page.waitForTimeout(900)]);
      const put = await listed(page);
      const came = seen.findIndex((one) => !one.up);
      if (came >= 0 && seen.slice(came).some((one) => one.up)) return 'once it has come down it goes up again';
      const strays = seen.find((one) => Math.abs(one.top - mine(slid).top) > 4);
      if (strays) return `on its way down it stands ${strays.top - mine(slid).top} points from where the thumb left it`;
      if (Math.abs(mine(put).top - mine(slid).top) > 4) return `it stands ${mine(put).top - mine(slid).top} points from where the thumb left it`;
      const off = put.rows.find((one) => one.up);
      if (off || put.bubble) return `${off ? `“${off.says}” is still off the paper` : `the bubble still says “${put.bubble}”`}`;
      if (await page.getByRole('dialog').count()) return 'something is opened';
      await page.getByText(pick(lang, 'Saved', 'حُفظ'), { exact: true }).first().waitFor();
      await page.getByTestId('schedule-foot').getByRole('button', { name: pick(lang, 'Undo', 'تراجع'), exact: true }).click();
      await page.waitForTimeout(600);
      return mine(await listed(page)).says === mine(before).says ? null : 'undone, it doesn’t say the days it had';
    },
  },
  {
    ...phone,
    name: 'moment: on a phone a row that is held and let go without a slide asks for its new start, and one that is brought back asks nothing',
    run: async (page, lang) => {
      const way = lang === 'ar' ? -1 : 1;
      const { at, hand } = await thumb(page);
      await hand.down(at);
      await page.waitForTimeout(700);
      await hand.to({ x: at.x + 60 * way, y: at.y }, 6, () => page.waitForTimeout(16));
      await hand.to(at, 6, () => page.waitForTimeout(16));
      await hand.up();
      await page.waitForTimeout(500);
      if ((await page.getByRole('dialog').count()) || (await footOf(page))) return 'brought back it asks for something';
      await hand.down(at);
      await page.waitForTimeout(700);
      await hand.up();
      await page.getByRole('dialog', { name: pick(lang, 'Move the start', 'تغيير البداية') }).waitFor({ timeout: 3000 });
      return (await listed(page)).rows.some((one) => one.up) ? 'its row is still off the paper' : null;
    },
  },
  {
    ...phone,
    name: 'moment: on a phone the bars that don’t hang on a held row are quieter, and no word is',
    run: async (page, lang) => {
      await page.locator('#main').getByRole('button').filter({ hasText: /28|٢٨/ }).first().click();
      await page.getByRole('dialog').getByText(pick(lang, 'By phase', 'حسب المرحلة'), { exact: true }).click();
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'detached' });
      const { id, at, hand } = await thumb(page);
      const lanes = async () => (await listed(page)).rows.filter((one) => one.id !== id && one.bar !== null);
      const stood = await lanes();
      if (!stood.length || stood.some((one) => one.bar !== 1)) return 'the bars aren’t whole before anything is held';
      await hand.down(at);
      await page.locator('[data-lifted]').waitFor({ timeout: 5000 });
      await faded(page);
      const held = await lanes();
      const [with_, beside] = [held.filter((one) => one.hangs), held.filter((one) => !one.hangs)];
      if (!with_.length || with_.some((one) => one.bar !== 1)) return 'a bar that hangs on it is quieter too';
      if (!beside.length || beside.some((one) => one.bar! >= 0.5)) return 'a bar that doesn’t hang on it keeps its tone';
      if (held.some((one) => one.words !== 1)) return 'the words of a row are fainter than they were';
      await hand.up();
      await page.waitForTimeout(600);
      await faded(page);
      return (await lanes()).some((one) => one.bar !== 1) ? 'a bar is still quieter once it is let go' : null;
    },
  },
  ...[100, 200].map((text): Check => ({
    ...phone,
    text,
    name: `moment: on a phone the row in the hand keeps its place, clear of the bar and of its own day, while the rows over it say theirs, text at ${text}%`,
    run: async (page, lang) => {
      const way = lang === 'ar' ? -1 : 1;
      const { at, hand } = await thumb(page);
      const stands = () =>
        page.evaluate(() => {
          const [row, day] = ['[data-lifted]', '[data-bubble="words"]'].map((one) => document.querySelector(one)!.getBoundingClientRect());
          return { top: Math.round(row!.top), foot: Math.round(row!.bottom), day: Math.round(day!.top), dayFoot: Math.round(day!.bottom) };
        });
      await hand.down(at);
      await page.waitForTimeout(1200);
      const up = await stands();
      await hand.to({ x: at.x + 142 * way, y: at.y }, 10, () => page.waitForTimeout(16));
      await page.waitForTimeout(900);
      const now = await stands();
      const bar = await footOf(page);
      if (Math.abs(now.top - up.top) > 1) return `it goes from ${up.top} to ${now.top}`;
      if (!bar || now.foot > bar.y) return `it ends at ${now.foot}, and the bar begins at ${bar?.y}`;
      if (now.day < 0 || (now.dayFoot > now.top + 2 && now.day < now.foot - 2) || now.dayFoot > bar.y) return `its day stands from ${now.day} to ${now.dayFoot}, the row from ${now.top} to ${now.foot} and the bar from ${bar.y}`;
      await hand.up();
      return null;
    },
  })),
  {
    ...phone,
    name: 'moment: on a phone a finger that goes on before a row has lifted scrolls the page',
    run: async (page) => {
      const { at, hand } = await thumb(page);
      const before = await listed(page);
      await hand.down(at);
      await hand.to({ x: at.x, y: at.y - 160 }, 10, () => page.waitForTimeout(16));
      await page.waitForTimeout(600);
      const now = await listed(page);
      await hand.up();
      if (now.bubble || now.rows.some((one) => one.up)) return 'a row is lifted';
      return before.rows[0]!.top - now.rows[0]!.top > 60 ? null : 'the page stays where it is';
    },
  },
];
const moving: Check[] = [
  {
    ...plan,
    name: 'moment: a bar in the hand leaves the paper, with its day over it',
    run: async (page, lang) => {
      await hold(page);
      const grip = await gripOf(page, lang);
      const before = await carried(page);
      await takes(page, grip);
      const all = await frames(page, 60);
      const ups = all.map((at) => row(at, HELD).up);
      if (ups[0] !== 0 || Math.abs(ups.at(-1)! + 11) > 0.01) return `it goes from ${ups[0]} to ${ups.at(-1)}`;
      if (Math.max(...ups.slice(1).map((up, i) => Math.abs(up - ups[i]!))) > 4) return 'it leaps off the paper';
      if (Math.min(...ups) < -12.5) return 'it goes far past its height';
      if (all.some(({ bubble: its }) => its && !its.holds)) return 'the bubble comes before its day, so it is seen empty';
      const now = all.at(-1)!;
      if (now.left.length !== 2 || now.left.some((at) => at !== 1)) return 'its days and its shadow aren’t left on the paper';
      if (row(now, NEXT).marks !== 1 || row(now, NEXT).name !== 1) return 'what hangs on it is quieter too';
      if (now.ties.length < 3 || now.ties.some(({ strength }) => Math.abs(strength - 0.8) > 0.01)) return 'the links aren’t seen';
      const seen = [...new Set(all.flatMap(({ ties }) => ties.filter(({ strength }) => strength > 0).map(({ step: at }) => at)))];
      if (seen.some((at, i) => i > 0 && at < seen[i - 1]!)) return `the links are seen in the order ${seen.join(', ')}`;
      await page.waitForTimeout(900);
      const { rows, bubble } = await carried(page);
      // Only the bars that don't hang on it take a quieter tone. Every word beside them is as strong as before.
      const beside = rows[BESIDE!]!;
      if (beside.marks >= 0.5) return 'the bar that doesn’t hang on it keeps its tone';
      if (beside.takes > 0.15) return `it takes ${beside.takes} seconds to the quieter tone`;
      if (beside.name !== 1 || beside.words !== 1 || beside.inks !== before.rows[BESIDE!]!.inks || beside.says !== before.rows[BESIDE!]!.says) return 'the words of what doesn’t hang on it aren’t as strong as they were';
      if (!bubble || bubble.words !== 1) return 'its day isn’t said';
      if (Math.abs((bubble.x + bubble.end) / 2 - grip.x - 8 * grip.way) > 1) return 'its day doesn’t stand over the hand';
      if (bubble.foot > grip.y - 11 || bubble.foot < grip.y - 40) return `its day stands ${Math.round(grip.y - bubble.foot)} points over the bar`;
      const words = bubble.days;
      await page.mouse.up();
      await drawn(page);
      const { rows: put } = await carried(page);
      if (put[HELD!]!.says !== words || put[HELD!]!.words !== 1) return `put down it says “${put[HELD!]!.says}”, and in the hand “${words}”`;
      if (put[HELD!]!.says === before.rows[HELD!]!.says) return 'nothing was moved';
      return allDown(page);
    },
  },
  {
    ...plan,
    name: 'moment: a bar that is pulled to the paper’s end stays in sight, and the paper ends there',
    run: async (page, lang) => {
      const paper = () =>
        page.evaluate(() => {
          const surface = document.querySelector<HTMLElement>('[data-line]')!.closest<HTMLElement>('[role="region"]')!;
          const { left, right } = surface.getBoundingClientRect();
          return { left, right, wide: surface.scrollWidth };
        });
      await page.waitForTimeout(600);
      const grip = await gripOf(page, lang);
      const { left, right, wide } = await paper();
      await takes(page, grip);
      await brings(page, grip, grip.way > 0 ? right - 6 - grip.x : grip.x - left - 6);
      await page.waitForTimeout(1500);
      const now = await paper();
      if (now.wide > wide + 1) return `the paper was ${wide} wide and is ${now.wide}`;
      const { x, end } = row(await carried(page), HELD);
      if (Math.min(end, right) - Math.max(x, left) < 8) return `the bar stands from ${Math.round(x)} to ${Math.round(end)}, and the paper from ${Math.round(left)} to ${Math.round(right)}`;
      await page.keyboard.press('Escape');
      await page.mouse.up();
      await page.waitForTimeout(900);
      const over = await nothingHeld(page);
      return over && `this is left: ${over}`;
    },
  },
  {
    ...plan,
    name: 'moment: what hangs on the bar follows a step at a time along the links',
    run: async (page, lang) => {
      await hold(page);
      const grip = await gripOf(page, lang);
      await takes(page, grip);
      await settle(page);
      await brings(page, grip, 44);
      const all = await frames(page, 40);
      const [one, two] = [sets(all, NEXT), sets(all, THEN)];
      if (one < 1 || two <= one) return `the first sets out in frame ${one}, and what follows it in frame ${two}`;
      for (const name of [NEXT, THEN]) {
        const gone = (row(all.at(-1)!, name).x - row(all[0]!, name).x) * grip.way;
        if (gone < 20) return `${name} goes ${Math.round(gone)} points`;
        if (jumps(all, name) > STEP.desktop) return `${name} jumps ${Math.round(jumps(all, name))} points`;
        // Nothing is drawn empty while it moves: the words go along, and say from the start the day that their bar goes to.
        if (all.some((at) => row(at, name).words !== 1)) return `the words of ${name} are gone on the way`;
        if (all.slice(1).some((at) => row(at, name).says !== row(all.at(-1)!, name).says)) return `the words of ${name} change on the way`;
      }
      if (jumps(all, HELD) > 0.5) return 'the bar in the hand doesn’t keep to the hand';
      if (all.some((at) => row(at, BESIDE).x !== row(all[0]!, BESIDE).x)) return 'what doesn’t hang on it moves';
      const edge = (at: { x: number; end: number }, far: boolean) => (far === grip.way > 0 ? at.end : at.x);
      const hangs = all.map((at) => at.ties.filter(({ to }) => to === NEXT).map((tie) => edge(tie, true) - edge(row(at, NEXT), false))[0]!);
      if (Math.max(...hangs) - Math.min(...hangs) > 1) return 'a link lets go of the bar it comes down on';
      await page.mouse.up();
      return allDown(page);
    },
  },
  {
    ...plan,
    name: 'moment: a bar that is brought back halfway turns round where it is',
    run: async (page, lang) => {
      await hold(page);
      const undos = page.getByRole('button', { name: pick(lang, 'Undo', 'تراجع'), exact: true });
      const offered = await undos.count();
      const before = await carried(page);
      const grip = await gripOf(page, lang);
      await takes(page, grip);
      await settle(page);
      const stood = await carried(page);
      await brings(page, grip, 44);
      const there = await frames(page, 8);
      await brings(page, grip, 8);
      const back = await frames(page, 40);
      const [was, now] = [there.at(-1)!, back[0]!];
      for (const name of [NEXT, THEN]) if (Math.abs(row(was, name).x - row(now, name).x) > 0.5) return `${name} is somewhere else when it turns`;
      if (row(now, NEXT).x === row(stood, NEXT).x) return 'it hadn’t set out';
      if (jumps(back, NEXT) > STEP.desktop || jumps(back, THEN) > STEP.desktop) return 'it jumps on the way back';
      for (const name of [NEXT, THEN]) if (Math.abs(row(back.at(-1)!, name).x - row(stood, name).x) > 0.25) return `${name} doesn’t come back to where it stood`;
      await page.keyboard.press('Escape');
      await page.mouse.up();
      const down = await allDown(page);
      if (down) return down;
      return row(await carried(page), HELD).says === row(before, HELD).says && (await undos.count()) === offered ? null : 'something was changed';
    },
  },
  {
    ...plan,
    name: 'moment: another bar is taken up while the first still settles',
    run: async (page, lang) => {
      await hold(page);
      const first = await gripOf(page, lang);
      await takes(page, first);
      await brings(page, first, 44);
      await settle(page);
      await page.mouse.up();
      await drawn(page);
      await step(page);
      await step(page);
      const second = await gripOf(page, lang, BESIDE);
      await takes(page, second);
      const now = await carried(page);
      if (row(now, HELD).up === 0) return 'the first is down already';
      if (!now.bubble) return 'the second isn’t in the hand';
      await settle(page);
      const then = await carried(page);
      if (row(then, HELD).up !== 0 || Math.abs(row(then, BESIDE).up + 11) > 0.01) return `they are ${row(then, HELD).up} and ${row(then, BESIDE).up} off the paper`;
      await page.waitForTimeout(250);
      if ((await carried(page)).rows[HELD!]!.marks > 0.5) return 'the first bar isn’t quieter for the second';
      await page.mouse.up();
      return allDown(page);
    },
  },
  {
    ...plan,
    name: 'moment: while a link is drawn from a bar every bar keeps its tone, and its day comes again with the next',
    run: async (page, lang) => {
      await hold(page);
      const { x, y, width, height } = (await lineOf(page, HELD!).locator('[data-grip^="end:"]').boundingBox())!;
      const grip: Grip = { x: x + width / 2, y: y + height / 2, way: lang === 'ar' ? -1 : 1 };
      await takes(page, grip);
      await settle(page);
      await page.mouse.move(grip.x + 30 * grip.way, grip.y + 3 * 36);
      await drawn(page);
      await settle(page);
      await page.waitForTimeout(250);
      const link = await carried(page);
      if (link.bubble) return 'a day still stands over the hand';
      if (row(link, HELD).words !== 1) return 'the bar doesn’t say what it is';
      if ([NEXT, THEN, BESIDE].some((name) => row(link, name).marks !== 1 || row(link, name).name !== 1)) return 'a row that the link may land on is faint';
      if (link.ties.length) return 'the links it moves by are still seen';
      await brings(page, grip, 30);
      await settle(page);
      await page.waitForTimeout(250);
      const day = await carried(page);
      if (!day.bubble || row(day, HELD).words !== 0) return 'its day isn’t said once, over the hand';
      if (row(day, BESIDE).marks > 0.5 || !day.ties.length) return 'the bar that doesn’t hang on it isn’t quieter again';
      await page.keyboard.press('Escape');
      await page.mouse.up();
      return allDown(page);
    },
  },
  {
    ...plan,
    name: 'moment: moved with a key a bar stays on the paper, and says its own days',
    run: async (page, lang) => {
      await hold(page);
      const before = await carried(page);
      await lineOf(page, HELD!).locator('[data-row]').focus();
      await page.keyboard.press(pick(lang, 'BracketRight', 'BracketLeft'));
      await drawn(page);
      const now = await carried(page);
      if (now.left.length || now.bubble || now.ties.length) return 'it is lifted off the paper';
      if (row(now, HELD).words !== 1 || row(now, HELD).says === row(before, HELD).says) return 'it doesn’t say its new days at once';
      if (Math.abs(row(now, HELD).x - row(before, HELD).x) > 0.5) return 'it jumps';
      const says = (await footOf(page))?.says ?? '';
      if (!/\d/.test(says)) return `the bar at the foot says “${says}”`;
      // It is sent once the presses rest, and the bar says so once the server has it.
      await page.getByText(pick(lang, 'Saved', 'حُفظ'), { exact: true }).first().waitFor();
      return allDown(page);
    },
  },
  {
    story: 'p2-schedule/kinds',
    width: 1440,
    name: 'moment: a row keeps its wash with its bar in the hand, and loses it on the day that asks nothing of it',
    run: async (page, lang) => {
      const [name, beside] = ['Build appointment booking', 'Build test results and prescription renewals'] as const;
      const grip = await gripOf(page, lang, name);
      const is = async () => {
        const rows = await washesOf(page);
        return `${rows[name]?.wash} beside ${rows[beside]?.wash}`;
      };
      const [due, met] = ['amber beside blue', 'null beside blue'];
      await takes(page, grip);
      // Two days later it should still have started, and three weeks later it is to come.
      const near = await is();
      if (near !== due) return `just taken up it is ${near}`;
      await brings(page, grip, 50);
      const far = await is();
      if (far !== met) return `on a day to come it is ${far}`;
      await brings(page, grip, 8);
      const back = await is();
      if (back !== due) return `brought back it is ${back}`;
      await page.keyboard.press('Escape');
      await page.mouse.up();
      await drawn(page);
      const last = await is();
      return last === due ? null : `let go it is ${last}`;
    },
  },
  {
    ...plan,
    name: 'moment: from the plan’s days to those from today each bar goes from where it stands, and turns round where it is',
    run: async (page, lang) => {
      await hold(page);
      const read = (days: string) => page.getByText(days, { exact: true }).click();
      const [planned, fromToday] = [pick(lang, 'As planned', 'كما خُطط'), pick(lang, 'From today', 'من اليوم')];
      const before = await carried(page);
      await read(fromToday);
      await drawn(page);
      const all = await frames(page, 6);
      const way = lang === 'ar' ? -1 : 1;
      for (const name of [HELD, NEXT, THEN]) {
// What is left of a task may be shorter than the task was, so its line is drawn out at first, and with it the point it stands inside its days.
        if (Math.abs(row(all[0]!, name).x - row(before, name).x) > 2) return `${name} isn’t where it stood`;
        if (all.some((at) => row(at, name).words !== 1)) return `the words of ${name} are gone on the way`;
        if ((row(all.at(-1)!, name).x - row(before, name).x) * way < 5) return `${name} stays where it stood`;
      }
      await read(planned);
      await drawn(page);
      const back = await carried(page);
      for (const name of [HELD, NEXT, THEN]) if (Math.abs(row(back, name).x - row(all.at(-1)!, name).x) > 1) return `${name} doesn’t turn round where it is`;
      await settle(page);
      const then = await carried(page);
      for (const name of [HELD, NEXT, THEN]) if (Math.abs(row(then, name).x - row(before, name).x) > 0.5) return `${name} doesn’t come back to its days`;
      return allDown(page);
    },
  },
  {
    ...plan,
    still: true,
    name: 'moment: with less motion a bar in the hand and what hangs on it are there at once',
    run: async (page, lang) => {
      await hold(page);
      const grip = await gripOf(page, lang);
      const before = await carried(page);
      await takes(page, grip);
      await brings(page, grip, 44);
      const now = await carried(page);
      if (Math.abs(row(now, HELD).up + 11) > 0.01 || now.left.some((at) => at !== 1)) return 'it is still being lifted';
      if (Math.abs(row(now, NEXT).x - row(before, NEXT).x) < 20) return 'what hangs on it is still on its way';
      if (!now.bubble || now.bubble.words !== 1 || Math.abs((now.bubble.x + now.bubble.end) / 2 - grip.x - 44 * grip.way) > 1) return 'its day isn’t over the hand';
      await step(page);
      if (jumps([now, await carried(page)], NEXT) > 0) return 'something moves';
      await page.mouse.up();
      await drawn(page);
      return nothingHeld(page);
    },
  },
  lets(1440),
  lets(820),
  turnsBack,
  atOnce,
  answers('plan', 1440),
  answers('today', 1440),
  answers('plan', 1024),
  answers('plan', 820),
  ...slides,
];

/** Where the contract's mark stands in the project's line, and where the days past it begin and end. */
const paceOf = (page: Page) =>
  page.evaluate(() => {
    const box = (part: string) => [...document.querySelectorAll(`[data-part="${part}"] path`)].map((node) => node.getBoundingClientRect());
    const [stone] = box('stones');
    const far = box('far');
    return { mark: (stone!.left + stone!.right) / 2, from: Math.min(...far.map(({ left }) => left)), to: Math.max(...far.map(({ right }) => right)) };
  });
const line: Check = {
  story: 'moments/pace',
  width: 900,
  name: 'moment: the project’s line closes up on its new pace, and turns round where it is',
  run: async (page, lang) => {
    await hold(page);
    const press = () => page.getByRole('button').click();
    const before = await paceOf(page);
    await press();
    const first = await paceOf(page);
    if (Math.abs(first.mark - before.mark) > 0.5) return 'the contract’s mark isn’t where it stood';
    for (let i = 0; i < 6; i += 1) await step(page);
    const half = await paceOf(page);
    const way = lang === 'ar' ? 1 : -1;
    if ((half.mark - before.mark) * way < 3) return `the contract’s mark has gone ${(half.mark - before.mark).toFixed(1)} points`;
    if (Math.abs(lang === 'ar' ? half.from - before.from : half.to - before.to) > 1) return 'the line’s end leaves its place';
    // The late days begin a little clear of the mark, and stay so far from it on the way.
    const clear = (at: typeof half) => (lang === 'ar' ? at.mark - at.to : at.from - at.mark);
    if (Math.abs(clear(half) - clear(before)) > 1) return `the late days stand ${clear(half).toFixed(1)} points from the contract’s mark, and ${clear(before).toFixed(1)} at rest`;
    await press();
    const back = await paceOf(page);
    if (Math.abs(back.mark - half.mark) > 0.5) return 'it doesn’t turn round where it is';
    await settle(page);
    const then = await paceOf(page);
    return Math.abs(then.mark - before.mark) > 0.1 ? 'it doesn’t come back to where it stood' : null;
  },
};

/** The milestone's panel, as it is drawn now: how far each part of it has come. */
interface Reaching {
  /** How much of the way the line to its stone has run, and how large the stone is. */
  line: number;
  stone: number;
  /** The marks that are ink because of it, each with how strong it is and how far from the stone it stands. */
  marks: { strong: number; far: number }[];
  /** The faintest words of the panel, and how strong they are. */
  faintest: { words: string; strong: number };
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
    let faintest = { words: '', strong: 1 };
    const all = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
    while (all.nextNode()) {
      let strong = 1;
      for (let node = all.currentNode.parentElement; node && node !== panel; node = node.parentElement) strong *= Number(getComputedStyle(node).opacity);
      if (strong < faintest.strong) faintest = { words: all.currentNode.textContent!, strong };
    }
    return {
      faintest,
      line: line ? scale(line).d : 1,
      stone: stone ? scale(stone).a : 1,
      marks: [...panel.querySelectorAll('[data-reach="mark"]')].map((node) => ({ strong: Number(getComputedStyle(node).opacity), far: Math.hypot(middle(node).x - from.x, middle(node).y - from.y) })),
      out: [...document.querySelectorAll<HTMLElement>('body > [data-leaving] > div')].flatMap((ring) => {
        if (ring.style.borderRadius !== '50%') return [];
        const strong = Number(getComputedStyle(ring).opacity);
        return strong ? [{ strong, far: ring.getBoundingClientRect().width / 2, thin: parseFloat(getComputedStyle(ring).borderTopWidth) * scale(ring).a }] : [];
      }),
    };
  });
/** Goes on until nothing moves any more, and says what is wrong with a frame. `follow`: how many marks are ink because of it. */
async function reached(page: Page, follow: number): Promise<string | null> {
  let last = await reaching(page);
  if (last.stone !== 0) return 'the stone is full before the line has run';
  if (last.marks.length !== follow) return `${last.marks.length} marks follow it, not ${follow}`;
  if (last.faintest.strong < 1) return `“${last.faintest.words}” is ${last.faintest.strong.toFixed(2)} strong at first`;
  if (last.marks.some(({ strong }) => strong)) return 'a mark is ink before the stone is full';
  for (let frame = 1; frame < 120; frame += 1) {
    await step(page);
    if (await page.evaluate(() => !document.querySelector('[data-leaving]'))) return frame > 40 ? null : `it is over in frame ${frame}`;
    const now = await reaching(page);
    if (now.line < last.line - 0.001) return `frame ${frame}: the line runs back`;
    if (now.stone > 0 && now.line < 1) return `frame ${frame}: the stone fills before the line is there`;
    if (now.faintest.strong < 1) return `frame ${frame}: “${now.faintest.words}” is ${now.faintest.strong.toFixed(2)} strong`;
    if (now.stone < 0.9 && now.marks.some(({ strong }) => strong)) return `frame ${frame}: a mark is ink before the stone is full`;
    if (now.marks.some(({ strong }, i) => strong < last.marks[i]!.strong - 0.001)) return `frame ${frame}: something is stronger, then weaker`;
    if (now.out.length > 1) return `frame ${frame}: ${now.out.length} lines go out`;
    const [out, was] = [now.out[0], last.out[0]];
    if (out && was && out.far < was.far) return `frame ${frame}: the line comes back`;
    if (out && (out.thin > 2.05 || out.thin < 0.95)) return `frame ${frame}: the line is ${out.thin.toFixed(2)} points thin`;
    if (out && now.marks.some(({ strong, far }) => strong > 0 && far > out.far + 8)) return `frame ${frame}: something is seen before the line has come by`;
    last = now;
  }
  return 'it never comes to rest';
}
/** All of the panel stands there, as if nothing had moved. */
const stands = async (page: Page) => {
  const { line, stone, marks, out } = await reaching(page);
  if (line !== 1 || stone !== 1 || out.length || marks.some(({ strong }) => strong !== 1)) return 'part of it isn’t there';
  return page.evaluate(() => (document.querySelector('[data-leaving]') ? 'something of it is left' : null));
};
/** The client's answer is recorded in the panel. */
const accepts = async (page: Page, lang: Lang) => {
  await page.locator('[role="dialog"] input, [role="complementary"] input').first().fill('2027-03-10');
  await page.getByRole('radio', { name: pick(lang, 'Letter', 'خطاب'), exact: true }).click();
  await hold(page);
  await page.getByRole('button', { name: pick(lang, 'Save the answer', 'حفظ الإجابة'), exact: true }).click();
  // The server has answered, and the panel has read what stands now.
  await page.waitForSelector('[data-reach="stone"]', { state: 'attached' });
};

const dates = (page: Page, lang: Lang) => page.locator('[role="dialog"], [role="complementary"]').getByRole('button', { name: pick(lang, 'Dates', 'المواعيد') });

const met = { story: 'p2-task/meets', width: 1440 };
const milestone: Check[] = [
  {
    ...met,
    name: 'moment: a milestone is met: all of it is said at once, and its marks are ink as the line passes',
    run: async (page, lang) => {
      await accepts(page, lang);
      return (await reached(page, 2)) ?? stands(page);
    },
  },
  {
    ...met,
    width: 390,
    height: 844,
    name: 'moment: a milestone is met on a phone',
    run: async (page, lang) => {
      await accepts(page, lang);
      return (await reached(page, 2)) ?? stands(page);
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
    name: 'moment: with less motion the marks of a milestone only fade in',
    run: async (page, lang) => {
      await accepts(page, lang);
      const now = await reaching(page);
      if (now.out.length || now.line !== 1 || now.stone !== 1) return 'something else moves';
      if (now.faintest.strong < 1) return `“${now.faintest.words}” is ${now.faintest.strong.toFixed(2)} strong`;
      if (now.marks.length !== 2 || now.marks.some(({ strong }) => strong)) return 'they don’t fade';
      await step(page, 75);
      if ((await reaching(page)).marks.some(({ strong }) => Math.abs(strong - 0.5) > 0.02)) return 'they aren’t half as strong halfway';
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
      await page.waitForSelector('[data-reach="stone"]', { state: 'attached' });
      const wrong = (await reached(page, 0)) ?? (await stands(page));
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
  /** The button that asks, and how strong it is; none while the question is out, whatever else stands in its place. */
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
    // What was done stands with the way back.
    const done = [...document.querySelectorAll('#main [data-settles="part"]')].find((node) => /Undo|تراجع/.test(node.textContent ?? ''));
    const button = [...document.querySelectorAll('#main [data-settles="each"] [data-go]')].find((node) => /^(Ask|سؤال)/.test(node.textContent ?? ''));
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
      await page.locator('#main [data-go]', { hasText: /^(Ask|سؤال)/ }).waitFor();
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
      await page.locator('#main').getByRole('button', { name: lang === 'ar' ? /عرض ما ينتظر$/ : /See what waits$/ }).first().click();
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

/** Opens the account's menu and chooses in it, with the browser's movements held from then on. */
const chooses = async (page: Page, row: RegExp) => {
  await page.getByRole('button', { name: /Layla Haddad/ }).last().click();
  const choice = page.getByRole('menuitem', { name: row }).or(page.getByRole('menuitemradio', { name: row }));
  await choice.first().waitFor();
  await page.waitForTimeout(400);
  await hold(page);
  const place = (await choice.first().boundingBox())!;
  await choice.first().click();
  await page.waitForTimeout(200);
  return { x: place.x + place.width / 2, y: place.y + place.height / 2 };
};
const comesToRest = async (page: Page) => {
  for (let i = 0; i < 6; i += 1) await step(page);
  return (await nothingLeft(page)) ? null : 'it never comes to rest';
};
const NIGHT = /^(Dark|داكن)/;
const OTHER = { en: /العربية/, ar: /English/ } as const;

/** What lies over a page that turns, as it is drawn now. */
const turning = (page: Page) =>
  page.evaluate(() => {
    const layer = [...document.querySelectorAll<HTMLElement>('body > [data-leaving]')].at(-1);
    const { colorScheme: look } = document.documentElement.style;
    const { dir } = document.documentElement;
    if (!layer) return { look, dir, layer: null };
    const placed = (node: Element | null | undefined) => {
      if (!node) return null;
      const { left: x, top: y, right: end, bottom: foot } = node.getBoundingClientRect();
      return { x, y, end, foot };
    };
    const [old, over] = [...layer.children];
    const { width, height } = document.body.getBoundingClientRect();
    return {
      look,
      dir,
      layer: {
        strength: Number(getComputedStyle(layer).opacity),
        // Nobody can press it, or have it read out.
        reached: !layer.inert || layer.getAttribute('aria-hidden') !== 'true' || layer.querySelector('[data-testid], #main') !== null || layer.contains(document.elementFromPoint(width / 2, height / 2)),
        over: placed(over),
        // Both pages stand where the page itself does, whatever they are seen through.
        pages: [...layer.querySelectorAll<HTMLElement>('[lang]')].filter((node) => node.style.contain === 'strict').map((node) => placed(node)!),
        words: [...(over?.querySelectorAll('[role="navigation"]') ?? [])].map((nav) => Number(getComputedStyle([...nav.children].find((part) => !part.hasAttribute('aria-hidden'))!).opacity)),
        old: placed(old),
      },
    };
  });
const inPlace = (pages: Place[], width: number) => pages.every((page) => Math.abs(page.x) < 0.6 && Math.abs(page.y) < 0.6 && Math.abs(page.end - width) < 0.6);

const turned: Check[] = [
  {
    ...both,
    name: 'moment: night goes out in a ring from what was pressed, over a page that is dark already',
    run: async (page) => {
      const from = await chooses(page, NIGHT);
      let size = 0;
      for (let frame = 0; frame < 60; frame += 1) {
        const { look, layer } = await turning(page);
        if (look !== 'dark') return 'the page is not dark from the first frame';
        if (!layer) return `it is over in frame ${frame}`;
        const ring = layer.over!;
        const grown = ring.end - ring.x;
        if (layer.reached) return `frame ${frame}: what lies over the page can be reached`;
        if (Math.hypot((ring.x + ring.end) / 2 - from.x, (ring.y + ring.foot) / 2 - from.y) > 8) return `frame ${frame}: the ring isn’t round what was pressed`;
        if (frame === 0 ? grown > 40 : grown <= size) return `frame ${frame}: the ring is ${Math.round(grown)} points wide`;
        if (frame > 0 && (grown - size) / 2 > STEP.phone) return `frame ${frame}: the ring goes ${Math.round((grown - size) / 2)} points`;
        if (layer.pages.length !== 2 || !inPlace(layer.pages, 1440)) return `frame ${frame}: a page moves`;
        size = grown;
        await step(page);
      }
      return comesToRest(page);
    },
  },
  {
    ...both,
    name: 'moment: a press while night goes out ends it and still does what it was for',
    run: async (page) => {
      await chooses(page, NIGHT);
      for (let i = 0; i < 12; i += 1) await step(page);
      if (!(await turning(page)).layer) return 'it is over already';
      await page.getByRole('menuitem', { name: /^(Light|فاتح)/ }).or(page.getByRole('menuitemradio', { name: /^(Light|فاتح)/ })).first().click();
      await page.waitForTimeout(200);
      if ((await turning(page)).look !== 'light') return 'the press is lost';
      await settle(page);
      return (await nothingLeft(page)) ? null : 'something of it is left';
    },
  },
  ...([[true, 1440, 150], [false, 390, 180]] as const).map(([still, width, takes]): Check => ({
    ...both,
    ...{ still, width },
    name: `moment: day only fades into night ${still ? 'with less motion' : 'on a phone'}`,
    run: async (page) => {
      await chooses(page, NIGHT);
      const first = await turning(page);
      if (first.look !== 'dark' || first.layer?.strength !== 1) return 'it doesn’t start as the page was';
      await step(page, takes / 2);
      const half = (await turning(page)).layer;
      if (!half || Math.abs(half.strength - 0.5) > 0.02 || !inPlace(half.pages, width)) return `it is ${half?.strength} strong halfway`;
      await step(page, takes / 2 + 1);
      return (await nothingLeft(page)) ? null : 'it has not gone in its time';
    },
  })),
  {
    ...both,
    name: 'moment: the other language comes behind the sidebar as that crosses to its new side',
    run: async (page, lang) => {
      const side = () => page.evaluate(() => {
        const { left: x, top: y, right: end, bottom: foot } = document.querySelector('[role="navigation"]')!.getBoundingClientRect();
        return { x, y, end, foot };
      });
      const from = await side();
      await chooses(page, OTHER[lang]);
      const to = await side();
      const right = to.x > from.x;
      let last = from;
      for (let frame = 0; frame < 58; frame += 1) {
        const { dir, layer } = await turning(page);
        if (dir === pick(lang, 'ltr', 'rtl')) return 'the page is not in its new language from the first frame';
        if (!layer) return `it is over in frame ${frame}`;
        const now = layer.over!;
        const [spoken, before] = layer.words;
        if (layer.reached) return `frame ${frame}: what lies over the page can be reached`;
        if (frame === 0 && (apart(now, from) > 0.6 || before !== 1)) return 'the sidebar doesn’t set off as it was';
        if (Math.abs(now.x - last.x) > 32) return `frame ${frame}: the sidebar goes ${Math.round(Math.abs(now.x - last.x))} points`;
        if (right ? now.x < last.x - 0.5 : now.x > last.x + 0.5) return `frame ${frame}: the sidebar goes back`;
        if (Math.abs(now.end - now.x - (from.end - from.x)) > 0.6) return `frame ${frame}: the sidebar changes its size`;
        if (spoken! > 0 && before! > 0) return `frame ${frame}: both languages are read at once`;
        if (layer.pages.length !== 1 || !inPlace(layer.pages, 1440)) return `frame ${frame}: a page moves`;
        // Where the one page ends and the other begins lies behind the sidebar, but for its margin at the window's sides.
        const edge = right ? layer.old!.x : layer.old!.end;
        if (edge < now.x - 13 || edge > now.end + 13) return `frame ${frame}: the pages meet beside the sidebar`;
        last = now;
        await step(page);
      }
      return apart(last, to) > 4 ? 'the sidebar doesn’t arrive where it stands' : comesToRest(page);
    },
  },
];

export const moments: Check[] = [...between, ...moving, line, ...milestone, ...questions, ...handedOver, ...turned];
