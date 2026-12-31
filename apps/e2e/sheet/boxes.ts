/**
 * Whether what moves on a page is drawn as whole boxes. In every frame a box has one ground, seen up to all four of its edges
 * whatever its size is, and all its words stand on it: no word is cut, none lies half on one ground and half on another.
 */
import type { Page } from '@playwright/test';

/** How far from an edge its ground is looked at, and how much lighter one side of it may be than another: the dark tile's own colours differ by less. */
const [INSIDE, SPREAD] = [3, 80];

/** What is wrong with the boxes as they are drawn now, in words; nothing where all are whole. */
export async function boxes(page: Page): Promise<string | null> {
  const { faults, edges } = await page.evaluate((inside) => {
    // What is only seen on the way can't be pressed, so for a moment it can: a point then tells all that is drawn there.
    const inert = [...document.querySelectorAll<HTMLElement>('[inert]')];
    for (const one of inert) one.inert = false;
    const can = document.head.appendChild(document.createElement('style'));
    can.textContent = '* { pointer-events: auto !important; }';
    const main = document.querySelector<HTMLElement>('#main')!;
    const seen = (node: Element | null): number => (!node || node === main ? 1 : Number(getComputedStyle(node).opacity) * seen(node.parentElement));
    const rounded = [...main.querySelectorAll<HTMLElement>('*')].flatMap((node) => {
      const s = getComputedStyle(node);
      const { left, top, right, bottom } = node.getBoundingClientRect();
      // One that grows or folds is drawn as far as it is by now.
      const [above = 0, after = above, below = above, before = after] = (/^inset\(([-\d.px\s]+)/.exec(s.clipPath)?.[1] ?? '0').trim().split(/\s+/).map((side) => Math.max(0, parseFloat(side)));
      const [l, t, r, b] = [left + before, top + above, right - after, bottom - below];
      const filled = /^rgb/.test(s.backgroundColor) && s.backgroundColor !== 'rgba(0, 0, 0, 0)';
      return s.visibility !== 'hidden' && (filled || /gradient/.test(s.backgroundImage)) && parseFloat(s.borderTopLeftRadius) >= 12 && seen(node) > 0.05 ? [{ node, l, t, r, b, solid: !filled || /^rgb\(|, 1\)$/.test(s.backgroundColor) }] : [];
    });
    const grounds = rounded.filter(({ node, l, t, r, b, solid }) => solid && parseFloat(getComputedStyle(node).borderTopLeftRadius) >= 16 && r - l > 140 && b - t > 90);
    const buttons = rounded.filter(({ l, t, r, b }) => r - l > 60 && b - t > 24 && b - t <= 64);
    type Ground = (typeof rounded)[number];
    const one = (a: Ground | null, b: Ground | null) => a === b || (!!a && !!b && (['l', 't', 'r', 'b'] as const).every((side) => Math.abs(a[side] - b[side]) < 1.5));
    const area = main.getBoundingClientRect();
    // A message, the phone's bars and an open panel lie over the page, and what is under them isn't seen.
    const paints = (node: Element) => {
      const s = getComputedStyle(node);
      return s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || s.backdropFilter !== 'none';
    };
    const inView = (x: number, y: number) => {
      if (x <= Math.max(1, area.left) || y <= Math.max(1, area.top) || x >= Math.min(innerWidth, area.right) - 1 || y >= Math.min(innerHeight, area.bottom) - 1) return false;
      const there = document.elementsFromPoint(x, y);
      return !there.slice(0, Math.max(0, there.findIndex((node) => main.contains(node)))).some(paints);
    };
    /** Not beside one of them either, whose shadow lies there. */
    const clear = (x: number, y: number) => [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24]].every(([dx, dy]) => inView(Math.min(innerWidth - 2, Math.max(2, x + dx!)), Math.min(innerHeight - 2, Math.max(2, y + dy!))));
    // Words that are only heard are kept in a point of the page.
    const heard = (node: Element | null): boolean => !!node && node !== main && (node.getBoundingClientRect().width <= 2 || heard(node.parentElement));
    const faults: string[] = [];
    const named = ({ node, l, t, r, b }: Ground) => `the box at ${[l, t, r - l, b - t].map(Math.round).join(', ')}${node.dataset.flight === undefined ? '' : ', on its way,'}`;
    // Up to its four edges each box is there, or lies under another whole one.
    const edges = grounds.flatMap((ground) => {
      if (seen(ground.node) < 0.5) return [];
      const { l, t, r, b } = ground;
      const at = [0.2, 0.5, 0.8].flatMap((part) => [[l + (r - l) * part, t + inside], [l + (r - l) * part, b - inside], [l + inside, t + (b - t) * part], [r - inside, t + (b - t) * part]] as const).filter(([x, y]) => inView(x, y));
      const points = at.flatMap(([x, y]) => {
        const there = document.elementsFromPoint(x, y);
        if (!there.includes(ground.node)) {
          faults.push(`${named(ground)} is cut at ${Math.round(x)}, ${Math.round(y)}`);
          return [];
        }
        const top = there.map((node) => grounds.find((other) => other.node === node)).find((other) => other && seen(other.node) > 0.5);
        // A drawing may go right to the edge of its tile.
        const drawing = there.slice(0, there.indexOf(ground.node)).some((node) => node.closest('svg, [role="img"]'));
        return one(top ?? null, ground) && !drawing && clear(x, y) ? [[x, y] as [number, number]] : [];
      });
      return [{ name: named(ground), points }];
    });
    // Every line of words stands on one ground from its beginning to its end, and no other is read through it.
    const lines: { words: string; l: number; t: number; r: number; b: number }[] = [];
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      const holder = text.parentElement!;
      // The dot between two facts isn't seen where a line begins with it.
      if (!/[\p{L}\p{N}]/u.test(text.textContent!) || holder.closest('svg, [role="img"]') || getComputedStyle(holder).visibility === 'hidden' || heard(holder) || seen(holder) < 0.08) continue;
      // A button that turns into another look of itself has both in one place.
      const own = buttons.filter(({ node }) => node.contains(holder));
      const range = document.createRange();
      range.selectNodeContents(text);
      for (const { left, right, top, bottom } of range.getClientRects()) {
        if (right - left < 4 || bottom - top < 6) continue;
        const words = `“${text.textContent!.trim().slice(0, 40)}”`;
        const stood: (Ground | null)[] = [];
        const other = buttons.find((button) => {
          const { node, l, t, r, b } = button;
          return !own.some((mine) => one(mine, button)) && !holder.contains(node) && seen(node) > 0.3 && Math.min(r, right) - Math.max(l, left) > 4 && Math.min(b, bottom) - Math.max(t, top) > 6;
        });
        if (other) faults.push(`${words} lies on the button at ${[other.l, other.t].map(Math.round).join(', ')}`);
        let under = false;
        for (const x of [left + 1, (left + right) / 2, right - 1]) {
          const y = (top + bottom) / 2;
          if (!inView(x, y)) continue;
          const there = document.elementsFromPoint(x, y);
          const at = there.indexOf(holder);
          if (at < 0) {
            faults.push(`${words} is cut at ${Math.round(x)}, ${Math.round(y)}`);
            break;
          }
          const drawn = (from: Element[]) => from.map((node) => grounds.find((ground) => ground.node === node)).find((ground) => ground && seen(ground.node) > 0.5) ?? null;
          // Under a box that goes over it, it isn't read.
          if (drawn(there.slice(0, at))) {
            under = true;
            continue;
          }
          stood.push(drawn(there.slice(at)));
        }
        if (stood.some((ground) => !one(ground, stood[0]!))) faults.push(`${words} stands on two grounds`);
        // The letters themselves, without the room that a line has over and under them.
        const line = { words, l: left, t: top + (bottom - top) * 0.25, r: right, b: bottom - (bottom - top) * 0.25 };
        if (stood.length && seen(holder) > 0.3) {
          const through = lines.find((other) => other.words !== words && Math.min(other.r, line.r) - Math.max(other.l, line.l) > 6 && Math.min(other.b, line.b) - Math.max(other.t, line.t) > 3);
          if (through) faults.push(`${words} is read through ${through.words}`);
          lines.push(line);
        }
        // What stays may lie under a box that goes by. What leaves has gone before one reaches it.
        if (under && stood.length && holder.closest('[data-flight]')) faults.push(`${words}, which leaves, lies half under a box`);
      }
    }
    can.remove();
    for (const one of inert) one.inert = true;
    return { faults, edges };
  }, INSIDE);
  if (faults.length) return [...new Set(faults)].slice(0, 3).join('; ');
  const picture = `data:image/png;base64,${(await page.screenshot({ scale: 'css' })).toString('base64')}`;
  return page.evaluate(
    async ({ src, edges, spread }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const drawn = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      drawn.drawImage(image, 0, 0);
      const light = ([x, y]: [number, number]) => {
        const [red, green, blue] = drawn.getImageData(Math.round(x), Math.round(y), 1, 1).data;
        return 0.3 * red! + 0.59 * green! + 0.11 * blue!;
      };
      for (const { name, points } of edges) {
        const all = points.map(light);
        if (all.length && Math.max(...all) - Math.min(...all) > spread) return `${name} has two grounds: one of its edges is ${Math.round(Math.min(...all))} light, another ${Math.round(Math.max(...all))}`;
      }
      return null;
    },
    { src: picture, edges, spread: SPREAD },
  );
}

