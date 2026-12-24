import { describe, expect, it } from 'vitest';
import { momentOf } from './felt';

describe('what the server’s answer to a change is felt as', () => {
  it.each([
    ['an approval', 'reports.approve', { id: 'a', version: 1 }],
    ['an acceptance', 'acceptance.record', { id: 'a', answer: { kind: 'accepted', on: '2027-03-01' } }],
    ['a piece of work that its owner accepts', 'backlog.accept', { taskId: 'a', outcome: 'accepted' }],
    ['a change that came back signed', 'changes.outcome', { id: 'a', outcome: 'signed' }],
    ['a closure that was signed', 'closurePack.recordAnswer', { id: 'a', signed: true }],
  ])('%s is recorded', (_, path, said) => expect(momentOf(path, said, null)).toBe('recorded'));

  it.each([
    ['defects', 'acceptance.record', { id: 'a', answer: { kind: 'defects', on: '2027-03-01' } }],
    ['work that was sent back', 'backlog.accept', { taskId: 'a', outcome: 'returned' }],
    ['a change that was declined', 'changes.outcome', { id: 'a', outcome: 'declined' }],
    ['a closure that wasn’t signed', 'closurePack.recordAnswer', { id: 'a', signed: false }],
    ['a name that was saved', 'plan.updateTask', { taskId: 'a', name: 'b' }],
    ['a tick', 'tasks.updateProgress', { taskId: 'a', status: 'done' }],
  ])('%s is not', (_, path, said) => expect(momentOf(path, said, null)).toBeNull());

  it('a refusal is felt, whatever was asked for', () => {
    expect([400, 403, 404, 409].map((status) => momentOf('plan.updateTask', {}, status))).toEqual(Array(4).fill('refused'));
    expect(momentOf('reports.approve', {}, 403)).toBe('refused');
  });

  it('no answer, a fault of ours, a sign-in that ran out and what nobody pressed for are no refusals', () => {
    expect([0, 401, 500, 503].map((status) => momentOf('plan.updateTask', {}, status))).toEqual(Array(4).fill(null));
    expect(momentOf('dates.prepare', {}, 403)).toBeNull();
  });
});
