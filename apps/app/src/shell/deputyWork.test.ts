import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { BriefListItem, Draft } from '../commitments/data';
import type { KickoffState, PlanList } from '../plans/data';
import { deputyItems, entryDrafts, narrowTo, planOnPage, waitingCount } from './deputyWork';

const plan = (kind: string, review: { status: string; open: number } | null, status: 'draft' | 'approved' = 'draft') => ({
  kind,
  current: { status },
  approved: null,
  draftRun: null,
  review: review ? { ...review, stale: false } : null,
});
const plans = (canManage: boolean, ...items: ReturnType<typeof plan>[]) => ({ visible: true, canManage, canApprove: canManage, factCount: 1, plans: items }) as unknown as PlanList;
const brief = (extra: Partial<BriefListItem>) => ({ id: 'b1', meetsOn: '2027-03-12', past: false, title: null, with: 'client', partyName: 'Qamar Health Cluster', topic: 'chosen', ...extra }) as unknown as BriefListItem;
const kickoff = (run: string | null, sentOn: string | null, drafted = true) =>
  ({ visible: true, drafts: [{ kind: 'client_email', run: run ? { status: run } : null, draft: drafted ? { sentOn } : null }] }) as unknown as KickoffState;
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
    expect(items[0]!.target).toEqual({ href: '/plan/plans/scope?focus=second-opinion' });
  });

  it('shows plans only to those who manage them', () => {
    expect(deputyItems(en, 'en', { plans: plans(false, plan('scope', { status: 'succeeded', open: 6 })), taskName })).toEqual([]);
  });

  it('includes the next meeting whose topic Deputy chose or is choosing, and never one chosen by rule', () => {
    expect(deputyItems(en, 'en', { briefs: [brief({ topic: null })], taskName })).toEqual([]);
    const [ready] = deputyItems(en, 'en', { briefs: [brief({ id: 'old', past: true }), brief({})], taskName });
    expect(ready).toMatchObject({ key: 'brief-b1', state: 'ready', title: 'Meeting with Qamar Health Cluster', target: { href: '/today/brief/b1' } });
    expect(deputyItems(en, 'en', { briefs: [brief({ topic: 'working' })], taskName })[0]!.state).toBe('working');
  });

  it('includes the first client email until it is marked as sent', () => {
    expect(deputyItems(en, 'en', { kickoff: kickoff(null, null), taskName })[0]).toMatchObject({ key: 'client-email', state: 'ready' });
    expect(deputyItems(en, 'en', { kickoff: kickoff('running', null, false), taskName })[0]).toMatchObject({ state: 'working' });
    expect(deputyItems(en, 'en', { kickoff: kickoff(null, '2027-03-10'), taskName })).toEqual([]);
  });

  it('includes the person’s own progress drafts, opening the task', () => {
    const drafts = [{ taskId: 't1', state: 'ready' }, { taskId: 'unknown', state: 'ready' }] as unknown as Draft[];
    const items = deputyItems(en, 'en', { drafts, taskName });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ title: 'Progress on Write the solution design document', target: { task: 't1' }, scope: { task: 't1' } });
  });

  it('counts only what waits for the person', () => {
    const items = deputyItems(en, 'en', { plans: plans(true, plan('scope', { status: 'succeeded', open: 2 }), plan('risks', { status: 'queued', open: 0 })), taskName });
    expect(waitingCount(items)).toBe(1);
  });

  it('is worded in Arabic', () => {
    const items = deputyItems(ar, 'ar', { plans: plans(true, plan('scope', { status: 'succeeded', open: 2 })), kickoff: kickoff(null, null), taskName });
    for (const item of items) expect(`${item.title} ${item.why}`).not.toMatch(/[A-Za-z]/);
  });
});

