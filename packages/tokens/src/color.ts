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

export interface ColorRoles {
  bg: string;
  surface: string;
  raised: string;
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
  /** Blue fills: focus ring, selection. */
  accentFill: string;
  /** Blue text: links. */
  link: string;
  deputy: string;
  deputyInk: string;
  green: string;
  greenInk: string;
  amber: string;
  amberEdge: string;
  red: string;
  redInk: string;
  /** Scrim behind sheets and dialogs. */
  scrim: string;
}

export const light: ColorRoles = {
  bg: brand.white,
  surface: brand.cloud,
  raised: brand.white,
  fill: '#E8E8ED',
  ink: brand.ink,
  inkMuted: brand.graphite,
  inkMutedOnFill: '#636366',
  line: brand.hairline,
  controlLine: '#8E8E93',
  button: brand.ink,
  onButton: brand.white,
  accentFill: brand.blue,
  link: '#0066CC',
  deputy: brand.orange,
  deputyInk: brand.orangeDeep,
  green: brand.green,
  greenInk: '#167A39',
  amber: brand.amber,
  amberEdge: '#9A6700',
  red: brand.red,
  redInk: brand.red,
  scrim: 'rgba(29,29,31,0.32)',
};

export const dark: ColorRoles = {
  bg: brand.black,
  surface: brand.night,
  raised: '#2C2C2E',
  fill: '#2C2C2E',
  ink: brand.cloud,
  inkMuted: '#A1A1A6',
  inkMutedOnFill: '#A1A1A6',
  line: '#38383A',
  controlLine: '#8E8E93',
  button: brand.cloud,
  onButton: brand.ink,
  accentFill: '#409CFF',
  link: '#409CFF',
  deputy: brand.orange,
  deputyInk: brand.orangeBright,
  green: brand.green,
  greenInk: '#30D158',
  amber: brand.amber,
  amberEdge: brand.amber,
  red: brand.red,
  redInk: '#FF6961',
  scrim: 'rgba(0,0,0,0.56)',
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
