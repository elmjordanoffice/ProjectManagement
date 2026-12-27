import { describe, expect, it } from 'vitest';
import type { AnyItem, ItemFields } from '@almodeer/domain';
import { compare, twinOf } from './twins';

const deliverable = (over: Partial<ItemFields<'deliverable'>>): AnyItem => ({ kind: 'deliverable', fields: { title: 'Solution design document', description: null, dueDate: null, dueRule: null, ...over } });
const term = (over: Partial<ItemFields<'payment_term'>>): AnyItem => ({ kind: 'payment_term', fields: { trigger: 'On delivery', amount: null, currency: null, percentage: null, daysToPay: null, ...over } });

describe('what Deputy reads beside what was added by hand', () => {
  it('is the same thing by its kind and its name, whatever the case, the quotes and the vowel marks', () => {
    expect(compare(deliverable({ title: '“Solution Design Document”.' }), deliverable({}))).toBe('same');
    expect(compare(deliverable({ title: 'وثيقة التصميم' }), deliverable({ title: 'وثيقةُ التصميمِ' }))).toBe('same');
    expect(compare(deliverable({ title: 'Test report' }), deliverable({}))).toBe('other');
    expect(compare({ kind: 'milestone', fields: { title: 'Solution design document', date: null, dateRule: null } }, deliverable({}))).toBe('other');
  });

  it('is looked at where it says more, or something else, and passed over where it says less', () => {
    expect(compare(deliverable({ dueDate: '2027-06-22' }), deliverable({}))).toBe('more');
    expect(compare(deliverable({ dueDate: '2027-06-22' }), deliverable({ dueDate: '2027-06-20' }))).toBe('more');
    expect(compare(deliverable({}), deliverable({ dueDate: '2027-06-22' }))).toBe('same');
  });

  it('is another fact where the same words stand for another sum, side or deliverable', () => {
    expect(compare(term({ percentage: 30 }), term({ percentage: 20 }))).toBe('other');
    expect(compare(term({ percentage: 30, daysToPay: 45 }), term({ percentage: 30 }))).toBe('more');
    const owed = (owedBy: 'client' | 'supplier'): AnyItem => ({ kind: 'obligation', fields: { owedBy, kind: 'report', description: 'Send a monthly report', dueRule: null, recurrence: null, noticeDays: null } });
    expect(compare(owed('client'), owed('supplier'))).toBe('other');
    const test = (of: string | null, measurable: boolean): AnyItem => ({ kind: 'acceptance_criterion', fields: { deliverable: of, criterion: 'The client signs it', measurable } });
    expect(compare(test('Test report', true), test('Training', true))).toBe('other');
    // Whether a test can be checked is Deputy's own judgement of it.
    expect(compare(test('Training', false), test('Training', true))).toBe('same');
  });

  it('is one agreement, named or not', () => {
    const agreement = (subject: string | null, finishDate: string | null): AnyItem => ({ kind: 'agreement', fields: { subject, startDate: null, startRule: null, finishDate, finishRule: null } });
    expect(compare(agreement(null, '2027-12-01'), agreement('Citizen portal', '2027-12-01'))).toBe('same');
    expect(compare(agreement('Citizen portal', null), agreement(null, '2027-12-01'))).toBe('more');
  });

  it('takes the one it adds nothing to before the one it would change', () => {
    const typed = [{ id: 'a', item: deliverable({ dueDate: '2027-06-20' }) }, { id: 'b', item: deliverable({ dueDate: '2027-06-22' }) }];
    expect(twinOf(deliverable({ dueDate: '2027-06-22' }), typed)).toEqual({ twin: typed[1], adds: false });
    expect(twinOf(deliverable({ dueDate: '2027-07-01' }), typed)).toEqual({ twin: typed[0], adds: true });
    expect(twinOf(deliverable({ title: 'Training' }), typed)).toBeNull();
  });
});
