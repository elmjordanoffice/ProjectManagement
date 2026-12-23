import type { Appearance } from './color';
import type { GlassKind } from './glass';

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
  /** Whatever floats, where less transparency or more contrast is asked for, or nothing can be blurred. */
  glassPlain: string;
  glassEdge: string;
  /** What lies under a pointer. */
  hover: string;
  /** The place you are in: a lit patch of the bar, the menu or the list it stands in. */
  here: string;
  /** Inside a field. */
  field: string;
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
    glassPlain: '#F8F8FA',
    glassEdge: 'rgba(29,29,31,0.09)',
    hover: 'rgba(29,29,31,0.055)',
    here: 'rgba(29,29,31,0.085)',
    field: '#FFFFFF',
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
    glassPlain: '#1D1D20',
    glassEdge: 'rgba(255,255,255,0.11)',
    hover: 'rgba(255,255,255,0.075)',
    here: 'rgba(255,255,255,0.14)',
    field: '#0B0B0D',
    scrim: 'rgba(0,0,0,0.55)',
  },
};

/** What changes when the reader asks for more contrast: the second line darkens, lines stand out, and what floats becomes solid. */
const firmer: Record<Appearance, Partial<Roles>> = {
  light: { mute: '#3A3A3C', hair: roles.light.control, glassPlain: roles.light.raised },
  dark: { mute: '#D1D1D6', hair: roles.dark.control, glassPlain: roles.dark.raised },
};

/** What changes on glass, because anything may pass beneath it: words and lines a step stronger, and a field that lets the glass through. */
const onGlass: Record<Appearance, Partial<Roles>> = {
  light: { mute: '#48484C', late: '#CB2532', lateInk: '#94121D', riskInk: '#6B4700', today: '#0058B0', accentInk: '#8F2F08', planned: '#6E6E73', control: '#6E6E73', field: 'rgba(255,255,255,0.5)' },
  dark: { mute: '#D4D4D9', late: '#FF6661', lateInk: '#FFA09B', riskInk: '#F5C04A', today: '#7DBCFF', accentInk: '#FF9A68', planned: '#98989D', control: '#98989D', field: 'rgba(255,255,255,0.05)' },
};

/** A bar is thinner than a panel, so its words and lines go another step: they are read with ink beneath them, and in dark with white. */
const onBar: Record<Appearance, Partial<Roles>> = {
  light: { mute: '#424246', late: '#AB242E', lateInk: '#840D18', riskInk: '#573A00', today: '#004080', accentInk: '#772606', planned: '#5A5A5F', control: '#5A5A5F', focus: '#0058B0' },
  dark: { late: '#FF6F6B', lateInk: '#FFA9A4', today: '#8DC4FF', accentInk: '#FFAC83', planned: '#9D9DA1', control: '#9D9DA1', focus: '#48A0FF' },
};

/** What a kind of glass changes. */
function changesOn(glass: GlassKind, appearance: Appearance): Partial<Roles> {
  if (glass === 'panel') return onGlass[appearance];
  return { ...onGlass[appearance], ...onBar[appearance] };
}

/** The roles as the reader sees them, on a page or in a pane of glass. The second line of a phone's two bars is in ink. */
export function rolesFor(appearance: Appearance, moreContrast = false, glass?: GlassKind): Roles {
  const page = roles[appearance];
  if (!moreContrast && !glass) return page;
  const phoneBar = glass === 'tabs' || glass === 'top';
  const firm = moreContrast ? { ...firmer[appearance], ...(glass ? { field: page.fill } : null) } : null;
  return { ...page, ...(glass ? changesOn(glass, appearance) : null), ...firm, ...(phoneBar ? { mute: page.ink } : null) };
}

/** How wide the focus ring is drawn. */
export function focusWidth(moreContrast = false): number {
  return moreContrast ? 3 : 2;
}

/** Deputy's edge, from the brand: three stops, along the reading direction. */
export const glow = ['#FFB23F', '#FF5F1A', '#F2386B'] as const;
