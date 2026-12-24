import { describe, expect, it } from 'vitest';
import { NOTHING_SAID, saidMeanwhile, whyOf, withTyped, type SaidToday } from './answer';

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

  it('shows what somebody else wrote meanwhile only beside other words being typed over it', () => {
    expect(saidMeanwhile('Theirs.', null, 'Mine.')).toBe('Theirs.');
    expect(saidMeanwhile('Theirs.', 'As it was.', '')).toBe('Theirs.');
    // Nobody typed, nobody wrote, it was taken away, or both say the same.
    for (const [said, before, typed] of [['Theirs.', null, null], ['As it was.', 'As it was.', 'Mine.'], [null, 'As it was.', 'Mine.'], ['Mine.', null, 'Mine. ']] as const) expect(saidMeanwhile(said, before, typed)).toBeNull();
  });
});
