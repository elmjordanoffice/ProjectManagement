import { describe, expect, it } from 'vitest';
import {
  askOptions,
  changeParts,
  changeLeft,
  changeRequestGaps,
  changesSince,
  changeStatus,
  decisionCounts,
  decisionMarks,
  decisionsInOrder,
  inDecisionFilter,
  issueOptions,
  latestOf,
  leadsTo,
  outcomeDraftsLesson,
  quotedDate,
  slipLookBack,
  sponsorAsked,
  type LoggedDecision,
} from './decisions';

const TODAY = '2027-03-10';
const d = (over: Partial<LoggedDecision> & { id: string }): LoggedDecision => ({ status: 'open', askedOfSponsor: false, decideBy: null, lookBackOn: null, outcome: null, ...over });

describe('the change log', () => {
  it('reads a request status from its decision and its document, never stored', () => {
    expect(changeStatus(null, null)).toBe('assessing');
    expect(changeStatus({ status: 'open', chosenOption: null }, null)).toBe('assessing');
    expect(changeStatus({ status: 'decided', chosenOption: 'in_scope' }, null)).toBe('in_scope');
    expect(changeStatus({ status: 'decided', chosenOption: 'ask_client' }, null)).toBe('waiting');
    expect(changeStatus({ status: 'decided', chosenOption: 'change' }, null)).toBe('drafted');
    expect(changeStatus({ status: 'decided', chosenOption: 'change' }, { status: 'approved', outcome: null })).toBe('drafted');
    expect(changeStatus({ status: 'decided', chosenOption: 'change' }, { status: 'sent', outcome: null })).toBe('sent');
    expect(changeStatus({ status: 'decided', chosenOption: 'change' }, { status: 'sent', outcome: 'signed' })).toBe('signed');
    expect(changeStatus({ status: 'decided', chosenOption: 'change' }, { status: 'sent', outcome: 'withdrawn' })).toBe('withdrawn');
  });

  it('counts the parts above zero in the order of the sentence: after journey R6, 1 in scope, 1 waiting for the client, 1 change signed', () => {
    expect(changeParts(['signed', 'waiting', 'in_scope'])).toEqual([
      { status: 'in_scope', count: 1 },
      { status: 'waiting', count: 1 },
      { status: 'signed', count: 1 },
    ]);
  });

  it('follows a request decided again to the decision that replaced the first', () => {
    expect(latestOf([{ id: 'a', replacesId: null }, { id: 'b', replacesId: 'a' }])?.id).toBe('b');
    expect(latestOf([])).toBeNull();
  });

  it('a change request needs the change and its effect on scope, dates and fee before approval', () => {
    expect(changeRequestGaps({ change: 'Train 60.', effects: { scope: ' ', dates: 'None', fee: '' } })).toEqual(['scope', 'fee']);
    expect(changeRequestGaps({ change: 'Train 60.', effects: { scope: 'Twenty more trainers.', dates: 'None.', fee: 'SAR 40,000.00' } })).toEqual([]);
  });

  it('a signed change leaves each effect it has to be carried out, and none that it says it has not', () => {
    const effects = { scope: 'One new page. ', dates: 'Go-live moves to 14 September 2027.', fee: 'None.' };
    expect(changeLeft(effects, {})).toEqual([
      { part: 'dates', words: 'Go-live moves to 14 September 2027.', carried: null },
      { part: 'work', words: 'One new page.', carried: null },
    ]);
    const done = { as: 'done', on: '2027-03-10' } as const;
    expect(changeLeft(effects, { dates: done })?.map((one) => one.carried)).toEqual([done, null]);
    // Signed before this was kept: nobody can say what was done for it.
    expect(changeLeft(effects, null)).toBeNull();
  });

  it.each(['None', 'No change.', 'None: the training fits before go-live.', 'no effect on the fee', 'Unchanged', 'N/A', 'لا يوجد.', 'لا تغيير في المواعيد', 'بلا أثر'])('"%s" asks for nothing', (words) => {
    expect(changeLeft({ scope: words, dates: words, fee: words }, {})).toEqual([]);
  });

  it.each(['No change on go-live, and testing takes a week more', 'None of the training falls in Ramadan', 'لا تغيير في الإطلاق، ويتأخر الاختبار أسبوعًا'])('"%s" may ask for something', (words) => {
    expect(changeLeft({ scope: '', dates: words, fee: '' }, {})).toHaveLength(1);
  });
});

