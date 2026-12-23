import { describe, expect, it } from 'vitest';
import {
  approachOfTag,
  CostOrSavingSchema,
  lessonFit,
  lessonOffers,
  lessonTouches,
  matchWords,
  missedContractDate,
  momentKey,
  normaliseTag,
  stem,
  TagsSchema,
  titlePairs,
  type MatchLesson,
  type MatchProject,
} from './lessons';
import { ENTRY_FIELDS } from './registers';

const L1: MatchLesson = {
  id: 'l1',
  title: 'Hosting approval took seven weeks, not ten working days.',
  tags: ['hosting', 'approvals'],
  clients: ['Qamar Health Cluster'],
  confirmedOn: '2026-11-23',
};
const L2: MatchLesson = { id: 'l2', title: 'Arabic test scripts came late.', tags: ['testing', 'arabic'], clients: ['Qamar Health Cluster'], confirmedOn: '2026-11-24' };
const L3: MatchLesson = { id: 'l3', title: 'Training clinic staff in groups of eight worked.', tags: ['training'], clients: ['Qamar Health Cluster'], confirmedOn: '2026-11-25' };
const QPP: MatchProject = {
  clients: ['Qamar Health Cluster'],
  approach: 'step_by_step',
  records: [
    { kind: 'risk', title: 'The production environment is late because hosting is not approved.' },
    { kind: 'task', title: 'Build the booking flow' },
  ],
};

describe('a lesson’s cost or saving and tags (section 13.1)', () => {
  it('keeps a kind, an amount in the smallest unit, the currency and a line of how', () => {
    expect(CostOrSavingSchema.parse({ kind: 'cost', amountMinor: 6_400_000, currency: 'SAR', how: 'Four weeks on standby' }).amountMinor).toBe(6_400_000);
    expect(CostOrSavingSchema.safeParse({ kind: 'cost', amountMinor: 0, currency: 'SAR', how: null }).success).toBe(false);
    expect(CostOrSavingSchema.safeParse({ kind: 'loss', amountMinor: 10, currency: 'SAR', how: null }).success).toBe(false);
    expect(CostOrSavingSchema.safeParse({ kind: 'saving', amountMinor: 10, currency: 'sar', how: null }).success).toBe(false);
    expect(CostOrSavingSchema.safeParse({ kind: 'saving', amountMinor: 10, currency: 'SAR', how: 'x'.repeat(201) }).success).toBe(false);
  });

  it('is optional on a lesson, so a lesson drafted or written before this step still reads', () => {
    expect(ENTRY_FIELDS.lesson.safeParse({ whatHappened: 'A', learned: null, nextTime: null }).success).toBe(true);
    expect(ENTRY_FIELDS.lesson.safeParse({ whatHappened: 'A', learned: null, nextTime: null, costOrSaving: null }).success).toBe(true);
    expect(ENTRY_FIELDS.lesson.safeParse({ whatHappened: 'A', learned: null, nextTime: null, costOrSaving: { kind: 'cost', amountMinor: 1, currency: 'SAR', how: null } }).success).toBe(true);
  });

  it('folds tags, keeps each once and refuses an eleventh', () => {
    expect(TagsSchema.parse([' Hosting ', 'hosting', 'Change  requests'])).toEqual(['hosting', 'change requests']);
    expect(normaliseTag('الموافقات')).toBe('الموافقات');
    expect(TagsSchema.safeParse(Array.from({ length: 11 }, (_, i) => `tag ${i}`)).success).toBe(false);
    expect(TagsSchema.safeParse(['x'.repeat(41)]).success).toBe(false);
  });
});

describe('the moments that draft a lesson (section 13.3)', () => {
  it('a contract date is missed when it passed and the milestone was not delivered by then', () => {
    expect(missedContractDate({ dueOn: '2026-09-30', deliveredOn: null }, '2026-10-01')).toBe(true);
    expect(missedContractDate({ dueOn: '2026-09-30', deliveredOn: '2026-10-28' }, '2027-03-10')).toBe(true);
    expect(missedContractDate({ dueOn: '2026-09-30', deliveredOn: '2026-09-29' }, '2027-03-10')).toBe(false);
    expect(missedContractDate({ dueOn: '2026-09-30', deliveredOn: '2026-09-30' }, '2027-03-10')).toBe(false);
    expect(missedContractDate({ dueOn: '2026-09-30', deliveredOn: null }, '2026-09-30')).toBe(false);
    expect(missedContractDate({ dueOn: null, deliveredOn: null }, '2027-03-10')).toBe(false);
  });

  it('keys each moment by its record, and a contract date also by its date', () => {
    expect(momentKey('slip', 'd1')).toBe('slip:d1');
    expect(momentKey('contract_date', 't1', '2026-09-30')).toBe('contract_date:t1:2026-09-30');
  });
});

