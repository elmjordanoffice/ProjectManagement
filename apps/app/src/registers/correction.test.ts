import { describe, expect, it } from 'vitest';
import { again, beganAt, clashes, judged, letGo, saved, sends, set, settled, tell, toSend, versionFor } from './correction';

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

  it('stands as it was written until the record has been read again, also where something was typed since', () => {
    const part = { response: 'Ask Rami for a day' };
    const read = { ...one, ...part };
    const waits = sends(set(start, part, one), part, 1);
    expect(settled(waits, 1, one)).toBe(waits);
    expect({ ...one, ...waits.mine }).toEqual(read);
    expect(settled(waits, 2, read)).toEqual(beganAt(2, read));
    const typed = sends(set(set(start, part, one), { response: 'Ask Rami for two days' }, one), part, 1);
    expect(settled(typed, 1, one)).toBe(typed);
    const on = settled(typed, 2, read);
    expect(toSend(on, read)).toEqual({ response: 'Ask Rami for two days' });
    expect(clashes(on, read)).toEqual([]);
  });

  it('opened once more, is told of what changed since, so both stand there and the next press has seen them', () => {
    const mine = set(start, { response: 'Ask Rami for a day' }, one);
    const back = again(mine, 4, theirs);
    expect(toSend(back, theirs)).toEqual({ response: 'Ask Rami for a day' });
    expect(clashes(back, theirs)).toEqual(['response']);
    expect(versionFor(back, 4, theirs)).toBe(4);
    // Saved just before the panel was closed: nothing of it comes back, whoever changed it since.
    const gone = again({ ...mine, sent: { part: { response: 'Ask Rami for a day' }, over: 1 } }, 4, theirs);
    expect(toSend(gone, theirs)).toEqual({});
    expect(clashes(gone, theirs)).toEqual([]);
  });

  it('of something new goes on from what the form starts with today', () => {
    const mine = set(beganAt(0, one), { title: 'The client is late' }, one);
    const today = { ...one, owner: 'hana' };
    const back = again(mine, 0, today);
    expect(clashes(back, today)).toEqual([]);
    expect({ ...today, ...back.mine }).toEqual({ ...today, title: 'The client is late' });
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

describe('what a person judges by in a panel that takes one decision', () => {
  const [a, b] = [{ id: 'a', version: 3 }, { id: 'b', version: 1 }];
  const opened = { of: a, refused: false };

  it('is the record that is shown: another one in the same panel is sent under its own name and version', () => {
    expect(judged(opened, b)).toEqual({ of: b, refused: false });
    // What was refused of the one before isn't said of this one, whichever is newer.
    expect(judged({ of: a, refused: true }, b)).toEqual({ of: b, refused: false });
    expect(judged({ of: b, refused: true }, a)).toEqual({ of: a, refused: false });
  });

  it('stays as it was when the panel opened, until the server refused it and it has been read again', () => {
    const newer = { ...a, version: 4 };
    expect(judged(opened, newer)).toBe(opened);
    const refused = { of: a, refused: true };
    expect(judged(refused, a)).toBe(refused);
    expect(judged(refused, newer)).toEqual({ of: newer, refused: false });
  });
});
