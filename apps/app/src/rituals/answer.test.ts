import { describe, expect, it } from 'vitest';
import { holdsDay, lineSent, NOTHING_SAID, nothingTyped, rowSent, saidMeanwhile, saysNothing, typing, whyOf, withTyped, type DayTyped, type SaidToday } from './answer';

const now: SaidToday = {
  version: 3,
  todayLine: 'Drawing the opening hours.',
  stuck: [
    { taskId: 'hours', line: 'Waiting for the branch hours.' },
    { taskId: 'map', line: 'The map has no key yet.' },
  ],
};
const untouched = { line: null, stuck: {} };

describe('an answer to the stand-up, saved whole', () => {
  it('goes over the answer as it is now, and keeps every field nobody typed in', () => {
    expect(withTyped(now, untouched)).toEqual(now);
    expect(withTyped(now, { line: null, stuck: { hours: ' They come on Thursday. ' } })).toEqual({ ...now, stuck: [{ taskId: 'hours', line: 'They come on Thursday.' }, now.stuck[1]] });
    expect(withTyped(now, { line: 'Testing the hours.', stuck: { scan: 'No scanner.' } })).toEqual({ version: 3, todayLine: 'Testing the hours.', stuck: [...now.stuck, { taskId: 'scan', line: 'No scanner.' }] });
  });

  it('takes away what was emptied, or said not to be stuck, and nothing else', () => {
    expect(withTyped(now, { line: '  ', stuck: { hours: null, map: ' ' } })).toEqual({ version: 3, todayLine: null, stuck: [] });
    expect(withTyped(NOTHING_SAID, untouched)).toEqual(NOTHING_SAID);
    expect([whyOf(now, 'map'), whyOf(now, 'scan')]).toEqual(['The map has no key yet.', null]);
  });

  it('is nothing to save until a line, something stuck or how sure they are is said', () => {
    expect(saysNothing(NOTHING_SAID, false)).toBe(true);
    expect(saysNothing(withTyped(NOTHING_SAID, { line: '  ', stuck: { a: ' ' } }), false)).toBe(true);
    expect(saysNothing(NOTHING_SAID, true)).toBe(false);
    expect(saysNothing(withTyped(NOTHING_SAID, { line: 'Nothing today', stuck: {} }), false)).toBe(false);
    expect(saysNothing(withTyped(NOTHING_SAID, { line: null, stuck: { a: 'The hours are missing' } }), false)).toBe(false);
  });

  it('shows what somebody else wrote meanwhile only beside other words being typed over it', () => {
    expect(saidMeanwhile('Theirs.', null, 'Mine.')).toBe('Theirs.');
    expect(saidMeanwhile('Theirs.', 'As it was.', '')).toBe('Theirs.');
    // Nobody typed, nobody wrote, it was taken away, or both say the same.
    for (const [said, before, typed] of [['Theirs.', null, null], ['As it was.', 'As it was.', 'Mine.'], [null, 'As it was.', 'Mine.'], ['Mine.', null, 'Mine. ']] as const) expect(saidMeanwhile(said, before, typed)).toBeNull();
  });
});

describe('what is typed of a day and not sent', () => {
  const day = nothingTyped('2027-02-01');
  const row = (said: string | null, words: string): DayTyped => ({ ...day, rows: { hours: { said, words } } });

  it('knows what each field began from, however much is typed in it', () => {
    const first = typing(null, 'Dra', 'As it was.');
    expect(typing(first, 'Drawing', 'Theirs.')).toEqual({ words: 'Drawing', over: 'As it was.' });
  });

  it('waits where something is stuck, or where a risk has words, and not where a word was only pressed', () => {
    expect([row('stuck', ''), row('at_risk', 'A day of Rami’s'), { ...day, line: typing(null, '', 'Mine.') }].map(holdsDay)).toEqual([true, true, true]);
    expect([day, row('at_risk', ' '), row('sure', 'No longer asked'), row(null, 'Taken back')].map(holdsDay)).toEqual([false, false, false, false]);
  });

  it('lets go of what was sent, and keeps what was typed since', () => {
    expect(rowSent(row('at_risk', 'A day of Rami’s '), 'hours', 'A day of Rami’s').rows).toEqual({});
    expect(rowSent(row('at_risk', 'Two days'), 'hours', 'A day').rows).toEqual({ hours: { said: 'at_risk', words: 'Two days' } });
    const typed = { ...day, line: typing(null, 'Testing it, and the map.', null) };
    expect(lineSent(typed, 'Testing it, and the map.').line).toBeNull();
    expect(lineSent(typed, 'Testing it.').line).toEqual({ words: 'Testing it, and the map.', over: 'Testing it.' });
  });
});
