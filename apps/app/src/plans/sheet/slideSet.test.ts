import { describe, expect, it } from 'vitest';
import { saidOn, slideSet } from './slideSet';

describe('how a slide is set', () => {
  it('is the same slide at every width: its letters are a share of it', () => {
    const [wide, narrow] = [slideSet(1120, 1, 0, 'en'), slideSet(560, 1, 0, 'en')];
    expect(wide.title.fontSize).toBeCloseTo(narrow.title.fontSize * 2);
    expect(wide.line.fontSize).toBeCloseTo(narrow.line.fontSize * 2);
    expect(wide.title.fontSize).toBeCloseTo(1120 / 15);
    expect(wide.height).toBe(630);
    expect([wide.loose, narrow.loose]).toEqual([false, false]);
  });

  it('holds a title and two lines on a phone in letters that can be read', () => {
    const phone = slideSet(350, 1, 0, 'en');
    expect(phone.line.fontSize).toBeGreaterThanOrEqual(13);
    expect(phone.loose).toBe(false);
    expect(phone.title.lineHeight * 2 + phone.gap + phone.line.lineHeight * 2 + phone.between).toBeLessThan(phone.room);
  });

  it('has a smaller step for more words, and below it says what is still too tall in a slide’s own letters', () => {
    const [first, second] = [slideSet(546, 1, 0, 'en'), slideSet(546, 1, 1, 'en')];
    expect(second.line.fontSize).toBeLessThan(first.line.fontSize);
    const phone = slideSet(350, 1, 1, 'en');
    expect([phone.loose, phone.line.fontSize]).toEqual([true, 13]);
    expect(phone.own).toBeLessThan(1);
  });

  it('grows with the reader’s text size, and is then as tall as its words', () => {
    const large = slideSet(350, 2, 0, 'ar');
    expect(large.line.fontSize).toBeGreaterThanOrEqual(26);
    expect(large.loose).toBe(true);
  });

  it('says more with each point, however short', () => {
    expect(saidOn({ title: 'Key dates', points: ['', ''] })).toBeGreaterThan(saidOn({ title: 'Key dates', points: [''] }));
  });
});
