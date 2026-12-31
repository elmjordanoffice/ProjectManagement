/**
 * Whether what moves on a page is drawn as whole boxes. In every frame a box has one ground, seen up to all four of its edges
 * whatever its size is, and all its words stand on it: no word is cut, none lies half on one ground and half on another. A button
 * and a field are whole or not there. What stands beside a box or under it stays as far from it as it was.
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
    const grounds = rounded.filter(({ node, l, t, r, b, solid }) => solid && parseFloat(getComputedStyle(node).borderTopLeftRadius) >= 16 && r - l > 140 && b - t > 64);
    const buttons = rounded.filter(({ l, t, r, b }) => r - l > 60 && b - t > 24 && b - t <= 64);
    type Ground = (typeof rounded)[number];
    type Sides = Pick<Ground, 'l' | 't' | 'r' | 'b'>;
    const one = (a: Sides | null, b: Sides | null) => a === b || (!!a && !!b && (['l', 't', 'r', 'b'] as const).every((side) => Math.abs(a[side] - b[side]) < 1.5));
    const sidesOf = (node: Element): Sides => (({ left: l, top: t, right: r, bottom: b }) => ({ l, t, r, b }))(node.getBoundingClientRect());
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
    /** Beside a box of another tile that lies on this one, whose shadow falls on it there. */
    const shaded = (x: number, y: number, { node }: Ground) =>
      [[24, 0], [-24, 0], [0, 24], [0, -24]].some(([dx, dy]) => {
        const there = document.elementsFromPoint(x + dx!, y + dy!);
        return there.slice(0, Math.max(0, there.indexOf(node))).some((over) => over.closest('[data-kept]') !== node.closest('[data-kept]') && grounds.some((ground) => ground.node === over && seen(over) > 0.3));
      });
    // Words that are only heard are kept in a point of the page. What only holds others has no box at all.
    const heard = (node: Element | null): boolean => !!node && node !== main && ((node.getBoundingClientRect().width <= 2 && getComputedStyle(node).display !== 'contents') || heard(node.parentElement));
    const faults: string[] = [];
    const named = ({ node, l, t, r, b }: Ground) => `the box at ${[l, t, r - l, b - t].map(Math.round).join(', ')}${node.dataset.flight === undefined ? '' : ', on its way,'}`;
    // Up to its four edges each box is there, or lies under another whole one.
    const edges = grounds.flatMap((ground) => {
      if (seen(ground.node) < 0.5) return [];
      const { l, t, r, b } = ground;
      // Not in its round corners, which reach further along a low one.
      const round = parseFloat(getComputedStyle(ground.node).borderTopLeftRadius);
      const along = (from: number, to: number, part: number) => Math.min(Math.max(from + (to - from) * part, Math.min(from + round, (from + to) / 2)), Math.max(to - round, (from + to) / 2));
      const at = [0.2, 0.5, 0.8].flatMap((part) => [[along(l, r, part), t + inside], [along(l, r, part), b - inside], [l + inside, along(t, b, part)], [r - inside, along(t, b, part)]] as const).filter(([x, y]) => inView(x, y));
      const points = at.flatMap(([x, y]) => {
        const there = document.elementsFromPoint(x, y);
        if (!there.includes(ground.node)) {
          faults.push(`${named(ground)} is cut at ${Math.round(x)}, ${Math.round(y)}`);
          return [];
        }
        const top = there.map((node) => grounds.find((other) => other.node === node)).find((other) => other && seen(other.node) > 0.5);
        // A drawing may go right to the edge of its tile.
        const drawing = there.slice(0, there.indexOf(ground.node)).some((node) => node.closest('svg, [role="img"]'));
        return one(top ?? null, ground) && !drawing && clear(x, y) && !shaded(x, y, ground) ? [[x, y] as [number, number]] : [];
      });
      return [{ name: named(ground), points }];
    });
    /** A whole box that goes by is over it, so that what isn't seen there is covered, and not cut. */
    const covered = (there: Element[], node: Element) => {
      const top = there.map((over) => grounds.find((ground) => ground.node === over)).find((ground) => ground && seen(ground.node) > 0.5);
      return !!top && !!top.node.closest('[data-flight]') && !top.node.contains(node);
    };
    /** It is drawn as a box: one that is only words is looked at as words, and one whose ground is on its way is where that is. */
    const isBox = (node: HTMLElement) => [node, ...node.querySelectorAll('*')].some((part) => (paints(part) || /^(TEXTAREA|INPUT)$/.test(part.tagName)) && seen(part) > 0.05 && one(sidesOf(part), sidesOf(node)));
    // A button, an answer and a field are there from their upper edge to their lower one, or not at all.
    for (const node of [...main.querySelectorAll<HTMLElement>('button, a[href], [role="button"], [role="radio"], textarea, input'), ...buttons.map((one) => one.node).filter((one) => one.dataset.flight !== undefined)]) {
      const { left, top, right, bottom } = node.getBoundingClientRect();
      const { display, visibility } = getComputedStyle(node);
      if (display === 'inline' || visibility === 'hidden' || right - left < 24 || bottom - top < 16 || heard(node) || !isBox(node)) continue;
      const x = (left + right) / 2;
      const cut = [top + inside, (top + bottom) / 2, bottom - inside].find((y) => {
        const there = inView(x, y) ? document.elementsFromPoint(x, y) : null;
        return there && !there.includes(node) && !covered(there, node);
      });
      if (cut !== undefined) faults.push(`“${(node.textContent!.trim() || node.getAttribute('aria-label') || node.tagName).slice(0, 40)}”, which is pressed or written in, is cut at ${Math.round(cut)}: it goes from ${Math.round(top)} to ${Math.round(bottom)}`);
    }
    // Every line of words stands on one ground from its beginning to its end, and no other is read through it.
    const lines: (Sides & { words: string; holder: Element })[] = [];
    /** Whether both are seen where the one lies on the other, and not only the one because a whole box lies between them. */
    const both = (one: Element, a: Sides, other: Element, b: Sides) => {
      const there = document.elementsFromPoint((Math.max(a.l, b.l) + Math.min(a.r, b.r)) / 2, (Math.max(a.t, b.t) + Math.min(a.b, b.b)) / 2);
      const [upper, lower] = [there.indexOf(one), there.indexOf(other)].sort((x, y) => x - y);
      return upper! >= 0 && !there.slice(upper! + 1, lower).some((over) => over !== one && over !== other && grounds.some((ground) => ground.node === over && seen(over) > 0.5));
    };
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      const holder = text.parentElement!;
      // The dot between two facts isn't seen where a line begins with it.
      if (!/[\p{L}\p{N}]/u.test(text.textContent!) || holder.closest('svg, [role="img"]') || getComputedStyle(holder).visibility === 'hidden' || heard(holder) || seen(holder) < 0.08) continue;
      // A button that turns into another look of itself has both in one place, and on its way its ground goes under its words by itself: they lie in the middle of it.
      const its = holder.getBoundingClientRect();
      const around: Sides[] = [];
      for (let node: HTMLElement | null = holder; node && node !== main && around.length < 6; node = node.parentElement) around.push(sidesOf(node));
      const range = document.createRange();
      range.selectNodeContents(text);
      for (const { left, right, top, bottom } of range.getClientRects()) {
        if (right - left < 4 || bottom - top < 6) continue;
        const words = `“${text.textContent!.trim().slice(0, 40)}”`;
        const stood: (Ground | null)[] = [];
        const other = buttons.find((button) => {
          const { node, l, t, r, b } = button;
          const whole = node.dataset.flight !== undefined && left >= l + 4 && right <= r - 4 && top >= t && bottom <= b;
          if (whole || around.some((mine) => one(mine, button)) || holder.contains(node) || seen(node) <= 0.3 || Math.min(r, right) - Math.max(l, left) <= 4 || Math.min(b, bottom) - Math.max(t, top) <= 6) return false;
          return both(node, button, holder, { l: left, t: top, r: right, b: bottom });
        });
        if (other) faults.push(`${words} lies on the button at ${[other.l, other.t].map(Math.round).join(', ')}`);
        let under = false;
        // The upper half of its letters, and the lower one.
        for (const [x, part] of [[left + 1, 0.3], [(left + right) / 2, 0.5], [right - 1, 0.7]] as const) {
          const y = top + (bottom - top) * part;
          // The space that ends a line may hang out of the box its words are in.
          if (!inView(x, y) || x < its.left || x > its.right) continue;
          const there = document.elementsFromPoint(x, y);
          const at = there.indexOf(holder);
          if (at < 0 && covered(there, holder)) {
            under = true;
            continue;
          }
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
        const line = { words, holder, l: left, t: top + (bottom - top) * 0.25, r: right, b: bottom - (bottom - top) * 0.25 };
        if (stood.length && seen(holder) > 0.3) {
          const through = lines.find((other) => other.words !== words && Math.min(other.r, line.r) - Math.max(other.l, line.l) > 6 && Math.min(other.b, line.b) - Math.max(other.t, line.t) > 3 && both(other.holder, other, holder, line));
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

/** Which two stand side by side with their feet in one line, or one under the other, and how far they are apart in that. */
function pairs(all: readonly Place[]): Map<string, number> {
  const apart = new Map<string, number>();
  for (const one of all)
    for (const other of all) {
      if (one === other) continue;
      const under = Math.min(one.r, other.r) - Math.max(one.l, other.l) > 24 && other.t - one.b > 0 && !all.some((third) => third.t > one.b && third.b < other.t && Math.min(third.r, one.r) > Math.max(third.l, one.l));
      const beside = one.r < other.l && Math.min(one.b, other.b) > Math.max(one.t, other.t) && Math.abs(one.b - other.b) < 1.5;
      if (under) apart.set(`“${other.id}” under “${one.id}”`, other.t - one.b);
      else if (beside) apart.set(`the foot of “${other.id}” beside “${one.id}”`, other.b - one.b);
    }
  return apart;
}

/** What comes away from its neighbour on the way. Two that are as far apart at the end as at the beginning are so in every frame. */
export function comesAway(frames: readonly (readonly Place[])[]): string | null {
  const [first, last] = [pairs(frames[0]!), pairs(frames.at(-1)!)];
  for (const [name, apart] of first) {
    if (Math.abs((last.get(name) ?? Infinity) - apart) > 1.5) continue;
    const [one, other] = [...name.matchAll(/“([^”]*)”/g)].map((id) => id[1]);
    const of = (frame: readonly Place[]) => [one, other].map((id) => frame.find((place) => place.id === id));
    // What is under the window's foot before and after isn't seen to come away from anything.
    if (![frames[0]!, frames.at(-1)!].some((frame) => of(frame)[0]!.seen)) continue;
    for (const [i, frame] of frames.entries()) {
      const [a, b] = of(frame);
      if (!a || !b) return `frame ${i - 1}: ${name} isn’t there`;
      const now = (name.startsWith('the foot') ? a.b : a.t) - b.b;
      if (Math.abs(now - apart) > 2.5) return `frame ${i - 1}: ${name} is ${Math.round(now - apart)} points off`;
    }
  }
  return null;
}
