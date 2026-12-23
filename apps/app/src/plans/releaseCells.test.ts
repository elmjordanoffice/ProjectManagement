import { describe, expect, it } from 'vitest';
import { releaseCell } from './releaseCells';

const nb = (s: string) => s.replace(/ /g, '\u00a0');
/** A span wraps between its words, each number on the line of the word before it. */
const span = (s: string) => s.replace(/ (?=[0-9])/g, '\u00a0');

describe('the plan set’s releases in the reader’s language', () => {
  it('says a plan drafted in English again in Arabic, each word on one line with its number', () => {
    expect(releaseCell('ar', 'release', 'Release 1')).toBe(nb('الإصدار 1'));
    expect(releaseCell('ar', 'sprints', 'Sprints 1 to 6')).toBe(span('من الدورة 1 إلى الدورة 6'));
    expect(releaseCell('ar', 'sprints', 'Sprint 7')).toBe(nb('الدورة 7'));
    expect(releaseCell('ar', 'scope', '96 points')).toBe(nb('96 نقطة'));
    expect(releaseCell('ar', 'scope', '60 points')).toBe(nb('60 نقطة'));
    expect(releaseCell('ar', 'scope', '3 items')).toBe(nb('3 بنود'));
  });

  it('reads an Arabic plan back in English, as written then and now', () => {
    expect(releaseCell('en', 'release', 'الإصدار 2')).toBe(nb('Release 2'));
    expect(releaseCell('en', 'sprints', 'الدورات 7 إلى 10')).toBe(span('Sprints 7 to 10'));
    expect(releaseCell('en', 'sprints', 'من الدورة 7 إلى الدورة 10')).toBe(span('Sprints 7 to 10'));
    expect(releaseCell('en', 'scope', 'نقطتان')).toBe(nb('2 points'));
    expect(releaseCell('en', 'scope', '2.5 points')).toBe(nb('2.5 points'));
  });

  it('leaves the team’s own words, and every other column, as written', () => {
    expect(releaseCell('ar', 'release', 'Beta')).toBe('Beta');
    expect(releaseCell('ar', 'sprints', 'the first three')).toBe('the first three');
    expect(releaseCell('ar', 'milestone', 'Release 1')).toBe('Release 1');
  });
});
