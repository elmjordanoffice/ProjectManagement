/**
 * The tokens of the house style: every size, colour, space and movement the design uses, as data.
 * `packages/tokens` takes these values as they stand; `css()` below only turns them into variables for
 * these pages. Nothing in `kit.css` or in a drawing may hold a raw colour or type size of its own.
 */

/** The three layouts, by the width of the window (the app's `layoutClass`). */
export const layout = { phoneMax: 699, tabletMax: 1099 };
export const sizeClass = (width) => (width <= layout.phoneMax ? 'phone' : width <= layout.tabletMax ? 'tablet' : 'desktop');

/** How a page is arranged in the width its content gets: in two or three columns from `wide`, in one below. Divide by the text's scale first. */
export const wide = 900;
/** Where a drawing changes its form, by the width it is given itself divided by the text's scale: below the first its phone form, from the second its widest one. */
export const forms = { chain: [600, 960], slip: [600, 960], post: [600, 960], cascade: [480], wait: [480], moves: [440], countdown: [600], compare: [600, 1000] };
/** Where the content sits. Twelve columns share `width - start - end`, up to `max`. `railed` is a desktop whose sidebar is folded to the rail. */
export const columns = {
  desktop: { start: 312, end: 64, gutter: 24, max: 1560 },
  railed: { start: 136, end: 64, gutter: 24, max: 1560 },
  tablet: { start: 124, end: 40, gutter: 24, max: 1560 },
  phone: { start: 20, end: 20, gutter: 16, max: 1560 },
};

/** The width a page's content gets. */
export const contentWidth = (width, rail = false) => { const size = sizeClass(width); const c = columns[size === 'desktop' && rail ? 'railed' : size]; return Math.min(width - c.start - c.end, c.max); };

/** Spacing, on a grid of four. `page` is the space above and below a band. */
export const space = { x1: 4, x2: 8, x3: 12, x4: 16, x5: 20, x6: 24, x8: 32, x10: 40, x12: 48, x14: 56, x16: 64, x20: 80 };
export const bandPad = { desktop: 56, tablet: 48, phone: 36 };

/**
 * Type. [size, line height, tracking in em] for each layout, in Latin (Inter) and Arabic (IBM Plex Sans
 * Arabic, never tracked). Nothing a person reads is under 13. `grow` is the most a style grows when the reader asks for
 * larger text (`maxFontSizeMultiplier`): what is already large grows less, so a headline keeps its two lines. No `grow` means as far as asked.
 */
export const type = {
  lead: { weight: 600, grow: 1.3, en: { desktop: [60, 64, -0.042], tablet: [48, 52, -0.04], phone: [34, 38, -0.036] }, ar: { desktop: [68, 96, 0], tablet: [52, 74, 0], phone: [36, 52, 0] } },
  title: { weight: 600, grow: 1.6, en: { desktop: [28, 34, -0.022], tablet: [26, 32, -0.022], phone: [24, 30, -0.02] }, ar: { desktop: [28, 42, 0], tablet: [26, 40, 0], phone: [24, 36, 0] } },
  name: { weight: 600, en: { desktop: [20, 27, -0.013], tablet: [19, 26, -0.012], phone: [18, 24, -0.011] }, ar: { desktop: [20, 32, 0], tablet: [19, 31, 0], phone: [18, 29, 0] } },
  body: { weight: 400, en: { desktop: [16, 24, -0.005], tablet: [16, 24, -0.005], phone: [16, 23, -0.005] }, ar: { desktop: [16, 28, 0], tablet: [16, 28, 0], phone: [16, 27, 0] } },
  note: { weight: 400, en: { desktop: [14, 20, 0], tablet: [14, 20, 0], phone: [14, 20, 0] }, ar: { desktop: [14, 23, 0], tablet: [14, 23, 0], phone: [14, 23, 0] } },
  small: { weight: 500, en: { desktop: [13, 18, 0], tablet: [13, 18, 0], phone: [13, 18, 0] }, ar: { desktop: [13, 21, 0], tablet: [13, 21, 0], phone: [13, 21, 0] } },
};
export const families = { en: 'Inter', ar: 'IBM Plex Sans Arabic' };

/** Colour roles. A role is a job, not a hue: a drawing asks for `late`, never for red. */
export const color = {
  light: {
    paper: '#ffffff', quiet: '#f5f5f7', raised: '#ffffff', fill: '#e8e8ed', ink: '#1d1d1f', mute: '#636366', planned: '#86868b', hair: '#d9d9de', control: '#86868b',
    late: '#d92d3a', lateInk: '#b8232f', risk: '#e8a100', riskEdge: '#9a6700', riskInk: '#7d5300', today: '#0066cc', focus: '#0071e3',
    accent: '#ff5f1a', accentHover: '#f25415', onAccent: '#1d1d1f', accentInk: '#b33c0d',
    faceUs: '#e4e4e9', onFaceUs: '#1d1d1f', faceClient: '#6e4bd8', faceVendor: '#0f766e', onFace: '#ffffff',
    glass: 'rgba(248,248,250,0.84)', glassPlain: 'rgba(248,248,250,0.98)', glassEdge: 'rgba(29,29,31,0.09)', hover: 'rgba(29,29,31,0.055)', scrim: 'rgba(29,29,31,0.32)',
  },
  dark: {
    paper: '#0b0b0d', quiet: '#17171a', raised: '#232327', fill: '#2e2e32', ink: '#f5f5f7', mute: '#a1a1a6', planned: '#85858b', hair: '#36363b', control: '#8e8e93',
    late: '#ff5a55', lateInk: '#ff7a74', risk: '#e8a100', riskEdge: '#e8a100', riskInk: '#f0b429', today: '#409cff', focus: '#409cff',
    accent: '#ff7a3d', accentHover: '#ff8f5c', onAccent: '#1d1d1f', accentInk: '#ff7a3d',
    faceUs: '#3c3c41', onFaceUs: '#f5f5f7', faceClient: '#7a5cdc', faceVendor: '#0f7d74', onFace: '#ffffff',
    glass: 'rgba(29,29,32,0.86)', glassPlain: 'rgba(29,29,32,0.98)', glassEdge: 'rgba(255,255,255,0.11)', hover: 'rgba(255,255,255,0.075)', scrim: 'rgba(0,0,0,0.55)',
  },
};
/** Deputy's glow edge, from the brand: three stops, along the reading direction. */
export const glow = ['#ffb23f', '#ff5f1a', '#f2386b'];

