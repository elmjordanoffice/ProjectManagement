import { describe, expect, it } from 'vitest';
import { layoutWeb, webLines, type WebPromise } from './web';

const side = () => 68;
const promise = (id: string, before: string[] = [], after: string[] = [], height = 88): WebPromise => ({ id, height, before, after });
const middle = (p: { y: number; height: number }) => p.y + p.height / 2;

describe('who waits on whom', () => {
  it('gives each promise the room its neighbours need, and stands them at its middle', () => {
    const web = layoutWeb([promise('a', ['x', 'y', 'z'], ['q']), promise('b', ['w'])], side, { gap: 26 });
    expect(web.height).toBe(68 * 3 + 26 + 88);
    expect(middle(web.promises[0]!)).toBe(102);
    expect(web.before.map((p) => p.y)).toEqual([0, 68, 136, 68 * 3 + 26 + 10]);
    expect(middle(web.after[0]!)).toBe(102);
  });

  it('stands a neighbour once, and reaches it with a second line', () => {
    const web = layoutWeb([promise('a', ['x']), promise('b', ['x'])], side);
    expect(web.before.map((p) => p.id)).toEqual(['x']);
    expect(web.lines.map((l) => [l.first, l.then])).toEqual([['x', 'a'], ['x', 'b']]);
    expect(web.lines[1]!.from).toBe(middle(web.before[0]!));
  });

  it('says that a promise follows the one over it instead of repeating it at the side', () => {
    const web = layoutWeb([promise('a', [], ['b', 'q']), promise('b', ['a'], [])], side);
    expect(web.promises.map((p) => p.follows)).toEqual([false, true]);
    expect(web.before).toEqual([]);
    expect(web.after.map((p) => p.id)).toEqual(['q']);
  });

  it('keeps blocks and neighbours from standing on one another', () => {
    const web = layoutWeb([promise('a', ['1', '2'], ['3', '4', '5'], 110), promise('b', ['6'], ['7'], 90), promise('c', [], ['8', '9'])], (_, id) => 50 + Number(id) * 4, { gap: 26, apart: 6 });
    for (const places of [web.promises, web.before, web.after]) {
      places.slice(1).forEach((p, i) => expect(p.y).toBeGreaterThanOrEqual(places[i]!.y + places[i]!.height));
    }
    const last = Math.max(...[...web.promises, ...web.before, ...web.after].map((p) => p.y + p.height));
    expect(last).toBeLessThanOrEqual(web.height);
  });

  it('is nothing for nobody', () => {
    expect(layoutWeb([], side)).toEqual({ promises: [], before: [], after: [], lines: [], height: 0 });
  });

  it('draws late lines red and over the others, and fades what isn’t looked at', () => {
    const { lines } = layoutWeb([promise('a', ['x', 'y'])], side);
    const shapes = webLines(lines, 76, { late: (id) => id === 'x', lit: 'y' });
    expect(shapes.map((s) => [s.line, s.width, s.opacity])).toEqual([['planned', 1.5, undefined], ['late', 2.5, 0.2]]);
    expect(shapes[0]!.d.startsWith('M0 ')).toBe(true);
    expect(shapes[0]!.d.includes(' 76 ')).toBe(true);
  });
});
