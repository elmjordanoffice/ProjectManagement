import { describe, expect, it } from 'vitest';
import { Places } from './places';

/** A browser and the router's page: a press draws the page first and moves the browser after, the way back moves the browser first. */
function visit() {
  const entries: { id: string; path: string }[] = [{ id: 'e0', path: '/today' }];
  let at = 0;
  let made = 0;
  const places = new Places({ entry: () => entries[at]!.id, path: () => entries[at]!.path, address: () => `${entries[at]!.path}${entries[at]!.path.startsWith('/plan') ? '?view=table' : ''}` });
  places.at('/today');
  places.keep(0);
  return {
    places,
    /** A page is opened, and nothing scrolls or is pressed on it: it only looks once more when the browser is there. */
    press: (path: string) => {
      places.at(path);
      entries.splice(at + 1, Infinity, { id: `e${(made += 1)}`, path });
      at += 1;
      places.at(path);
    },
    open: (path: string) => {
      const here = places.at(path);
      const { y } = here;
      entries.splice(at + 1, Infinity, { id: `e${(made += 1)}`, path });
      at += 1;
      places.keep(y);
      return { here, y };
    },
    /** The page that opens takes the entry of the one before it. */
    sendOn: (path: string) => {
      places.at(path);
      entries[at]!.path = path;
      places.keep(0);
    },
    go: (by: number) => {
      at += by;
      return places.at(entries[at]!.path);
    },
  };
}

describe('where a person was', () => {
  it('comes back with the way back and the way forward, and a page that is opened starts at its top', () => {
    const { places, open, go } = visit();
    expect(open('/run/commitments').y).toBe(0);
    places.keep(2040);
    places.keep(2040, { find: 'a[href="/run/tasks/7"]', nth: 0, top: 310 });
    places.keep(2050);
    open('/run/tasks/7');
    places.keep(120);
    expect(go(-1)).toMatchObject({ y: 2050, back: true, pressed: { find: 'a[href="/run/tasks/7"]', top: 300 } });
    expect(go(1)).toMatchObject({ y: 120, back: true });
    expect(open('/run/commitments').here).toMatchObject({ y: 0, back: false });
  });

  it('stays the same while the page before is drawn again on the way to the next', () => {
    const { places, open, go } = visit();
    const { here } = open('/run/commitments');
    places.keep(700);
    places.inSpace('run');
    open('/plan');
    places.goTo('run');
    const next = places.at('/run/commitments');
    const again = places.at('/plan');
    expect(again.back).toBe(false);
    expect(places.at('/run/commitments')).toBe(next);
    expect(next.y).toBe(700);
    expect(next.from).toBe('/plan');
    expect(go(-1)).toMatchObject({ y: here.y, back: true });
  });

  it('comes back also from a page that nothing was noted on', () => {
    const { places, open, press, go } = visit();
    open('/plan');
    places.keep(1078);
    press('/plan/rehearsal');
    expect(go(-1)).toMatchObject({ y: 1078, back: true });
  });

  it('is one place for each time a page was opened, not one for its address', () => {
    const { places, open, go } = visit();
    open('/run/commitments');
    places.keep(300);
    open('/run/tasks');
    open('/run/commitments');
    places.keep(900);
    expect(go(-1).path).toBe('/run/tasks');
    expect(go(-1).y).toBe(300);
  });

  it('is one for a list and one for its entry, where both have the same path', () => {
    const { places, open, go } = visit();
    open('/plan/risks');
    places.keep(900);
    open('/plan/risks');
    expect(places.at('/plan/risks')).toMatchObject({ back: false });
    places.keep(40);
    expect(go(-1)).toMatchObject({ y: 900, back: true });
    expect(go(1)).toMatchObject({ y: 40, back: true });
  });

  it('keeps what a page keeps of itself apart for each', () => {
    const { open, go } = visit();
    open('/plan/schedule').here.own.set('folded', ['a']);
    open('/today');
    expect(open('/plan/schedule').here.own.size).toBe(0);
    go(-1);
    expect(go(-1).own.get('folded')).toEqual(['a']);
  });

  it('keeps what was pressed, and what the page keeps of itself, where a table fills the page and nothing scrolls it as a whole', () => {
    const { places, open, go } = visit();
    const { here } = open('/plan/decisions/table');
    here.own.set('table', { sort: 'question' });
    places.keep(null, { find: '[data-row="d3"]', nth: 0, top: 300 });
    places.keep(null);
    open('/plan/decisions/d3');
    const back = go(-1);
    expect(back).toMatchObject({ y: 0, back: true, pressed: { find: '[data-row="d3"]', top: 300 } });
    expect(back.own.get('table')).toEqual({ sort: 'question' });
  });

  it('isn’t written while the browser is between two pages', () => {
    const { places, open } = visit();
    open('/run/commitments');
    places.keep(300);
    // The next page is drawn, and the browser isn't on it yet: what scrolls now is the page that goes.
    places.at('/run/tasks');
    places.keep(40);
    expect(places.at('/run/tasks').y).toBe(0);
  });

  it('knows whether the browser’s way back leads to a page, also after a page that sent the person on', () => {
    const { places, open, go, sendOn } = visit();
    open('/plan');
    open('/plan/risks');
    expect(places.cameFrom('/plan?at=today')).toBe(true);
    expect(places.cameFrom('/today')).toBe(false);
    // A list and its entry.
    open('/plan/risks');
    places.at('/plan/risks');
    expect(places.cameFrom('/plan/risks')).toBe(true);
    go(-1);
    expect(places.cameFrom('/plan')).toBe(true);
    sendOn('/plan/decisions');
    expect(places.cameFrom('/plan')).toBe(true);
    expect(places.cameFrom('/plan/risks')).toBe(false);
  });

  it('a space’s tab leads to its last page, where it was left', () => {
    const { places, open } = visit();
    open('/plan/schedule');
    places.inSpace('plan');
    places.keep(500);
    open('/today');
    expect(places.lastIn('plan')).toBe('/plan/schedule?view=table');
    expect(places.lastIn('contract')).toBeNull();
    places.goTo('plan');
    expect(open('/plan/schedule').y).toBe(500);
    open('/today');
    // From a link it is a page that is opened.
    expect(open('/plan/schedule').y).toBe(0);
  });

  it('knows nothing after it has forgotten', () => {
    const { places, open, go } = visit();
    open('/plan/schedule');
    places.inSpace('plan');
    places.keep(500);
    open('/today');
    places.forget();
    expect(places.lastIn('plan')).toBeNull();
    expect(go(-1)).toMatchObject({ y: 0, back: false });
  });
});