/** Height. `lift` is a thing to pick up or choose; `float` is a bar, a menu or Deputy. Nothing else has a shadow. */
export const elevation = {
  light: { lift: [[0, 1, 2, 'rgba(29,29,31,0.10)'], [0, 6, 18, 'rgba(29,29,31,0.08)']], float: [[0, 1, 2, 'rgba(29,29,31,0.06)'], [0, 18, 48, 'rgba(29,29,31,0.14)']] },
  dark: { lift: [[0, 0, 0, 'rgba(255,255,255,0.11)', 1]], float: [[0, 0, 0, 'rgba(255,255,255,0.08)', 1], [0, 20, 50, 'rgba(0,0,0,0.62)']] },
};
export const blur = { bar: 28, saturate: 160 };
/** Corners: a field or a row of the bars, a thing to choose, a card or a floating bar, a phone's sheet, a button. Nothing else. */
export const radius = { field: 12, choice: 16, card: 22, sheet: 28, pill: 999 };

/** Movement: springs by duration and damping, as in `packages/tokens/src/motion.ts`. */
export const motion = { press: 100, quick: 150, standard: 250, deck: 350, bend: 480, pressScale: 0.97, reducedFade: 150, curve: 'cubic-bezier(0.2,0.8,0.2,1)' };

/** Marks: a tick is a day, a stone is a state, a face is a person, a diamond is a milestone. */
export const marks = {
  tick: { pitch: 6, width: 2, tall: 22, short: 14, off: 7, most: 45 },
  stone: { flat: [16, 10], risen: [13, 14], upright: [10, 16], gap: 5 },
  face: { large: 64, medium: 48, phone: 40, small: 32 },
  bar: { height: 6, thick: 10 },
  line: { past: 5, pace: 4, plan: 2.25, contract: 1.5, hair: 1 },
};

/**
 * The most a drawing holds before it turns to words. `late` and `stones` are the chain's: two late rows by name, twenty stones. `rows` is for a drawing with a row a
 * task (work that moves, the cascade): eight, those that move go-live first, then one line that says how many more and opens the list. On a phone the line takes the
 * eighth row's place, so a card stays inside its window. `flags` is how many contract dates the slip line names.
 */
export const most = { late: 2, stones: 20, rows: 8, phoneRows: 7, flags: 7 };

/** The words of the bars at the edges of the window stop growing here; on an iPhone a long press shows them large. */
export const barGrow = 1.3;
const px = (n) => `${n}px`;
const rem = (n, most) => (most ? `min(${n / 16}rem,${Number((n * most).toFixed(2))}px)` : `${n / 16}rem`);
const shadow = (list) => list.map(([x, y, b, c, s = 0]) => `${x}px ${y}px ${b}px ${s}px ${c}`).join(',');
const kebab = (s) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

/** One appearance's colours and heights as variables. */
export const roles = (look) => `${Object.entries(color[look]).map(([k, v]) => `--${kebab(k)}:${v}`).join(';')};--lift:${shadow(elevation[look].lift)};--float:${shadow(elevation[look].float)}`;
/** The variables a page of these uses: colours by appearance, type by language and layout. */
export function css() {
  let out = `:root{${roles('light')};--r-field:${px(radius.field)};--r-choice:${px(radius.choice)};--r-card:${px(radius.card)};--r-sheet:${px(radius.sheet)};--curve:${motion.curve}}\nhtml.dark{${roles('dark')}}\n@media print{html.dark{${roles('light')}}}\n`;
  for (const size of ['desktop', 'tablet', 'phone', 'railed']) {
    const c = columns[size];
    if (size === 'railed') { out += `html[data-size=desktop].railed{--start:${px(c.start)}}\n`; break; }
    out += `html[data-size=${size}]{--start:${px(c.start)};--end:${px(c.end)};--gut:${px(c.gutter)};--max:${px(c.max)};--band:${px(bandPad[size])}}\n`;
    for (const [name, t] of Object.entries(type)) for (const lang of ['en', 'ar']) {
      const [fs, lh, track] = t[lang][size];
      out += `:where(html[data-size=${size}][lang=${lang}]) .t-${name}{font-size:${rem(fs, t.grow)};line-height:${rem(lh, t.grow)};letter-spacing:${track}em;font-weight:${t.weight}}\n`;
    }
  }
  return out;
}