describe('when a lesson fits (section 14.1)', () => {
  it('stems lightly, so approvals and approved stay apart while hosting meets hosting', () => {
    expect(stem('hosting')).toBe('host');
    expect(stem('approvals')).toBe('approval');
    expect(stem('approved')).toBe('approv');
    expect(stem('process')).toBe('process');
    expect(matchWords('The production environment is late because hosting is not approved.')).toEqual(['production', 'environment', 'late', 'host', 'not', 'approv']);
  });

  it('takes each pair of neighbouring words of a title, common words left out', () => {
    expect(titlePairs('Arabic test scripts came late.')).toEqual([
      ['arabic', 'test'],
      ['test', 'script'],
      ['script', 'came'],
      ['came', 'late'],
    ]);
  });

  it('gives 2 for the same client and 1 for a tag found in a register entry, and says where', () => {
    const fit = lessonFit(L1, QPP);
    expect(fit.score).toBe(3);
    expect(fit.why).toEqual([
      { kind: 'client', client: 'Qamar Health Cluster' },
      { kind: 'term', term: 'hosting', record: QPP.records[0] },
    ]);
  });

  it('names every record its terms are found in, the one holding the most first', () => {
    const risk = { id: 'r', title: 'The production environment is late because hosting is not approved.' };
    const dependency = { id: 'd', title: 'The client’s written approval of the hosting company.' };
    const other = { id: 'o', title: 'Annex A is missing.' };
    expect(lessonTouches({ title: L1.title, tags: ['hosting', 'approval'] }, [other, risk, dependency])).toEqual([dependency, risk]);
    // One thing each: as given.
    expect(lessonTouches({ title: 'Late.', tags: ['hosting'] }, [risk, dependency])).toEqual([risk, dependency]);
    // An approach tag is about how the work runs, not about a record.
    expect(lessonTouches({ title: 'Late.', tags: ['sprints'] }, [{ id: 's', title: 'The sprints are too short.' }])).toEqual([]);
  });

  it('counts terms up to 3 points, each once', () => {
    const lesson: MatchLesson = { id: 'x', title: 'Booking flow late', tags: ['booking', 'flow', 'late', 'production'], clients: [], confirmedOn: '2026-01-01' };
    const fit = lessonFit(lesson, QPP);
    expect(fit.score).toBe(3);
    expect(fit.why.filter((w) => w.kind === 'term')).toHaveLength(3);
  });

  it('adds 1 for an approach tag the project runs, in either language', () => {
    expect(approachOfTag('دورات قصيرة')).toBe('sprints');
    expect(approachOfTag('Continuous flow')).toBe('flow');
    expect(approachOfTag('hosting')).toBeNull();
    const lesson: MatchLesson = { ...L2, tags: ['sprints'] };
    expect(lessonFit(lesson, { ...QPP, approach: 'sprints' }).why).toContainEqual({ kind: 'approach', approach: 'sprints' });
    expect(lessonFit(lesson, QPP).why.some((w) => w.kind === 'approach')).toBe(false);
  });

  it('offers from 2 points, highest first, then the newest', () => {
    expect(lessonOffers([L2, L1, L3], QPP).map((f) => [f.lessonId, f.score])).toEqual([
      ['l1', 3],
      ['l3', 2],
      ['l2', 2],
    ]);
    expect(lessonOffers([L1], { ...QPP, clients: ['Wadi Ghaim Pharmacies'] }).map((f) => f.score)).toEqual([]);
  });

  it('matches a client by its folded name', () => {
    expect(lessonFit({ ...L1, clients: ['QAMAR health  cluster'] }, QPP).why[0]).toEqual({ kind: 'client', client: 'Qamar Health Cluster' });
  });
});
