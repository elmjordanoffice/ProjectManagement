import { describe, expect, it } from 'vitest';
import { readyWord } from './ready';

describe('readyWord (UX-46)', () => {
  it('says Ready when nothing it waits for is unfinished, and Waiting when something is', () => {
    expect(readyWord({ status: 'not_started', ready: true, waiting: false, late: false })).toBe('ready');
    expect(readyWord({ status: 'not_started', ready: false, waiting: true, late: false })).toBe('waiting');
  });

  it('says nothing for a late task that could start, nor for a finished one, nor for one started early', () => {
    expect(readyWord({ status: 'in_progress', ready: false, waiting: false, late: false })).toBeNull();
    expect(readyWord({ status: 'in_progress', ready: true, waiting: false, late: true })).toBeNull();
    expect(readyWord({ status: 'done', ready: true, waiting: false, late: false })).toBeNull();
  });

  it('still says Waiting for a late task held up by unfinished work', () => {
    expect(readyWord({ status: 'not_started', ready: false, waiting: true, late: true })).toBe('waiting');
  });
});
