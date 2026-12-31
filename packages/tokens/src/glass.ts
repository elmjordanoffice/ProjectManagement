import type { Appearance } from './color';
import { pageLights } from './tiles';

/**
 * Liquid glass, the ground of whatever floats over a page: bars, menus, panels, sheets and search. Pages, tables, documents
 * and drawings are solid, and no pane lies in another: what is lit inside one is a plain patch (`here` and `field` of the
 * roles). `apps/app/src/kit/frame/Glass.tsx` is the one part that makes it.
 */
export type GlassKind =
  /** The sidebar and the rail. */
  | 'side'
  /** A phone's tab bar, and Deputy's button beside it. */
  | 'tabs'
  /** The two pieces at the head of a phone. */
  | 'top'
  /** Menus, cards that open from a mark, panels, sheets and search. */
  | 'panel';

interface Recipe {
  panes: Record<
    GlassKind,
    {
      /** The colour laid over what is behind, once it is blurred and evened out. A phone's bars stand over the tiles themselves, so theirs is nearly whole; a panel is read, so what is behind it leaves no stain among its words. */
      tint: string;
      /** How far what is behind is blurred, in points. */
      blur: number;
      /**
       * Its ground in the phone apps, where nothing evens out what is behind: as thin as what stands on it allows, over black
       * and over white (glass.test.ts). A phone's tab bar has only ink on it, its marker and marks with a ground of their own,
       * so it is the thinnest; a menu has every colour of words, and patches under them.
       */
      ground: string;
    }
  >;
  /** What is behind, evened out so that words are read whatever it is, and its colour strengthened so that it still shows. */
  saturate: number;
  contrast: number;
  brightness: number;
  /** The light on the pane's upper third. */
  sheen: number;
  /** The light along its edges: at the head, round it, and at the foot. */
  lit: { head: string; round: string; foot: string };
  /** The line that parts it from a page of its own colour. */
  line: string;
  /** The rim, where it faces the light and where it doesn't. */
  rim: { bright: string; dim: string };
  float: string;
  /** The shadow of the two pieces at a phone's head. The page's title stands right below them, and in dark a wide shadow would grey its middle. */
  headFloat: string;
  /** How far a page has faded where it passes under a phone's bar: enough for the way back to be seen, which stands on no pane. */
  veil: number;
}

const each = (tints: Record<GlassKind, string>, grounds: Record<GlassKind, string>): Recipe['panes'] => ({
  side: { tint: tints.side, blur: 14, ground: grounds.side },
  tabs: { tint: tints.tabs, blur: 9, ground: grounds.tabs },
  top: { tint: tints.top, blur: 14, ground: grounds.top },
  panel: { tint: tints.panel, blur: 26, ground: grounds.panel },
});

export const liquidGlass: Record<Appearance, Recipe> = {
  light: {
    panes: each(
      { side: 'rgba(255,255,255,0.7)', tabs: 'rgba(255,255,255,0.86)', top: 'rgba(255,255,255,0.86)', panel: 'rgba(255,255,255,0.95)' },
      { side: 'rgba(250,250,252,0.78)', tabs: 'rgba(250,250,252,0.58)', top: 'rgba(250,250,252,0.72)', panel: 'rgba(250,250,252,0.86)' },
    ),
    saturate: 2.9,
    contrast: 0.5,
    brightness: 1.32,
    sheen: 0.28,
    lit: { head: 'rgba(255,255,255,0.95)', round: 'rgba(255,255,255,0.75)', foot: 'rgba(255,255,255,0.55)' },
    line: 'rgba(29,29,31,0.13)',
    rim: { bright: 'rgba(255,255,255,1)', dim: 'rgba(255,255,255,0.18)' },
    float: '0px 1px 2px 0px rgba(29,29,31,0.08), 0px 10px 24px -8px rgba(29,29,31,0.16), 0px 26px 60px -14px rgba(29,29,31,0.22)',
    headFloat: '0px 1px 2px 0px rgba(29,29,31,0.08), 0px 10px 24px -8px rgba(29,29,31,0.16), 0px 26px 60px -14px rgba(29,29,31,0.22)',
    veil: 0.72,
  },
  dark: {
    panes: each(
      { side: 'rgba(25,25,28,0.94)', tabs: 'rgba(32,32,36,0.9)', top: 'rgba(32,32,36,0.9)', panel: 'rgba(30,30,34,0.95)' },
      { side: 'rgba(32,32,36,0.9)', tabs: 'rgba(32,32,36,0.72)', top: 'rgba(32,32,36,0.84)', panel: 'rgba(32,32,36,0.9)' },
    ),
    saturate: 2.6,
    contrast: 0.5,
    brightness: 0.5,
    sheen: 0.025,
    lit: { head: 'rgba(255,255,255,0.12)', round: 'rgba(255,255,255,0.05)', foot: 'rgba(255,255,255,0.05)' },
    line: 'rgba(0,0,0,0.5)',
    rim: { bright: 'rgba(255,255,255,0.2)', dim: 'rgba(255,255,255,0.05)' },
    float: '0px 1px 2px 0px rgba(0,0,0,0.4), 0px 14px 30px -8px rgba(0,0,0,0.55), 0px 30px 70px -12px rgba(0,0,0,0.7)',
    headFloat: '0px 1px 2px 0px rgba(0,0,0,0.4), 0px 4px 10px -4px rgba(0,0,0,0.55)',
    veil: 0.92,
  },
};

/**
 * Which panes bend what is behind them at their edge, on the web, and how far its three colours part there: red is pulled
 * that much more than green, and blue that much less. The bend is worth drawing where it is seen. A phone's bars have it
 * whole. Only light passes under the sidebar, so its colours are pulled as one, at a third of the work. A panel blurs so
 * widely that a bend moves nothing anyone sees, and it would be the dearest of all to draw while a page scrolls beside it.
 */
