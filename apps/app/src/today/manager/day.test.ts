import { describe, expect, it } from 'vitest';
import type { AcceptedMilestone, Finish, Matter, OpenQuestion } from '@almodeer/domain';
import { ar, dayWords, en, type Locale } from '@almodeer/i18n';
import type { Commitment, CommitmentsData } from '../../commitments/data';
import { quotedIn } from '../quoted';
import { asideOf, isAside, type AsideMatter } from '../aside';
import { askedAs, fileOf, forLetter, givenAnswers, neededOf, questionTitle, sourcesOf } from './asking';
import { dateJustMet, pathOfWork, type PathFrom } from '../chain';
import { kindsShown } from './layout';
import { acceptanceOf, openingOf, opensWithFacts, paymentOf, pushing } from './leading';
import { movesOf, type MovePreview } from './moves';
import { canStart, factsByKind, nextInContract, underWay } from './ready';
import { cardOf, comingBeside, comingRow, laterThing, withPutAway, type ComingUp, type LaterRow } from './rows';
import { costOf, countsOf, goLiveOf } from '../standing';

const TODAY = '2027-03-10';
const PEOPLE = [
  { id: 'layla', name: 'Layla Haddad', partyKind: 'internal' },
  { id: 'yousef', name: 'Yousef Karim', partyKind: 'internal' },
  { id: 'dana', name: 'Dana Yassin', partyKind: 'internal' },
  { id: 'salma', name: 'Salma Rahman', partyKind: 'client' },
];
const work = (taskId: string, over: Partial<Commitment> = {}): Commitment =>
  ({ taskId, name: taskId, milestone: false, owners: [{ personId: 'yousef' }], due: '2027-04-01', dueSource: 'baseline', otherDue: null, start: '2027-03-01', finish: '2027-04-01', kept: false, doneOn: null, overdue: false, waitsToStart: false, waitedOnBy: [], waitsOn: [], percentComplete: 0, critical: false, reasons: [], ...over }) as unknown as Commitment;
const from = (commitments: Commitment[]): PathFrom => ({ list: { commitments, people: PEOPLE, today: TODAY } as unknown as CommitmentsData, length: () => 10, me: 'Layla Haddad', open: (id) => ({ href: `/task/${id}` }) });

/** The demo project's path: two late tasks, a review, an acceptance the contract dates, and what stands behind them. */
const PATH = [
  work('design', { overdue: true, due: '2027-02-10', owners: [{ personId: 'dana' }] as Commitment['owners'], waitedOnBy: ['review'], percentComplete: 50 }),
  work('document', { overdue: true, due: '2027-02-14', waitedOnBy: ['review', 'handbook'], percentComplete: 60 }),
  work('review', { owners: [{ personId: 'salma' }] as Commitment['owners'], waitedOnBy: ['accepted'], waitsToStart: true, due: '2027-02-28' }),
  work('accepted', { milestone: true, dueSource: 'deadline', due: '2027-03-07', owners: [{ personId: 'layla' }] as Commitment['owners'], waitedOnBy: ['build', 'integrate'], waitsToStart: true }),
  work('build', { waitsToStart: true }),
  work('integrate', { waitsToStart: true, due: '2027-03-20' }),
  work('handbook', { waitsToStart: true }),
];
const late = (taskId: string, name: string, daysLate: number, percent: number) => ({ taskId, name: taskId, milestone: false, due: '2027-02-10', otherDue: null, daysLate, percent, owners: [{ name, side: 'internal' as const }], reached: [name], askedOn: null, expectedOn: null, needsDay: true });
const chain = { tasks: [late('document', 'Yousef Karim', 24, 60), late('design', 'Dana Yassin', 28, 50)], next: ['review', 'accepted', 'handbook', 'build', 'integrate'].map((taskId) => ({ taskId, name: taskId })) };

