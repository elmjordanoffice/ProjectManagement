import { describe, expect, it } from 'vitest';
import { changeStands } from '@almodeer/i18n';
import type { ChangePage } from '../../../money/data';
import { standingOf, wayOf } from './standing';

const said = (request: Partial<ChangePage['request']>, document: Partial<NonNullable<ChangePage['document']>> | null = null, daysLeft: ChangePage['daysLeft'] = null) => {
  const page = { today: '2027-03-10', request: { assessBy: null, receivedOn: '2027-03-01', ...request }, document, daysLeft } as ChangePage;
  const { words, more } = changeStands({ locale: 'en', today: page.today }, standingOf(page));
  return `${words}${more ?? ''}`.replaceAll('\u00a0', ' ');
};

describe('a request on its own page', () => {
  it('says until when it waits for an answer, and by how much that has passed', () => {
    expect(said({ status: 'assessing', assessBy: '2027-03-24' }, null, { n: 10, unit: 'working_days' })).toBe('Your answer by 24 March, 10 working days left');
    expect(said({ status: 'assessing', assessBy: '2027-03-10' })).toBe('Your answer is due today');
    expect(said({ status: 'assessing', assessBy: '2027-03-04' })).toBe('Your answer is 6 days late, due 4 March');
    expect(said({ status: 'assessing' })).toBe('It waits for your answer');
  });
  it('says how far its change request has come', () => {
    expect(said({ status: 'drafted' }, { status: 'draft', gaps: ['fee'] })).toBe('Its change request isn’t whole yet');
    expect(said({ status: 'drafted' })).toBe('Its change request isn’t whole yet');
    expect(said({ status: 'drafted' }, { status: 'draft', gaps: [] })).toBe('Its change request waits for approval');
    expect(said({ status: 'drafted' }, { status: 'approved', gaps: [] })).toBe('Its change request can be sent');
    expect(said({ status: 'sent' }, { status: 'sent', gaps: [] })).toBe('It waits for their signature');
    expect(said({ status: 'signed' }, { status: 'sent', gaps: [], outcomeOn: '2027-03-08' })).toBe('Signed on 8 March');
  });
  it('stands on one step of its way until nothing is left of it', () => {
    expect((['assessing', 'waiting', 'drafted', 'sent', 'signed', 'in_scope', 'declined'] as const).map(wayOf).map(({ done, now }) => `${done} ${now}`)).toEqual(['1 1', '2 2', '3 3', '3 3', '4 -1', '3 -1', '3 -1']);
  });
});
