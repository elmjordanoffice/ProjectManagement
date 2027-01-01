import { describe, expect, it } from 'vitest';
import { chainWords, commitmentPageWords, howFarText, mineDayWords, scheduleWords, startedText } from './index';

const TODAY = '2027-03-10';
const bare = (text: string) => text.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(/\u00a0/g, ' ');

describe('how much of a piece of work is done', () => {
  it('says that work has started where nobody has said how far it is', () => {
    expect(howFarText('en', '{percent} done', 1)).toBe('Started');
    expect(howFarText('en', '{percent} done', 1, true)).toBe('started');
    expect(howFarText('ar', 'اكتمل {percent}', 1)).toBe('بدأ العمل');
  });

  it('says every figure that somebody gave', () => {
    for (const given of [0, 2, 10, 50, 99, 100]) {
      expect(startedText('en', given)).toBeNull();
      expect(bare(howFarText('en', '{percent} done', given))).toBe(`${given}% done`);
    }
  });

  it('is the same on every page', () => {
    expect(scheduleWords('en', TODAY).share(1)).toBe('Started');
    expect(scheduleWords('en', TODAY).share(1, true)).toBe('started');
    expect(mineDayWords('en', TODAY).percent(1)).toBe('Started');
    expect(chainWords('en', TODAY).done(0.01)).toBe('started');
    expect(commitmentPageWords('en', TODAY).percentDone(1)).toBe('Started');
    expect(bare(chainWords('en', TODAY).done(0.6))).toBe('60% done');
  });
});
