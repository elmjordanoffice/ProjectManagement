import { crimson, type Appearance } from './color';
import type { GlassKind } from './glass';

/**
 * Colour roles of the house style, section 5. A role is a job, not a hue: a drawing asks for `late`,
 * never for red. The older set of `color.ts` is what messages, reports and exports are still dressed in.
 */
export interface Roles {
  /** The page. */
  paper: string;
  /** A band that changes the subject, and the list beside an open entry. */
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
  /** The one action, the count of what waits beside Today, and Deputy's stone. Never the place you are in. */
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
    quiet: '#F1F1F4',
    raised: '#FFFFFF',
    fill: '#E8E8ED',
    ink: '#1D1D1F',
    mute: '#5D5D66',
    planned: '#86868B',
    hair: '#D9D9DE',
    control: '#86868B',
    late: crimson.light.mark,
    lateInk: crimson.light.words,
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
    hover: 'rgba(29,29,31,0.055)',
    here: 'rgba(29,29,31,0.085)',
    field: '#FFFFFF',
    scrim: 'rgba(29,29,31,0.32)',
  },
  dark: {
    paper: '#0F0F11',
    quiet: '#19191C',
    raised: '#232327',
    fill: '#2E2E34',
    ink: '#F1F1F3',
    mute: '#A6A6AE',
    planned: '#85858B',
    hair: '#34343A',
    control: '#8E8E93',
    late: crimson.dark.mark,
    lateInk: crimson.dark.words,
    risk: '#D9A93A',
    riskEdge: '#D9A93A',
    riskInk: '#E3BD62',
    today: '#5B9BE0',
    focus: '#409CFF',
    accent: '#FF5F1A',
    accentHover: '#F25415',
    onAccent: '#1D1D1F',
    accentInk: '#FF7A3D',
    faceUs: '#34343A',
    onFaceUs: '#F1F1F3',
    faceClient: '#9A86DE',
    faceVendor: '#4FA79C',
    onFace: '#141218',
    glassPlain: '#1D1D20',
    hover: 'rgba(255,255,255,0.075)',
    here: 'rgba(255,255,255,0.14)',
    field: '#0F0F11',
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
  light: { mute: '#48484C', late: '#CC1A40', lateInk: '#90102E', riskInk: '#6B4700', today: '#0058B0', accentInk: '#8F2F08', planned: '#6E6E73', control: '#6E6E73', field: 'rgba(255,255,255,0.5)' },
  dark: { mute: '#D4D4D9', late: '#EC7489', lateInk: '#F8A9B6', riskInk: '#EBC976', today: '#93C1F0', accentInk: '#FF9A68', planned: '#98989D', control: '#98989D', field: 'rgba(255,255,255,0.05)' },
};

/** A bar is thinner than a panel, so its words and lines go another step: they are read with ink beneath them, and in dark with white. */
const onBar: Record<Appearance, Partial<Roles>> = {
  light: { mute: '#424246', late: '#A81737', lateInk: '#800E29', riskInk: '#573A00', today: '#004080', accentInk: '#772606', planned: '#5A5A5F', control: '#5A5A5F', focus: '#0058B0' },
  dark: { late: '#EE7F92', lateInk: '#FAB3BF', today: '#A0C9F2', accentInk: '#FFAC83', planned: '#9D9DA1', control: '#9D9DA1', focus: '#48A0FF' },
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
