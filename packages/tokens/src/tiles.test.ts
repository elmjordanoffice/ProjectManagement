import { describe, expect, it } from 'vitest';
import type { Appearance } from './color';
import { contrastRatio, over, parseColor } from './contrast';
import { rolesFor, type Role } from './roles';
import { actionArrow, figureOf, leadLight, leadLights, LIGHT_FROM, pageLight, pageLightAnywhere, pageLights, placeColours, rolesOnTile, spaceOf, tileColours, tileColumns, tilePlace, tileSpace, tilesFrom, tilesMost, tileStyleOf, tileWidth, toneGround, type FigureSize, type TileSize, type TileTone } from './tiles';

const WORDS = 4.5;
const MARK = 3;
const TONES: TileTone[] = ['plain', 'lead', 'client', 'time', 'risk', 'agreed', 'late'];
const APPEARANCES: Appearance[] = ['light', 'dark'];

/** Every appearance, with and without more contrast asked for. */
const READERS = APPEARANCES.flatMap((appearance) => [false, true].map((firm) => [appearance, firm] as const));
const at = (say: string, words: string, ground: string, need: number) => expect(contrastRatio(words, ground), `${say}: ${words} on ${ground}`).toBeGreaterThanOrEqual(need);

/** Where a point of the lead tile stands in its light, over the tile's own colour. */
function lit(x: number, y: number, ground: string): string {
  // The first of them lies on top, as a browser lays them.
  return [...leadLights].reverse().reduce((under, light) => {
    const far = Math.hypot((x - light.x) / light.rx, (y - light.y) / light.ry);
    const alpha = light.strength * Math.max(0, 1 - far / light.out);
    return over(`rgba(${light.colour.join(',')},${alpha})`, under);
  }, ground);
}

describe.each(READERS)('the colours of tiles, %s, more contrast %s', (appearance, firm) => {
  const page = rolesFor(appearance, firm);

  it('lets the words of a page be read on its ground, where its light is strongest too', () => {
    const { under } = tileColours(appearance, 'plain', firm);
    const grounds = [under, ...(appearance === 'light' ? pageLights.map(({ colour, strength }) => over(`rgba(${colour.join(',')},${strength})`, under)) : [])];
    for (const ground of grounds) for (const role of ['ink', 'mute', 'lateInk', 'riskInk'] as const) at(role, page[role], ground, WORDS);
  });

  describe.each(TONES)('%s', (tone) => {
    const tile = tileColours(appearance, tone, firm);

    it.each(['tile', 'card'] as const)('as a %s: every word is read on it, its marks are seen, and so is the ring of the keyboard', (within) => {
      const c = rolesOnTile(appearance, tone, firm, within);
      expect(c.paper).toBe(toneGround(appearance, tone, within));
      for (const role of ['ink', 'mute', 'lateInk', 'riskInk', 'today', 'accentInk'] as const) at(role, c[role], c.paper, WORDS);
      for (const role of ['late', 'riskEdge', 'planned', 'control', 'focus'] as const) at(role, c[role], c.paper, MARK);
      at('onFaceUs', c.onFaceUs, c.faceUs, WORDS);
      for (const face of [c.faceClient, c.faceVendor]) at('onFace', c.onFace, face, WORDS);
      at('onLate', tile.onLate, c.late, WORDS);
      for (const words of ['clientInk', 'timeInk', 'agreedInk'] as const) at(words, tile[words], c.paper, WORDS);
    });

    it('its quiet button and its round arrow hold ink and a quieter word', () => {
      const c = rolesOnTile(appearance, tone, firm);
      for (const soft of [tile.soft, tile.softHover]) {
        const ground = over(soft, c.paper);
        at('ink', c.ink, ground, WORDS);
        at('mute', c.mute, ground, WORDS);
      }
    });
  });

  it('gives a quieter bar three to one or more on a tile of any tone', () => {
    for (const tone of TONES) {
      const { fade } = tileColours(appearance, tone, firm);
      for (const ground of [toneGround(appearance, tone), tileColours(appearance).under]) if (tone === 'plain' || ground === toneGround(appearance, tone)) at('fade', fade, ground, MARK);
    }
  });

  it('sets what is quiet, and what is pressed on the page’s own ground, apart from what they stand on', () => {
    for (const tone of TONES) for (const within of ['tile', 'card'] as const) {
      const c = rolesOnTile(appearance, tone, firm, within);
      if (within === 'tile' || (tone !== 'plain' && tone !== 'lead')) expect(c.quiet, `${tone} ${within}`).not.toBe(c.paper);
      for (const role of ['ink', 'mute'] as const) at(role, c[role], c.quiet, WORDS);
    }
    const c = rolesOnTile(appearance, 'plain', firm);
    const ground = tileColours(appearance, 'plain', firm, 'ground');
    expect(contrastRatio(ground.soft, ground.under)).toBeGreaterThan(1.1);
    for (const soft of [ground.under, ground.soft, ground.softHover]) for (const role of ['ink', 'mute', 'accentInk'] as const) at(role, c[role], soft, WORDS);
  });

  it('shows what is done, and what is late, on the tile and against what is still to come', () => {
    const c = rolesOnTile(appearance, 'plain', firm);
    const { done, track } = tileColours(appearance, 'plain', firm);
    at('done', done, c.paper, MARK);
    at('done', done, track, MARK);
    if (!firm) return;
    at('track', track, c.paper, MARK);
    expect(tileColours(appearance, 'plain', true).line).toBe(c.control);
  });

  it('reads every card of a stack: its name in ink, what stands beside it in the client’s colour, an answer on the front one', () => {
    const c = rolesOnTile(appearance, 'client', firm);
    const { stack, clientInk } = tileColours(appearance, 'client', firm);
    for (const card of [stack.far, stack.near, stack.front, stack.answer, stack.answerHover]) at('ink', c.ink, card, WORDS);
    for (const card of [stack.far, stack.near, stack.front]) at('clientInk', clientInk, card, WORDS);
    at('mute', c.mute, stack.front, WORDS);
    // The ring stands inside a card at the back, and round an answer on the front one.
    for (const card of [stack.far, stack.near, stack.front]) at('focus', c.focus, card, MARK);
  });
});

