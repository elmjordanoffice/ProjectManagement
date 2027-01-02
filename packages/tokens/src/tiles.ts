import type { Appearance } from './color';
import type { Frame } from './page';
import type { LayoutClass } from './shape';
import { rolesFor, type Roles } from './roles';
import { typeStyles, type StyleMetrics, type StyleName } from './styles';

/**
 * The settled look of a brief page: tiles on a pale ground (docs/design-system.md section 15). A tile's colour is a
 * meaning, and its word always stands beside it. In light the ground has soft light in its corners and one near-black
 * tile leads the page; in dark everything is a plain grey, and colour stays in small things that say something.
 */

/** What a tile, or a card in one, is about. `plain` says nothing; `lead` is the one tile that matters most on a page. */
export type TileTone =
  | 'plain'
  | 'lead'
  /** The client's: their questions, their answers. */
  | 'client'
  /** Time: a day that comes, and the wait until it. */
  | 'time'
  /** At risk, or waiting for a decision. */
  | 'risk'
  /** Chosen, accepted or paid. */
  | 'agreed'
  /** Late, or over its budget. */
  | 'late';

/** What a tile needs beside the roles every page has. */
export interface TileColours {
  /** The ground under all of a page's tiles. */
  under: string;
  /** A quiet button, the round arrow, a count's round. */
  soft: string;
  softHover: string;
  /** What is still to come: the rest of a bar, a stone whose day isn't here. */
  track: string;
  /** What is done, in stones and bars. */
  done: string;
  /** The quieter of two bars, and the part of one that nobody uses. */
  fade: string;
  clientInk: string;
  timeInk: string;
  agreedInk: string;
  /** Words on the crimson of a late date's pin. */
  onLate: string;
  /** A stack's cards, from the furthest back to the front one, and an answer on it. */
  stack: { far: string; near: string; front: string; answer: string; answerHover: string };
  /** The line round every tile once more contrast is asked for; null while the ground alone sets them apart. */
  line: string | null;
}

interface Palette extends Omit<TileColours, 'line'> {
  /** A whole tile of each tone, and a card of it inside a tile. */
  tile: Record<TileTone, string>;
  card: Record<TileTone, string>;
}

const palettes: Record<Appearance, Palette> = {
  light: {
    under: '#F1F1F4',
    soft: '#F3F3F6',
    softHover: '#E8E8ED',
    track: '#E8E8ED',
    done: '#1D1D1F',
    fade: '#8A8A94',
    clientInk: '#4A2FB0',
    timeInk: '#0B5CB8',
    agreedInk: '#0B6B43',
    onLate: '#FFFFFF',
    stack: { far: '#DCD3FB', near: '#CFC3F8', front: '#FFFFFF', answer: '#EFECFA', answerHover: '#E2DCF7' },
    tile: { plain: '#FFFFFF', lead: '#101014', client: '#E6DFFC', time: '#DCEBFD', risk: '#FFEBB3', agreed: '#CDF1DD', late: '#FFE1E7' },
    card: { plain: '#F3F3F6', lead: '#101014', client: '#E6DFFC', time: '#DCEBFD', risk: '#FFEBB3', agreed: '#CDF1DD', late: '#FFE1E7' },
  },
  dark: {
    under: '#0F0F11',
    soft: '#26262A',
    softHover: '#34343A',
    track: '#37373D',
    done: '#B9B9C0',
    fade: '#82828C',
    clientInk: '#B9ABEE',
    timeInk: '#8DBBEC',
    agreedInk: '#86CFA9',
    onLate: '#1D060B',
    stack: { far: '#1F1F23', near: '#26262B', front: '#2E2E34', answer: '#3C3C44', answerHover: '#45454E' },
    tile: { plain: '#19191C', lead: '#232327', client: '#19191C', time: '#19191C', risk: '#19191C', agreed: '#19191C', late: '#19191C' },
    card: { plain: '#232327', lead: '#232327', client: '#232327', time: '#232327', risk: '#232327', agreed: '#232327', late: '#232327' },
  },
};

/** On the lead tile, which is near-black in light too. */
const onLead: Record<Appearance, Partial<TileColours>> = {
  light: { soft: 'rgba(255,255,255,0.1)', softHover: 'rgba(255,255,255,0.18)', track: '#3A3A44', done: '#D9D9DE', fade: '#8E8E98', clientInk: '#C6B8FA', timeInk: '#9CC7FF', agreedInk: '#8FDDB4', onLate: '#1D060B' },
  dark: { soft: '#34343A', softHover: '#3C3C44', track: '#3C3C44' },
};