describe('the path of late work', () => {
  it('starts with what holds most, runs to the contract’s date, and counts the rest once', () => {
    const path = pathOfWork(chain, from(PATH));
    expect(path.late.map((t) => [t.id, t.done, t.alone, t.who.initials])).toEqual([['document', 0.6, 1, 'YK'], ['design', 0.5, undefined, 'DY']]);
    expect(path.then.map((s) => [s.id, s.contract, s.days, s.who?.side])).toEqual([['review', false, 10, 'client'], ['accepted', true, null, 'you']]);
    expect(path.waiting).toBe(2);
    // The sooner due first, and what waits on one late task alone says which.
    expect(path.waits.map((w) => [w.id, w.on])).toEqual([['integrate', undefined], ['build', undefined], ['handbook', 'document']]);
  });

  it('says of one late task what starts after the steps shown, and what waits on it alone', () => {
    const path = pathOfWork({ ...chain, tasks: chain.tasks.slice(0, 1) }, from(PATH));
    expect(path.late[0]).toMatchObject({ alone: 1 });
    expect(path.waiting).toBe(2);
  });

  it('shows a contract date met in the last three days with the work that led to it, and no other', () => {
    const done = (days: Record<string, string>) => PATH.map((c) => (days[c.taskId] ? { ...c, kept: true, overdue: false, doneOn: days[c.taskId]! } : c));
    const links = PATH.flatMap((c) => c.waitedOnBy.map((id) => ({ predecessorId: c.taskId, successorId: id })));
    const met = dateJustMet({ ...from(done({ design: '2027-02-10', document: '2027-02-14', review: '2027-03-04', accepted: '2027-03-05' })), list: { ...from(done({ design: '2027-02-10', document: '2027-02-14', review: '2027-03-04', accepted: '2027-03-05' })).list, today: '2027-03-06' } }, links);
    expect(met).toMatchObject({ taskId: 'accepted', early: 2, waiting: 2 });
    expect(met!.late.map((t) => t.id).sort()).toEqual(['design', 'document']);
    expect(met!.then.map((s) => s.id)).toEqual(['review', 'accepted']);
    // Five days old, it is no longer the day's news; nor is one met after its date.
    expect(dateJustMet(from(done({ accepted: '2027-03-05' })), links)).toBeNull();
    expect(dateJustMet(from(done({ accepted: '2027-03-09' })), links)).toBeNull();
  });
});

describe('the payment a met milestone releases', () => {
  const delivery = (taskId: string, request: { id: string; status: string } | null) => ({ task: { id: taskId }, request });
  const of = (deliveries: ReturnType<typeof delivery>[], toPrepare: { taskId: string; name: string; sum: boolean }[] = []) => ({ deliveries, toPrepare }) as unknown as Parameters<typeof paymentOf>[1];
  const other = delivery('kickoff', { id: 'request-kickoff', status: 'draft' });

  it('is asked for in its own request, whichever other one is a draft too', () => {
    expect(paymentOf('design', of([other, delivery('design', { id: 'request-design', status: 'draft' })]))).toEqual({ draft: 'request-design' });
  });

  it('is begun in its own panel where nothing could be drafted, and says whether two sums wait', () => {
    expect(paymentOf('design', of([other, delivery('design', null)], [{ taskId: 'design', name: 'Design', sum: true }]))).toEqual({ begin: true, sum: true });
    expect(paymentOf('design', of([other, delivery('design', null)], [{ taskId: 'design', name: 'Design', sum: false }]))).toEqual({ begin: true, sum: false });
  });

  it('is never another milestone’s: asked for already, never to be asked for, or not read yet, it offers nothing', () => {
    expect(paymentOf('design', of([other, delivery('design', { id: 'request-design', status: 'sent' })]))).toBeNull();
    expect(paymentOf('design', of([other, delivery('design', null)], [{ taskId: 'kickoff', name: 'Kick-off', sum: false }]))).toBeNull();
    expect(paymentOf('design', of([other]))).toBeNull();
    expect(paymentOf('design', undefined)).toBeNull();
  });
});

const matter = (kind: Matter['kind'], over: Partial<Matter> = {}) => ({ kind, key: kind, state: 'open', on: null, parts: [kind], count: 5, ...over }) as Matter;

describe('what Today opens with', () => {
  const none = { matters: [] as Matter[], today: TODAY, met: null, hasContract: true, hasPlan: true } as const;
  const met = { taskId: 'accepted', name: 'accepted', early: 7, late: [], then: [], waiting: 0 };
  const opens = (matters: Matter[], hasContract: boolean | 'unread' | null = true, hasPlan: boolean | null = true) => openingOf({ matters, today: TODAY, met: null, hasContract, hasPlan });

  it('is what can’t wait, in its order, before anything else', () => {
    const first = (matters: Matter[]) => pushing(matters, TODAY).map((m) => m.key)[0] ?? null;
    expect(first([matter('late'), matter('chain')])).toBe('chain');
    expect(first([matter('late'), matter('questions')])).toBe('late');
    expect(first([matter('delivery', { state: 'late', on: '2027-03-08' }), matter('questions', { on: '2027-03-15' })])).toBe('delivery');
    // The client's questions wait for their own turn, however near their day is.
    expect(first([matter('questions', { on: '2027-03-15' })])).toBeNull();
    expect(first([matter('look_back', { on: '2027-03-12' }), matter('request', { key: 'later', on: '2027-03-16' }), matter('decision', { key: 'sooner', on: '2027-03-11' })])).toBe('sooner');
    expect(first([matter('decision', { on: '2027-03-25' })])).toBeNull();
    expect(first([matter('facts')])).toBe('facts');
    expect(first([])).toBeNull();
  });

  it('is the facts to check only where nothing pushes before them: what has no date then comes after that, and otherwise when there is time', () => {
    expect(opensWithFacts([matter('facts')], TODAY)).toBe(true);
    expect(opensWithFacts([matter('questions', { on: '2027-03-15' }), matter('facts')], TODAY)).toBe(true);
    expect(opensWithFacts([matter('facts'), matter('chain')], TODAY)).toBe(false);
    expect(opensWithFacts([matter('facts'), matter('decision', { on: '2027-03-11' })], TODAY)).toBe(false);
    expect(opensWithFacts([], TODAY)).toBe(false);
  });

  it('is a contract date just met, unless something can’t wait', () => {
    expect(openingOf({ ...none, matters: [matter('look_back')], met })).toEqual({ kind: 'met', met });
    expect(openingOf({ ...none, met })).toEqual({ kind: 'met', met });
    expect(openingOf({ ...none, matters: [matter('late')], met })).toBeNull();
    expect(opens([])).toBeNull();
  });

  it('never takes a contract it has not read yet for none', () => {
    expect(opens([], null)).toBeNull();
    expect(opens([], 'unread')).toBeNull();
    expect(opens([], false)).toEqual({ kind: 'contract' });
  });

  it('leads to the Schedule while nothing is planned, once the contract is here or can’t be read', () => {
    expect(opens([], true, false)).toEqual({ kind: 'plan' });
    expect(opens([], 'unread', false)).toEqual({ kind: 'plan' });
    expect(opens([], true, null)).toBeNull();
    expect(opens([], null, false)).toBeNull();
    expect(opens([], false, false)).toEqual({ kind: 'contract' });
    expect(opens([matter('facts')], true, false)).toBeNull();
  });
});

