import { describe, expect, it } from 'vitest';
import type { Appearance } from './color';
import { contrastRatio, over, parseColor } from './contrast';
import { glassBend, glassEdges, glassFilter, glassRim, glassSheen, liquidGlass, litAction, type GlassKind } from './glass';
import { roles, rolesFor, type Role } from './roles';

const GLASS_KINDS: GlassKind[] = ['side', 'tabs', 'top', 'panel'];

/** What may pass beneath a pane: the page's grounds, a face or a dark picture, the action, a client's face. */
const beneath = (appearance: Appearance) => {
  const c = roles[appearance];
  return [c.paper, c.quiet, c.raised, '#1D1D1F', '#FFFFFF', '#FF5F1A', '#6E4BD8'];
};
const WORDS: Role[] = ['ink', 'mute', 'lateInk', 'riskInk', 'today', 'accentInk'];
const LINES: Role[] = ['planned', 'control', 'focus', 'late'];

/** A flat colour as the browser's filters leave it: more colour, then less contrast, then lighter or darker. */
function evened(colour: string, { saturate: s, contrast, brightness }: { saturate: number; contrast: number; brightness: number }): string {
  const [r, g, b] = parseColor(colour);
  const held = (v: number) => Math.min(255, Math.max(0, v));
  const mix = [
    [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
  ].map(([x, y, z]) => held(x! * r + y! * g + z! * b));
  const out = mix.map((v) => Math.round(held(held((v - 127.5) * contrast + 127.5) * brightness)));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

describe.each<Appearance>(['light', 'dark'])('liquid glass, %s', (appearance) => {
  const recipe = liquidGlass[appearance];

  it('has the tint of its kind: a phone’s two bars pass over the tiles themselves and a panel is read, so they are nearly whole', () => {
    const tints = GLASS_KINDS.map((kind) => parseColor(recipe.panes[kind].tint)[3]);
    expect(Object.fromEntries(GLASS_KINDS.map((kind, i) => [kind, tints[i]]))).toEqual(
      appearance === 'light' ? { side: 0.7, tabs: 0.86, top: 0.86, panel: 0.95 } : { side: 0.94, tabs: 0.9, top: 0.9, panel: 0.95 },
    );
  });

  it.each(GLASS_KINDS)('%s blurs what is behind it, bends it, strengthens its colour and evens it out, in that order', (kind) => {
    const [saturate, brightness] = appearance === 'light' ? [2.9, 1.32] : [2.6, 0.5];
    const blur = { side: 14, tabs: 9, top: 14, panel: 26 }[kind];
    expect(glassFilter(kind, appearance, 'url(#b)')).toBe(`blur(${blur}px) url(#b) saturate(${saturate}) contrast(0.5) brightness(${brightness})`);
    // A browser that can't bend drops a whole declaration that asks for it, so the words of it aren't there at all.
    expect(glassFilter(kind, appearance)).toBe(`blur(${blur}px) saturate(${saturate}) contrast(0.5) brightness(${brightness})`);
  });

  describe.each(GLASS_KINDS)('%s', (kind) => {
    const c = rolesFor(appearance, false, kind);
    // As it is, and at its head, where the sheen lies over it.
    const head = glassSheen(appearance).match(/rgba\([^)]*\)/)![0];
    const grounds = beneath(appearance).flatMap((under) => {
      const ground = over(recipe.panes[kind].tint, evened(under, recipe));
      return [ground, over(head, ground)];
    });

    it('lets every word be read whatever passes beneath, and every line be seen', () => {
      for (const ground of grounds) {
        for (const role of WORDS) expect(contrastRatio(c[role], ground), `${role} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        for (const role of kind === 'panel' ? [...LINES, 'riskEdge' as const] : LINES) expect(contrastRatio(c[role], ground), `${role} on ${ground}`).toBeGreaterThanOrEqual(3);
      }
    });

    it('lets them be read on a phone whatever the system’s own glass turns to beneath the tint, and the lines be seen', () => {
      for (const under of [...beneath(appearance), '#000000']) {
        const ground = over(recipe.panes[kind].solid, under);
        for (const role of WORDS) expect(contrastRatio(c[role], ground), `${role} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        for (const role of LINES) expect(contrastRatio(c[role], ground), `${role} on ${ground}`).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(c.ink, over(c.here, ground))).toBeGreaterThanOrEqual(4.5);
      }
    });

    it('lets them be read on the plain ground, and in a field', () => {
      for (const role of WORDS) expect(contrastRatio(c[role], c.glassPlain), role).toBeGreaterThanOrEqual(4.5);
      for (const ground of grounds) for (const role of ['ink', 'mute'] as const) expect(contrastRatio(c[role], over(c.field, ground))).toBeGreaterThanOrEqual(4.5);
    });

    it('lets the place you are in be read: its name is in ink', () => {
      for (const ground of grounds) expect(contrastRatio(c.ink, over(c.here, ground))).toBeGreaterThanOrEqual(4.5);
    });
  });

  it('gives quiet, red, blue, amber and orange words a step more than the page does', () => {
    const page = roles[appearance];
    const pane = rolesFor(appearance, false, 'panel');
    for (const role of ['mute', 'lateInk', 'riskInk', 'today', 'accentInk'] as const) expect(contrastRatio(pane[role], page.paper), role).toBeGreaterThan(contrastRatio(page[role], page.paper));
    expect(pane.ink).toBe(page.ink);
    expect(pane.paper).toBe(page.paper);
  });

  it('writes the second line of the two thinnest panes in ink', () => {
    expect([rolesFor(appearance, false, 'tabs').mute, rolesFor(appearance, false, 'top').mute]).toEqual([roles[appearance].ink, roles[appearance].ink]);
    expect(rolesFor(appearance, false, 'side').mute).not.toBe(roles[appearance].ink);
  });

  it('keeps what more contrast asks for: the darkest second line, and lines that stand out', () => {
    const firm = rolesFor(appearance, true, 'panel');
    expect(firm.mute).toBe(rolesFor(appearance, true).mute);
    expect(firm.hair).toBe(rolesFor(appearance, true).hair);
    expect(firm.glassPlain).toBe(roles[appearance].raised);
    // The pane is solid then, and a field in it still has a ground of its own.
    expect(firm.field).toBe(roles[appearance].fill);
    expect(contrastRatio(firm.mute, firm.field)).toBeGreaterThanOrEqual(4.5);
  });

  it('is lit at its edge, at the head above all, and casts a soft shadow', () => {
    const edges = glassEdges('panel', appearance);
    expect(edges.startsWith('0px 0px 0px 0.5px')).toBe(true);
    expect(edges).toContain('inset 0px 1.5px 1px -0.5px');
    expect(edges.endsWith(recipe.float)).toBe(true);
    // The apps read lengths with their unit.
    expect(edges.replace(/rgba\([^)]*\)/g, '').match(/(^|\s)-?[\d.]+(?=\s|,|$)/g)).toBeNull();
    expect(glassSheen(appearance)).toMatch(/^linear-gradient\(180deg, rgba\(255,255,255,0\.\d+\) 0%, rgba\(255,255,255,0\) 34%\)$/);
  });

  it('casts no shadow at the side of the window, where a light stands behind it', () => {
    const edges = glassEdges('side', appearance);
    expect(edges.split(/, (?![^(]*\))/).every((one) => one.startsWith('inset '))).toBe(true);
    expect(glassEdges('panel', appearance)).toContain(edges);
  });

  it('gives the rail a line and a shadow, because the page it stands beside is as white as it is', () => {
    const edges = glassEdges('side', appearance, true);
    expect(edges.startsWith('0px 0px 0px 0.5px')).toBe(true);
    expect(edges.endsWith(recipe.float)).toBe(true);
  });

  it('leaves the title below a phone’s bar as it is: the shadow there greys no word of it', () => {
    const edges = glassEdges('top', appearance);
    expect(edges.endsWith(recipe.headFloat)).toBe(true);
    // Dark words lose nothing in a shadow, light ones do. The first line of a title stands 14 points below the bar.
    const reach = [...recipe.headFloat.matchAll(/0px (\d+)px (\d+)px (-?\d+)px/g)].map(([, down, blur, spread]) => Number(down) + Number(blur) + Number(spread));
    if (appearance === 'dark') expect(Math.max(...reach)).toBeLessThanOrEqual(14);
  });

  it('fades the page under a phone’s bar enough for the way back to be seen, which has no pane of its own', () => {
    const c = rolesFor(appearance, false);
    // The arrow ends 42 points down a strip of 80, which is whole for its first tenth and then thins out evenly.
    const [r, g, b] = parseColor(c.paper);
    const strip = `rgba(${r},${g},${b},${recipe.veil * (1 - (42 / 80 - 0.1) / 0.9)})`;
    for (const under of beneath(appearance)) expect(contrastRatio(c.ink, over(strip, under)), under).toBeGreaterThanOrEqual(3);
  });

  it('has a rim that is bright on the side of the light and across from it, and turns with the light', () => {
    const rim = glassRim(appearance);
    expect(rim.startsWith('conic-gradient(from var(--light, 318deg), ')).toBe(true);
    expect(rim.split(recipe.rim.bright)).toHaveLength(4);
  });
});

