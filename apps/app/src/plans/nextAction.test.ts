import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { PlanItem } from './data';
import { byNextAction, planAction, planActionText, waitsOnYou } from './nextAction';

type Review = { status: string; open: number; stale: boolean } | null;
const item = (kind: string, extra: { current?: string | null; review?: Review; draftRun?: string; approvedAt?: string } = {}) =>
  ({
    kind,
    current: extra.current === null ? null : { status: extra.current ?? 'draft' },
    approved: extra.approvedAt ? { id: 'v1', approvedAt: extra.approvedAt } : null,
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

  it('leaves approval to the project manager, and shows readers when each plan was approved', () => {
    const ready = item('charter', { review: { status: 'succeeded', open: 0, stale: false } });
    expect(planAction(ready, coManager)).toEqual({ key: 'approveOther' });
    expect(waitsOnYou(planAction(ready, coManager))).toBe(false);
    expect(planAction(item('charter', { current: 'approved', approvedAt: '2027-02-01T09:00:00Z' }), reader)).toEqual({ key: 'approved', on: new Date('2027-02-01T09:00:00Z') });
    expect(planAction(item('charter'), reader)).toEqual({ key: 'none' });
  });

  it('is worded for the card’s foot', () => {
    expect(planActionText(en, 'en', { key: 'answer', count: 6 })).toBe('6 points to answer');
    expect(planActionText(en, 'en', { key: 'askAgain' })).toBe('Changed since its second opinion: ask again');
    expect(planActionText(en, 'en', { key: 'approved', on: new Date('2027-02-01T09:00:00Z') })).toMatch(/^Approved 1 Feb/);
    const arabic = planActionText(ar, 'ar', { key: 'answer', count: 3 });
    expect(arabic).toContain('3');
    expect(arabic.replace(/\d+/g, '')).not.toMatch(/[A-Za-z]/);
  });
});

describe('the order of the plan cards', () => {
  it('puts what waits on the manager first, keeping the plan set’s order within each', () => {
    const plans = [
      item('charter', { current: 'approved', approvedAt: '2027-02-01T09:00:00Z' }),
      item('scope', { review: { status: 'succeeded', open: 0, stale: false } }),
      item('responsibilities', { review: { status: 'running', open: 0, stale: false } }),
      item('risks', { review: { status: 'succeeded', open: 2, stale: false } }),
      item('schedule'),
      item('communication', { review: { status: 'succeeded', open: 1, stale: false } }),
    ];
    expect(byNextAction(plans, pm).map((p) => p.kind)).toEqual(['risks', 'communication', 'schedule', 'scope', 'responsibilities', 'charter']);
  });
});
