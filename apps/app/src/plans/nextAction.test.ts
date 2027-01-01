import { describe, expect, it } from 'vitest';
import type { PlanItem } from './data';
import { firstFact, nextOf, planAction, waitsOnYou } from './nextAction';

type Review = { status: string; open: number; stale: boolean } | null;
const item = (kind: string, extra: { current?: string | null; review?: Review; draftRun?: string; approvedOn?: string } = {}) =>
  ({
    kind,
    current: extra.current === null ? null : { status: extra.current ?? 'draft' },
    approved: extra.approvedOn ? { id: 'v1', approvedOn: extra.approvedOn } : null,
    draftRun: extra.draftRun ? { status: extra.draftRun } : null,
    review: extra.review ?? null,
  }) as unknown as PlanItem;
const pm = { canManage: true, canApprove: true };
const coManager = { canManage: true, canApprove: false };
const reader = { canManage: false, canApprove: false };

describe('a plan’s next action', () => {
  it('follows the draft from nothing through answers to approval', () => {
    expect(planAction(item('charter', { current: null }), pm)).toEqual({ key: 'draft' });
    expect(planAction(item('charter', { current: null, draftRun: 'running' }), pm)).toEqual({ key: 'drafting' });
    expect(planAction(item('charter'), pm)).toEqual({ key: 'ask' });
    expect(planAction(item('charter', { review: { status: 'running', open: 0, stale: false } }), pm)).toEqual({ key: 'reviewing' });
    expect(planAction(item('charter', { review: { status: 'succeeded', open: 6, stale: false } }), pm)).toEqual({ key: 'answer', count: 6 });
    expect(planAction(item('charter', { review: { status: 'succeeded', open: 0, stale: true } }), pm)).toEqual({ key: 'askAgain' });
    expect(planAction(item('charter', { review: { status: 'succeeded', open: 0, stale: false } }), pm)).toEqual({ key: 'approve' });
  });

  it('leaves approval to the project manager, and shows readers what was approved', () => {
    const ready = item('charter', { review: { status: 'succeeded', open: 0, stale: false } });
    expect(planAction(ready, coManager)).toEqual({ key: 'approveOther' });
    expect(waitsOnYou(planAction(ready, coManager))).toBe(false);
    expect(planAction(item('charter', { current: 'approved', approvedOn: '2027-02-01' }), reader)).toEqual({ key: 'approved' });
    expect(planAction(item('charter'), reader)).toEqual({ key: 'none' });
  });

  it('comes back to a draft that Deputy didn’t finish, and says why', () => {
    expect(planAction({ ...item('charter'), draftRun: { status: 'failed', errorCode: 'unavailable', handWritten: false } }, pm)).toEqual({ key: 'failed', code: 'unavailable' });
  });
});

describe('whose turn it is', () => {
  const of = (...plans: PlanItem[]) => nextOf(plans.map((p) => ({ kind: p.kind, action: planAction(p, pm) })))?.kind ?? null;
  it('is the first plan with points to answer, before one that has no opinion or only waits to be approved', () => {
    const ready = item('scope', { review: { status: 'succeeded', open: 0, stale: false } });
    const points = (kind: string) => item(kind, { review: { status: 'succeeded', open: 2, stale: false } });
    expect(of(item('charter', { current: 'approved', approvedOn: '2027-02-01' }), ready, item('schedule'), points('risks'), points('communication'))).toBe('risks');
    expect(of(ready, item('schedule'))).toBe('schedule');
    expect(of(ready)).toBe('scope');
  });
  it('is nobody’s while Deputy works, or once every plan is approved', () => {
    expect(of(item('charter', { draftRun: 'running' }), item('risks', { review: { status: 'running', open: 0, stale: false } }), item('scope', { current: 'approved', approvedOn: '2027-02-01' }))).toBeNull();
  });
});

describe('a plan kept in a register', () => {
  const kept = (filled: number, more: object = {}) => ({ kind: 'risks', fromRegister: true, current: { status: 'draft', summary: { filled } }, approved: null, draftRun: null, review: null, ...more }) as unknown as PlanItem;
  it('has nothing to check or to approve while nothing is confirmed in its register, and comes after every other', () => {
    expect(planAction(kept(0), pm)).toEqual({ key: 'empty' });
    expect(planAction(kept(1), pm)).toEqual({ key: 'ask' });
    const charter = item('charter', { review: { status: 'succeeded', open: 0, stale: false } });
    expect(nextOf([kept(0), charter].map((p) => ({ kind: p.kind, action: planAction(p, pm) })))?.kind).toBe('charter');
  });
  it('is still its reader’s where a version of it was approved and its register was emptied since', () => {
    expect(planAction(kept(0, { approved: { id: 'v1', approvedOn: '2027-02-01' } }), pm)).toEqual({ key: 'ask' });
  });
});

describe('what comes before the first plan', () => {
  const from = { stage: 'unread', deputy: true, toCheck: 0, leftOut: 0, dates: null } as const;
  it('is the contract, then its reading, then a look at what was read', () => {
    expect(firstFact({ ...from, stage: 'none', deputy: false })).toBe('contract');
    expect(firstFact(from)).toBe('read');
    expect(firstFact({ ...from, stage: 'reading' })).toBe('reading');
    expect(firstFact({ ...from, stage: 'facts', toCheck: 5 })).toBe('check');
    expect(firstFact({ ...from, stage: 'partly', toCheck: 5 })).toBe('check');
  });
  it('is a look only where there is something to look at: what was left out can be taken back, and nothing found is read again', () => {
    expect(firstFact({ ...from, stage: 'read', leftOut: 3 })).toBe('check');
    expect(firstFact({ ...from, stage: 'read' })).toBe('empty');
    expect(firstFact({ ...from, stage: 'failed' })).toBe('failed');
    expect(firstFact({ ...from, stage: 'failed', leftOut: 3 })).toBe('check');
  });
  it('is the contract’s own dates without Deputy, unless something it read earlier still waits', () => {
    expect(firstFact({ ...from, deputy: false, dates: 4 })).toBe('dates');
    expect(firstFact({ ...from, deputy: false })).toBe('dates');
    expect(firstFact({ ...from, deputy: false, dates: 4, toCheck: 2 })).toBe('check');
  });
  it('is the contract’s own dates, too, where no answer was written for it', () => {
    expect(firstFact({ ...from, stage: 'failed', unwritten: true })).toBe('unwritten');
    expect(firstFact({ ...from, stage: 'failed', unwritten: true, toCheck: 1 })).toBe('check');
  });
  it('is a fact written down by hand where the contract has no date left either', () => {
    expect(firstFact({ ...from, deputy: false, dates: 0 })).toBe('byHand');
  });
});