describe('the decision log', () => {
  const LOG = [
    d({ id: 'review', status: 'decided', lookBackOn: '2027-03-10' }),
    d({ id: 'hosting', decideBy: '2027-03-08' }),
    d({ id: 'rhythms', decideBy: '2027-03-15' }),
    d({ id: 'done', status: 'decided', lookBackOn: '2027-03-01', outcome: 'worse' }),
    d({ id: 'later', status: 'decided', lookBackOn: '2027-04-01' }),
  ];

  it('counts the decisions to make apart from those the sponsor was asked, those past their date, and those to look back on', () => {
    expect(decisionCounts(LOG, TODAY)).toEqual({ toMake: 2, withSponsor: 0, toLookBack: 1, late: 1 });
    // Asked of the sponsor, an open decision is theirs to answer, past its date or not; as the demo's two are.
    const asked = LOG.map((x) => ({ ...x, askedOfSponsor: x.status === 'open' }));
    expect(decisionCounts(asked, TODAY)).toEqual({ toMake: 0, withSponsor: 2, toLookBack: 1, late: 0 });
    expect(decisionCounts([LOG[0]!], TODAY)).toEqual({ toMake: 0, withSponsor: 0, toLookBack: 1, late: 0 });
  });

  it('counts one that closed by itself as nobody’s to make, and finds it among those decided', () => {
    const closed = [d({ id: 'slip', status: 'closed', decideBy: '2027-03-01' })];
    expect(decisionCounts(closed, TODAY)).toEqual({ toMake: 0, withSponsor: 0, toLookBack: 0, late: 0 });
    expect([inDecisionFilter(closed[0]!, 'open', TODAY), inDecisionFilter(closed[0]!, 'decided', TODAY)]).toEqual([false, true]);
    expect(decisionMarks(closed, TODAY)).toEqual([]);
  });

  it('filters the log', () => {
    expect(LOG.filter((x) => inDecisionFilter(x, 'open', TODAY)).map((x) => x.id)).toEqual(['hosting', 'rhythms']);
    expect(LOG.filter((x) => inDecisionFilter(x, 'lookback', TODAY)).map((x) => x.id)).toEqual(['review']);
    expect(LOG.filter((x) => inDecisionFilter(x, 'decided', TODAY)).map((x) => x.id)).toEqual(['review', 'done', 'later']);
  });

  it('lists the open decisions first, by the day to decide by, then by when they were raised', () => {
    const log = [
      { ...d({ id: 'later', decideBy: '2027-03-24' }), raisedOn: '2027-03-01' },
      { ...d({ id: 'review', status: 'decided', lookBackOn: '2027-03-10' }), raisedOn: '2027-02-20' },
      { ...d({ id: 'undated' }), raisedOn: '2027-02-01' },
      { ...d({ id: 'second', decideBy: '2027-03-15' }), raisedOn: '2027-03-05' },
      { ...d({ id: 'first', decideBy: '2027-03-15' }), raisedOn: '2027-03-04' },
    ];
    expect(decisionsInOrder(log).map((x) => x.id)).toEqual(['first', 'second', 'later', 'undated', 'review']);
  });

  it('names the one sponsor asked, and nobody when more than one was', () => {
    const asked = (name: string, me = false) => ({ status: 'open' as const, askedOf: { name, me } });
    expect(sponsorAsked([asked('Omar Saleh'), asked('Omar Saleh'), { status: 'open', askedOf: null }])).toEqual({ name: 'Omar Saleh', me: false });
    expect(sponsorAsked([asked('Omar Saleh', true)])).toEqual({ name: 'Omar Saleh', me: true });
    expect(sponsorAsked([asked('Omar Saleh'), asked('Hessa Omar')])).toEqual({ name: null, me: false });
    expect(sponsorAsked([{ status: 'decided', askedOf: { name: 'Omar Saleh', me: false } }])).toBeNull();
  });

  it('puts open decisions on the date line at their decide-by date, late when passed, and decided ones at their look-back date', () => {
    expect(decisionMarks(LOG, TODAY)).toEqual([
      { id: 'done', on: '2027-03-01', kind: 'lookBack', decided: true, late: false },
      { id: 'hosting', on: '2027-03-08', kind: 'decideBy', decided: false, late: true },
      { id: 'review', on: '2027-03-10', kind: 'lookBack', decided: true, late: false },
      { id: 'rhythms', on: '2027-03-15', kind: 'decideBy', decided: false, late: false },
      { id: 'later', on: '2027-04-01', kind: 'lookBack', decided: true, late: false },
    ]);
  });

  it('says what changed since the decision: a fact corrected, a contract date moved, a task finish moved or gone', () => {
    const hash = (c: string) => c.repeat(64);
    const changes = changesSince(
      {
        facts: [{ id: '11111111-1111-4111-8111-111111111111', key: 'k', hash: hash('a'), label: 'Clause 7.1' }],
        dueDates: [{ ruleId: '22222222-2222-4222-8222-222222222222', on: '2027-03-24' }],
        tasks: [
          { id: '33333333-3333-4333-8333-333333333333', start: '2027-02-24', finish: '2027-03-09', deadline: null },
          { id: '44444444-4444-4444-8444-444444444444', start: null, finish: null, deadline: null },
        ],
      },
      {
        facts: [{ id: '11111111-1111-4111-8111-111111111111', key: 'k', hash: hash('b') }],
        dueDates: new Map([['22222222-2222-4222-8222-222222222222', '2027-03-24']]),
        tasks: new Map([['33333333-3333-4333-8333-333333333333', { start: '2027-02-24', finish: '2027-03-16', deadline: null, done: false, heldUpBy: [] }]]),
        today: TODAY,
        decidedOn: '2027-02-24',
      },
    );
    expect(changes).toEqual([
      { kind: 'fact', label: 'Clause 7.1', state: 'changed' },
      { kind: 'task', taskId: '33333333-3333-4333-8333-333333333333', field: 'finish', from: '2027-03-09', to: '2027-03-16' },
      { kind: 'taskGone', taskId: '44444444-4444-4444-8444-444444444444' },
    ]);
  });

  it('says that a date it rested on has passed with the work not done, and the late work it waits on', () => {
    const task = '33333333-3333-4333-8333-333333333333';
    const kept = { facts: [], dueDates: [], tasks: [{ id: task, start: '2027-02-24', finish: '2027-02-28', deadline: null }] };
    const late = { taskId: 'design', name: 'Write the solution design document', owners: ['y'], daysLate: 24 };
    const now = (over: Partial<{ finish: string; deadline: string | null; done: boolean; delivered: boolean; heldUpBy: (typeof late)[] }>, today = TODAY) =>
      changesSince(kept, {
        facts: [],
        dueDates: new Map(),
        tasks: new Map([[task, { start: '2027-02-24', finish: '2027-02-28', deadline: null, done: false, heldUpBy: [], ...over }]]),
        today,
        decidedOn: '2027-02-24',
      });
    expect(now({})).toEqual([{ kind: 'passed', taskId: task, field: 'finish', on: '2027-02-28', heldUpBy: [] }]);
    expect(now({ heldUpBy: [late] })).toEqual([{ kind: 'passed', taskId: task, field: 'finish', on: '2027-02-28', heldUpBy: [late] }]);
    expect(now({ done: true })).toEqual([]);
    expect(now({ delivered: true })).toEqual([]);
    expect(now({}, '2027-02-28')).toEqual([]);
    // Late work that was already late on the day of the decision is no change, until the date it holds up passes; work that became late since is.
    expect(now({ heldUpBy: [late] }, '2027-02-26')).toEqual([]);
    expect(now({ heldUpBy: [{ ...late, daysLate: 1 }] }, '2027-02-26')).toEqual([{ kind: 'heldUp', taskId: task, heldUpBy: [{ ...late, daysLate: 1 }] }]);
    // A date already past when it was decided was known then.
    expect(changesSince({ ...kept, tasks: [{ id: task, start: '2027-02-01', finish: '2027-02-10', deadline: null }] }, {
      facts: [], dueDates: new Map(), tasks: new Map([[task, { start: '2027-02-01', finish: '2027-02-10', deadline: null, done: false, heldUpBy: [] }]]), today: TODAY, decidedOn: '2027-02-24',
    })).toEqual([]);
  });

  it('an outcome of worse, better or mixed drafts a lesson; as expected does not', () => {
    expect(['as_expected', 'better', 'worse', 'mixed'].map((o) => outcomeDraftsLesson(o as 'worse'))).toEqual([false, true, true, true]);
  });
});

