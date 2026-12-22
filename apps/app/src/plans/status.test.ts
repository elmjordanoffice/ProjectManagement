import { describe, expect, it } from 'vitest';
import { ar, en, pluralise } from '@almodeer/i18n';
import { plansCounted, startedText } from './status';

describe('what the plan pages say of the set', () => {
  it('counts the plans a reader reads versions of, the charter among them', () => {
    expect(plansCounted('project_manager')).toBe(7);
    expect(plansCounted('sponsor')).toBe(7);
    expect(plansCounted('team')).toBe(4);
    expect(pluralise('en', en.plans.subtitleOther, plansCounted('team') - 1)).toBe('The charter and 3 plans the project manager approves, from the contract, the Schedule and the registers.');
  });

  it('says once the work has started that the drafts are for the kick-off, with its day only when one is recorded', () => {
    expect(startedText(en, 'en', { on: '2027-01-21' })).toBe('The project started on 21 January 2027. These drafts are for the kick-off.');
    expect(startedText(ar, 'ar', { on: '2027-01-21' })).toBe('بدأ المشروع في 21 يناير 2027. هاتان المسودتان لاجتماع الانطلاق.');
    expect(startedText(en, 'en', { on: null })).toBe('Work on the project has started. These drafts are for the kick-off.');
    for (const m of [en, ar]) expect(m.kickoff.needsCharterStarted).not.toMatch(/first|أولًا/);
  });
});