describe('how the project stands', () => {
  const finish = (over: Partial<Finish>) => ({ contract: { date: '2027-08-31', name: 'Go-live' }, atPace: null, restToPlan: null, finished: null, delivered: null, ...over }) as Finish;

  it('says one day of go-live: the pace so far, or the plan while there is none', () => {
    expect(goLiveOf(finish({ atPace: { on: '2027-12-08', days: 99 }, restToPlan: { on: '2027-09-26', days: 26 } } as Partial<Finish>))).toEqual({ is: 'lands', on: '2027-12-08', days: 99, basis: 'pace', contract: '2027-08-31', plan: '2027-09-26', pace: '2027-12-08' });
    expect(goLiveOf(finish({ restToPlan: { on: '2027-08-22', days: -9 } } as Partial<Finish>))).toMatchObject({ is: 'lands', on: '2027-08-22', basis: 'plan' });
    expect(goLiveOf(finish({}))).toEqual({ is: 'asked', contract: '2027-08-31' });
    expect(goLiveOf(finish({ contract: null } as Partial<Finish>))).toBeNull();
    expect(goLiveOf(null)).toBeNull();
  });

  it('keeps the contract’s own day beside the working day where go-live falls on a day off', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const contract = { date: '2027-05-13', source: 'Annex B, B.5', off };
    expect(goLiveOf(finish({ contract, atPace: { on: '2027-06-01', days: 19 } } as Partial<Finish>))).toMatchObject({ is: 'lands', days: 19, contract: '2027-05-13', off });
    expect(goLiveOf(finish({ contract } as Partial<Finish>))).toEqual({ is: 'asked', contract: '2027-05-13', off });
  });

  it('says that it is live, or with the client, before any forecast', () => {
    const lands = { atPace: { on: '2027-12-08', days: 99 } } as Partial<Finish>;
    expect(goLiveOf(finish({ ...lands, finished: { on: '2027-08-30', days: -1 } } as Partial<Finish>))).toEqual({ is: 'live', on: '2027-08-30', days: -1 });
    expect(goLiveOf(finish({ ...lands, delivered: { on: TODAY, daysAfter: 0, to: 'client' } } as Partial<Finish>))).toMatchObject({ is: 'delivered' });
  });

  it('counts every commitment once', () => {
    const counts = countsOf([...PATH, work('kept', { kept: true, overdue: false }), work('slow', { reasons: ['held_up'] as unknown as Commitment['reasons'] })])!;
    expect(counts).toMatchObject({ done: 1, late: 2, risk: 1 });
    expect(counts.done + counts.late + counts.risk + counts.due).toBe(PATH.length + 2);
    expect(countsOf([])).toBeNull();
  });

  it('sets the final cost against the budget, and what is spent against it while there is no forecast', () => {
    const summary = (of: string, atRateMinor: bigint | null, spentMinor = 40_650_000n) => ({ forecast: { case: of, atRateMinor, plannedMinor: 360_000_000n, spentMinor } }) as unknown as Parameters<typeof costOf>[0];
    expect(costOf(summary('at_rate', 390_865_400n))).toMatchObject({ over: 30_865_400n, inside: 0n, begun: true });
    expect(costOf(summary('at_rate', 350_000_000n))).toMatchObject({ over: 0n, inside: 10_000_000n });
    expect(costOf(summary('too_early', null))).toMatchObject({ ends: null, over: 0n, inside: 0n, begun: true });
    expect(costOf(summary('too_early', null, 400_000_000n))).toMatchObject({ over: 40_000_000n });
    expect(costOf(summary('no_costs', null, 0n))).toMatchObject({ begun: false });
    expect(costOf(summary('no_lines', null, 0n))).toBeNull();
  });
});