describe('issues decided with options worded by code', () => {
  const P = { a: '01a2309e-0000-7000-8000-000000000001', b: '01a2309e-0000-7000-8000-000000000002' };
  const CLIENT = 'Qamar Health Cluster';

  it('reads two reporting rhythms, each option citing both clauses', () => {
    const options = issueOptions(
      [
        { passageId: P.a, clause: '6.2', text: 'written progress report every two weeks' },
        { passageId: P.b, clause: 'B.3', text: 'reports progress to the steering committee monthly' },
      ],
      CLIENT,
    )!;
    expect(options.map((o) => o.id)).toEqual(['keep_both', 'two_weekly', 'monthly']);
    for (const o of options) {
      expect(o.origin).toBe('code');
      expect(o.cites).toEqual([
        { kind: 'clause', id: P.a, label: '6.2' },
        { kind: 'clause', id: P.b, label: 'B.3' },
      ]);
      expect(o.words).toEqual({ twoWeekly: '6.2', monthly: 'B.3', client: CLIENT });
    }
  });

  it('reads two dates for the same thing, the earlier first, and asks the client to confirm as the third', () => {
    const options = issueOptions(
      [
        { passageId: P.b, clause: 'B.2', text: 'M4 Release for user acceptance testing: 22 June 2027' },
        { passageId: P.a, clause: '4.3', text: 'is due on 15 June 2027' },
      ],
      CLIENT,
    )!;
    expect(options.map((o) => [o.id, o.words])).toEqual([
      ['first_date', { date: '2027-06-15', clause: '4.3', otherDate: '2027-06-22', other: 'B.2', client: CLIENT }],
      ['second_date', { date: '2027-06-22', clause: 'B.2', otherDate: '2027-06-15', other: '4.3', client: CLIENT }],
      ['confirm_date', { client: CLIENT }],
    ]);
    expect(options[2]!.cites!.map((c) => c.label)).toEqual(['4.3', 'B.2']);
  });

  it('words nothing when the quotes are neither, a quote has no clause, or a date is not stated in full', () => {
    expect(issueOptions([{ passageId: P.a, clause: '2.2', text: 'through the interfaces listed in Annex A' }, { passageId: P.b, clause: '1.1', text: 'described in Annex A' }], CLIENT)).toBeNull();
    expect(issueOptions([{ passageId: P.a, clause: null, text: 'a report every two weeks' }, { passageId: P.b, clause: 'B.3', text: 'reported monthly' }], CLIENT)).toBeNull();
    expect(issueOptions([{ passageId: P.a, clause: '4.3', text: 'due in June 2027' }, { passageId: P.b, clause: 'B.2', text: 'due on 22 June 2027' }], CLIENT)).toBeNull();
    // The same date twice is no contradiction for code to word.
    expect(issueOptions([{ passageId: P.a, clause: '4.3', text: 'due on 15 June 2027' }, { passageId: P.b, clause: 'B.2', text: 'by 15 June 2027' }], CLIENT)).toBeNull();
  });

  it('reads one date stated in full, in words or as YYYY-MM-DD, and no date from a quote with two', () => {
    expect(quotedDate('is due on 15 June 2027')).toBe('2027-06-15');
    expect(quotedDate('ready by 2027-05-15')).toBe('2027-05-15');
    expect(quotedDate('between 1 June 2027 and 22 June 2027')).toBeNull();
    expect(quotedDate('on 31 February 2027')).toBeNull();
  });

  it('looks back on a slip the day after its new date', () => {
    expect(slipLookBack('2027-03-31')).toBe('2027-04-01');
    expect(slipLookBack('2027-12-31')).toBe('2028-01-01');
  });
});