describe('narrowing the panel to the page that is open', () => {
  const items = deputyItems(en, 'en', {
    plans: plans(true, plan('scope', { status: 'succeeded', open: 2 }), plan('risks', { status: 'succeeded', open: 1 })),
    drafts: [{ taskId: 't1', state: 'ready' }] as unknown as Draft[],
    taskName,
  });

  it('shows only the open plan’s item, with the rest elsewhere', () => {
    const { onPage, here, elsewhere } = narrowTo(items, { plan: 'risks' });
    expect(onPage).toBe(true);
    expect(here.map((i) => i.key)).toEqual(['review-risks']);
    expect(elsewhere.map((i) => i.key)).toEqual(['review-scope', 'progress-t1']);
  });

  it('knows a plan’s page by its address under Plan → Charter and plans', () => {
    expect(planOnPage('/plan/plans/charter')).toBe('charter');
    expect(planOnPage('/plan/plans/risks')).toBe('risks');
    expect(planOnPage('/plan/plans')).toBeUndefined();
    expect(planOnPage('/plan/plans/kickoff')).toBeUndefined();
    expect(planOnPage('/plan/risks')).toBeUndefined();
  });

  it('shows the open task’s draft, and everything when the page has nothing of its own', () => {
    expect(narrowTo(items, { task: 't1' }).here.map((i) => i.key)).toEqual(['progress-t1']);
    expect(narrowTo(items, { plan: 'charter' })).toEqual({ onPage: false, here: items, elsewhere: [] });
    expect(narrowTo(items, null).elsewhere).toEqual([]);
  });
});

describe('the registers in the Deputy panel', () => {
  const none = { risk: 0, assumption: 0, issue: 0, dependency: 0, lesson: 0, benefit: 0, stakeholder: 0, letter: 0, message: 0, check: 0 };

  it('lists each register that holds no entries, opening it, then the proposed changes, opening Plan’s home at the list of them', () => {
    const drafts = { ...none, issue: 1, dependency: 2, stakeholder: 1, letter: 2 };
    const items = deputyItems(en, 'en', { registers: { drafts, proposals: 2, running: false }, taskName });
    expect(items.map((i) => [i.key, i.state, i.title, i.why, i.target])).toEqual([
      ['register-stakeholder', 'ready', 'Stakeholders', '1 draft waits for you to confirm, correct or set aside. It counts nowhere until it is confirmed.', { href: '/plan/stakeholders' }],
      ['register-letter', 'ready', en.drafting.kinds.letter, '2 drafts wait for you to confirm, correct or set aside. None counts until it is confirmed.', { href: '/plan/team?view=responsibilities' }],
      ['register-proposals', 'ready', '2 proposed changes', 'A proposed change edits a confirmed entry. Apply it or set it aside; the entry stays as it is until you do.', { href: '/plan?focus=drafts-to-confirm' }],
    ]);
    // The drafts of entries stand in the panel one by one, so the Deputy button counts each of them.
    expect(entryDrafts(drafts)).toBe(3);
    expect(waitingCount(items, entryDrafts(drafts))).toBe(6);
    expect(entryDrafts(undefined)).toBe(0);
  });

  it('says Deputy is drafting while it is, and lists nothing when nothing waits', () => {
    expect(deputyItems(en, 'en', { registers: { drafts: none, proposals: 0, running: true }, taskName }).map((i) => [i.key, i.state])).toEqual([['registers-drafting', 'working']]);
    expect(deputyItems(en, 'en', { registers: { drafts: none, proposals: 0, running: false }, taskName })).toEqual([]);
    // No drafting state is given to anyone but the managers, so the panel lists no register for them.
    expect(deputyItems(en, 'en', { taskName })).toEqual([]);
  });

  it('words the registers in Arabic with the plural forms', () => {
    const items = deputyItems(ar, 'ar', { registers: { drafts: { ...none, stakeholder: 2, message: 11 }, proposals: 1, running: false }, taskName });
    expect(items.map((i) => [i.title, i.why])).toEqual([
      ['أصحاب المصلحة', 'مسودتان تنتظران أن تؤكّدهما أو تصحّحهما أو تستبعدهما، ولا تُحتسبان قبل تأكيدهما.'],
      [ar.drafting.kinds.message, '11 مسودةً تنتظر أن تؤكّدها أو تصحّحها أو تستبعدها، ولا يُحتسب شيء منها قبل تأكيده.'],
      ['تعديل مقترح واحد', 'التعديل المقترح يغيّر بندًا مؤكَّدًا. طبّقه أو استبعده، ويبقى البند كما هو حتى تفعل.'],
    ]);
  });
});