const quote = (clause: string | null, documentTitle: string, passageId = `${documentTitle}${clause}`) => ({ passageId, documentId: 'd', documentTitle, language: 'en' as const, clause, quote: 'q' });
const AGREEMENT = 'Services agreement: Qamar patient portal';
const ANNEX = 'Annex B: delivery schedule';
const question = (over: Partial<OpenQuestion>): OpenQuestion => ({ key: 'k', question: null, findings: [], entries: [], ways: [], taskIds: [], neededBy: null, quotes: [], options: null, dated: null, decisionId: null, ...over });
const asked = (text: string) => ({ id: 'q', version: 1, text, why: '', said: null });
const DATES = question({
  question: asked('Which date for the testing release has the Client agreed to: 15 June or 22 June 2027?'),
  quotes: [quote('4.3', AGREEMENT, 'p1'), quote('B.2', ANNEX, 'p2')],
  options: [
    { id: 'first_date', words: { date: '2027-06-15', clause: '4.3' }, cites: [{ kind: 'clause', id: 'p1', label: '4.3' }] },
    { id: 'second_date', words: { date: '2027-06-22', clause: 'B.2' }, cites: [{ kind: 'clause', id: 'p2', label: 'B.2' }] },
  ] as unknown as OpenQuestion['options'],
});
const APPROVAL = question({ question: asked('Has the Client already approved Bayan Hosting in writing?'), entries: [{ id: 'd1', kind: 'dependency', label: 'D1', title: 'Written approval', version: 1, dueOn: '2027-03-15', owner: null, hasOwner: false }], neededBy: '2027-03-15', quotes: [quote('B.4', ANNEX)] });

describe('the questions only the client can answer', () => {
  const say = (locale: Locale) => dayWords(locale, TODAY);

  it('are answered the way the contract words them', () => {
    expect(askedAs(DATES)).toBe('dates');
    expect(askedAs(APPROVAL)).toBe('approval');
    expect(askedAs(question({ question: asked('Do you have Annex A?') }))).toBe('file');
    // A timetable isn't a paper by the name of Schedule.
    expect(askedAs(question({ question: asked('Which schedule holds?') }))).toBe('words');
    expect(fileOf(question({ question: asked('هل لديكم الملحق (أ)؟') }))).toBe('الملحق (أ)');
  });

  it('give each date with the clause it stands in, in either language', () => {
    expect(givenAnswers('en', say('en'), DATES).map((a) => [a.on, a.source?.label])).toEqual([['2027-06-15', 'Clause 4.3'], ['2027-06-22', 'Annex B, B.2']]);
    expect(givenAnswers('ar', say('ar'), DATES).map((a) => a.source?.id)).toEqual(['passage:p1', 'passage:p2']);
    expect(sourcesOf('en', question({ quotes: [quote('4.3', AGREEMENT, 'a'), quote('4.3', AGREEMENT, 'b')] }))).toHaveLength(1);
  });

  it('say when they are needed, with the entry that says so', () => {
    expect(neededOf(say('en'), APPROVAL)).toEqual({ on: '2027-03-15', source: { id: 'entry:d1', label: 'Dependency D1' } });
  });

  it('keep the reading’s own words apart from an Arabic line', () => {
    expect(questionTitle('ar', say('ar'), APPROVAL)).toMatch(/^\u2068.*\u2069$/);
  });

  it('go into the letter with where each stands, and the answer once there is one', () => {
    expect(forLetter('en', say('en'), DATES)).toMatchObject({ clauses: ['Clause 4.3', 'Annex B, B.2'], answer: null });
    expect(forLetter('en', say('en'), DATES, '15 June')).toMatchObject({ answer: '15 June' });
  });
});

describe('unfinished work that would move', () => {
  const moved = (taskId: string, before: [string, string], after: [string, string]) => ({ taskId, name: taskId, startBefore: before[0], finishBefore: before[1], startAfter: after[0], finishAfter: after[1] });
  const preview = {
    today: TODAY,
    moved: [
      moved('document', ['2027-01-25', '2027-02-14'], ['2027-01-25', '2027-03-17']),
      moved('design', ['2027-01-21', '2027-02-10'], ['2027-01-21', '2027-03-21']),
      moved('build', ['2027-03-14', '2027-04-11'], ['2027-04-04', '2027-05-16']),
    ],
    keyDate: { name: 'accepted', before: '2027-08-22', after: '2027-09-26', deadline: '2027-08-31' },
  } as unknown as MovePreview;

  it('draws what is planned before today by its start, begun work from today, and counts what follows', () => {
    const { drawn, list, count } = movesOf(preview, from(PATH));
    expect(drawn.rows.map((r) => [r.id, r.moves[0]])).toEqual([['design', TODAY], ['document', TODAY]]);
    expect(drawn.follow).toBe(1);
    expect(drawn.goLive).toEqual({ from: '2027-08-22', to: '2027-09-26', due: { on: '2027-08-31' } });
    // The list keeps the dates the Schedule has.
    expect(list.rows[0]!.moves[0]).toBe('2027-01-21');
    expect(count).toBe(3);
  });

  it('says nothing of go-live when it does not move', () => {
    expect(movesOf({ ...preview, keyDate: { ...preview.keyDate!, after: '2027-08-22' } }, from(PATH)).drawn.goLive).toBeNull();
  });
});