/** Where a tile of the page is seen, or a heading between two of them. */
export interface Place {
  id: string;
  l: number;
  t: number;
  r: number;
  b: number;
  /** Some of it is in the window. */
  seen: boolean;
}

/** All that has a place of its own on a page with one thing in hand, as far as it is drawn by now. */
export const places = (page: Page): Promise<Place[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#main [data-kept]:not([data-as="line"])')].flatMap((kept) => {
      const all = kept.closest('[data-flight]') ? [] : [...kept.querySelectorAll<HTMLElement>('*')];
      // Its ground, where it has one: that is what grows. A heading has none.
      const node = all.find((one) => parseFloat(getComputedStyle(one).borderTopLeftRadius) >= 16 && one.getBoundingClientRect().height > 90) ?? all[0];
      if (!node) return [];
      const { left, top, right, bottom } = node.getBoundingClientRect();
      const [above = 0, , below = above] = (/^inset\(([-\d.px\s]+)/.exec(getComputedStyle(node).clipPath)?.[1] ?? '0').trim().split(/\s+/).map((side) => Math.max(0, parseFloat(side)));
      return right - left > 1 ? [{ id: kept.dataset.kept!, l: left, t: top + above, r: right, b: bottom - below, seen: top < innerHeight && bottom > 0 }] : [];
    }),
  );
