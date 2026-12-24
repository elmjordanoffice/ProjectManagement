/**
 * Colour roles from the Almodeer brand (brand/tokens.css, v4), with the contrast-compliant
 * shades proposed in docs/design-system.md section 3.3 for the specific uses where a brand
 * value fails. The brand values themselves are unchanged.
 */
export const brand = {
  white: '#FFFFFF',
  cloud: '#F5F5F7',
  hairline: '#D2D2D7',
  silver: '#86868B',
  graphite: '#6E6E73',
  ink: '#1D1D1F',
  night: '#1C1C1E',
  black: '#000000',
  orange: '#FF5F1A',
  orangeDeep: '#C2410C',
  orangeBright: '#FF7A3D',
  glow: ['#FFB23F', '#FF5F1A', '#F2386B'] as const,
  green: '#1E9E4A',
  blue: '#0071E3',
  amber: '#E8A100',
  red: '#D92D3A',
} as const;

/**
 * Late, over its budget, gone wrong: one crimson, in every appearance, drawing and export. The brand's own red stands so
 * near its orange that a late date read as the action beside it; this one is a clear step away. `words` is the same in
 * words, and in dark both are softer, because a strong red on near-black glares.
 */
export const crimson = {
  light: { mark: '#DB1F45', words: '#B5143A' },
  dark: { mark: '#E25C74', words: '#F28C9D' },
} as const;

export interface ColorRoles {
  bg: string;
  surface: string;
  raised: string;
  /** The chosen segment of a segmented control, raised off its track. */
  selectedFill: string;
  fill: string;
  ink: string;
  inkMuted: string;
  /** Muted text placed on `fill` (selected rows). */
  inkMutedOnFill: string;
  line: string;
  /** Boundary of a control (inputs, segmented track). Meets 3:1 against its background. */
  controlLine: string;
  button: string;
  onButton: string;
  /** Secondary text on the ink fill (the spotlight card). */
  onButtonMuted: string;
  /** Blue fills: focus ring, selection, progress. Not the accent, which is the orange `accent`. */
  selectionFill: string;
  /**
   * The one accent, Almodeer orange (decision D13): the fill of the one main action and the marker
   * of where you are (the current page and tab). Its label is always `onAccent`.
   */
  accent: string;
  /** The accent while hovered or pressed. */
  accentHover: string;
  /** Labels and icons on the accent: ink in both appearances, as white fails on orange. */
  onAccent: string;
  /**
   * The accent as a tint on the phone's bars, as iOS tints them: the current tab's icon and label,
   * the navigation bar's buttons and its back button. Darker in light appearance, because orange
   * text must pass 4.5:1 over the bars' glass with any card scrolling beneath it.
   */
  accentInk: string;
  /** Blue text: links. */
  link: string;
  deputy: string;
  deputyInk: string;
  green: string;
  greenInk: string;
  amber: string;
  amberEdge: string;
  /** A mark that is late or over, a badge and a destructive button: white is read on it in both appearances. */
  red: string;
  redInk: string;
  /** Scrim behind sheets and dialogs. */
  scrim: string;
  /** The lit canvas behind everything (docs/design-system.md section 6.4). */
  canvas: string;
  /** Content cards on the canvas: solid, so text never sits on glass. */
  card: string;
  /** The hairline and highlight that separate a card from the canvas. */
  cardEdge: string;
  /** Rows on floating glass: hovered, selected, and the selected row's edge. */
  glassHover: string;
  glassSelected: string;
  glassSelectedEdge: string;
  /**
   * The Schedule's rows for today (docs/design-system.md section 14.2): a faint wash of the today
   * line's blue across work under way today, and a faint amber wash across work that should have
   * started and has not, or a milestone due today. Lighter than a selected or chosen row, so the
   * selection still reads as one, and text on either keeps 4.5:1.
   */
  todayWash: string;
  notStartedWash: string;
}

