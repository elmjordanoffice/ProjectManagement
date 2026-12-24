import type { Appearance } from './color';
import { layoutClass, type LayoutClass } from './shape';

/** Where a page sits, sections 3, 6.1, 6.2 and 16 of the house style: columns, steps of space, corners, heights, movement and marks. */

/** The frames a page can stand in. `railed` is a desktop whose sidebar is folded to the rail. */
export type Frame = LayoutClass | 'railed';

export function frameOf(width: number, railed = false): Frame {
  const size = layoutClass(width);
  return size === 'desktop' && railed ? 'railed' : size;
}

/** Where the content starts and ends, from the window's edges. Twelve columns share what is left, up to `max`. */
export const columns: Record<Frame, { start: number; end: number; gutter: number; max: number }> = {
  desktop: { start: 312, end: 64, gutter: 24, max: 1560 },
  railed: { start: 136, end: 64, gutter: 24, max: 1560 },
  tablet: { start: 124, end: 40, gutter: 24, max: 1560 },
  phone: { start: 20, end: 20, gutter: 16, max: 1560 },
};

/** The same for a page with none of the bars round it: signing in, and starting a project. */
export const aloneColumns: Record<LayoutClass, (typeof columns)[Frame]> = {
  desktop: { start: 40, end: 40, gutter: 24, max: 1120 },
  tablet: { start: 32, end: 32, gutter: 24, max: 1120 },
  phone: { start: 20, end: 20, gutter: 16, max: 1120 },
};

/** The width a page's content gets in a window, between the columns it stands in. */
export function contentWidth(width: number, { start, end, max }: (typeof columns)[Frame] = columns[frameOf(width)]): number {
  return Math.min(width - start - end, max);
}

/** A page is arranged in two or three columns from this width of its own content, in one below. Divide the width by the text's scale first. */
export const WIDE = 900;

/** Above and below a band. */
export const bandPad: Record<LayoutClass, number> = { desktop: 56, tablet: 48, phone: 36 };

/** The steps of space. A gap or a padding is one of these. */
export const steps = [4, 8, 12, 16, 20, 24, 32, 40, 48, 56, 64, 80] as const;
export type Step = (typeof steps)[number];

/**
 * Corners: a field or a row of the bars and menus; a thing to choose and a frame of answers; a card, the
 * sidebar, a menu and Deputy's panel; a phone's sheet; a button. Nothing else has one.
 */
export const corners = { field: 12, choice: 16, card: 22, sheet: 28, full: 999 } as const;

/**
 * The two heights, as `boxShadow`. `lift` is a thing to pick up or choose; `float` is what floats where it isn't
 * glass: glass casts its own. Nothing else has a shadow.
 */
export const heights: Record<Appearance, { lift: string; float: string }> = {
  light: {
    lift: '0px 1px 2px 0px rgba(29,29,31,0.1), 0px 6px 18px 0px rgba(29,29,31,0.08)',
    float: '0px 1px 2px 0px rgba(29,29,31,0.06), 0px 18px 48px 0px rgba(29,29,31,0.14)',
  },
  dark: {
    lift: '0px 0px 0px 1px rgba(255,255,255,0.11)',
    float: '0px 0px 0px 1px rgba(255,255,255,0.08), 0px 20px 50px 0px rgba(0,0,0,0.62)',
  },
};

/** Movement, in milliseconds. Every one can be interrupted. */
export const movement = {
  press: 100,
  /** A colour, an edge, what a late task holds lighting up. */
  quick: 150,
  /** A menu or a panel growing from its button; a row or a settled stone leaving. */
  standard: 250,
  /** A card of the deck, where the finger's own speed doesn't set it. */
  deck: 350,
  /** The marks of a drawing travelling to a change. */
  bend: 480,
  /** What takes the place of any of them when less motion is asked for. */
  reducedFade: 150,
  pressScale: 0.97,
  /** The curve's four numbers, for `cubic-bezier()` and for `Easing.bezier`. */
  curve: [0.2, 0.8, 0.2, 1] as const,
} as const;

/** The four marks: a tick is a day, a stone is a state, a face is a person, a diamond is a milestone. Beside them, bars and lines. */
export const marks = {
  tick: { pitch: 6, width: 2, tall: 22, short: 14, off: 7, most: 45 },
  stone: { flat: [16, 10], risen: [13, 14], upright: [10, 16], gap: 5 },
  /** `tile` is for a row of a tile, `close` for those that stand over each other in one. */
  face: { large: 64, medium: 48, tile: 44, phone: 40, close: 36, small: 32 },
  bar: { height: 6, thick: 10 },
  line: { past: 5, pace: 4, plan: 2.25, contract: 1.5, hair: 1 },
} as const;

/**
 * The most a drawing holds before it turns to words: the chain's two late rows by name and twenty stones, eight
 * rows of tasks (seven on a phone, where the line that says the rest takes the eighth's place), and seven of the
 * contract's dates on the slip line.
 */
export const most = { late: 2, stones: 20, rows: 8, phoneRows: 7, flags: 7 } as const;

/** Where each drawing changes its form, by the width it is given itself: below the first its narrowest, from the last its widest. */
export const forms = {
  chain: [600, 960],
  slip: [600, 960],
  post: [600, 960],
  cascade: [480],
  wait: [480],
  moves: [440],
  countdown: [600],
  compare: [600, 1000],
} as const;

export type FormName = keyof typeof forms;

/** Which form a drawing takes in a width, 0 being the narrowest. The reader's text size counts as width taken away. */
export function formOf(name: FormName, width: number, scale = 1): number {
  return forms[name].filter((from) => width / scale >= from).length;
}
