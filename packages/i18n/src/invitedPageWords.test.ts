import { describe, expect, it } from 'vitest';
import { FSI, PDI } from './format';
import { invitedPageWords } from './invitedPageWords';

const plain = (said: string) => said.replaceAll(FSI, '').replaceAll(PDI, '').replaceAll('\u00a0', ' ');

describe('an invitation in one line, over the page somebody opens the app on', () => {
  const of = { invitedByName: 'Layla Haddad', projectName: 'Qamar patient portal', projectRole: 'client_rep', orgName: 'Sarab Systems', orgRole: 'guest' } as const;

  it('says who invites them, to which project and as what', () => {
    expect(plain(invitedPageWords('en').waits(of))).toBe('Layla Haddad invites you to Qamar patient portal, as a client representative.');
    expect(plain(invitedPageWords('ar').waits(of))).toBe('دعوة من Layla Haddad إلى Qamar patient portal، بدور ممثل العميل.');
  });

  it('names the organisation where it is to the organisation alone', () => {
    const member = { ...of, projectName: null, projectRole: null, orgRole: 'member' } as const;
    expect(invitedPageWords('en').waits(member)).toBe('Layla Haddad invites you to Sarab Systems, as a member.');
  });
});
