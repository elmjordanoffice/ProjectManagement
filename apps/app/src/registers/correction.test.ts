import { describe, expect, it } from 'vitest';
import { beganAt, clashes, letGo, saved, set, tell, toSend, versionFor } from './correction';

const one = { title: 'Hosting is late', response: 'Ask Rami', owner: 'layla' as string | null, rating: { likelihood: 3, impact: 4 } };
const theirs = { ...one, response: 'Write to the client' };
const start = beganAt(1, one);

describe('what a person corrects while somebody else does', () => {
  it('sends only what the person set, and nothing that says what stands already', () => {
    expect(toSend(start, one)).toEqual({});
    expect(toSend(set(start, { response: 'Ask Rami for a day', owner: 'layla' }, one), one)).toEqual({ response: 'Ask Rami for a day' });
    // Set back by hand, with a space at its end, and a rating chosen again.
    expect(toSend(set(start, { title: 'Hosting is late ', rating: { likelihood: 3, impact: 4 } }, one), one)).toEqual({});
    expect(toSend(set(start, { owner: null }, one), one)).toEqual({ owner: null });
  });

  it('where somebody changed another thing, goes to the server as the record stands now, and leaves theirs out', () => {
    const mine = set(start, { title: 'Hosting is very late' }, one);
    expect(clashes(mine, theirs)).toEqual([]);
    expect(versionFor(mine, 2, theirs)).toBe(2);
    expect(toSend(mine, theirs)).toEqual({ title: 'Hosting is very late' });
  });

  it('where somebody changed the same thing, is refused once, says what they changed, and then takes its place', () => {
    const mine = set(start, { response: 'Ask Rami for a day' }, one);
    const now = { ...theirs, owner: 'hana' };
    expect(clashes(mine, now)).toEqual(['response']);
    expect(versionFor(mine, 2, now)).toBe(1);
    const told = tell(mine, 2, now);
    expect(told.news).toEqual({ both: ['response'], theirs: ['owner'] });
    // What stands stays under the field, and the next press has seen it.
    expect(clashes(told.held, now)).toEqual(['response']);
    expect(versionFor(told.held, 2, now)).toBe(2);
    // Changed once more before that press: it hasn't been seen.
    expect(versionFor(told.held, 3, { ...now, response: 'Call the client' })).toBe(2);
  });

  it('is told of nothing new where both wrote the same', () => {
    const mine = set(start, { response: 'Write to the client' }, one);
    expect(clashes(mine, theirs)).toEqual([]);
    expect(tell(mine, 2, theirs).news).toEqual({ both: [], theirs: [] });
  });

  it('once it is saved lets go of what still says so, and keeps what was typed since over the record as it is now', () => {
    const sent = { response: 'Ask Rami for a day' };
    const mine = set(start, sent, one);
    const kept = { ...one, ...sent };
    expect(saved(mine, sent, 2, kept)).toEqual(beganAt(2, kept));
    const on = saved(set(mine, { response: 'Ask Rami for a day or two' }, one), sent, 2, kept);
    expect(toSend(on, kept)).toEqual({ response: 'Ask Rami for a day or two' });
    // Their own first change isn't somebody else's.
    expect(clashes(on, kept)).toEqual([]);
    expect(versionFor(on, 2, kept)).toBe(2);
    // What somebody else writes after it still is.
    expect(versionFor(on, 3, { ...kept, response: 'Call the client' })).toBe(2);
  });

  it('has seen what stood when a thing was first set, however late that was', () => {
    const mine = set(start, { response: 'Call Rami' }, theirs);
    expect(clashes(mine, theirs)).toEqual([]);
    expect(versionFor(mine, 2, theirs)).toBe(2);
    // Writing on changes nothing of what was seen.
    expect(clashes(set(set(start, { response: 'Ask' }, one), { response: 'Ask Rami for a day' }, theirs), theirs)).toEqual(['response']);
  });

  it('lets go of what a person set, for what stands', () => {
    const mine = letGo(set(start, { response: 'Ask Rami for a day', title: 'Hosting is very late' }, one), 'response');
    expect(clashes(mine, theirs)).toEqual([]);
    expect(toSend(mine, theirs)).toEqual({ title: 'Hosting is very late' });
  });
});