export function tileColours(appearance: Appearance, tone: TileTone = 'plain', moreContrast = false, on: 'tile' | 'ground' = 'tile'): TileColours {
  const { tile: _tile, card: _card, ...all } = palettes[appearance];
  const lead = tone === 'lead';
  const own = { ...all, ...(lead ? onLead[appearance] : null) };
  // On a ground of its own colour a quiet button is a lighter patch of white, not a grey one, and what is to come is a darker patch of that colour. A quieter bar goes a step darker with it.
  const tinted = appearance === 'light' && !lead && tone !== 'plain' ? { soft: '#FFFFFF', softHover: '#F3F3F6', track: 'rgba(29,29,31,0.14)', fade: '#74747E' } : null;
  // The page's own ground is a grey, so what is pressed on it is white.
  const bare = appearance === 'light' && on === 'ground' ? { soft: '#FFFFFF' } : null;
  if (!moreContrast) return { ...own, ...tinted, ...bare, line: null };
  const c = rolesFor(appearance, true);
  // What only shows through a glow is solid then, a quieter bar is as dark as the second line, and what is to come is seen.
  return { ...own, ...tinted, ...bare, ...(lead ? { soft: '#34343A', softHover: '#45454E', fade: '#D1D1D6', track: '#85858B' } : { fade: c.mute, done: c.ink, track: c.planned }), line: c.control };
}

/** The colour of a tile, or of a card inside one. */
export function toneGround(appearance: Appearance, tone: TileTone, within: 'tile' | 'card' = 'tile'): string {
  return palettes[appearance][within][tone];
}

const leadRoles: Partial<Roles> = {
  quiet: '#1B1B20',
  raised: '#232328',
  fill: '#2C2C32',
  ink: '#FFFFFF',
  mute: '#B4B4BF',
  planned: '#8E8E98',
  hair: '#34343A',
  control: '#9D9DA6',
  late: '#FF4D6D',
  lateInk: '#FF8095',
  risk: '#E8A100',
  riskEdge: '#E8A100',
  riskInk: '#F0B429',
  today: '#7FB6FF',
  focus: '#8FC0FF',
  accentInk: '#FF9A68',
  faceUs: '#33333B',
  onFaceUs: '#FFFFFF',
  hover: 'rgba(255,255,255,0.075)',
  here: 'rgba(255,255,255,0.14)',
  field: '#1B1B20',
};

/**
 * The page's roles as they are read on a tile, so that every part and drawing put in one is right without being told: the
 * page they stand on is the tile's own colour, and what stood out on white stands out on it as well.
 */
export function rolesOnTile(appearance: Appearance, tone: TileTone, moreContrast = false, within: 'tile' | 'card' = 'tile'): Roles {
  const page = rolesFor(appearance, moreContrast);
  const { stack } = palettes[appearance];
  const ground = toneGround(appearance, tone, within);
  if (appearance === 'light' && tone === 'lead') return { ...page, ...leadRoles, paper: ground, ...(moreContrast ? { mute: '#E4E4EA', hair: leadRoles.control! } : null) };
  // The quiet ground of a page is a tile's own colour in dark, so on a tile it is the next grey up.
  if (appearance === 'dark') return { ...page, paper: ground, quiet: ground === toneGround('dark', 'plain') ? toneGround('dark', 'plain', 'card') : stack.front, raised: stack.front, field: '#0F0F11' };
  if (tone === 'plain') return { ...page, paper: ground, quiet: '#F3F3F6', raised: '#FFFFFF', hair: moreContrast ? page.hair : '#E8E8ED' };
  // A tinted ground is a step darker than white, so lines and marks go one step with it.
  return { ...page, paper: ground, quiet: '#FFFFFF', raised: '#FFFFFF', hair: moreContrast ? page.hair : 'rgba(29,29,31,0.12)', planned: '#6E6E76', control: '#6E6E76', today: '#0058B0', focus: '#0058B0', accentInk: '#A33408', faceUs: '#FFFFFF' };
}

/* ---------------------------------------------------------------- light, in light mode only */

interface Light {
  /** Its middle. */
  x: number;
  y: number;
  /** How far it reaches. */
  rx: number;
  ry: number;
  colour: readonly [number, number, number];
  strength: number;
  /** Where it has gone out, as a part of its reach. */
  out: number;
}

