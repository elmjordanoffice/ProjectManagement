import type { Appearance } from './color';

/**
 * Colour roles of the house style, section 5. A role is a job, not a hue: a drawing asks for `late`,
 * never for red. They stand beside the older roles of `color.ts` until the pages that use those are gone.
 */
export interface Roles {
  /** The page. */
  paper: string;
  /** A band that changes the subject, the list beside an open entry, and the ground of the phone's deck. */
  quiet: string;
  /** A card to pick up, choose or answer; menus; Deputy. */
  raised: string;
  /** A button that can't be pressed yet. */
  fill: string;
  /** Words, what has happened, and the plan's outline. */
  ink: string;
  /** The second line, and axis words. */
  mute: string;
  /** Connectors, days to come, the trace of an old line. A mark, never words. */
  planned: string;
  /** A line between rows, a month. It only separates. */
  hair: string;
  /** The edge of a field, an answer or an outlined button. */
  control: string;
  /** A mark past its date or over its budget. */
  late: string;
  /** The same in words. */
  lateInk: string;
  /** The at-risk stone, always drawn with `riskEdge`. */
  risk: string;
  riskEdge: string;
  /** At risk in words. */
  riskInk: string;
  /** The today line and its word. */
  today: string;
  /** The focus ring. */
  focus: string;
  /** The one action, and the mark of where you are. */
  accent: string;
  /** The action under a pointer. */
  accentHover: string;
  /** Words on the action. */
  onAccent: string;
  /** Orange words and icons on the rail and the tab bar. */
  accentInk: string;
  /** Our side's faces, the sponsor included. */
  faceUs: string;
  onFaceUs: string;
  /** The client's faces. */
  faceClient: string;
  /** A vendor's faces. */
  faceVendor: string;
  /** Initials on the client's and a vendor's faces. */
  onFace: string;
  /** The sidebar, the rail and the tab bar over a blur. */
  glass: string;
  /** The same bars where there is no blur, or less transparency is asked for. */
  glassPlain: string;
  glassEdge: string;
  /** What lies under a pointer. */
  hover: string;
  /** What covers the page behind a sheet. */
  scrim: string;
}

export type Role = keyof Roles;

export const roles: Record<Appearance, Roles> = {
  light: {
    paper: '#FFFFFF',
    quiet: '#F5F5F7',
    raised: '#FFFFFF',
    fill: '#E8E8ED',
    ink: '#1D1D1F',
    mute: '#636366',
    planned: '#86868B',
    hair: '#D9D9DE',
    control: '#86868B',
    late: '#D92D3A',
    lateInk: '#B8232F',
    risk: '#E8A100',
    riskEdge: '#9A6700',
    riskInk: '#7D5300',
    today: '#0066CC',
    focus: '#0071E3',
    accent: '#FF5F1A',
    accentHover: '#F25415',
    onAccent: '#1D1D1F',
    accentInk: '#B33C0D',
    faceUs: '#E4E4E9',
    onFaceUs: '#1D1D1F',
    faceClient: '#6E4BD8',
    faceVendor: '#0F766E',
    onFace: '#FFFFFF',
    glass: 'rgba(248,248,250,0.84)',
    glassPlain: 'rgba(248,248,250,0.98)',
    glassEdge: 'rgba(29,29,31,0.09)',
    hover: 'rgba(29,29,31,0.055)',
    scrim: 'rgba(29,29,31,0.32)',
  },
  dark: {
    paper: '#0B0B0D',
    quiet: '#17171A',
    raised: '#232327',
    fill: '#2E2E32',
    ink: '#F5F5F7',
    mute: '#A1A1A6',
    planned: '#85858B',
    hair: '#36363B',
    control: '#8E8E93',
    late: '#FF5A55',
    lateInk: '#FF7A74',
    risk: '#E8A100',
    riskEdge: '#E8A100',
    riskInk: '#F0B429',
    today: '#409CFF',
    focus: '#409CFF',
    accent: '#FF7A3D',
    accentHover: '#FF8F5C',
    onAccent: '#1D1D1F',
    accentInk: '#FF7A3D',
    faceUs: '#3C3C41',
    onFaceUs: '#F5F5F7',
    faceClient: '#7A5CDC',
    faceVendor: '#0F7D74',
    onFace: '#FFFFFF',
    glass: 'rgba(29,29,32,0.86)',
    glassPlain: 'rgba(29,29,32,0.98)',
    glassEdge: 'rgba(255,255,255,0.11)',
    hover: 'rgba(255,255,255,0.075)',
    scrim: 'rgba(0,0,0,0.55)',
  },
};

/** What changes when the reader asks for more contrast: the second line darkens, lines stand out, and the bars become solid. */
const firmer: Record<Appearance, Partial<Roles>> = {
  light: { mute: '#3A3A3C', hair: roles.light.control, glass: roles.light.raised, glassPlain: roles.light.raised },
  dark: { mute: '#D1D1D6', hair: roles.dark.control, glass: roles.dark.raised, glassPlain: roles.dark.raised },
};

/** The roles as the reader sees them. */
export function rolesFor(appearance: Appearance, moreContrast = false): Roles {
  return moreContrast ? { ...roles[appearance], ...firmer[appearance] } : roles[appearance];
}

/** How wide the focus ring is drawn. */
export function focusWidth(moreContrast = false): number {
  return moreContrast ? 3 : 2;
}

/** Deputy's edge, from the brand: three stops, along the reading direction. */
export const glow = ['#FFB23F', '#FF5F1A', '#F2386B'] as const;