describe('what comes next on a quiet day', () => {
  it('counts the facts nobody has checked, by kind', () => {
    const fact = (kind: 'scope' | 'milestone', reviewStatus: string) => ({ kind, reviewStatus });
    expect(factsByKind([fact('scope', 'proposed'), fact('milestone', 'confirmed'), fact('scope', 'proposed'), fact('milestone', 'proposed')])).toEqual([{ kind: 'scope', count: 2 }, { kind: 'milestone', count: 1 }]);
  });

  it('never offers work that waits, and never a milestone', () => {
    const list = [work('waits', { waitsToStart: true }), work('ready'), work('far', { start: '2027-05-01' }), work('begun', { percentComplete: 20 }), work('date', { milestone: true })];
    expect(canStart(list, TODAY, (on) => on <= '2027-03-17').map((c) => c.taskId)).toEqual(['ready']);
    expect(underWay(list).map((c) => c.taskId)).toEqual(['begun']);
  });

  it('counts down to the next date the contract sets', () => {
    expect(nextInContract([work('later', { milestone: true, dueSource: 'deadline', due: '2027-06-15' }), work('next', { milestone: true, dueSource: 'deadline', due: '2027-04-30' }), work('ours', { milestone: true, due: '2027-03-12' })], TODAY)?.taskId).toBe('next');
    expect(nextInContract([work('delivered', { milestone: true, dueSource: 'deadline', due: '2027-03-20', delivered: { on: TODAY, daysAfter: 0, to: 'client' } })], TODAY)).toBeNull();
  });
});