/** In the lead tile: ember at its foot, plum and blue at its head. Places and reaches are parts of the tile's width and height. */
export const leadLights: readonly Light[] = [
  { x: 0, y: 1.1, rx: 0.64, ry: 0.8, colour: [255, 95, 26], strength: 0.46, out: 0.62 },
  { x: 1.04, y: -0.1, rx: 0.6, ry: 0.86, colour: [112, 76, 226], strength: 0.6, out: 0.66 },
  { x: 0.46, y: -0.2, rx: 0.46, ry: 0.66, colour: [40, 92, 220], strength: 0.45, out: 0.7 },
];

const percent = (part: number) => `${Math.round(part * 1000) / 10}%`;

/** A light's middle. One that stands before the first side is measured from the other, as Android takes nothing below zero. */
const middleOf = (x: number, y: number) =>
  x < 0 || y < 0 ? `${x < 0 ? 'right' : 'left'} ${percent(x < 0 ? 1 - x : x)} ${y < 0 ? 'bottom' : 'top'} ${percent(y < 0 ? 1 - y : y)}` : `${percent(x)} ${percent(y)}`;

/** That light as a `backgroundImage`, turned over for Arabic. None in dark, where the lead tile is a plain grey a step lighter than the rest. */
export function leadLight(appearance: Appearance, rtl: boolean): string | undefined {
  if (appearance === 'dark') return undefined;
  return leadLights
    .map(({ x, y, rx, ry, colour, strength, out }) => {
      const [r, g, b] = colour;
      return `radial-gradient(${percent(rx)} ${percent(ry)} at ${middleOf(rtl ? 1 - x : x, y)}, rgba(${r},${g},${b},${strength}) 0%, rgba(${r},${g},${b},0) ${percent(out)})`;
    })
    .join(', ');
}

/** In the corners of the window behind the tiles, in points from the corner each belongs to, the uppermost first. */
export const pageLights = [
  { from: 'end', at: 'head', x: 150, y: 10, rx: 310, ry: 230, colour: [229, 218, 255], strength: 0.75 },
  { from: 'start', at: 'foot', x: 60, y: 20, rx: 260, ry: 260, colour: [255, 211, 189], strength: 0.75 },
  { from: 'start', at: 'head', x: 160, y: 20, rx: 320, ry: 260, colour: [207, 224, 255], strength: 0.9 },
] as const;

/** How softly each goes out: past its own edge by this much on either side. */
const SOFT = 180;

/** Seven steps from whole to nothing, along the curve a blurred edge follows. */
const FALL = [1, 0.98, 0.84, 0.5, 0.16, 0.02, 0] as const;

/** `far` is a place so many points from the window's right or lower edge. */
const lightOf = (rtl: boolean, far: (side: 'width' | 'height', by: number) => string) =>
  pageLights
    .map(({ from, at, x, y, rx, ry, colour, strength }) => {
      const [r, g, b] = colour;
      const reach = [rx + SOFT, ry + SOFT] as const;
      const middle = [(from === 'start') === rtl ? far('width', x) : `${x}px`, at === 'head' ? `${y}px` : far('height', y)] as const;
      const stops = FALL.map((part, i) => `rgba(${r},${g},${b},${Math.round(part * strength * 1000) / 1000}) ${percent((rx - SOFT + (i * SOFT) / 3) / reach[0])}`);
      return `radial-gradient(${reach[0]}px ${reach[1]}px at ${middle[0]} ${middle[1]}, ${stops.join(', ')})`;
    })
    .join(', ');

/** That light as a `backgroundImage` the size of the window. */
export const pageLight = (appearance: Appearance, window: { width: number; height: number }, rtl: boolean): string | undefined =>
  appearance === 'dark' ? undefined : lightOf(rtl, (side, by) => `${window[side] - by}px`);

/** The same for a page that is written before its window is known: the browser finds its far edges itself. */
export const pageLightAnywhere = (rtl: boolean): string => lightOf(rtl, (_side, by) => `calc(100% - ${by}px)`);

/* ---------------------------------------------------------------- sizes */

export interface TileSpace {
  /** A tile's corner, and that of a card in it. */
  radius: number;
  card: number;
  /** Inside a tile, and inside the lead one. */
  pad: number;
  leadPad: number;
  /** Between tiles. */
  gap: number;
  /** From the bars and the window's edge to the tiles. */
  edge: number;
}

export const tileSpace: Record<'wide' | 'phone', TileSpace> = {
  wide: { radius: 28, card: 22, pad: 24, leadPad: 28, gap: 14, edge: 28 },
  phone: { radius: 26, card: 22, pad: 20, leadPad: 20, gap: 10, edge: 12 },
};