describe('what a question to the sponsor offers (docs/reports-and-sponsor.md section 11.2)', () => {
  const own = [{ id: 'manager-1', label: 'Load it now', origin: 'manager' as const, consequence: null }];
  it('offers its own options to decide between, and refuses a question to decide with none', () => {
    expect(askOptions('decide', own)).toEqual({ options: own });
    expect(askOptions('decide', [])).toEqual({ refused: 'askOptions' });
  });

  it('offers the choices code words for an approval or an escalation, and never drops options of its own', () => {
    expect(askOptions('approve', [])).toEqual({ options: ['approve', 'decline'].map((id) => ({ id, label: id, origin: 'code', consequence: null })) });
    expect(askOptions('escalate', [])).toEqual({ options: ['take_on', 'back_to_project'].map((id) => ({ id, label: id, origin: 'code', consequence: null })) });
    expect(askOptions('approve', own)).toEqual({ refused: 'askOwnOptions' });
    // Prepared as an approval, then turned into an escalation: the approval's choices are replaced.
    const approval = askOptions('approve', []);
    expect('options' in approval && askOptions('escalate', approval.options)).toEqual({ options: ['take_on', 'back_to_project'].map((id) => ({ id, label: id, origin: 'code', consequence: null })) });
    expect('options' in approval && askOptions('decide', approval.options)).toEqual({ refused: 'askOptions' });
  });
});