export const glassBend: Record<GlassKind, { parting: number } | null> = {
  side: { parting: 0 },
  tabs: { parting: 0.13 },
  top: { parting: 0.13 },
  panel: null,
};

/** The `backdrop-filter` of a pane. `through` is the `url()` of a filter that the blur goes through, where there is one. */
export function glassFilter(kind: GlassKind, appearance: Appearance, through?: string | null): string {
  const { panes, saturate, contrast, brightness } = liquidGlass[appearance];
  return [`blur(${panes[kind].blur}px)`, ...(through ? [through] : []), `saturate(${saturate})`, `contrast(${contrast})`, `brightness(${brightness})`].join(' ');
}

/** The light on a pane's upper third, laid over its tint. */
export function glassSheen(appearance: Appearance): string {
  return `linear-gradient(180deg, rgba(255,255,255,${liquidGlass[appearance].sheen}) 0%, rgba(255,255,255,0) 34%)`;
}

/** How much of the page's light lies on a solid pane. */
const PASSING = 0.6;

/**
 * What light lies on a pane that is solid, as on Android: that on its upper third, and what the page has behind its bars, which glass
 * would let through. It is drawn once and never read from the page. At the head the page's light is blue and violet, at the foot
 * the colour of a peach; in dark the page has none. `rtl` turns it over, as the page's.
 */
export function glassLight(kind: GlassKind, appearance: Appearance, rtl: boolean): string {
  if (appearance === 'dark') return glassSheen(appearance);
  const at = kind === 'tabs' ? 'foot' : 'head';
  const of = (from: 'start' | 'end') => {
    const [r, g, b] = pageLights.find((light) => light.at === at && light.from === from)?.colour ?? [255, 255, 255];
    return `rgba(${r},${g},${b},${PASSING})`;
  };
  return `${glassSheen(appearance)}, linear-gradient(${rtl ? 270 : 90}deg, ${of('start')} 0%, ${of('end')} 100%)`;
}

/**
 * The `boxShadow` of a pane: its line, the light along its edges, and the shadow it casts. The sidebar has the
 * window's side to itself, so it has neither line nor shadow: it is lit from behind, and a shadow would grey it. The rail
 * stands `beside` the page, whose white would run into it without them.
 */
export function glassEdges(kind: GlassKind, appearance: Appearance, beside = false): string {
  const { line, lit, float, headFloat } = liquidGlass[appearance];
  const apart = kind !== 'side' || beside;
  return [
    ...(apart ? [`0px 0px 0px 0.5px ${line}`] : []),
    `inset 0px 1.5px 1px -0.5px ${lit.head}`,
    `inset 0px 14px 18px -16px ${lit.round}`,
    `inset 0px -1px 0.5px 0px ${lit.foot}`,
    `inset 0px -16px 22px -18px ${lit.round}`,
    `inset 5px 0px 9px -7px ${lit.round}`,
    `inset -5px 0px 9px -7px ${lit.round}`,
    `inset 0px 0px 0px 1px ${lit.foot}`,
    ...(apart ? [kind === 'top' ? headFloat : float] : []),
  ].join(', ');
}

/** Where the light stands while no pointer turns it: up and to the left, in degrees round from the top. */
export const LIGHT = 318;

/** The rim, bright where it faces the light and across from it. Setting `--light` on the pane turns it. */
export function glassRim(appearance: Appearance): string {
  const { bright, dim } = liquidGlass[appearance].rim;
  return `conic-gradient(from var(--light, ${LIGHT}deg), ${bright} 0deg, ${dim} 62deg, ${dim} 128deg, ${bright} 180deg, ${dim} 242deg, ${dim} 304deg, ${bright} 360deg)`;
}

/**
 * The light behind Deputy's stone where it has a pane to itself. It has no word beside it, and white under it keeps its
 * orange as clear over dark content as over a page. In dark the pane is dark by itself.
 */
export const stoneLight: Record<Appearance, string | undefined> = {
  light: 'radial-gradient(circle closest-side, rgba(255,255,255,0.94) 60%, rgba(255,255,255,0) 100%)',
  dark: undefined,
};

/** The same in the phone apps, whose glass lets more through: in dark a light page may pass beneath it, so a dark stands behind the stone there. */
export const stoneGround: Record<Appearance, string | undefined> = {
  light: stoneLight.light,
  dark: 'radial-gradient(circle closest-side, rgba(20,20,23,0.94) 60%, rgba(20,20,23,0) 100%)',
};

/**
 * The one main action, in the brand's exact orange. In light it has a lit edge and a warm shadow; in dark it is flat, because
 * it is the only strong colour there and needs nothing more.
 */
export const litAction: Record<Appearance, { ground: string; held: string; edges: string | undefined }> = {
  light: {
    ground: 'linear-gradient(180deg, #FF7434 0%, #FF5F1A 100%)',
    /** Under a pointer, and while it is pressed. */
    held: 'linear-gradient(180deg, #F85E1C 0%, #F25415 100%)',
    edges: [
      'inset 0px 1px 0px 0px rgba(255,255,255,0.45)',
      '0px 1px 2px 0px rgba(120,40,0,0.12)',
      '0px 14px 30px -12px rgba(255,95,26,0.7)',
    ].join(', '),
  },
  dark: {
    ground: 'linear-gradient(180deg, #FF5F1A 0%, #FF5F1A 100%)',
    held: 'linear-gradient(180deg, #F25415 0%, #F25415 100%)',
    edges: undefined,
  },
};