describe('the lead tile', () => {
  it('lets every word on it be read wherever it stands in the light', () => {
    const c = rolesOnTile('light', 'lead');
    // Words keep to the tile's padding: the narrowest one is 366 by 420, the widest 740 by 380.
    for (const [w, h, pad] of [[366, 420, 20], [740, 380, 28]] as const) {
      for (let x = pad; x <= w - pad; x += 8)
        for (let y = pad; y <= h - pad; y += 8) {
          const ground = lit(x / w, y / h, c.paper);
          at(`ink at ${x},${y}`, c.ink, ground, WORDS);
          // A quieter word starts clear of the corners, where the light is.
          if (y > h * 0.2 && y < h * 0.9) at(`mute at ${x},${y}`, c.mute, ground, WORDS);
          // How late a thing is stands in the rows of the tile, in its middle.
          if (y > h * 0.32 && y < h * 0.72) at(`lateInk at ${x},${y}`, c.lateInk, ground, WORDS);
        }
    }
  });

  it('is lit in light, turned over for Arabic, and a plain grey in dark', () => {
    expect(leadLight('light', false)).toContain('at 0% 110%, rgba(255,95,26,0.46) 0%, rgba(255,95,26,0) 62%');
    expect(leadLight('light', true)).toContain('at 100% 110%, rgba(255,95,26,0.46)');
    // Above the tile, and past its side: from the other one, as an Android phone takes no place below zero.
    expect(leadLight('light', false)).toContain('at left 46% bottom 120%, rgba(40,92,220,0.45)');
    expect(leadLight('light', true)).toContain('at right 104% bottom 110%, rgba(112,76,226,0.6)');
    for (const rtl of [false, true]) expect(leadLight('light', rtl)).not.toMatch(/-\d/);
    expect(leadLight('dark', false)).toBeUndefined();
    expect(pageLight('dark', { width: 1440, height: 900 }, false)).toBeUndefined();
  });

  it('puts the light of the page in its corners, on the reading side in both languages', () => {
    const window = { width: 1440, height: 900 };
    expect(pageLight('light', window, false)).toContain('at 160px 20px');
    expect(pageLight('light', window, false)).toContain('at 60px 880px');
    expect(pageLight('light', window, false)).toContain('at 1290px 10px');
    expect(pageLight('light', window, true)).toContain('at 1280px 20px');
    expect(pageLight('light', window, true)).toContain('at 150px 10px');
  });

  it('puts the same light in the same corners where the window isn’t known yet', () => {
    const window = { width: 1440, height: 900 };
    for (const rtl of [false, true]) {
      // Across first, then down: the browser takes a share of each from the window itself.
      const placed = pageLightAnywhere(rtl).replace(/ at (\S+|calc\([^)]+\)) (\S+|calc\([^)]+\)),/g, (_all, x: string, y: string) => {
        const at = (from: string, whole: number) => (from.startsWith('calc') ? `${whole - Number(/- (\d+)px/.exec(from)![1])}px` : from);
        return ` at ${at(x, window.width)} ${at(y, window.height)},`;
      });
      expect(placed).toBe(pageLight('light', window, rtl));
    }
  });
});

