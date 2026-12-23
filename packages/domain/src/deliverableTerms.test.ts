import { describe, expect, it } from 'vitest';
import { answerWithin, deliverablesTested, feeShareWith } from './deliverableTerms';

const TITLES = ['Solution design document', 'Release for user acceptance testing', 'Production release', 'Training materials', 'Operations handbook'];

describe('deliverablesTested', () => {
  it('gives a test about a kind of thing to every deliverable of that kind', () => {
    expect(deliverablesTested('Portal release', TITLES)).toEqual(['Release for user acceptance testing', 'Production release']);
  });

  it('gives a test that names one deliverable to that one alone', () => {
    expect(deliverablesTested('The production release', TITLES)).toEqual(['Production release']);
    expect(deliverablesTested('solution design document', TITLES)).toEqual(['Solution design document']);
  });

  it('gives a test that names no deliverable, or something not on the list, to none', () => {
    expect(deliverablesTested(null, TITLES)).toEqual([]);
    expect(deliverablesTested('  ', TITLES)).toEqual([]);
    expect(deliverablesTested('Mobile app', TITLES)).toEqual([]);
  });

  it('reads Arabic names, whose first word says what the thing is', () => {
    const titles = ['وثيقة تصميم الحل', 'إصدار اختبار القبول', 'إصدار الإنتاج', 'مواد التدريب'];
    expect(deliverablesTested('إصدار البوابة', titles)).toEqual(['إصدار اختبار القبول', 'إصدار الإنتاج']);
  });
});

describe('feeShareWith', () => {
  const MILESTONES = [
    { id: 'design', name: 'Solution design accepted' },
    { id: 'uat', name: 'Release for user acceptance testing' },
    { id: 'live', name: 'Go-live' },
  ];
  const TERMS = [
    { trigger: 'Signature', percentage: 10 },
    { trigger: 'Acceptance of the solution design document', percentage: 20 },
    { trigger: 'Acceptance of the release for user acceptance testing', percentage: 30 },
    { trigger: 'Go-live', percentage: 30 },
    { trigger: 'Each valid invoice', percentage: null },
  ];

  it('is the share whose trigger names the deliverable or the milestone it hangs on', () => {
    expect(feeShareWith({ title: 'Solution design document', workId: 'design' }, TERMS, MILESTONES)).toBe(20);
    expect(feeShareWith({ title: 'Solution design document', workId: null }, TERMS, MILESTONES)).toBe(20);
    expect(feeShareWith({ title: 'Production release', workId: 'live' }, TERMS, MILESTONES)).toBe(30);
  });

  it('counts a term once, and adds two that fall due together', () => {
    expect(feeShareWith({ title: 'Release for user acceptance testing', workId: 'uat' }, TERMS, MILESTONES)).toBe(30);
    expect(feeShareWith({ title: 'Production release', workId: 'live' }, [...TERMS, { trigger: 'Go-live of the portal', percentage: 5 }], MILESTONES)).toBe(35);
  });

  it('is nothing for work no term names, and not known for a deliverable that hangs on nothing', () => {
    expect(feeShareWith({ title: 'Training materials', workId: 'training' }, TERMS, MILESTONES)).toBe(0);
    expect(feeShareWith({ title: 'Training materials', workId: null }, TERMS, MILESTONES)).toBeNull();
    expect(feeShareWith({ title: 'Production release', workId: 'live' }, [{ trigger: 'Each valid invoice', percentage: null }], MILESTONES)).toBeNull();
  });
});

describe('answerWithin', () => {
  const review = { kind: 'approval', owedBy: 'client', dueRule: 'Within ten working days of receipt', language: 'en' as const };

  it('reads how long the client has to answer', () => {
    expect(answerWithin([{ ...review, kind: 'provide', dueRule: 'Within five working days of the Start Date' }, review])).toEqual({ within: { n: 10, unit: 'working_days', direction: 'after' }, from: review });
  });

  it('says nothing where no promise does, or where two differ', () => {
    expect(answerWithin([])).toBeNull();
    expect(answerWithin([{ ...review, dueRule: null }])).toBeNull();
    expect(answerWithin([{ ...review, owedBy: 'supplier' }])).toBeNull();
    expect(answerWithin([review, { ...review, dueRule: 'Within five working days of receipt' }])).toBeNull();
  });
});
