import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { BriefListItem, Draft } from '../commitments/data';
import type { KickoffState, PlanList } from '../plans/data';
import { deputyItems, narrowTo, waitingCount } from './deputyWork';

const plan = (kind: string, review: { status: string; open: number } | null, status: 'draft' | 'approved' = 'draft') => ({
  kind,
  current: { status },
  approved: null,
  draftRun: null,
  review: review ? { ...review, stale: false } : null,
});
const plans = (canManage: boolean, ...items: ReturnType<typeof plan>[]) => ({ visible: true, canManage, canApprove: canManage, factCount: 1, plans: items }) as unknown as PlanList;
const brief = (extra: Partial<BriefListItem>) => ({ id: 'b1', meetsOn: '2027-03-12', past: false, title: null, with: 'client', partyName: 'Qamar Health Cluster', topic: 'chosen', ...extra }) as unknown as BriefListItem;
const kickoff = (run: string | null, sentAt: Date | null, drafted = true) =>
  ({ visible: true, drafts: [{ kind: 'client_email', run: run ? { status: run } : null, draft: drafted ? { sentAt } : null }] }) as unknown as KickoffState;
const names = new Map([['t1', 'Write the solution design document']]);
const taskName = (id: string) => names.get(id);

describe('what the Deputy panel lists', () => {
  it('lists open second-opinion points as ready, a review still running as working, and nothing for a plan with none', () => {
    const items = deputyItems(en, 'en', { plans: plans(true, plan('scope', { status: 'succeeded', open: 6 }), plan('risks', { status: 'running', open: 0 }), plan('charter', { status: 'succeeded', open: 0 })), taskName });
    expect(items.map((i) => [i.key, i.state])).toEqual([
      ['review-scope', 'ready'],
      ['review-risks', 'working'],
    ]);
    expect(items[0]!.why).toBe('6 points in the second opinion are still open, and the scope statement can’t be approved until each has an answer.');
    expect(items[0]!.action.target).toEqual({ href: '/plan/plans/scope?focus=second-opinion' });
  });

  it('shows plans only to those who manage them', () => {
    expect(deputyItems(en, 'en', { plans: plans(false, plan('scope', { status: 'succeeded', open: 6 })), taskName })).toEqual([]);
  });

  it('includes the next meeting whose topic Deputy chose or is choosing, and never one chosen by rule', () => {
    expect(deputyItems(en, 'en', { briefs: [brief({ topic: null })], taskName })).toEqual([]);
    const [ready] = deputyItems(en, 'en', { briefs: [brief({ id: 'old', past: true }), brief({})], taskName });
    expect(ready).toMatchObject({ key: 'brief-b1', state: 'ready', title: 'Meeting with Qamar Health Cluster', action: { target: { href: '/today/brief/b1' } } });
    expect(deputyItems(en, 'en', { briefs: [brief({ topic: 'working' })], taskName })[0]!.state).toBe('working');
  });

  it('includes the first client email until it is marked as sent', () => {
    expect(deputyItems(en, 'en', { kickoff: kickoff(null, null), taskName })[0]).toMatchObject({ key: 'client-email', state: 'ready' });
    expect(deputyItems(en, 'en', { kickoff: kickoff('running', null, false), taskName })[0]).toMatchObject({ state: 'working' });
    expect(deputyItems(en, 'en', { kickoff: kickoff(null, new Date()), taskName })).toEqual([]);
  });

  it('includes the person’s own progress drafts, opening the task', () => {
    const drafts = [{ taskId: 't1', state: 'ready' }, { taskId: 'unknown', state: 'ready' }] as unknown as Draft[];
    const items = deputyItems(en, 'en', { drafts, taskName });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ title: 'Progress on Write the solution design document', action: { target: { task: 't1' } }, scope: { task: 't1' } });
  });

  it('counts only what waits for the person', () => {
    const items = deputyItems(en, 'en', { plans: plans(true, plan('scope', { status: 'succeeded', open: 2 }), plan('risks', { status: 'queued', open: 0 })), taskName });
    expect(waitingCount(items)).toBe(1);
  });

  it('is worded in Arabic', () => {
    const items = deputyItems(ar, 'ar', { plans: plans(true, plan('scope', { status: 'succeeded', open: 2 })), kickoff: kickoff(null, null), taskName });
    for (const item of items) expect(`${item.title} ${item.why} ${item.action.label}`).not.toMatch(/[A-Za-z]/);
  });
});

describe('narrowing the panel to the page that is open', () => {
  const items = deputyItems(en, 'en', {
    plans: plans(true, plan('scope', { status: 'succeeded', open: 2 }), plan('risks', { status: 'succeeded', open: 1 })),
    drafts: [{ taskId: 't1', state: 'ready' }] as unknown as Draft[],
    taskName,
  });

  it('shows only the open plan’s item, with the rest elsewhere', () => {
    const { here, elsewhere } = narrowTo(items, { plan: 'risks' });
    expect(here.map((i) => i.key)).toEqual(['review-risks']);
    expect(elsewhere.map((i) => i.key)).toEqual(['review-scope', 'progress-t1']);
  });

  it('shows the open task’s draft, and everything when the page has nothing of its own', () => {
    expect(narrowTo(items, { task: 't1' }).here.map((i) => i.key)).toEqual(['progress-t1']);
    expect(narrowTo(items, { plan: 'charter' })).toEqual({ here: items, elsewhere: [] });
    expect(narrowTo(items, null).elsewhere).toEqual([]);
  });
});
