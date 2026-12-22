import { describe, expect, it } from 'vitest';
import { countsInRing, todayCounts, type TodayCountSources } from '@almodeer/domain';
import { ar, en, type Locale, type Messages } from '@almodeer/i18n';
import { DECISION_KINDS, decisionAction, decisionRows } from './decisions';

const TODAY = '2027-03-10';

type Review = { status: string; open: number; stale: boolean } | null;
const plan = (kind: string, review: Review, draftRun: string | null = null) => ({ kind, current: { status: 'draft' }, draftRun: draftRun ? { status: draftRun } : null, review });
const plans = (...items: ReturnType<typeof plan>[]) => ({ visible: true, canManage: true, canApprove: true, plans: items }) as unknown as TodayCountSources['plans'];
const none = { proposed: 0, findingsOpen: 0, questionsOpen: 0 };
const noDrafts = { risk: 0, assumption: 0, issue: 0, dependency: 0, lesson: 0, benefit: 0, stakeholder: 0, letter: 0, message: 0, check: 0 };
const noneLate = { risk: 0, issue: 0, dependency: 0 };

/** A manager's sources with nothing read yet: each test gives what it counts. */
function sources(over: Partial<TodayCountSources>): TodayCountSources {
  return { manages: true, pm: true, reading: null, plans: null, commitments: null, dates: null, outgoing: null, deliveries: null, decisions: null, changes: null, drafting: null, prompts: 0, ...over };
}

/** The rows a project's Today shows for these sources, through the domain's one rule (decision E138). */
const rows = (over: Partial<TodayCountSources>, m: Messages = en, locale: Locale = 'en') => decisionRows(m, locale, todayCounts(sources(over)));

/** The contract's sources: dates to set, draft documents, and deliveries the client left unanswered, the first of them ended on a milestone. */
function contract(datesToSet: number, draftDocuments: number, unanswered: number) {
  return {
    dates: { groups: { needs_a_date: Array.from({ length: datesToSet }, (_, i) => i) } },
    outgoing: Array.from({ length: draftDocuments }, () => ({ status: 'draft' })),
    deliveries: { unansweredInTime: unanswered, deliveries: unanswered > 0 ? [{ reviewState: 'ended', task: { id: 'task-m2' } }] : [] },
  };
}

/** The logs' sources: client requests being assessed, open decisions to make and decided ones whose look-back date has come, and open slips. */
function logs(requests: number, toDecide: number, toLookBack: number, slips: string[] = []) {
  const open = (id: string, kind: string) => ({ id, status: 'open' as const, kind, askedOfSponsor: false, decideBy: null, lookBackOn: null, outcome: null });
  const looked = (id: string) => ({ id, status: 'decided' as const, kind: 'general', askedOfSponsor: false, decideBy: null, lookBackOn: TODAY, outcome: null });
  return {
    changes: { log: Array.from({ length: requests }, () => ({ status: 'assessing' })) },
    decisions: {
      today: TODAY,
      decisions: [...Array.from({ length: toDecide }, (_, i) => open(`d${i}`, 'general')), ...Array.from({ length: toLookBack }, (_, i) => looked(`l${i}`)), ...slips.map((id) => open(id, 'slip'))],
    },
  };
}

const drafting = (drafts: Partial<typeof noDrafts>, proposals: number, pastDate: Partial<typeof noneLate>) => ({ drafting: { visible: true as const, drafts: { ...noDrafts, ...drafts }, proposals, pastDate: { ...noneLate, ...pastDate } } });
const willMiss = { commitments: { commitments: [{ kept: false, confidence: 'will_miss' as const }, { kept: true, confidence: 'will_miss' as const }] } };

