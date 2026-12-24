import { describe, expect, it } from 'vitest';
import { folding, rests, unfolded, type Folding } from './folding';

const page = { end: 2000, seen: 600, height: 80 };
/** The page scrolled from `from` to `to`, in steps of 8 as a finger does. */
function scroll(was: Folding, to: number, at = page): Folding {
  let now = was;
  const step = to > was.y ? 8 : -8;
  while (now.y !== to) now = folding(now, { ...at, y: step > 0 ? Math.min(now.y + step, to) : Math.max(now.y + step, to) });
  return now;
}

describe('folding', () => {
  it('leaves the bars whole near the top, and for a small move further down', () => {
    expect(scroll(unfolded(0, page.end), 120).away).toBe(0);
    expect(scroll(unfolded(600, page.end), 624).away).toBe(0);
  });

  it('then takes the bar out with the finger, point for point, until it is gone', () => {
    expect(scroll(unfolded(0, page.end), 150).away).toBe(30);
    expect(scroll(unfolded(600, page.end), 664).away).toBe(40);
    expect(scroll(unfolded(600, page.end), 900).away).toBe(80);
  });

  it('brings it back with the finger after 12 points up', () => {
    const gone = scroll(unfolded(600, page.end), 900);
    expect(scroll(gone, 888).away).toBe(80);
    expect(scroll(gone, 868).away).toBe(60);
    expect(scroll(gone, 780).away).toBe(0);
  });

  it('has it whole again at the top, however fast the page comes there', () => {
    const gone = scroll(unfolded(0, page.end), 208);
    expect(gone.away).toBe(80);
    expect(scroll(gone, 104).away).toBe(0);
    expect(folding(gone, { ...page, y: 0 }).away).toBe(0);
    expect(folding(gone, { ...page, y: -40 }).away).toBe(0);
  });

  it('has the bars come back at the end of the page', () => {
    expect(scroll(unfolded(1000, page.end), 1950).whole).toBe(false);
    const end = scroll(unfolded(1000, page.end), 1970);
    expect(end.whole).toBe(true);
    expect(rests(end, page.height)).toBe(0);
  });

  it('never folds them over a short page', () => {
    expect(scroll(unfolded(0, page.end), 290, { ...page, end: 290 }).away).toBe(0);
  });

  it('has them whole where the page was put somewhere: at its top, or at the place it was left', () => {
    expect(folding(unfolded(0, page.end), { ...page, y: 900 })).toMatchObject({ away: 0, whole: true, y: 900 });
    expect(folding(scroll(unfolded(0, page.end), 900), { ...page, y: 0 })).toMatchObject({ away: 0, whole: true });
    // Less than a window down, only whoever put it there can say that nobody scrolled.
    expect(folding(unfolded(0, page.end), { ...page, y: 400, put: true })).toMatchObject({ away: 0, whole: true, y: 400 });
    expect(folding(unfolded(0, page.end), { ...page, y: 400 })).toMatchObject({ away: 80, whole: false });
  });

  it('leaves them as they are where a drawing above grew or shrank and the browser held the words in their place', () => {
    const grown = folding(unfolded(600, page.end), { ...page, end: 2218, y: 696 });
    expect(grown).toMatchObject({ away: 0, y: 696, from: 696 });
    // A finger after it is measured from there.
    expect(scroll(grown, 736, { ...page, end: 2218 }).away).toBe(16);
    const gone = scroll(unfolded(600, page.end), 900);
    expect(folding(gone, { ...page, end: 1900, y: 800 })).toMatchObject({ away: 80, whole: false, y: 800 });
    // A page that grew by less than it moved was scrolled as well.
    expect(folding(unfolded(600, page.end), { ...page, end: 2040, y: 696 }).away).toBe(72);
  });

  it('goes to the nearer of its two places when the finger stops halfway', () => {
    expect(rests(scroll(unfolded(600, page.end), 658), page.height)).toBe(0);
    expect(rests(scroll(unfolded(600, page.end), 666), page.height)).toBe(80);
  });
});