describe('dated and undated rows', () => {
  const at = (locale: Locale) => ({ locale, m: locale === 'ar' ? ar : en, say: dayWords(locale, TODAY), me: 'Layla Haddad', today: TODAY });
  const task = { kind: 'commitment', on: '2027-04-30', other: null, taskId: 't', name: 'Integration complete', milestone: true, confidence: null, waits: false, owners: [{ name: 'Yousef Karim', side: 'internal' }] } as ComingUp;

  it('say of a contract date where the Schedule has it, and of work whether its owner has checked in', () => {
    const plain = (note: string | null) => note?.replaceAll('\u00a0', ' ');
    expect(plain(comingRow(task, { ...at('en'), planned: { dueSource: 'deadline', due: '2027-04-30', finish: '2027-04-25' } }).note)).toBe('In the contract. The Schedule has it on 25 April.');
    expect(comingRow({ ...task, other: '2027-05-07' } as ComingUp, { ...at('en'), planned: { dueSource: 'deadline', due: '2027-04-30', finish: '2027-04-25' } })).toMatchObject({ note: 'The contract holds both dates.', when: { on: '2027-04-30', or: '2027-05-07' } });
    expect(plain(comingRow(task, { ...at('en'), planned: { dueSource: 'deadline', due: '2027-04-30', finish: '2027-04-25', delivered: { on: '2027-03-09', daysAfter: 0, to: 'client' } } }).note)).toBe('Delivered 9 Mar, waiting for the client');
    expect(comingRow({ ...task, milestone: false } as ComingUp, at('en'))).toMatchObject({ note: 'no check-in yet', who: [{ initials: 'YK' }] });
  });

  it('have the contract’s own day where that is a day off, with the working day before it to be done by', () => {
    const plain = (text: string) => text.replaceAll('\u00a0', ' ');
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const hosting = { ...task, on: '2027-05-13', off, milestone: false } as ComingUp;
    expect(comingRow(hosting, at('en')).when).toEqual({ on: '2027-05-13', off });
    const card = cardOf(comingRow(hosting, at('en')), dayWords('en', TODAY));
    expect([card.on, plain(card.note as string)]).toEqual(['2027-05-15', 'a Saturday, so by 13 May. Yousef Karim, no check-in yet']);
    const rule = { kind: 'contract', on: '2027-05-13', off, label: 'Production environment', clause: 'Annex B, B.5', ruleId: null, factId: 'f' } as unknown as ComingUp;
    expect(comingRow(rule, at('en'))).toMatchObject({ when: { on: '2027-05-13', off }, note: 'Annex B, B.5' });
  });

  it('are a card of their day, in the colour of what is asked', () => {
    const plain = (text: string) => text.replaceAll('\u00a0', ' ');
    const card = (row: ComingUp, locale: Locale = 'en') => cardOf(comingRow(row, at(locale)), dayWords(locale, TODAY));
    expect(card({ ...task, milestone: false } as ComingUp)).toMatchObject({ on: '2027-04-30', tone: 'time', name: 'Integration complete', note: 'Yousef Karim, no check-in yet' });
    expect(plain(card({ ...task, other: '2027-05-07', milestone: false } as ComingUp).note)).toBe('or 7 May. Yousef Karim, no check-in yet');
    expect(card({ kind: 'decision', on: '2027-03-15', decisionId: 'd', question: 'A second developer?', withSponsor: true } as unknown as ComingUp)).toMatchObject({ tone: 'risk', name: 'A second developer?' });
    expect(card({ ...task, milestone: false } as ComingUp, 'ar').note).toMatch(/[\u0600-\u06FF]/);
  });

  it('says the days of a sprint, and of a release by its own name or its number, each opening its own page', () => {
    const plain = (text: string) => text.replaceAll('\u00a0', ' ');
    const says = (row: ComingUp, locale: Locale = 'en') => {
      const { record, words, note, opens } = comingRow(row, at(locale));
      return [plain(record ?? words ?? ''), note, opens];
    };
    const review = { kind: 'sprint', on: '2027-03-11', moment: 'review', number: 4 } as const;
    const release = { kind: 'release', on: '2027-04-08', number: 1, name: '', milestoneId: null } as const;
    expect(says(review)).toEqual(['Sprint 4 review', null, { href: '/run/sprint' }]);
    expect(says({ ...review, moment: 'start', number: 5 })).toEqual(['Sprint 5 starts', null, { href: '/run/sprint' }]);
    expect(says(release)).toEqual(['Release 1', 'Planned delivery', { href: '/plan/backlog/releases/1' }]);
    expect(says({ ...release, name: 'Pick-up' })[0]).toBe('Pick-up');
    expect(says({ ...release, undone: { amount: 36, unit: 'points' } })[1]).toBe('Planned delivery, 36 points not done');
    expect([says(review, 'ar')[0], says({ ...review, moment: 'start', number: 5 }, 'ar')[0], says(release, 'ar').slice(0, 2)]).toEqual(['مراجعة الدورة 4', 'بدء الدورة 5', ['الإصدار 1', 'موعد التسليم المخطَّط']]);
  });

  it('put no kind alone behind the button to the rest', () => {
    const five = ['issues', 'questions', 'drafts', 'gaps', 'lessons'];
    expect(kindsShown(five)).toEqual(five);
    expect(kindsShown([...five, 'rehearse'])).toEqual(five.slice(0, 4));
  });

  it('leave out the date that has a tile of its own, and need no tile where nothing else comes', () => {
    const rows = [{ id: 'task:a' }, { id: 'entry:b' }];
    expect(comingBeside(rows, 'task:a')).toEqual([{ id: 'entry:b' }]);
    expect(comingBeside(rows, null)).toEqual(rows);
    expect(comingBeside([{ id: 'task:a' }], 'task:a')).toEqual([]);
  });

  it('let the rehearsal’s offer be put away, and hold its place for the way back until the page is left', () => {
    const rows = [{ key: 'gaps', kind: 'gaps', count: 2 }, { key: 'rehearse', kind: 'rehearse', count: 1 }] as LaterRow[];
    expect(rows.map((row) => laterThing(row, at('en')).offered)).toEqual([undefined, true]);
    // The server has it no more once it is put away.
    expect(withPutAway(rows.slice(0, 1), true).map((row) => row.kind)).toEqual(['gaps', 'rehearse']);
    expect(withPutAway(rows, true)).toEqual(rows);
    expect(withPutAway(rows.slice(0, 1), false).map((row) => row.kind)).toEqual(['gaps']);
  });

  it('lead somewhere, each kind', () => {
    const kinds: LaterRow['kind'][] = ['review', 'approve', 'dates', 'documents', 'drafts', 'issues', 'questions', 'approach', 'gaps', 'lessons', 'rehearse', 'stage'];
    for (const kind of kinds) {
      const row = laterThing({ key: kind, kind, count: 3 } as LaterRow, at('ar'));
      expect('href' in row && row.href, kind).toMatch(/^\/./);
      expect(row.words, kind).toMatch(/[\u0600-\u06FF]/);
    }
    expect(laterThing({ key: 'stage', kind: 'stage', count: 1, stage: 'planning' }, at('en'))).toMatchObject({ words: 'stage ready, so Planning can start', href: '/report/stages' });
    expect(laterThing({ key: 's', kind: 'secondOpinion', plan: 'risk', count: 2 } as unknown as LaterRow, at('en'))).toMatchObject({ href: expect.stringContaining('/risk?focus=second-opinion') });
  });

  it('open the milestone a payment request waits for, by its name', () => {
    const waits = (kind: 'sum' | 'payment', locale: 'en' | 'ar') => laterThing({ key: 'payment-g', kind, count: 1, milestone: { taskId: 'g', name: 'Go-live' } }, at(locale));
    expect(waits('sum', 'en')).toEqual({ id: 'payment-g', count: 1, words: 'sum to choose for a payment request: Go-live', task: 'g' });
    expect(waits('payment', 'en')).toEqual({ id: 'payment-g', count: 1, words: 'payment request to prepare: Go-live', task: 'g' });
    // A name in other letters stands apart from the words around it.
    expect(waits('sum', 'ar').words).toBe('طلب دفعة بانتظار اختيار المبلغ: \u2068Go-live\u2069');
  });
});

