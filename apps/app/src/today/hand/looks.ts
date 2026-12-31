/** What a tile of the morning is made of, as it is seen: every part of it that finds its own way (`passing.ts`). */
import { boxOf, high, wide, type Box } from './ways';

/** Where a part stands in the other look: its first corner, and how large it is there. */
export interface At {
  x: number;
  y: number;
  kx: number;
  ky: number;
  /** The same part in the other look, where it is one and not only a place. */
  twin?: Leaf;
  /** The same thing said at greater length, or in fewer words. */
  says?: 'more' | 'less';
}
export interface Leaf {
  node: HTMLElement;
  /** Words, a drawing without words, a whole with words in it, or a ground that other parts stand on. */
  kind: 'text' | 'art' | 'whole' | 'box';
  key: string;
  /** What can be seen of it, and the element that holds it. */
  box: Box;
  held: Box;
  font: number;
  /** The way to it through the tile, and to its place in a copy. */
  path: string;
  /** What it belongs to where a tile holds one thing after the other. */
  scope: string;
  act: 'go' | 'act' | null;
  heading: boolean;
  ink: string;
}
export type Kind = 'hand' | 'calm' | 'tile' | 'line' | 'plain';
export interface Item {
  id: string;
  kind: Kind;
  /** What the grid holds, and the ground that is seen. */
  outer: HTMLElement;
  ground: HTMLElement;
  box: Box;
  leaves: Leaf[];
}

export const GROUND = '[data-testid="tile"], [data-testid="tile-lead"]';
export const BUTTON = 'button, [role="button"], [role="radio"]';
const shownIn = (words: string) => words.replace(/[\u2066-\u2069\u200e\u200f\u2060\s]+/g, ' ').trim();
const painted = (s: CSSStyleDeclaration) =>
  !/^rgba\(.*, 0\)$|^transparent$/.test(s.backgroundColor) || s.backgroundImage !== 'none' || s.boxShadow !== 'none' || ['Top', 'Right', 'Bottom', 'Left'].some((side) => parseFloat(s[`border${side}Width` as 'borderTopWidth']) > 0 && s[`border${side}Style` as 'borderTopStyle'] !== 'none');

/** Every part of a tile that moves by itself, in the order they are read. */
export function leavesOf(ground: HTMLElement, line: boolean): Leaf[] {
  const all: Leaf[] = [];
  const walk = (node: HTMLElement, path: string, act: Leaf['act'], scope: string, heading: boolean) => {
    // A line in a tile goes by itself.
    if (node.dataset.flight !== undefined || (!line && node !== ground && node.dataset.kept !== undefined)) return;
    const held = boxOf(node);
    const s = getComputedStyle(node);
    if (s.display === 'none' || s.visibility === 'hidden' || (s.display !== 'contents' && (wide(held) < 2 || high(held) < 1))) return;
    // The whole of a line is its button, and what it says is what is read.
    const does = line ? null : act ?? (node.dataset.go !== undefined || node.querySelector(':scope > [data-go]') ? 'go' : node.matches(BUTTON) ? 'act' : null);
    const mine = node.dataset.scope ?? scope;
    const named = heading || node.matches('[role="heading"], h1, h2, h3');
    const words = shownIn(node.textContent ?? '');
    const add = (kind: Leaf['kind'], key: string, box: Box = held) => all.push({ node, kind, key: `${kind}:${key}`, box, held, font: parseFloat(s.fontSize) || 16, path, scope: mine, act: does, heading: named, ink: s.color });
    if (node.matches('svg, [role="img"]')) return void add(words ? 'whole' : 'art', words || (node.getAttribute('aria-label') ?? node.tagName));
    const children = [...node.children] as HTMLElement[];
    const has = [...node.childNodes].some((one) => one.nodeType === 3 && one.textContent!.trim());
    if (words && (has || (s.display !== 'contents' && children.length && children.every((one) => getComputedStyle(one).display.startsWith('inline'))))) {
      const range = document.createRange();
      range.selectNodeContents(node);
      return void add('text', words, boxOf(range));
    }
    if (!words) {
      if (painted(s) || node.querySelector('svg, [role="img"]') || [...node.querySelectorAll('*')].some((one) => painted(getComputedStyle(one)))) add('art', node.getAttribute('aria-label') ?? '');
      return;
    }
    if (s.overflow !== 'visible' && s.display !== 'contents' && node !== ground) return void add('whole', words);
    if (node !== ground && painted(s) && !node.querySelector(':scope > [data-as="line"]')) add('box', words);
    children.filter((one) => one.dataset.flight === undefined).forEach((one, i) => walk(one, `${path}/${i}`, does, mine, named));
  };
  walk(ground, '', null, '', false);
  return all;
}
