import { describe, expect, it } from 'vitest';
import type { ReadinessItem } from '@almodeer/domain';
import { ar, en } from '@almodeer/i18n';
import { readyToMove, wayOf } from './readinessNext';

const item = (extra: Partial<ReadinessItem>) => ({ key: 'k', status: 'missing', plan: null, ...extra }) as ReadinessItem;

describe('where each readiness item is settled', () => {
  it('opens the plan, the reading or the team, worded for the link', () => {
    expect(wayOf(en, item({ plan: 'charter', reason: 'plan_not_approved' }))).toEqual({ href: '/plan/plans/charter', words: 'Open the charter' });
    expect(wayOf(en, item({ reason: 'facts_waiting' }))).toEqual({ href: '/plan/documents/review', words: 'Review the facts' });
    expect(wayOf(en, item({ reason: 'issues_open' }))?.href).toBe('/plan/documents/review?tab=issues');
    expect(wayOf(en, item({ reason: 'sponsor_missing' }))?.href).toBe('/plan/team');
  });

  it('opens the register, and not the plan, once the plan is approved and its entries are what is missing', () => {
    expect(wayOf(en, item({ plan: 'scope', reason: 'scope_draft_without_acceptance' }))?.href).toBe('/plan/plans/scope');
    expect(wayOf(en, item({ plan: 'scope', reason: 'deliverables_without_acceptance' }))).toEqual({ href: '/plan/scope', words: 'Open Scope and quality' });
    expect(wayOf(en, item({ plan: 'risks', reason: 'risks_without_owner' }))).toEqual({ href: '/plan/risks', words: 'Open Risks and issues' });
    expect(wayOf(ar, item({ plan: 'responsibilities', reason: 'rows_without_accountable' }))).toEqual({ href: '/plan/team?view=responsibilities', words: 'فتح الفريق والأدوار' });
  });

  it('has no link for an item that is ready, or that only the project manager’s mark clears', () => {
    expect(wayOf(en, item({ status: 'ready', plan: 'charter', reason: 'purpose_stated' }))).toBeNull();
    expect(wayOf(en, item({ reason: 'needs_your_mark' }))).toBeNull();
    expect(wayOf(en, item({ reason: 'no_payments_yet' }))).toBeNull();
  });
});

describe('whether the stage is ready to move on', () => {
  const lists = (...statuses: ReadinessItem['status'][]) => [{ stage: 'initiating', items: statuses.map((status) => item({ status })) }];

  it('names the next stage once every item is ready or does not apply', () => {
    expect(readyToMove(lists('ready', 'not_applicable'), 'initiating')).toBe('planning');
    expect(readyToMove(lists('ready', 'missing'), 'initiating')).toBeNull();
  });

  it('is null while the list is unknown or empty, and after the last stage', () => {
    expect(readyToMove(undefined, 'initiating')).toBeNull();
    expect(readyToMove(lists(), 'initiating')).toBeNull();
    expect(readyToMove([{ stage: 'closing', items: [item({ status: 'ready' })] }], 'closing')).toBeNull();
  });
});
