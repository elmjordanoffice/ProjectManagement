import { describe, expect, it } from 'vitest';
import { canRead, stageOf, stepWords, unwritten, type ReadingState } from './reading';

const none: ReadingState = { documents: { parsed: 2, pending: 0 }, ai: { available: true, reason: null }, contextDocuments: 0, run: null, stands: false, stopped: null, counts: null } as unknown as ReadingState;
const run = (over: Partial<NonNullable<ReadingState['run']>> = {}) => ({ id: 'r', status: 'running', step: 'extract', errorCode: null, whole: true, ...over }) as NonNullable<ReadingState['run']>;
const counts = (over: Partial<NonNullable<ReadingState['counts']>> = {}) => ({ proposed: 0, confirmed: 0, corrected: 0, rejected: 0, findingsOpen: 0, questionsOpen: 0, ...over }) as NonNullable<ReadingState['counts']>;
const at = (over: Partial<ReadingState>) => stageOf({ ...none, ...over }, true);

describe('where a contract stands', () => {
  it('waits for a contract, then for a reader', () => {
    expect(stageOf(none, false)).toBe('none');
    expect(at({})).toBe('unread');
    expect(at({ documents: { parsed: 0, pending: 1 } })).toBe('reading');
  });

  it('says that it is being read until the first reading is done, whatever it has found so far', () => {
    expect(at({ run: run() })).toBe('reading');
    expect(at({ run: run({ step: 'issues' }), counts: counts({ proposed: 12 }) })).toBe('reading');
    expect(at({ run: run({ status: 'failed' }) })).toBe('failed');
  });

  it('keeps the facts of a reading that stopped partway, and says so until they are checked', () => {
    const stopped = { stands: true, stopped: 'issues' as const };
    expect(at({ ...stopped, run: run({ status: 'succeeded' }), counts: counts({ proposed: 12 }) })).toBe('partly');
    expect(at({ ...stopped, run: run({ status: 'succeeded' }), counts: counts({ confirmed: 12 }) })).toBe('read');
    // While it goes on from there, they can be checked.
    expect(at({ ...stopped, run: run({ status: 'running', step: 'issues' }), counts: counts({ proposed: 12 }) })).toBe('facts');
  });

  it('lets nothing that a second reading does take away what the first one found', () => {
    expect(at({ stands: true, run: run(), counts: counts({ confirmed: 30 }) })).toBe('read');
    expect(at({ stands: true, run: run({ status: 'failed' }), counts: counts({ confirmed: 30 }) })).toBe('read');
    expect(at({ stands: true, run: run(), counts: counts({ proposed: 3, confirmed: 30 }) })).toBe('facts');
  });

  it('is read again only where that can come to something', () => {
    const stopped = (errorCode: string) => ({ ...none, run: run({ status: 'failed', errorCode }) });
    expect(canRead(stopped('unavailable'))).toBe(true);
    expect(canRead({ ...none, ai: { available: false, reason: 'no_key' } } as ReadingState)).toBe(false);
    // The answers are written by hand, and none is for this contract.
    expect(canRead(stopped('recording_missing'))).toBe(false);
    expect([stopped('recording_missing'), stopped('unavailable'), { ...none, run: run() }].map(unwritten)).toEqual([true, false, false]);
    // Another file came since: it may be one of those that there are answers for.
    expect(canRead({ ...none, run: run({ status: 'failed', errorCode: 'recording_missing', whole: false }) })).toBe(true);
  });

  it('stands on dates that a person kept without any reading', () => {
    expect(at({ ai: { available: false, reason: 'no_key' }, counts: counts({ confirmed: 4 }) } as Partial<ReadingState>)).toBe('read');
    // Also where the reading itself never came to anything.
    expect(at({ run: run({ status: 'failed' }), counts: counts({ confirmed: 4 }) })).toBe('read');
    // The dates were all said not to be the project's.
    expect(at({ counts: counts({ rejected: 4 }) })).toBe('unread');
  });
});

describe('where a project without the contract’s file stands', () => {
  it('has nothing until a fact is written down by hand, and then stands on that', () => {
    expect(stageOf({ ...none, counts: counts({ rejected: 1 }) }, false)).toBe('none');
    expect(stageOf({ ...none, counts: counts({ confirmed: 1 }) }, false)).toBe('read');
    expect(stageOf({ ...none, counts: counts({ corrected: 2 }) }, false)).toBe('read');
  });
});

describe('what the reading is doing', () => {
  it('says each step that is under way, with what it has found', () => {
    const say = (over: Partial<ReadingState>) => stepWords('en', { ...none, ...over });
    expect(say({ run: run() })).toBe('Deputy is finding who owes what, and by when.');
    expect(say({ run: run({ step: 'issues' }), counts: counts({ proposed: 33 }) })).toMatch(/^33 facts found\./);
    expect(say({ run: run({ step: 'questions' }), counts: counts({ proposed: 33, findingsOpen: 4 }) })).toMatch(/4/);
    expect(say({ run: run({ step: 'questions' }), counts: counts({ proposed: 33 }) })).not.toMatch(/0/);
  });
});
