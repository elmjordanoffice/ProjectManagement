/**
 * The plan set on a project whose work runs in sprints (docs/delivery-and-agile.md section 17.8): the
 * Schedule gains a "Releases and sprints" section composed from the records, only where the brief
 * gives releases, and the second opinion's checks gain one, certain from the records: a release
 * planned after its milestone's due date.
 */
import { describe, expect, it } from 'vitest';
import { composePlan, type ComposeWords, type PlanningBrief } from './planCompose';
import { checkPlan, emptyPlan, parsePlanContent, releaseLate, sectionsIn, summarisePlan } from './plans';

const words: ComposeWords = { percent: (v) => `${v}%`, amount: (v) => String(v), daysToPay: (d) => `${d} days`, role: (r) => r };
let n = 0;
const newId = () => `e${++n}`;
const brief = (releases?: PlanningBrief['releases']): PlanningBrief => ({
  language: 'en',
  facts: [],
  people: [],
  milestones: [{ name: 'First release accepted', deadline: '2027-04-29', contract: '2027-04-29', source: 'Clause 3.1', other: null, planned: '2027-04-08', done: false }],
  ...(releases ? { releases } : {}),
});
const RELEASES = [
  { name: 'Release 1', milestone: 'First release accepted', due: '2027-04-29', planned: '2027-04-08', sprints: 'Sprints 1 to 6', scope: '96 points' },
  { name: 'Release 2', milestone: 'Full release accepted', due: '2027-07-01', planned: '2027-06-03', sprints: 'Sprints 7 to 10', scope: '60 points' },
];

describe('the Schedule’s releases and sprints', () => {
  it('holds the section only where the brief gives releases, so a project with no sprint keeps its plan as it was', () => {
    const plain = composePlan('schedule', brief(), words, newId);
    expect(Object.keys(plain.sections)).toEqual(['approach', 'milestones', 'buffer', 'dependencies']);
    expect(sectionsIn('schedule', plain).map((s) => s.key)).toEqual(['approach', 'milestones', 'buffer', 'dependencies']);
    expect(Object.keys(emptyPlan('schedule', 'en').sections)).not.toContain('releases');
    // A plan saved before the section existed still reads.
    expect(() => parsePlanContent('schedule', plain)).not.toThrow();

    const sprints = composePlan('schedule', brief(RELEASES), words, newId);
    expect(Object.keys(sprints.sections)).toEqual(['approach', 'milestones', 'releases', 'buffer', 'dependencies']);
    const section = sprints.sections.releases;
    if (section?.block !== 'table') throw new Error('a table');
    expect(section.rows.map((r) => r.cells)).toEqual(RELEASES.map(({ name, ...rest }) => ({ release: name, ...rest })));
    expect(section.rows.every((r) => r.origin === 'plan')).toBe(true);
    expect(parsePlanContent('schedule', sprints)).toEqual(sprints);
    expect(summarisePlan('schedule', sprints).sections).toBe(5);
  });

  it('finds a release planned after its milestone’s due date, and only that', () => {
    const late = composePlan('schedule', brief([{ ...RELEASES[0]!, planned: '2027-05-06' }, RELEASES[1]!]), words, newId);
    const checks = checkPlan('schedule', late).filter((c) => c.code === 'release_late');
    expect(checks).toHaveLength(1);
    expect(checks[0]).toMatchObject({ section: 'releases', subject: 'Release 1' });
    const onTime = composePlan('schedule', brief(RELEASES), words, newId);
    expect(checkPlan('schedule', onTime).some((c) => c.code === 'release_late')).toBe(false);
    // A release that delivers no milestone has no due date to be late against.
    expect(releaseLate({ id: 'x', cells: { due: '', planned: '2027-05-06' }, origin: 'plan', refs: [], why: null, check: null })).toBe(false);
  });
});