describe('a matter with no drawing of its own', () => {
  const at = (locale: Locale) => ({ locale, m: locale === 'ar' ? ar : en, say: dayWords(locale, TODAY), today: TODAY });
  const base = { key: 'k', state: 'late' as const, on: '2027-03-08', parts: ['k'] };
  const milestone: AcceptedMilestone = { taskId: 't', name: 'Design accepted', acceptedOn: '2027-03-05', deemed: false, version: 3, recorded: { status: 'not_started', percent: 0 } };
  const all: AsideMatter[] = [
    { ...base, kind: 'delivery', delivery: { id: '1', taskId: 't', taskName: 'Design', round: 1, deliveredOn: '2027-02-22', reviewDue: '2027-03-08' } },
    { ...base, kind: 'sponsor', decision: { decisionId: '1', question: 'A second developer?', decideBy: '2027-03-09' } },
    { ...base, kind: 'request', request: { changeId: '1', title: 'Family accounts', assessBy: '2027-03-20' } },
    { ...base, kind: 'decision', decision: { decisionId: '1', question: 'Which review?', decideBy: null } },
    { ...base, kind: 'entry', entry: { entryId: '1', kind: 'risk', label: 'R4', title: 'The service is late', dueOn: '2027-03-04' } },
    { ...base, kind: 'will_miss', tasks: [{ ...late('t', 'Sami Odeh', 0, 20), due: '2027-03-21', expectedOn: '2027-03-29' }], said: { name: 'Sami Odeh', on: '2027-03-08' }, decisionId: null, holds: 3 },
    { ...base, state: 'open', on: null, kind: 'accepted', milestone },
    { ...base, state: 'open', on: '2027-03-24', kind: 'pack', pack: { id: '1', title: 'Closure pack 1', sentOn: TODAY, answerBy: '2027-03-24' } },
    { ...base, state: 'open', on: null, kind: 'sign', paper: { id: '1', title: 'Change request CR-1', sentOn: TODAY } },
    { ...base, state: 'open', on: null, kind: 'given', paper: { id: '1', kind: 'report', title: 'Client progress report', sentOn: TODAY } },
    { ...base, state: 'open', on: null, kind: 'given', paper: { id: '2', kind: 'payment_request', title: 'Payment request 2', sentOn: TODAY } },
    { ...base, state: 'open', on: '2027-03-24', kind: 'asked_back', decision: { decisionId: '1', question: 'Add a second developer?', decideBy: '2027-03-24' }, asked: { commentId: 'c', by: 'Omar Saleh', words: 'Who holds the specification?', on: TODAY, answered: null } },
    { ...base, state: 'open', on: null, kind: 'exceptions', pack: { packId: '1', party: 'Qamar Health Cluster', words: 'The Arabic user guide follows in April.', acceptedOn: TODAY } },
  ];

  it('has its own words, its record and one way on, in both languages', () => {
    for (const locale of ['en', 'ar'] as const)
      for (const one of all) {
        expect(isAside(one)).toBe(true);
        const aside = asideOf(one, at(locale));
        expect(aside.says.lines.join(' ').length, one.kind).toBeGreaterThan(5);
        expect(aside.record, one.kind).toBeTruthy();
        expect(aside.acts, one.kind).toHaveLength(1);
      }
  });

  it('says what is to be done with a sprint and its day as Today over several projects does', () => {
    const said = (card: object) => {
      const { words, note } = asideOf({ ...base, kind: 'sprint', card } as unknown as AsideMatter, at('en'));
      return [words, ...note.map((n) => n.words.replaceAll('\u00a0', ' '))];
    };
    expect(said({ kind: 'plan_sprint', number: 5, on: '2027-03-14', unestimated: 1 })).toEqual(['Plan Sprint 5', 'Starts on Sunday', '1 of the first items has no estimate']);
    expect(said({ kind: 'start_sprint', number: 5, on: '2027-03-10' })).toEqual(['Start Sprint 5', 'Starts today']);
    expect(said({ kind: 'review_and_retrospective', number: 4, on: '2027-03-11' })).toEqual(['Record the review of Sprint 4', 'Ends tomorrow']);
    expect(said({ kind: 'close_sprint', number: 4 })).toEqual(['Close Sprint 4', 'Its days are over']);
    expect(said({ kind: 'standup' })).toEqual([null]);
  });

  it('says who said that a task will miss its date, and when, the day they gave, and what waits for it', () => {
    const miss = all.find((one): one is Extract<AsideMatter, { kind: 'will_miss' }> => one.kind === 'will_miss')!;
    const notes = (of: AsideMatter, locale: Locale = 'en') => asideOf(of, at(locale)).note.map(({ words }) => words.replace(/[\u2060-\u206F\u200E\u200F]/g, '').replace(/\u00A0/g, ' '));
    expect(notes(miss)).toEqual(['Sami Odeh said so on 8 March', 'Sami Odeh says 29 March', 'Due 21 March', '3 commitments wait for this']);
    expect(notes(miss, 'ar')[0]).toBe('بحسب Sami Odeh في 8 مارس');
    expect(notes({ ...miss, tasks: [{ ...miss.tasks[0]!, expectedOn: null }], holds: 0 })).toEqual(['Sami Odeh said so on 8 March', 'Due 21 March']);
    // The day is theirs who said so, also where somebody else stands before them on the task.
    const two = [{ name: 'Lina Haddad', side: 'internal' as const }, ...miss.tasks[0]!.owners];
    expect(notes({ ...miss, tasks: [{ ...miss.tasks[0]!, owners: two }] })[1]).toBe('Sami Odeh says 29 March');
  });

  it('is marked met where it stands when it is an accepted milestone, and says whether the client or the contract accepted it', () => {
    const [mine, others] = [all.filter((one) => one.kind === 'accepted'), all.filter((one) => one.kind !== 'accepted')];
    expect(mine.map((one) => asideOf(one, at('en')))).toMatchObject([{ mark: milestone, acts: [{ opens: { task: 't' } }] }]);
    expect(others.some((one) => asideOf(one, at('en')).mark)).toBe(false);
    const how = (deemed: boolean) => asideOf({ ...base, kind: 'accepted', milestone: { ...milestone, deemed } }, at('en')).note[0]!.words.replaceAll('\u00a0', ' ');
    expect([how(false), how(true)]).toEqual(['Accepted 5 March', 'Counted as accepted on 5 March']);
  });

  it('warns under a sprint’s moment of what may still be changed, and of nothing else', () => {
    const noteOf = (card: object) => asideOf({ ...base, kind: 'sprint', sprint: 4, card } as AsideMatter, at('en')).note;
    const review = { kind: 'review_and_retrospective', number: 4, on: '2027-03-11' };
    expect(noteOf({ ...review, undone: { amount: 9, unit: 'points' } })).toEqual([{ words: 'Ends tomorrow', late: false }, { words: '9 points left', late: false }]);
    expect(noteOf(review)).toEqual([{ words: 'Ends tomorrow', late: false }]);
  });

  it('says a day in red only once it has passed', () => {
    const lateIn = (kind: AsideMatter['kind']) => asideOf(all.find((one) => one.kind === kind)!, at('en')).note.map((n) => n.late);
    expect(lateIn('delivery')).toEqual([false, true]);
    expect(lateIn('sponsor')).toEqual([true]);
    expect(lateIn('request')).toEqual([false]);
    expect(lateIn('decision')).toEqual([]);
  });
});