export const spaceOf = (layout: LayoutClass): TileSpace => tileSpace[layout === 'phone' ? 'phone' : 'wide'];

/** What a `Band` leaves between the parts of its column: a list and what is said of it, one drawing and the next. */
export const bandBetween: Record<LayoutClass, number> = { desktop: 40, tablet: 36, phone: 28 };

/** Where the tiles start and end, from the window's edges: past the bars by one step more than they stand apart. */
export const tilePlace: Record<Frame, { start: number; end: number }> = {
  desktop: { start: 276, end: 28 },
  railed: { start: 124, end: 28 },
  tablet: { start: 116, end: 20 },
  phone: { start: 12, end: 12 },
  paper: { start: 0, end: 0 },
};

/** A tile hardly stands off its ground; a stack's front card stands off the ones behind it. In dark a lighter grey does both. */
export const tileLift: Record<Appearance, { tile: string | undefined; front: string | undefined }> = {
  light: { tile: '0px 1px 2px 0px rgba(23,23,40,0.04)', front: '0px 16px 36px -22px rgba(60,30,140,0.4)' },
  dark: { tile: undefined, front: undefined },
};

/**
 * The place a person is in, in the sidebar, on the rail and in the tab bar: a dark pill with its words turned light. In dark
 * it is a grey a step above the bar it stands on. With more contrast asked for it is the ink itself in both.
 */
export function placeColours(appearance: Appearance, on: 'side' | 'tabs', moreContrast = false): { ground: string; words: string } {
  const c = rolesFor(appearance, moreContrast);
  if (appearance === 'light' || moreContrast) return { ground: c.ink, words: c.paper };
  return { ground: on === 'side' ? '#303036' : '#45454C', words: '#FFFFFF' };
}

/** The line round that pill in a phone app's tab bar in dark: its glass may turn as grey as the pill is. In light the pill is ink, and with more contrast asked for as well. */
export const placeEdge: Record<Appearance, string | undefined> = { light: undefined, dark: '#BBBBC1' };

/** The round at the end of the orange action, the one mark on it beside its words. */
export const actionArrow = { ground: 'rgba(27,13,5,0.92)', mark: '#FFFFFF' } as const;

/** The widest a page of tiles gets on most desktops. Past it the tiles would stand so far apart that their order is lost. */
export const TILES_MOST = 1120;

/** From this window on, a page of tiles gets what the window has more, up to its `GROWS`. */
const GROWS_FROM = 1680;
/** Wider than that, what a row says at its two ends no longer reads as one. */
const GROWS = 160;
const grown = (window: number): number => Math.min(GROWS, Math.max(0, window - GROWS_FROM));

/** The widest a page of tiles gets in a window: 1280 in a wide one. */
export const tilesMost = (window: number): number => TILES_MOST + grown(window);

/** What a window with room for it leaves before and after what fills it, besides the room of its bars. */
export const TILES_ASIDE = 8;

/**
 * How far into its room a page of tiles starts in a wide window: where a page starts that fills it, so that going from one to the
 * other moves nothing. Null in any other, where it stands in the middle.
 */
export function tilesFrom(window: number, room: number): number | null {
  if (window <= GROWS_FROM) return null;
  const middle = (room - (window - GROWS_FROM) - TILES_MOST) / 2;
  return middle + ((TILES_ASIDE - middle) * grown(window)) / GROWS;
}

/** How a page's tiles stand, by the width their content really gets: twelve columns, six, or the two of a phone. */
export type TileColumns = 12 | 6 | 2;

/** From these widths. The reader's text size counts as width taken away. */
const TWELVE = 900;
const SIX = 560;

export function tileColumns(width: number, scale = 1): TileColumns {
  const room = width / scale;
  return room >= TWELVE ? 12 : room >= SIX ? 6 : 2;
}

/**
 * How much of a page's width a tile takes. `lead` and `beside` share a row, as do two halves and three thirds; `small` is
 * the one that stands two to a row on a phone. Between a desktop and a phone the first two have a row each, and thirds
 * stand by twos with the last one across.
 */
export type TileSize = 'full' | 'lead' | 'beside' | 'half' | 'third' | 'small';

const SPANS: Record<TileSize, Record<TileColumns, number>> = {
  full: { 12: 12, 6: 6, 2: 2 },
  lead: { 12: 7, 6: 6, 2: 2 },
  beside: { 12: 5, 6: 6, 2: 2 },
  half: { 12: 6, 6: 3, 2: 2 },
  third: { 12: 4, 6: 3, 2: 2 },
  small: { 12: 3, 6: 3, 2: 1 },
};