describe('dark', () => {
  it('has neutral greys only, and no tile with a colour of its own', () => {
    const { stack, under, soft, softHover, track, done, fade } = tileColours('dark');
    const greys = [under, soft, softHover, track, done, fade, ...Object.values(stack), ...TONES.flatMap((tone) => [toneGround('dark', tone), toneGround('dark', tone, 'card')])];
    for (const grey of greys) {
      const [r, g, b] = parseColor(grey);
      expect(Math.max(r, g, b) - Math.min(r, g, b), grey).toBeLessThanOrEqual(12);
    }
    expect(new Set(TONES.filter((tone) => tone !== 'lead').map((tone) => toneGround('dark', tone))).size).toBe(1);
  });

  it('still shows the lead tile first: a step lighter than the rest', () => {
    const { under } = tileColours('dark');
    expect(contrastRatio(toneGround('dark', 'lead'), under)).toBeGreaterThan(contrastRatio(toneGround('dark', 'plain'), under));
  });

  it('keeps every colour that says something softer than in light', () => {
    const chroma = (colour: string) => {
      const [r, g, b] = parseColor(colour);
      return Math.max(r, g, b) - Math.min(r, g, b);
    };
    for (const role of ['late', 'risk', 'today', 'faceClient'] as Role[]) expect(chroma(rolesFor('dark')[role] as string), role).toBeLessThan(chroma(rolesFor('light')[role] as string));
  });
});

describe('late', () => {
  it('is a clear step from the orange action, further than the brand’s own red is', () => {
    const hue = (colour: string) => {
      const [r, g, b] = parseColor(colour);
      const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
      return (((g - b) / (max - min)) * 60 + 360) % 360;
    };
    const apart = (a: string, b: string) => Math.min(Math.abs(hue(a) - hue(b)), 360 - Math.abs(hue(a) - hue(b)));
    for (const appearance of APPEARANCES) for (const role of ['late', 'lateInk'] as const) expect(apart(rolesFor(appearance)[role], '#FF5F1A')).toBeGreaterThanOrEqual(28);
    expect(apart('#D92D3A', '#FF5F1A')).toBeLessThan(24);
  });
});

describe('how tiles stand', () => {
  const sizes: TileSize[] = ['full', 'lead', 'beside', 'half', 'third', 'small'];
  const row = (width: number, gap: number, of: TileSize[], scale = 1) => of.reduce((sum, size) => sum + tileWidth(size, width, gap, scale), gap * (of.length - 1));

  it('takes twelve columns, six or two by the width the content gets, larger text counting as width taken away', () => {
    expect([366, 559, 560, 684, 899, 900, 1120].map((w) => tileColumns(w))).toEqual([2, 2, 6, 6, 6, 12, 12]);
    expect([tileColumns(1120, 1.3), tileColumns(1120, 2), tileColumns(684, 2)]).toEqual([6, 6, 2]);
  });

  it('are 1120 together in a window up to 1680, and take what a wider one has more, up to 1280', () => {
    expect([390, 1440, 1680, 1681, 1760, 1840, 1920, 2560].map(tilesMost)).toEqual([1120, 1120, 1120, 1121, 1200, 1280, 1280, 1280]);
  });

  it('start in the middle of their room, and in a wide window where a page starts that fills it, without a jump on the way there', () => {
    // The middle at 1680 is 128 in.
    const { start, end } = tilePlace.desktop;
    const from = (window: number) => tilesFrom(window, window - start - end);
    expect([1240, 1440, 1600, 1680, 1681, 1760, 1840, 1920, 2560].map(from)).toEqual([null, null, null, null, 127.25, 68, 8, 8, 8]);
  });

  it.each([1120, 1064, 903])('fills a row of %s without passing it', (width) => {
    for (const of of [['lead', 'beside'], ['half', 'half'], ['third', 'third', 'third'], ['full'], ['small', 'small', 'small', 'small'], ['beside', 'lead']] as TileSize[][]) {
      const taken = row(width, 14, of);
      expect(taken).toBeLessThanOrEqual(width);
      expect(taken).toBeGreaterThan(width - 1);
    }
  });

  it('gives the first two tiles a row each between a desktop and a phone, and halves and thirds stand by twos', () => {
    expect(row(684, 14, ['lead'])).toBeGreaterThan(683);
    expect(row(684, 14, ['beside'])).toBeGreaterThan(683);
    for (const of of [['half', 'half'], ['third', 'third'], ['small', 'small']] as TileSize[][]) {
      expect(row(684, 14, of)).toBeLessThanOrEqual(684);
      expect(row(684, 14, of)).toBeGreaterThan(683);
    }
  });

  it('gives every tile of a phone the whole width, but for the small ones, which share it until letters are large', () => {
    for (const size of sizes) expect(tileWidth(size, 366, 10), size).toBeCloseTo(size === 'small' ? 177.9 : 365.9, 1);
    expect(tileWidth('small', 366, 10, 2)).toBeCloseTo(365.9, 1);
  });

  it('keeps the drawing’s corners and spaces: 28, 24 and 14, and on a phone 26, 20 and 10', () => {
    expect([tileSpace.wide.radius, tileSpace.wide.pad, tileSpace.wide.gap]).toEqual([28, 24, 14]);
    expect([tileSpace.phone.radius, tileSpace.phone.pad, tileSpace.phone.gap]).toEqual([26, 20, 10]);
    expect([spaceOf('desktop'), spaceOf('tablet'), spaceOf('phone')]).toEqual([tileSpace.wide, tileSpace.wide, tileSpace.phone]);
  });
});

