import { describe, expect, it } from 'vitest';
import type { AcceptedMilestone, Finish, Matter, OpenQuestion } from '@almodeer/domain';
import { ar, dayWords, en, type Locale } from '@almodeer/i18n';
import type { Commitment, CommitmentsData } from '../../commitments/data';
import { quotedIn } from '../quoted';
import { asideOf, isAside, type AsideMatter } from '../aside';
import { askedAs, fileOf, forLetter, givenAnswers, neededOf, questionTitle, sourcesOf } from './asking';
import { dateJustMet, pathOfWork, type PathFrom } from '../chain';
import { firstGroup, kindsShown, quietRoom } from './layout';
import { leadOf, paymentOf } from './leading';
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

describe('what Today leads with', () => {
  const lead = (matters: Matter[], hasContract: boolean | 'unread' | null = true, hasPlan: boolean | null = true) => leadOf({ matters, today: TODAY, met: null, hasContract, hasPlan });
  const met = { taskId: 'accepted', name: 'accepted', early: 7, late: [], then: [], waiting: 0 };

  it('takes the first that is true', () => {
    expect(lead([matter('late'), matter('chain')])).toEqual({ kind: 'chain', key: 'chain' });
    expect(lead([matter('late'), matter('questions')])).toEqual({ kind: 'late', key: 'late' });
    expect(lead([matter('delivery', { state: 'late', on: '2027-03-08' }), matter('questions', { on: '2027-03-15' })])).toEqual({ kind: 'aside', key: 'delivery' });
    // The client's questions have the tile beside the dark one, however near their day is.
    expect(lead([matter('questions', { on: '2027-03-15' })])).toBeNull();
    expect(lead([matter('look_back', { on: '2027-03-12' }), matter('request', { key: 'later', on: '2027-03-16' }), matter('decision', { key: 'sooner', on: '2027-03-11' })])).toEqual({ kind: 'aside', key: 'sooner' });
    expect(lead([matter('decision', { on: '2027-03-25' })])).toBeNull();
    expect(lead([matter('facts')])).toEqual({ kind: 'facts', key: 'facts', count: 5 });
    expect(leadOf({ matters: [matter('look_back')], today: TODAY, met, hasContract: true, hasPlan: true })).toEqual({ kind: 'met', met });
    expect(lead([])).toBeNull();
  });

  it('never takes a contract it has not read yet for none', () => {
    expect(lead([], null)).toBeNull();
    expect(lead([], 'unread')).toBeNull();
    expect(lead([], false)).toEqual({ kind: 'contract' });
  });

  it('leads to the Schedule while nothing is planned, once the contract is here or can’t be read', () => {
    expect(lead([], true, false)).toEqual({ kind: 'plan' });
    expect(lead([], 'unread', false)).toEqual({ kind: 'plan' });
    expect(lead([], true, null)).toBeNull();
    expect(lead([], null, false)).toBeNull();
    expect(lead([], false, false)).toEqual({ kind: 'contract' });
    expect(lead([matter('facts')], true, false)).toMatchObject({ kind: 'facts' });
  });
});