/** The width a tile starts from. A row that isn't full is filled by the tiles in it, so there is never a hole in a page. */
export function tileWidth(size: TileSize, width: number, gap: number, scale = 1): number {
  const columns = tileColumns(width, scale);
  // Two to a row on a phone stop being two once their words are half as large again.
  const span = columns === 2 && scale > 1.3 ? 2 : SPANS[size][columns];
  const one = (width - gap * (columns - 1)) / columns;
  // A hair less than its share, so a row never wraps for a rounding.
  return Math.floor((one * span + gap * (span - 1)) * 10) / 10 - 0.1;
}

/* ---------------------------------------------------------------- letters */

type Metrics = readonly [size: number, line: number, tracking: number];

/**
 * The six styles as a page of tiles sets them, a step calmer than on a page that says one thing: what is large there is
 * the figure. `lead` is the page's own line and the sentence beside its figure, `title` a group's heading and a question
 * to answer, `name` the name of a tile. Text is 15, and nothing is under 13.
 */
const tileStyles: Record<StyleName, Record<'en' | 'ar', Record<'wide' | 'phone', Metrics>>> = {
  lead: { en: { wide: [28, 33, -0.024], phone: [24, 28, -0.024] }, ar: { wide: [28, 39, 0], phone: [23, 32, 0] } },
  title: { en: { wide: [21, 27, -0.016], phone: [20, 25, -0.016] }, ar: { wide: [21, 31, 0], phone: [20, 29, 0] } },
  name: { en: { wide: [17, 22, -0.012], phone: [17, 22, -0.012] }, ar: { wide: [17, 26, 0], phone: [17, 26, 0] } },
  body: { en: { wide: [15, 21, 0], phone: [15, 21, 0] }, ar: { wide: [15, 24, 0], phone: [15, 24, 0] } },
  note: { en: { wide: [14, 20, 0], phone: [14, 20, 0] }, ar: { wide: [14, 22, 0], phone: [14, 22, 0] } },
  small: { en: { wide: [13, 18, 0], phone: [13, 18, 0] }, ar: { wide: [13, 21, 0], phone: [13, 21, 0] } },
};

/** The most the two largest grow with the reader's text size. They start smaller here, so they grow further, and stay larger than a tile's name. */
const TILE_GROWS: Partial<Record<StyleName, number>> = { lead: 1.5, title: 1.75 };

export function tileStyleOf(name: StyleName, script: 'en' | 'ar', layout: LayoutClass): StyleMetrics {
  const [size, line, tracking] = tileStyles[name][script][layout === 'phone' ? 'phone' : 'wide'];
  return { size, line, tracking, weight: typeStyles[name].weight, grows: TILE_GROWS[name] ?? typeStyles[name].grows };
}

/* ---------------------------------------------------------------- figures */

/** The figures of a tile: the lead tile's own, a tile's one number, and a sum of money. `day` is a card's date, `round` the one at a page's head. */
export type FigureSize = 'lead' | 'tile' | 'sum' | 'day' | 'round';

/** Nothing lighter than 400 is drawn under this. */
export const LIGHT_FROM = 40;

/** The most a figure grows with the reader's text size. It is large already, and the words beside it grow all the way. */
export const FIGURE_GROWS = 1.3;

const FIGURES: Record<FigureSize, { wide: number; phone: number; short: number; tracking: number }> = {
  lead: { wide: 104, phone: 88, short: 72, tracking: -0.05 },
  tile: { wide: 60, phone: 60, short: 60, tracking: -0.05 },
  sum: { wide: 44, phone: 44, short: 44, tracking: -0.05 },
  day: { wide: 26, phone: 26, short: 26, tracking: -0.04 },
  round: { wide: 26, phone: 22, short: 22, tracking: -0.03 },
};

/** In a window this low the lead figure gives up some of its height, so that the page's first action stays above the tab bar. */
export const SHORT_WINDOW = 600;

export type FigureWeight = '300' | '400' | '500';

/** A figure's letters. It is light where it is large, and a weight more in dark, where thin white strokes are lost. */
export function figureOf(size: FigureSize, appearance: Appearance, layout: LayoutClass, windowHeight = Infinity): { size: number; tracking: number; weight: FigureWeight } {
  const { wide, phone, short, tracking } = FIGURES[size];
  const own = layout !== 'phone' ? wide : windowHeight <= SHORT_WINDOW ? short : phone;
  return { size: own, tracking, weight: size === 'round' ? '400' : own < LIGHT_FROM ? '500' : appearance === 'dark' ? '400' : '300' };
}