describe('the letters of a page of tiles', () => {
  it('are 15 for text and 17 for a tile’s name, never under 13, with Arabic’s own air and no tracking', () => {
    for (const layout of ['desktop', 'tablet', 'phone'] as const) {
      expect([tileStyleOf('body', 'en', layout).size, tileStyleOf('name', 'en', layout).size]).toEqual([15, 17]);
      for (const name of ['lead', 'title', 'name', 'body', 'note', 'small'] as const) {
        const [en, ar] = [tileStyleOf(name, 'en', layout), tileStyleOf(name, 'ar', layout)];
        expect(Math.min(en.size, ar.size)).toBeGreaterThanOrEqual(13);
        expect(ar.line).toBeGreaterThan(en.line);
        expect(ar.tracking).toBe(0);
      }
    }
  });
});

describe('letters twice the usual size', () => {
  it('keep their order: the page’s line, a group’s heading, a tile’s name', () => {
    const at200 = (name: 'lead' | 'title' | 'name', layout: 'desktop' | 'phone') => {
      const { size, grows = 2 } = tileStyleOf(name, 'en', layout);
      return size * Math.min(2, grows);
    };
    for (const layout of ['desktop', 'phone'] as const) {
      expect(at200('lead', layout)).toBeGreaterThan(at200('title', layout));
      expect(at200('title', layout)).toBeGreaterThan(at200('name', layout));
      expect(at200('name', layout)).toBe(34);
    }
  });
});

describe('the place a person is in', () => {
  it.each(READERS)('has its words and its icon read on its pill, in %s, more contrast %s', (appearance, firm) => {
    for (const on of ['side', 'tabs'] as const) {
      const { ground, words } = placeColours(appearance, on, firm);
      at(on, words, ground, firm ? 7 : WORDS);
    }
  });
});

describe('the orange action’s arrow', () => {
  it('is seen on its round, and the round on the orange', () => {
    const round = over(actionArrow.ground, '#FF5F1A');
    at('arrow', actionArrow.mark, round, MARK);
    at('round', round, '#FF5F1A', MARK);
  });
});

describe('figures', () => {
  it('are light only where they are large, and never light in dark', () => {
    for (const size of ['lead', 'tile', 'sum', 'day', 'round'] as FigureSize[])
      for (const layout of ['desktop', 'phone'] as const) {
        const [light, dark] = [figureOf(size, 'light', layout), figureOf(size, 'dark', layout)];
        if (light.size < LIGHT_FROM) expect(Number(light.weight), size).toBeGreaterThanOrEqual(400);
        else expect(light.weight).toBe('300');
        expect(Number(dark.weight), size).toBeGreaterThanOrEqual(400);
      }
  });

  it('gives up height in a low window, where the first action would go under the tab bar', () => {
    expect([figureOf('lead', 'light', 'desktop').size, figureOf('lead', 'light', 'phone', 844).size, figureOf('lead', 'light', 'phone', 553).size]).toEqual([104, 88, 72]);
    // A low window on a desktop has no tab bar.
    expect(figureOf('lead', 'light', 'desktop', 553).size).toBe(104);
  });
});
