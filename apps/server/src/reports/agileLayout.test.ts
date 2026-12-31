/**
 * The release chart's marks in a report's files: a project in sprints names its periods by sprint, and one
 * in continuous flow, which has no sprints, by the day each week ends, as the app does (section 14.4). And the one count of a
 * sprint that closed, as its own page gives it.
 */
import { describe, expect, it } from 'vitest';
import { releasesLines, sprintsLines, type ShownFigures } from './agileLayout';
import type { ReleasesBlock, SprintsBlock } from './content';

/** The names of the periods a release chart's marks give, from the first chart the lines draw. */
function periods(locale: 'en' | 'ar', flow: boolean): string[] {
  const chart = releasesLines(locale, block(flow), shown, '2027-03-10').charts[0]!;
  if (chart.kind !== 'burnup') throw new Error('a release draws its progress');
  return (chart.words.sprints ?? []).map((s) => s.name);
}

const shown: ShownFigures = {
  raw: (key) => ({ done: 4, scope: 10, due: '2027-06-24' })[key as 'done' | 'scope' | 'due'] ?? null,
  text: (key) => String(({ done: 4, scope: 10, due: '24 June 2027' })[key as 'done' | 'scope' | 'due'] ?? ''),
};

const block = (flow: boolean): ReleasesBlock => ({
  key: 'releases',
  ...(flow ? { flow: true } : {}),
  rows: [{ id: 'r1', name: '', number: 1, unit: 'items', figures: { done: 'done', scope: 'scope', due: 'due' }, tags: [], source: null }],
  forecast: [
    {
      releaseId: 'r1',
      case: 'too_early',
      perSprint: null,
      lastThree: [],
      leftWithBefore: 6,
      sprintsNeeded: null,
      chart: { points: [{ day: '2027-03-17', scope: 10, done: 4, today: true }], likely: null, planned: null, due: '2027-06-24', sprints: [{ number: 1, endsOn: '2027-03-11' }, { number: 2, endsOn: '2027-03-18' }] },
    },
  ],
});

describe('a release chart’s periods in a report', () => {
  it('are sprints in sprints, and weeks named by the day they end in continuous flow', () => {
    expect(periods('en', false).every((name) => /^Sprint \d+$/.test(name))).toBe(true);
    expect(periods('en', true)).toEqual(['11 Mar', '18 Mar']);
    expect(periods('ar', true)).toEqual(['11 مارس', '18 مارس']);
  });
});

describe('a sprint that closed, in a report', () => {
  const figures: Record<string, number> = { done: 7, scope: 21, added: 2, carried: 0, accepted: 0, returned: 0 };
  const given: ShownFigures = { raw: (key) => figures[key ?? ''] ?? null, text: (key) => String(figures[key ?? ''] ?? '') };
  const first = (locale: 'en' | 'ar', keys: readonly string[]) => {
    const sprint: SprintsBlock['sprint'] = { id: 's4', number: 4, name: null, goal: null, startsOn: '2027-02-28', endsOn: '2027-03-11', state: 'closed' };
    return sprintsLines(locale, { key: 'sprints', sprint, unit: 'points', figures: Object.fromEntries(keys.map((key) => [key, key])), rows: [] }, given).lines[0]!.text;
  };
  const counted = ['done', 'scope', 'carried', 'accepted', 'returned'];

  it('gives what was done of what was in it, and once beside it what was added on the way', () => {
    expect(first('en', counted)).toBe('Sprint 4, 28 Feb to 11 Mar 2027, closed with 7 of 21 points done.');
    expect(first('en', [...counted, 'added'])).toBe('Sprint 4, 28 Feb to 11 Mar 2027, closed with 7 of 21 points done. 2 points were added on the way.');
    expect(first('ar', [...counted, 'added'])).toBe('الدورة 4، من 28 فبراير إلى 11 مارس 2027، أُغلقت وقد أُنجز 7 من 21 نقطة. أُضيفت نقطتان في أثناء الدورة.');
  });
});
