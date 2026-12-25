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
  fill: string;
  ink: string;
  inkMuted: string;
  /** Muted text placed on `fill` (selected rows). */
  inkMutedOnFill: string;
  line: string;
  button: string;
  onButton: string;
  /** Secondary text on the ink fill (the spotlight card). */
  onButtonMuted: string;
  /** Labels and icons on the accent: ink in both appearances, as white fails on orange. */
  onAccent: string;
  /** Blue text: links. */
  link: string;
  deputyInk: string;
  greenInk: string;
  amber: string;
  amberEdge: string;
  /** A mark that is late or over, a badge and a destructive button: white is read on it in both appearances. */
  red: string;
  redInk: string;
  /** The canvas behind everything (docs/design-system.md section 6.4). */
  canvas: string;
  /** Content cards on the canvas: solid, so text never sits on glass. */
  card: string;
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
  fill: '#E8E8ED',
  ink: brand.ink,
  // Graphite (#6E6E73) measures 4.15:1 on `fill`; #636366 is the nearest
  // shade that passes everywhere muted text sits (section 3.3).
  inkMuted: '#636366',
  inkMutedOnFill: '#636366',
  line: brand.hairline,
  button: brand.ink,
  onButton: brand.white,
  onButtonMuted: '#A1A1A6',
  onAccent: brand.ink,
  link: '#0066CC',
  deputyInk: brand.orangeDeep,
  greenInk: '#167A39',
  amber: brand.amber,
  amberEdge: '#9A6700',
  red: crimson.light.mark,
  redInk: crimson.light.words,
  canvas: '#F2F2F5',
  card: brand.white,
  todayWash: 'rgba(0,102,204,0.07)',
  notStartedWash: 'rgba(232,161,0,0.14)',
};

export const dark: ColorRoles = {
  fill: '#2E2E34',
  ink: brand.cloud,
  inkMuted: '#A6A6AE',
  inkMutedOnFill: '#A6A6AE',
  line: '#34343A',
  button: brand.cloud,
  onButton: brand.ink,
  onButtonMuted: '#636366',
  onAccent: brand.ink,
  link: '#409CFF',
  deputyInk: brand.orangeBright,
  greenInk: '#30D158',
  amber: brand.amber,
  amberEdge: brand.amber,
  red: crimson.light.mark,
  redInk: crimson.dark.words,
  canvas: '#0F0F11',
  card: '#19191C',
  todayWash: 'rgba(64,156,255,0.12)',
  notStartedWash: 'rgba(232,161,0,0.10)',
};

/** Overrides when the system asks for more contrast. */
export const highContrast = {
  light: { inkMuted: '#3A3A3C', inkMutedOnFill: '#3A3A3C', line: '#8E8E93' },
  dark: { inkMuted: '#D1D1D6', inkMutedOnFill: '#D1D1D6', line: '#8E8E93' },
} as const;

export type Appearance = 'light' | 'dark';

export function colors(appearance: Appearance, moreContrast = false): ColorRoles {
  const base = appearance === 'dark' ? dark : light;
  return moreContrast ? { ...base, ...highContrast[appearance] } : base;
}
