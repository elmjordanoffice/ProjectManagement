/**
 * What is in a fold, as the parts a person reads or presses: a line, a field, a button, a row. Each of them is whole or not
 * there. It comes once there is room for all of it, and has gone before there isn't.
 */

export interface Part {
  node: HTMLElement;
  /** Where it begins and ends, from the head of what is held. */
  top: number;
  foot: number;
  /** How strong it is where it stays. */
  strong: number;
  /** The height of its lines, where it is a text of many: they come one by one. */
  line?: number;
  /** Its corners, where it is a ground that holds others: it is as high as there is room for. */
  round?: string;
}

const between = (n: number) => Math.min(1, Math.max(0, n));

/** One that is painted and higher than this is a ground, and what stands on it comes by itself. */
const HIGH = 130;
/** A text of more lines than this comes line by line. */
const LINES = 3;
/** A part has come after this much more room than it needs, in points. The last one has less, and comes in most of that. */
const [COMES, MOST] = [36, 0.75];

/** How strong a part is that ends at `foot`, when there is `room`, with `spare` more before anything else is met, on the way to `all` of it. `had` is the room that was there before. */
export function strength(room: number, foot: number, { all, spare, had }: { all: number; spare: number; had: number }): number {
  if (foot <= had + 0.5) return 1;
  const from = foot - spare;
  return between((room - from) / Math.min(COMES, (all - from) * MOST));
}

/** How much of a text is left out at its foot, in points: all the lines there is no room for yet. */
export const leftOut = (room: number, { top, foot, line }: { top: number; foot: number; line: number }): number => {
  const lines = Math.round((foot - top) / line);
  return foot - top - Math.min(lines, Math.max(0, Math.floor((room - top + 0.5) / line))) * line;
};

const PRESSED = 'button, a[href], [role="button"], [role="radio"], [role="checkbox"], [role="menuitem"], input, textarea, svg, img, canvas';
const clear = (colour: string) => /^(transparent|rgba\(.*, 0\))$/.test(colour);
/** Some of it stands beside the rest, and is read together with it. */
const isRow = (node: Element) => {
  const boxes = [...node.children].map((one) => one.getBoundingClientRect()).filter((box) => box.height > 0 && box.width > 0);
  return boxes.some((box, i) => i > 0 && box.top < boxes[i - 1]!.bottom - 1 && box.bottom > boxes[i - 1]!.top + 1);
};
const says = (node: Element) => [...node.childNodes].some((one) => one.nodeType === Node.TEXT_NODE && one.textContent!.trim());

/** The parts of a node that is there now, `from` this head. Those that are far out of the window aren't worth telling. */
export function partsOf(node: Element, from: number): Part[] {
  if (!(node instanceof HTMLElement || node instanceof SVGElement)) return [];
  const { top, bottom, height, width } = node.getBoundingClientRect();
  const s = getComputedStyle(node);
  const inner = () => [...node.children].flatMap((one) => partsOf(one, from));
  if (s.display === 'contents') return inner();
  if (s.display === 'none' || s.visibility === 'hidden' || !height || !width || top > window.innerHeight * 1.5 || bottom < -window.innerHeight / 2) return [];
  const part: Part = { node: node as HTMLElement, top: top - from, foot: bottom - from, strong: Number(s.opacity) };
  if (node.matches(PRESSED)) return [part];
  if (says(node)) {
    const line = parseFloat(s.lineHeight);
    return [height > line * (LINES + 0.5) ? { ...part, line } : part];
  }
  const painted = !clear(s.backgroundColor) || s.backgroundImage !== 'none' || s.boxShadow !== 'none' || (['Top', 'Right', 'Bottom', 'Left'] as const).some((side) => parseFloat(s[`border${side}Width`]) > 0 && !clear(s[`border${side}Color`]));
  if (height <= HIGH && node.childElementCount && (painted || isRow(node))) return [part];
  return painted ? [{ ...part, round: s.borderEndEndRadius }, ...inner()] : inner();
}