describe('what a question about a piece of work puts at stake', () => {
  const row = (id: string, over: { parentId?: string; milestone?: boolean; due?: string } = {}) => ({ id, parentId: null, milestone: false, due: null, ...over });
  const link = (predecessorId: string, successorId: string) => ({ predecessorId, successorId });

  it('is the first dated milestone that waits for it, however far along the links', () => {
    const rows = [row('build'), row('test'), row('review', { milestone: true }), row('m4', { milestone: true, due: '2027-04-30' }), row('m9', { milestone: true, due: '2027-08-31' })];
    const links = [link('build', 'test'), link('test', 'review'), link('review', 'm4'), link('m4', 'm9')];
    expect(leadsTo('build', rows, links)?.id).toBe('m4');
    expect(leadsTo('m4', rows, links)?.id).toBe('m9');
    expect(leadsTo('m9', rows, links)).toBeNull();
  });

  it('follows what waits for its phase, and into a phase that waits', () => {
    const rows = [row('design'), row('draw', { parentId: 'design' }), row('building'), row('code', { parentId: 'building' }), row('built', { parentId: 'building', milestone: true, due: '2027-05-01' })];
    expect(leadsTo('draw', rows, [link('design', 'building')])?.id).toBe('built');
  });

  it('takes the earlier of two as near, and ends where the links go round', () => {
    const rows = [row('a'), row('late', { milestone: true, due: '2027-06-01' }), row('soon', { milestone: true, due: '2027-05-01' })];
    expect(leadsTo('a', rows, [link('a', 'late'), link('a', 'soon')])?.id).toBe('soon');
    expect(leadsTo('a', [row('a'), row('b')], [link('a', 'b'), link('b', 'a')])).toBeNull();
  });
});