describe('the tiles of what needs the manager', () => {
  const kinds = ({ own, stacked }: ReturnType<typeof firstGroup>) => [own.map((m) => m.key), stacked.map((m) => m.key)];
  const aside = (key: string) => matter('entry', { key });

  it('are one each while there is room, and the rest stand together in the last', () => {
    expect(kinds(firstGroup([matter('replan'), matter('look_back')], 2, TODAY))).toEqual([['replan', 'look_back'], []]);
    expect(kinds(firstGroup([aside('a'), aside('b'), aside('c')], 2, TODAY))).toEqual([['a'], ['b', 'c']]);
    expect(kinds(firstGroup([aside('a'), aside('b'), aside('c'), aside('d')], 0, TODAY))).toEqual([['a', 'b', 'c', 'd'], []]);
  });

  it('are kept for what has a drawing of its own before what one press answers, in the list’s order', () => {
    expect(kinds(firstGroup([aside('a'), aside('b'), matter('replan')], 2, TODAY))).toEqual([['replan'], ['a', 'b']]);
    expect(kinds(firstGroup([aside('a'), aside('b'), aside('c'), matter('replan')], 1, TODAY))).toEqual([['a', 'replan'], ['b', 'c']]);
  });

  it('are first what has to be decided or answered within the week, and in the pile that is in front', () => {
    const willMiss = (key: string) => matter('will_miss', { key, on: '2027-04-01' });
    const decision = (on: string) => matter('decision', { on, ...(on < TODAY ? { state: 'late' } : {}) });
    for (const on of ['2027-03-08', '2027-03-15']) expect(kinds(firstGroup([willMiss('a'), willMiss('b'), decision(on)], 2, TODAY))).toEqual([['decision'], ['a', 'b']]);
    // A drawing keeps the tile, and the pile starts with the decision.
    expect(kinds(firstGroup([willMiss('a'), willMiss('b'), decision('2027-03-15'), aside('late'), matter('replan')], 2, TODAY))).toEqual([['replan'], ['decision', 'a', 'b', 'late']]);
    expect(kinds(firstGroup([willMiss('a'), matter('request', { on: '2027-03-16' }), decision('2027-03-11')], 3, TODAY))).toEqual([[], ['decision', 'request', 'a']]);
    // A piece someone says will miss its date isn't put behind a milestone that waits to be marked: where both share the pile, it is in front.
    expect(kinds(firstGroup([willMiss('a'), matter('accepted')], 3, TODAY))).toEqual([[], ['a', 'accepted']]);
    // One that has the time waits its turn.
    expect(kinds(firstGroup([willMiss('a'), willMiss('b'), decision('2027-04-20')], 2, TODAY))).toEqual([['a'], ['b', 'decision']]);
  });

  it('never lose a matter, and are never more than four, however many there are', () => {
    for (let n = 0; n <= 12; n++)
      for (let taken = 0; taken <= 3; taken++) {
        const all = Array.from({ length: n }, (_, i) => (i === 7 ? matter('replan') : aside(`${i}`)));
        const { own, stacked } = firstGroup(all, taken, TODAY);
        expect([...own, ...stacked].map((m) => m.key).sort()).toEqual(all.map((m) => m.key).sort());
        expect(taken + own.length + Number(stacked.length > 0)).toBeLessThanOrEqual(4);
      }
    // Where four stand there already, the rest are one tile.
    expect(kinds(firstGroup([aside('a'), aside('b'), matter('replan'), matter('late')], 4, TODAY))).toEqual([[], ['a', 'b', 'replan', 'late']]);
  });

  it('leave a page of nine tiles at most, the next date before what goes on', () => {
    const both = { date: true, goesOn: true };
    expect(quietRoom(7, both)).toEqual({ date: true, goesOn: true });
    expect(quietRoom(8, both)).toEqual({ date: true, goesOn: false });
    expect(quietRoom(8, { date: false, goesOn: true })).toEqual({ date: false, goesOn: true });
    expect(quietRoom(9, both)).toEqual({ date: false, goesOn: false });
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
const asked = (text: string) => ({ id: 'q', version: 1, text, why: '' });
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
    expect(comingBeside([{ id: 'task:a' }], 'task:a')).toBeNull();
    // A day with nothing ahead still says so.
    expect(comingBeside([], 'task:a')).toEqual([]);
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
    { ...base, kind: 'will_miss', tasks: [{ ...late('t', 'Sami Odeh', 0, 20), due: '2027-03-21', expectedOn: '2027-03-29' }], decisionId: null },
    { ...base, state: 'open', on: null, kind: 'accepted', milestone },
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
    expect(noteOf({ ...review, undone: { amount: 9, unit: 'points' } })).toEqual([{ words: '9 points left', late: false }]);
    expect(noteOf(review)).toEqual([]);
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
