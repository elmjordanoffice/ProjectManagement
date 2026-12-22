import { describe, expect, it } from 'vitest';
import { suggestedMilestone } from './deliverableMilestone';

const named = (...names: string[]) => names.map((name) => ({ name }));
const PLAN = named('Project kick-off', 'Solution design accepted', 'Integration complete', 'Release for user acceptance testing', 'User acceptance testing complete', 'Go-live');

describe('the milestone a deliverable would hang on', () => {
  it('is the one that shares the most of its name', () => {
    expect(suggestedMilestone('Solution design document', PLAN)?.name).toBe('Solution design accepted');
    // The testing's own milestone shares "user acceptance testing"; the release's is the same name.
    expect(suggestedMilestone('Release for user acceptance testing', PLAN)?.name).toBe('Release for user acceptance testing');
  });

  it('is none where no name is close, or two are as close', () => {
    for (const title of ['Production release', 'Training materials', 'Operations handbook', '', '—']) expect([title, suggestedMilestone(title, PLAN)]).toEqual([title, null]);
    expect(suggestedMilestone('User acceptance testing report', named('First user acceptance testing', 'Second user acceptance testing'))).toBeNull();
  });

  it('finds a name of one word only where it is the whole name', () => {
    expect(suggestedMilestone('Integration', named('Integration complete', 'The integration'))?.name).toBe('The integration');
    expect(suggestedMilestone('Release', PLAN)).toBeNull();
  });

  it('reads Arabic names as the rest of the app compares them', () => {
    const plan = named('انطلاق المشروع', 'اعتماد تصميم الحل', 'التشغيل');
    expect(suggestedMilestone('وثيقة تصميم الحل', plan)?.name).toBe('اعتماد تصميم الحل');
  });
});
