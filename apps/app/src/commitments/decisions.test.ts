import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { PlanList } from '../plans/data';
import type { CommitmentsData } from './data';
import { decisionRows } from './decisions';

type Review = { status: string; open: number; stale: boolean } | null;
const plan = (kind: string, review: Review, draftRun: string | null = null) => ({ kind, current: { status: 'draft' }, approved: null, draftRun: draftRun ? { status: draftRun } : null, review });
const plans = (...items: ReturnType<typeof plan>[]) => ({ visible: true, canManage: true, canApprove: true, factCount: 3, plans: items }) as unknown as PlanList;
const none = { proposed: 0, findingsOpen: 0, questionsOpen: 0 };

describe('what waits for the manager’s decision', () => {
  it('gives each plan with open points its own row, opening that plan at its second opinion', () => {
    const rows = decisionRows(en, 'en', { counts: none, plans: plans(plan('scope', { status: 'succeeded', open: 6, stale: false }), plan('responsibilities', { status: 'succeeded', open: 1, stale: false })), data: undefined, promptCount: 0, pm: true });
    expect(rows.map((r) => [r.key, r.label, r.href])).toEqual([
      ['second-scope', 'Scope statement: 6 review points', '/plans/scope?focus=second-opinion'],
      ['second-responsibilities', 'Responsibility matrix: 1 review point', '/plans/responsibilities?focus=second-opinion'],
    ]);
  });

  it('asks for a second opinion on drafts never reviewed or changed since, but not while one is being drafted or reviewed', () => {
    const rows = decisionRows(en, 'en', {
      counts: null,
      plans: plans(plan('charter', null), plan('scope', { status: 'succeeded', open: 0, stale: true }), plan('risks', null, 'running'), plan('schedule', { status: 'running', open: 0, stale: true })),
      data: undefined,
      promptCount: 0,
      pm: true,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ key: 'review', count: 2, label: '2 plans waiting for a second opinion', href: '/plans' });
    expect(rows[0]!.hint).toContain('Charter');
  });

  it('counts plans ready to approve only for the person who approves them', () => {
    const list = plans(plan('charter', { status: 'succeeded', open: 0, stale: false }));
    expect(decisionRows(en, 'en', { counts: null, plans: list, data: undefined, promptCount: 0, pm: true }).map((r) => r.key)).toEqual(['approve']);
    const coManager = { ...list, canApprove: false } as PlanList;
    expect(decisionRows(en, 'en', { counts: null, plans: coManager, data: undefined, promptCount: 0, pm: false })).toEqual([]);
  });

  it('keeps the reading’s rows first and the commitments’ after the plans', () => {
    const data = { commitments: [{ kept: false, confidence: 'will_miss' }, { kept: true, confidence: 'will_miss' }] } as unknown as CommitmentsData;
    const rows = decisionRows(en, 'en', { counts: { proposed: 4, findingsOpen: 2, questionsOpen: 0 }, plans: plans(plan('scope', { status: 'succeeded', open: 1, stale: false })), data, promptCount: 0, pm: true });
    expect(rows.map((r) => r.key)).toEqual(['facts', 'issues', 'second-scope', 'willMiss']);
    expect(rows.at(-1)).toMatchObject({ count: 1, href: '/commitments?view=list&filter=risk' });
  });

  it('opens the people prompts on the Overview itself, for the project manager alone, with the privacy note', () => {
    const [people] = decisionRows(en, 'en', { counts: null, plans: undefined, data: undefined, promptCount: 3, pm: true });
    expect(people).toMatchObject({ key: 'people', count: 3, label: '3 people to talk to', opens: 'people' });
    expect(people!.href).toBeUndefined();
    expect(people!.hint).toBe(en.peoplePrompts.private);
    expect(decisionRows(en, 'en', { counts: null, plans: undefined, data: undefined, promptCount: 3, pm: false })).toEqual([]);
  });

  it('is worded in Arabic with the right plural form', () => {
    const rows = decisionRows(ar, 'ar', { counts: null, plans: plans(plan('scope', { status: 'succeeded', open: 2, stale: false })), data: undefined, promptCount: 11, pm: true });
    for (const row of rows) expect(row.label.replace(/\d+/g, '')).not.toMatch(/[A-Za-z]/);
    expect(rows[0]!.label).not.toMatch(/[٠-٩]/);
  });

  it('puts the contract’s dates and paperwork after the plan set’s rows and before the people, and opens a silent delivery’s milestone', () => {
    const contract = { datesToSet: 2, draftDocuments: 1, unanswered: 1, unansweredTask: 'task-m2' };
    const rows = decisionRows(en, 'en', { counts: null, plans: plans(plan('charter', { status: 'succeeded', open: 0, stale: false })), data: undefined, promptCount: 3, pm: true, contract });
    expect(rows.map((r) => r.key)).toEqual(['approve', 'dates', 'documents', 'unanswered', 'people']);
    expect(rows.find((r) => r.key === 'unanswered')).toMatchObject({ count: 1, task: 'task-m2' });
    // Every row counts toward the badge in the navigation, which is the rows' total.
    expect(rows.reduce((n, r) => n + r.count, 0)).toBe(1 + 2 + 1 + 1 + 3);
    const nothing = { datesToSet: 0, draftDocuments: 0, unanswered: 0, unansweredTask: null };
    expect(decisionRows(en, 'en', { counts: null, plans: undefined, data: undefined, promptCount: 0, pm: true, contract: nothing })).toEqual([]);
  });

  it('opens the contract’s dates and the outgoing documents, and keeps the project manager’s rows from the co-manager', () => {
    const contract = { datesToSet: 3, draftDocuments: 1, unanswered: 2, unansweredTask: 'task-m2' };
    const pm = decisionRows(en, 'en', { counts: null, plans: undefined, data: undefined, promptCount: 0, pm: true, contract });
    expect(pm.map((r) => [r.key, r.label, r.href, r.task])).toEqual([
      ['dates', '3 dates to set', '/commitments?view=dates', undefined],
      ['documents', '1 document to approve', '/documents?view=outgoing', undefined],
      ['unanswered', '2 deliveries the client did not answer in time', undefined, 'task-m2'],
    ]);
    // The row counts more than facts with no rule: rules that lost their source or what they count from are in it too.
    expect(pm[0]!.hint).toBe('Confirmed obligations and deliverables with no rule yet, and rules that can’t be dated.');
    // Both managers set dates; only the project manager approves documents and answers for a silent review,
    // so a co-manager never sees those two rows, even when counts for them arrive.
    const coManager = decisionRows(en, 'en', { counts: null, plans: undefined, data: undefined, promptCount: 0, pm: false, contract });
    expect(coManager.map((r) => r.key)).toEqual(['dates']);
  });

  it('words the contract’s rows in Arabic with the right plural form', () => {
    const contract = { datesToSet: 3, draftDocuments: 11, unanswered: 2, unansweredTask: 'task-m2' };
    const rows = decisionRows(ar, 'ar', { counts: null, plans: undefined, data: undefined, promptCount: 0, pm: true, contract });
    expect(rows.map((r) => r.label)).toEqual(['3 مواعيد للتحديد', '11 مستندًا للاعتماد', 'تسليمان لم يردّ عليهما العميل في المهلة']);
  });
});