export const light: ColorRoles = {
  bg: brand.white,
  surface: brand.cloud,
  raised: brand.white,
  selectedFill: brand.white,
  fill: '#E8E8ED',
  ink: brand.ink,
  // Graphite (#6E6E73) measures 3.89:1 where the canvas light is strongest; #636366 is the nearest
  // shade that passes everywhere muted text sits (section 3.3).
  inkMuted: '#636366',
  inkMutedOnFill: '#636366',
  line: brand.hairline,
  controlLine: '#8E8E93',
  button: brand.ink,
  onButton: brand.white,
  onButtonMuted: '#A1A1A6',
  selectionFill: brand.blue,
  // Ink on orange measures 5.53:1; white measures 3.04:1, which fails, so labels on orange are ink.
  accent: brand.orange,
  // 4.85:1 with its ink label.
  accentHover: '#F25415',
  onAccent: brand.ink,
  // Brand orange measures 3.04:1 on white and the deep orange 4.07:1 over the bar glass with the ink
  // spotlight beneath; this is the nearest orange that passes 4.5:1 there (section 3.3).
  accentInk: '#B33C0D',
  link: '#0066CC',
  deputy: brand.orange,
  deputyInk: brand.orangeDeep,
  green: brand.green,
  greenInk: '#167A39',
  amber: brand.amber,
  amberEdge: '#9A6700',
  red: crimson.light.mark,
  redInk: crimson.light.words,
  scrim: 'rgba(29,29,31,0.32)',
  canvas: '#F2F2F5',
  card: brand.white,
  cardEdge: 'rgba(29,29,31,0.07)',
  glassHover: 'rgba(29,29,31,0.05)',
  glassSelected: 'rgba(255,255,255,0.92)',
  glassSelectedEdge: 'rgba(29,29,31,0.08)',
  todayWash: 'rgba(0,102,204,0.07)',
  notStartedWash: 'rgba(232,161,0,0.14)',
};

export const dark: ColorRoles = {
  bg: '#0F0F11',
  surface: '#19191C',
  raised: '#2E2E34',
  selectedFill: '#636366',
  fill: '#2E2E34',
  ink: brand.cloud,
  inkMuted: '#A6A6AE',
  inkMutedOnFill: '#A6A6AE',
  line: '#34343A',
  controlLine: '#8E8E93',
  button: brand.cloud,
  onButton: brand.ink,
  onButtonMuted: '#636366',
  selectionFill: '#409CFF',
  accent: brand.orange,
  accentHover: '#F25415',
  onAccent: brand.ink,
  accentInk: brand.orangeBright,
  link: '#409CFF',
  deputy: brand.orange,
  deputyInk: brand.orangeBright,
  green: brand.green,
  greenInk: '#30D158',
  amber: brand.amber,
  amberEdge: brand.amber,
  red: crimson.light.mark,
  redInk: crimson.dark.words,
  scrim: 'rgba(0,0,0,0.56)',
  canvas: '#0F0F11',
  card: '#19191C',
  cardEdge: 'rgba(255,255,255,0.07)',
  glassHover: 'rgba(255,255,255,0.06)',
  glassSelected: 'rgba(255,255,255,0.11)',
  glassSelectedEdge: 'rgba(255,255,255,0.14)',
  todayWash: 'rgba(64,156,255,0.12)',
  notStartedWash: 'rgba(232,161,0,0.10)',
};

/** Overrides when the system asks for more contrast. */
export const highContrast = {
  light: { inkMuted: '#3A3A3C', inkMutedOnFill: '#3A3A3C', line: '#8E8E93' },
  dark: { inkMuted: '#D1D1D6', inkMutedOnFill: '#D1D1D6', line: '#8E8E93' },
} as const;

export type Appearance = 'light' | 'dark';

/**
 * Light on the canvas. Blue sits behind navigation (top start); Deputy's orange sits where Deputy
 * lives (bottom end). Alphas are the strongest point of each pool, and every text colour that sits
 * on the canvas was measured against it (section 3.3). In dark there is none: the page is a plain grey.
 */
export const canvasLight = {
  light: { nav: 'rgba(0,113,227,0.11)', deputy: 'rgba(255,95,26,0.09)', deputyEdge: 'rgba(242,56,107,0.05)' },
  dark: { nav: 'rgba(15,15,17,0)', deputy: 'rgba(15,15,17,0)', deputyEdge: 'rgba(15,15,17,0)' },
} as const;

/**
 * Identity colours tell things apart (a party, a project); they carry no status.
 * Each passes 4.5:1 with white initials on it. None is orange (the accent and Deputy's mark) or a
 * status colour.
 */
export const identity = ['#0066CC', '#6E4BD8', '#0F766E', '#B4235A', '#5856D6', '#8944AB'] as const;

/** Party colours: our side blue, the client violet, a vendor teal; other kinds follow the identity list. */
export const partyColor = {
  internal: identity[0],
  client: identity[1],
  vendor: identity[2],
  sponsor: identity[4],
  partner: identity[5],
} as const;

/**
 * A project's identity colour, by the place in the six it keeps (`project.identity`, migration 0111): the same
 * wherever the project shows, and distinct within its organisation.
 */
export function projectIdentity(place: number): string {
  return identity[((Math.trunc(place) % identity.length) + identity.length) % identity.length]!;
}

/** A stable identity colour for any id or name. */
export function identityFor(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return identity[h % identity.length]!;
}

export function colors(appearance: Appearance, moreContrast = false): ColorRoles {
  const base = appearance === 'dark' ? dark : light;
  return moreContrast ? { ...base, ...highContrast[appearance] } : base;
}