describe('a source’s own words', () => {
  it('stand out in their clause, with no more of it than is read at a glance', () => {
    expect(quotedIn('The Supplier builds the portal described in Annex A.', 'described in Annex A', 'en')).toMatchObject({ before: 'The Supplier builds the portal ', key: 'described in Annex A', after: '.' });
    const long = quotedIn(`${'word '.repeat(100)}KEY${' word'.repeat(100)}`, 'KEY', 'en');
    expect(long.before.length).toBeLessThan(230);
    expect([long.before[0], long.after.at(-1)]).toEqual(['…', '…']);
    expect(quotedIn('Another text', 'KEY', 'en')).toMatchObject({ before: 'Another text', key: '' });
  });
});

describe('the acceptance of a met milestone', () => {
  const delivery = (taskId: string, day: { acceptedOn?: string; deemedOn?: string } = {}) => ({ task: { id: taskId }, acceptedOn: null, deemedOn: null, ...day });
  const of = (...deliveries: ReturnType<typeof delivery>[]) => ({ deliveries }) as unknown as Parameters<typeof acceptanceOf>[1];

  it('is offered to read where the client gave it, or where it counts as given under the contract, in whichever round', () => {
    expect(acceptanceOf('design', of(delivery('design', { acceptedOn: '2027-03-09' })))).toBe(true);
    expect(acceptanceOf('design', of(delivery('design', { deemedOn: '2027-03-09' })))).toBe(true);
    expect(acceptanceOf('design', of(delivery('design'), delivery('design', { acceptedOn: '2027-03-09' })))).toBe(true);
  });

  it('isn’t offered where none is kept: nothing was delivered, the delivery waits for its answer, or it was another milestone’s', () => {
    expect(acceptanceOf('design', of())).toBe(false);
    expect(acceptanceOf('design', of(delivery('design')))).toBe(false);
    expect(acceptanceOf('design', of(delivery('kickoff', { acceptedOn: '2027-03-09' })))).toBe(false);
    expect(acceptanceOf('design', undefined)).toBe(false);
  });
});
