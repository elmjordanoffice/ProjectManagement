import { describe, expect, it } from 'vitest';
import { registerCounts } from './waiting';

const none = { risk: 0, assumption: 0, issue: 0, dependency: 0, lesson: 0, benefit: 0, stakeholder: 0, letter: 0, message: 0, check: 0 };
const noneLate = { risk: 0, issue: 0, dependency: 0 };

describe('Today’s register rows', () => {
  it('count every draft and proposed change, and open their register when they are all drafts of one, else Plan’s home at the list of them all', () => {
    expect(registerCounts({ drafts: { ...none, issue: 1, dependency: 1 }, proposals: 0, pastDate: noneLate })).toMatchObject({ drafts: 2, draftsHref: '/plan?focus=drafts-to-confirm' });
    expect(registerCounts({ drafts: { ...none, stakeholder: 10 }, proposals: 0, pastDate: noneLate })).toMatchObject({ drafts: 10, draftsHref: '/plan/stakeholders' });
    // Proposed changes are listed, each with its sheet, on Plan's home.
    expect(registerCounts({ drafts: { ...none, dependency: 1 }, proposals: 2, pastDate: noneLate })).toMatchObject({ drafts: 3, draftsHref: '/plan?focus=drafts-to-confirm' });
    expect(registerCounts({ drafts: none, proposals: 1, pastDate: noneLate })).toMatchObject({ drafts: 1, draftsHref: '/plan?focus=drafts-to-confirm' });
    expect(registerCounts({ drafts: none, proposals: 0, pastDate: noneLate })).toMatchObject({ drafts: 0 });
  });

  it('count the risks, issues and dependencies past their date, and open their log, or the RAID log for more than one kind', () => {
    expect(registerCounts({ drafts: none, proposals: 0, pastDate: { ...noneLate, dependency: 1 } })).toMatchObject({ pastDate: 1, pastDateHref: '/plan/risks?view=raid&filter=dependencies' });
    expect(registerCounts({ drafts: none, proposals: 0, pastDate: { ...noneLate, risk: 2 } })).toMatchObject({ pastDate: 2, pastDateHref: '/plan/risks' });
    expect(registerCounts({ drafts: none, proposals: 0, pastDate: { risk: 1, issue: 1, dependency: 1 } })).toMatchObject({ pastDate: 3, pastDateHref: '/plan/risks?view=raid' });
  });
});