describe('what waits for the manager’s decision', () => {
  it('gives each plan with open points its own row, opening that plan at its second opinion', () => {
    const list = rows({ reading: { counts: none }, plans: plans(plan('scope', { status: 'succeeded', open: 6, stale: false }), plan('responsibilities', { status: 'succeeded', open: 1, stale: false })) });
    expect(list.map((r) => [r.key, r.label, r.href])).toEqual([
      ['second-scope', 'Scope statement: 6 review points', '/plan/plans/scope?focus=second-opinion'],
      ['second-responsibilities', 'Responsibility matrix: 1 review point', '/plan/plans/responsibilities?focus=second-opinion'],
    ]);
  });

  it('asks for a second opinion on drafts never reviewed or changed since, but not while one is being drafted or reviewed', () => {
    const list = rows({ plans: plans(plan('charter', null), plan('scope', { status: 'succeeded', open: 0, stale: true }), plan('risks', null, 'running'), plan('schedule', { status: 'running', open: 0, stale: true })) });
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ key: 'review', count: 2, label: '2 plans waiting for a second opinion', href: '/plan/plans' });
    expect(list[0]!.hint).toContain('Charter');
  });

  it('counts plans ready to approve only for the person who approves them', () => {
    const list = plans(plan('charter', { status: 'succeeded', open: 0, stale: false }));
    expect(rows({ plans: list }).map((r) => r.key)).toEqual(['approve']);
    const coManager = { ...list, canApprove: false } as TodayCountSources['plans'];
    expect(rows({ plans: coManager, pm: false })).toEqual([]);
  });

  it('keeps the reading’s rows first and the commitments’ after the plans', () => {
    const list = rows({ reading: { counts: { proposed: 4, findingsOpen: 2, questionsOpen: 0 } }, plans: plans(plan('scope', { status: 'succeeded', open: 1, stale: false })), ...willMiss });
    expect(list.map((r) => r.key)).toEqual(['facts', 'issues', 'second-scope', 'willMiss']);
    expect(list.at(-1)).toMatchObject({ count: 1, href: '/run/commitments?view=list&filter=risk' });
  });

  it('opens the people prompts on the Overview itself, for the project manager alone, with the privacy note', () => {
    const [people] = rows({ prompts: 3 });
    expect(people).toMatchObject({ key: 'people', count: 3, label: '3 people to talk to', opens: 'people' });
    expect(people!.href).toBeUndefined();
    expect(people!.hint).toBe(en.peoplePrompts.private);
    expect(rows({ prompts: 3, pm: false })).toEqual([]);
  });

  it('shows nothing to anyone but the managers', () => {
    expect(rows({ manages: false, pm: false, prompts: 3, ...willMiss })).toEqual([]);
    expect(decisionRows(en, 'en', null)).toEqual([]);
  });

  it('is worded in Arabic with the right plural form', () => {
    const list = rows({ plans: plans(plan('scope', { status: 'succeeded', open: 2, stale: false })), prompts: 11 }, ar, 'ar');
    for (const row of list) expect(row.label.replace(/\d+/g, '')).not.toMatch(/[A-Za-z]/);
    expect(list[0]!.label).not.toMatch(/[٠-٩]/);
  });

  it('puts the contract’s dates and paperwork after the plan set’s rows and before the people, and opens a silent delivery’s milestone', () => {
    const list = rows({ plans: plans(plan('charter', { status: 'succeeded', open: 0, stale: false })), prompts: 3, ...contract(2, 1, 1) });
    expect(list.map((r) => r.key)).toEqual(['approve', 'dates', 'documents', 'unanswered', 'people']);
    expect(list.find((r) => r.key === 'unanswered')).toMatchObject({ count: 1, task: 'task-m2' });
    // Each row but the people's is one thing that needs the manager: Today's ring, its sentence and the badge in the navigation count rows.
    expect(list.filter((r) => countsInRing(r.kind))).toHaveLength(4);
    expect(rows({ ...contract(0, 0, 0) })).toEqual([]);
  });

  it('opens the contract’s dates and the outgoing documents, and keeps the project manager’s rows from the co-manager', () => {
    const pm = rows({ ...contract(3, 1, 2) });
    expect(pm.map((r) => [r.key, r.label, r.href, r.task])).toEqual([
      ['dates', '3 dates to set', '/plan/contract?view=dates', undefined],
      ['documents', '1 document to approve', '/plan/documents?view=outgoing', undefined],
      ['unanswered', '2 deliveries the client did not answer in time', undefined, 'task-m2'],
    ]);
    // The row counts more than facts with no rule: rules that lost their source or what they count from are in it too.
    expect(pm[0]!.hint).toBe('Confirmed obligations and deliverables with no rule yet, and rules that can’t be dated.');
    // Both managers set dates; only the project manager approves documents and answers for a silent review,
    // so a co-manager never sees those two rows, even when their sources arrive.
    expect(rows({ pm: false, ...contract(3, 1, 2) }).map((r) => r.key)).toEqual(['dates']);
  });

  it('words the contract’s rows in Arabic with the right plural form', () => {
    expect(rows({ ...contract(3, 11, 2) }, ar, 'ar').map((r) => r.label)).toEqual(['3 مواعيد للتحديد', '11 مستندًا للاعتماد', 'تسليمان لم يردّ عليهما العميل في المهلة']);
  });

  it('gives every kind of row its own button, so none borrows another’s', () => {
    const list = rows({
      reading: { counts: { proposed: 1, findingsOpen: 1, questionsOpen: 1 } },
      plans: plans(plan('scope', { status: 'succeeded', open: 1, stale: false }), plan('charter', null), plan('risks', { status: 'succeeded', open: 0, stale: false })),
      ...willMiss,
      prompts: 1,
      ...contract(1, 1, 1),
      ...logs(1, 1, 1),
      ...drafting({ risk: 1 }, 0, { dependency: 1 }),
    });
    expect(new Set(list.map((r) => r.kind))).toEqual(new Set(DECISION_KINDS));
    expect(list.map((r) => [r.key, decisionAction(en, r.kind)])).toEqual([
      ['facts', 'Review the facts'],
      ['issues', 'Settle the issues'],
      ['questions', 'Answer the questions'],
      ['second-scope', 'Open the second opinion'],
      ['review', 'Ask for a second opinion'],
      ['approve', 'Review and approve'],
      ['dates', 'Set the dates'],
      ['documents', 'Review and approve'],
      ['unanswered', 'Open the milestone'],
      ['requests', 'Check the requests'],
      ['decide', 'Open the decisions'],
      ['lookBack', 'Look back'],
      ['drafts', 'Confirm the drafts'],
      ['pastDate', 'See the entries'],
      ['willMiss', 'See the commitments'],
      ['people', 'See who'],
    ]);
    // Every button the messages hold belongs to a kind, in both languages.
    expect(Object.keys(en.todayScreen.cardActions).sort()).toEqual([...DECISION_KINDS].sort());
    for (const kind of DECISION_KINDS) expect(decisionAction(ar, kind)).toBe(ar.todayScreen.cardActions[kind]);
  });

  it('counts client requests to check and decisions to look back on for both managers, and decisions to make for the project manager alone', () => {
    const pm = rows({ ...logs(2, 3, 1) });
    expect(pm.map((r) => [r.key, r.label, r.href])).toEqual([
      ['requests', '2 client requests to check', '/plan/scope?view=changes'],
      ['decide', '3 decisions to make', '/run/decisions'],
      ['lookBack', '1 decision to look back on', '/run/decisions?view=lookback'],
    ]);
    expect(rows({ pm: false, ...logs(2, 3, 1) }).map((r) => r.key)).toEqual(['requests', 'lookBack']);
    expect(rows({ ...logs(11, 2, 1) }, ar, 'ar').map((r) => r.label)).toEqual(['11 طلبًا من العميل بانتظار التحقق', 'قراران بانتظار البتّ', 'قرار واحد للمراجعة']);
  });

  it('opens the slip decision from the row of commitments that will miss, or Run → Decisions when there are several, with the button saying so', () => {
    const row = (slips: string[]) => rows({ ...willMiss, ...logs(0, 0, 0, slips) }).find((r) => r.key === 'willMiss')!;
    expect([row(['slip-1']).href, row(['slip-1']).action]).toEqual(['/run/decisions/slip-1', 'Decide the slip']);
    expect(row(['slip-1', 'slip-2']).href).toBe('/run/decisions');
    expect([row([]).href, row([]).action]).toEqual(['/run/commitments?view=list&filter=risk', undefined]);
    // Before the decision log is read, the row opens the commitments at risk.
    expect(rows({ pm: false, ...willMiss }).find((r) => r.key === 'willMiss')!.href).toBe('/run/commitments?view=list&filter=risk');
  });

  it('counts the registers’ drafts to confirm and entries past their date for both managers, each opening the list it counts', () => {
    for (const pm of [true, false]) {
      expect(rows({ pm, ...drafting({ risk: 5, issue: 7 }, 0, { dependency: 1 }) }).map((r) => [r.key, r.label, r.href])).toEqual([
        ['drafts', '12 drafts to confirm', '/plan?focus=drafts-to-confirm'],
        ['pastDate', '1 entry past its date', '/plan/risks?view=raid&filter=dependencies'],
      ]);
    }
    expect(rows({ ...drafting({ risk: 2 }, 0, { risk: 11 }) }, ar, 'ar').map((r) => r.label)).toEqual(['مسودتان للتأكيد', '11 بندًا فات موعدها']);
    // Nothing waiting, no row.
    expect(rows({ ...drafting({}, 0, {}) })).toEqual([]);
  });

  it('opens the drafts’ register when they are all drafts of one, else Plan’s home at the list of them all', () => {
    const drafts = (d: Partial<typeof noDrafts>, proposals: number) => rows({ ...drafting(d, proposals, {}) }).find((r) => r.key === 'drafts');
    expect(drafts({ issue: 1, dependency: 1 }, 0)).toMatchObject({ count: 2, href: '/plan?focus=drafts-to-confirm' });
    expect(drafts({ stakeholder: 10 }, 0)).toMatchObject({ count: 10, href: '/plan/stakeholders' });
    // Proposed changes are listed, each with its sheet, on Plan's home.
    expect(drafts({ dependency: 1 }, 2)).toMatchObject({ count: 3, href: '/plan?focus=drafts-to-confirm' });
    expect(drafts({}, 1)).toMatchObject({ count: 1, href: '/plan?focus=drafts-to-confirm' });
    expect(drafts({}, 0)).toBeUndefined();
  });

  it('opens the log of the risks, issues or dependencies past their date, or the RAID log for more than one kind', () => {
    const past = (late: Partial<typeof noneLate>) => rows({ ...drafting({}, 0, late) }).find((r) => r.key === 'pastDate');
    expect(past({ dependency: 1 })).toMatchObject({ count: 1, href: '/plan/risks?view=raid&filter=dependencies' });
    expect(past({ risk: 2 })).toMatchObject({ count: 2, href: '/plan/risks' });
    expect(past({ risk: 1, issue: 1, dependency: 1 })).toMatchObject({ count: 3, href: '/plan/risks?view=raid' });
  });
});
