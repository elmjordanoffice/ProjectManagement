import { describe, expect, it } from 'vitest';
import type { Matter, OpenQuestion } from '@almodeer/domain';
import { ar, dayWords, en, type Locale } from '@almodeer/i18n';
import type { Commitment, CommitmentsData } from '../../commitments/data';
import { quotedIn } from '../quoted';
import { asideOf, isAside, type AsideMatter } from '../aside';
import { askedAs, fileOf, forLetter, givenAnswers, neededOf, questionShort, questionTitle, sourcesOf } from './asking';
import { dateJustMet, pathOfWork, type PathFrom } from '../chain';
import { leadOf } from './leading';
import { movesOf, type MovePreview } from './moves';
import { canStart, factsByKind, nextInContract, underWay } from './ready';
import { comingRow, laterThing, type ComingUp, type LaterRow } from './rows';

const TODAY = '2027-03-10';
const PEOPLE = [
  { id: 'layla', name: 'Layla Haddad', partyKind: 'internal' },
  { id: 'yousef', name: 'Yousef Karim', partyKind: 'internal' },
  { id: 'dana', name: 'Dana Yassin', partyKind: 'internal' },
  { id: 'salma', name: 'Salma Rahman', partyKind: 'client' },
];
const work = (taskId: string, over: Partial<Commitment> = {}): Commitment =>
  ({ taskId, name: taskId, milestone: false, owners: [{ personId: 'yousef' }], due: '2027-04-01', dueSource: 'baseline', otherDue: null, start: '2027-03-01', finish: '2027-04-01', kept: false, doneOn: null, overdue: false, waitsToStart: false, waitedOnBy: [], waitsOn: [], percentComplete: 0, critical: false, ...over }) as unknown as Commitment;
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
const late = (taskId: string, name: string, daysLate: number, percent: number) => ({ taskId, name: taskId, due: '2027-02-10', otherDue: null, daysLate, percent, owners: [{ name, side: 'internal' as const }], askedOn: null, expectedOn: null, needsDay: true });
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

const matter = (kind: Matter['kind'], over: Partial<Matter> = {}) => ({ kind, key: kind, state: 'open', on: null, parts: [kind], count: 5, ...over }) as Matter;

describe('what Today leads with', () => {
  const lead = (matters: Matter[], hasContract: boolean | null = true) => leadOf({ matters, today: TODAY, met: null, hasContract });
  const met = { taskId: 'accepted', name: 'accepted', early: 7, late: [], then: [], waiting: 0 };

  it('takes the first that is true', () => {
    expect(lead([matter('late'), matter('chain')])).toEqual({ kind: 'chain', key: 'chain' });
    expect(lead([matter('late'), matter('questions')])).toEqual({ kind: 'late', key: 'late' });
    expect(lead([matter('delivery', { state: 'late', on: '2027-03-08' }), matter('questions', { on: '2027-03-15' })])).toEqual({ kind: 'aside', key: 'delivery' });
    expect(lead([matter('questions', { on: '2027-03-15' })])).toEqual({ kind: 'due', on: '2027-03-15', days: 5 });
    expect(lead([matter('questions', { on: '2027-03-25' })])).toEqual({ kind: 'open', n: 1 });
    expect(lead([matter('facts')])).toEqual({ kind: 'facts', key: 'facts', count: 5 });
    expect(leadOf({ matters: [matter('look_back')], today: TODAY, met, hasContract: true })).toEqual({ kind: 'met', met });
    expect(lead([])).toEqual({ kind: 'clear' });
  });

  it('never takes a contract it has not read yet for none', () => {
    expect(lead([], null)).toEqual({ kind: 'clear' });
    expect(lead([], false)).toEqual({ kind: 'contract' });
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

  it('say on a phone when they are needed, or the two answers', () => {
    expect(questionShort('en', say('en'), APPROVAL, TODAY)).toBe('Needed in 5 days');
    expect(questionShort('en', say('en'), DATES, TODAY).replaceAll('\u00a0', ' ')).toBe('15 June or 22 June');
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

  it('lead somewhere, each kind', () => {
    const kinds: LaterRow['kind'][] = ['review', 'approve', 'dates', 'documents', 'drafts', 'issues', 'questions', 'approach', 'gaps', 'lessons', 'rehearse'];
    for (const kind of kinds) {
      const row = laterThing({ key: kind, kind, count: 3 } as LaterRow, at('ar'));
      expect(row.href, kind).toMatch(/^\/./);
      expect(row.words, kind).toMatch(/[\u0600-\u06FF]/);
    }
    expect(laterThing({ key: 's', kind: 'secondOpinion', plan: 'risk', count: 2 } as unknown as LaterRow, at('en')).href).toContain('/risk?focus=second-opinion');
  });
});

describe('a matter with no drawing of its own', () => {
  const at = (locale: Locale) => ({ locale, m: locale === 'ar' ? ar : en, say: dayWords(locale, TODAY), today: TODAY });
  const base = { key: 'k', state: 'late' as const, on: '2027-03-08', parts: ['k'] };
  const all: AsideMatter[] = [
    { ...base, kind: 'delivery', delivery: { id: '1', taskId: 't', taskName: 'Design', round: 1, deliveredOn: '2027-02-22', reviewDue: '2027-03-08' } },
    { ...base, kind: 'sponsor', decision: { decisionId: '1', question: 'A second developer?', decideBy: '2027-03-09' } },
    { ...base, kind: 'request', request: { changeId: '1', title: 'Family accounts', assessBy: '2027-03-20' } },
    { ...base, kind: 'decision', decision: { decisionId: '1', question: 'Which review?', decideBy: null } },
    { ...base, kind: 'entry', entry: { entryId: '1', kind: 'risk', label: 'R4', title: 'The service is late', dueOn: '2027-03-04' } },
    { ...base, kind: 'will_miss', tasks: [{ ...late('t', 'Sami Odeh', 0, 20), due: '2027-03-21', expectedOn: '2027-03-29' }], decisionId: null },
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