describe('the bend', () => {
  it('is where it can be seen: in a phone’s bars with a trace of colour, in the sidebar without, and not under a panel, which is blurred too far', () => {
    expect(glassBend).toEqual({ side: { parting: 0 }, tabs: { parting: 0.13 }, top: { parting: 0.13 }, panel: null });
    // A panel is the one that blurs further than its edge would bend.
    expect(GLASS_KINDS.filter((kind) => liquidGlass.light.panes[kind].blur > 20)).toEqual(['panel']);
  });
});

describe.each<Appearance>(['light', 'dark'])('the orange action, %s', (appearance) => {
  const { ground, held, edges } = litAction[appearance];
  const shades = (of: string) => of.match(/#[0-9A-F]{6}/g)!;

  it('keeps the brand’s orange, and its words are read on every shade of it', () => {
    expect(ground).toContain('#FF5F1A 100%');
    for (const of of [ground, held]) for (const shade of shades(of)) expect(contrastRatio(roles[appearance].onAccent, shade)).toBeGreaterThanOrEqual(4.5);
  });

  it('is darker under a pointer', () => {
    const light = (of: string) => shades(of).map((shade) => contrastRatio(shade, '#000000'));
    const [rest, now] = [light(ground), light(held)];
    for (const [i, one] of rest.entries()) expect(now[i]!).toBeLessThan(one);
  });

  it('is lit in light, and flat in dark', () => {
    expect(new Set(shades(ground)).size).toBe(appearance === 'light' ? 2 : 1);
    expect(edges === undefined).toBe(appearance === 'dark');
  });
});
