import { describe, expect, it } from 'vitest';
import type { DecisionItem } from '../money/data';
import { aheadOf, groupsOf, headlineOf, logHeadline, ownOptions, replacedOf, stageOf, waitingHeadline, workLeft } from './view';

const TODAY = '2027-03-10';
const at = { locale: 'en', today: TODAY } as const;
const said = (h: { lines: readonly string[] }) => h.lines.join(' ').replaceAll('\u00a0', ' ');

const open = { status: 'open', outcome: null, toLookBack: false } as const;
const decided = { status: 'decided', outcome: null, toLookBack: false } as const;
const asked = { askedAt: '2027-03-09T08:00:00Z', mine: false };

describe('what a slip leaves to do in the Schedule once it is decided', () => {
  // Sunday to Thursday are worked: 19 and 20 March 2027 are a Friday and a Saturday.
  const calendar = { isWorkday: (on: string) => ![5, 6].includes(new Date(`${on}T00:00:00Z`).getUTCDay()) };
  const moved = (newDueOn: string) => ({ chosen: { id: 'move_date' } as never, newDueOn, outcome: null });
  const task = (finish: string, over = {}) => ({ finish, status: 'in_progress', byDate: true, ...over });

  it('a new date is moved to there, on the working day before it where it is a day off', () => {
    expect(workLeft(moved('2027-03-18'), task('2027-03-16'), calendar)).toEqual({ is: 'move', to: '2027-03-18', from: '2027-03-16' });
    expect(workLeft(moved('2027-03-20'), task('2027-03-16'), calendar)).toEqual({ is: 'move', to: '2027-03-18', from: '2027-03-16' });
    expect(workLeft(moved('2027-03-20'), task('2027-03-18'), calendar)).toEqual({ is: 'moved' });
  });

  it('work in a sprint has no day of its own to move, and a plan to change is opened', () => {
    expect(workLeft(moved('2027-03-18'), task('2027-03-16', { byDate: false }), calendar)).toEqual({ is: 'plan' });
    expect(workLeft({ ...moved('2027-03-18'), chosen: { id: 'change_plan' } as never, newDueOn: null }, task('2027-03-16'), calendar)).toEqual({ is: 'plan' });
  });

  it('nothing is left of a slip that is accepted, of work that is done or planned later since, or once it is said how it turned out', () => {
    expect(workLeft({ chosen: { id: 'accept_slip' } as never, newDueOn: null, outcome: null }, task('2027-03-16'), calendar)).toBeNull();
    expect(workLeft(moved('2027-03-18'), task('2027-03-16', { status: 'done' }), calendar)).toBeNull();
    expect(workLeft(moved('2027-03-18'), task('2027-03-25'), calendar)).toBeNull();
    expect(workLeft({ ...moved('2027-03-18'), outcome: 'worse' }, task('2027-03-16'), calendar)).toBeNull();
    expect(workLeft(moved('2027-03-18'), null, calendar)).toBeNull();
  });
});

describe('which face of a decision a reader meets', () => {
  it('a question the sponsor was asked is theirs to answer, and everyone else reads that it waits', () => {
    expect(stageOf({ decision: open, ask: { ...asked, mine: true }, canManage: false, canDecide: false })).toBe('answer');
    expect(stageOf({ decision: open, ask: asked, canManage: true, canDecide: false })).toBe('waits');
  });

  it('a question written for the sponsor is ready until it is asked, and its readers who can’t ask it only read it', () => {
    expect(stageOf({ decision: open, ask: { askedAt: null, mine: false }, canManage: true, canDecide: true })).toBe('ready');
    expect(stageOf({ decision: open, ask: { askedAt: null, mine: false }, canManage: false, canDecide: false })).toBe('reads');
  });

  it('the project manager decides any other; the co-manager and those it involves read it', () => {
    expect(stageOf({ decision: open, ask: null, canManage: true, canDecide: true })).toBe('own');
    expect(stageOf({ decision: open, ask: null, canManage: true, canDecide: false })).toBe('reads');
  });

  it('one whose day to look back has come asks the managers how it turned out, and nobody else', () => {
    expect(stageOf({ decision: { ...decided, toLookBack: true }, ask: null, canManage: true, canDecide: false })).toBe('back');
    expect(stageOf({ decision: { ...decided, toLookBack: true }, ask: null, canManage: false, canDecide: false })).toBe('decided');
    expect(stageOf({ decision: { ...decided, outcome: 'worse' }, ask: null, canManage: true, canDecide: false })).toBe('turned');
  });
});

describe('the one large thing', () => {
  const d = { decideBy: '2027-03-15', decidedOn: null, closedOn: null, chosen: null, outcome: null };
  it('is the days left while someone else decides, and the reader’s own answer when they do', () => {
    expect(said(headlineOf(at, 'waits', d))).toBe('5 days left for an answer');
    expect(said(headlineOf(at, 'answer', d))).toBe('Your answer by 15 March');
    expect(said(headlineOf(at, 'own', { ...d, decideBy: TODAY }))).toBe('An answer is due today');
    expect(said(headlineOf(at, 'reads', { ...d, decideBy: '2027-03-07' }))).toBe('The answer is 3 days late');
  });

  it('says so where no day was set', () => {
    expect(said(headlineOf(at, 'own', { ...d, decideBy: null }))).toBe('Your answer is needed');
    expect(said(headlineOf(at, 'reads', { ...d, decideBy: null }))).toBe('Not decided yet');
  });

  it('says that nothing is left to decide where the late work it asked about is done', () => {
    expect(stageOf({ decision: { ...open, status: 'closed' }, ask: null, canManage: true, canDecide: true })).toBe('closed');
    expect(said(headlineOf(at, 'closed', { ...d, decideBy: null, closedOn: TODAY }))).toBe('Done on 10 March');
    expect(said(headlineOf(at, 'closed', { ...d, decideBy: null }))).toBe('The work is done');
  });

  it('is what became of it once it is decided', () => {
    const made = { ...d, decidedOn: '2027-03-09' };
    expect(said(headlineOf(at, 'decided', { ...made, chosen: { id: 'approve' } as never }))).toBe('Approved on 9 March');
    expect(said(headlineOf(at, 'decided', { ...made, chosen: { id: 'decline' } as never }))).toBe('Declined on 9 March');
    expect(said(headlineOf(at, 'decided', { ...made, chosen: { id: 'workshop' } as never }))).toBe('Decided on 9 March');
    expect(said(headlineOf(at, 'turned', { ...made, outcome: 'as_expected' }))).toBe('It turned out as expected');
  });
});

describe('the options a question was written with', () => {
  it('leave out the answers an approval comes with, and keep those Almodeer words for a slip', () => {
    const option = (id: string, origin: 'code' | 'manager') => ({ id, origin });
    expect(ownOptions([option('approve', 'code'), option('decline', 'code')])).toEqual([]);
    expect(ownOptions([option('move_date', 'code'), option('approve', 'manager')]).map((o) => o.id)).toEqual(['move_date', 'approve']);
  });
});

const row = (id: string, over: Partial<DecisionItem>) => ({ id, status: 'open', decideBy: null, raisedOn: '2027-03-01', replacesId: null, decidedOn: null, lookBackOn: null, toLookBack: false, outcome: null, late: false, ...over }) as DecisionItem;

describe('the log', () => {
  const log = [
    row('later', { decideBy: '2027-04-20' }),
    row('undated', {}),
    row('first', { decideBy: '2027-03-15' }),
    row('review', { status: 'decided', decidedOn: '2027-02-24', lookBackOn: '2027-03-10', toLookBack: true }),
    row('old', { status: 'decided', decidedOn: '2027-01-12' }),
    row('new', { status: 'decided', decidedOn: '2027-03-02', lookBackOn: '2027-04-15' }),
    row('shut', { status: 'closed', closedOn: '2027-02-02' }),
  ];

  it('stands in the order of its dates: the first to decide first, one with no date last, and what is decided latest first', () => {
    expect(groupsOf(log, 'all').map((g) => [g.id, g.decisions.map((d) => d.id)])).toEqual([
      ['open', ['first', 'later', 'undated']],
      ['lookback', ['review']],
      ['decided', ['new', 'shut', 'old']],
    ]);
    expect(groupsOf(log, 'decided').map((g) => g.id)).toEqual(['decided']);
  });

  it('says of a decision made again that it no longer stands, and of the later one which it stands in place of', () => {
    const first = row('first', { status: 'decided', decidedOn: '2027-03-04' });
    const again = row('again', { replacesId: 'first' });
    const settled = row('again', { replacesId: 'first', status: 'decided', decidedOn: '2027-03-09' });
    const read = (list: DecisionItem[]) => list.map((d) => [d.id, replacedOf(d, list).after, replacedOf(d, list).before?.id ?? null]);
    expect(read([again, first])).toEqual([['again', null, 'first'], ['first', 'again', null]]);
    expect(read([settled, first])).toEqual([['again', null, 'first'], ['first', 'later', null]]);
    expect(read([row('alone', { status: 'decided' })])).toEqual([['alone', null, null]]);
  });

  it('opens on what is past its date, then what is wanted in two weeks, then what to look back on', () => {
    expect(said(logHeadline(at, [row('late', { decideBy: '2027-03-07' }), ...log]))).toBe('A decision is 3 days past its date');
    expect(said(logHeadline(at, log))).toBe('One decision due by 15 March');
    expect(said(logHeadline(at, log.filter((d) => d.id !== 'first')))).toBe('One decision to look back on');
    expect(said(logHeadline(at, [row('later', { decideBy: '2027-04-20' })]))).toBe('One decision still to make');
  });

  it('gives the good news when nothing waits, and says when there is nothing at all', () => {
    const last = (outcome: DecisionItem['outcome']) => [row('a', { status: 'decided', decidedOn: '2027-03-02', outcome }), row('b', { status: 'decided', decidedOn: '2027-01-02', outcome: 'worse' })];
    expect(said(logHeadline(at, last('better')))).toBe('The last decision turned out better');
    expect(said(logHeadline(at, last('mixed')))).toBe('No decision is waiting');
    expect(said(logHeadline(at, []))).toBe('No decisions yet');
  });

  it('says of an archived project that nothing was recorded, since nothing is to come', () => {
    expect(said(logHeadline(at, [], true))).toBe('No decisions were recorded');
    expect(said(logHeadline({ ...at, locale: 'ar' }, [], true))).toBe('لم يُسجَّل أي قرار');
    expect(said(logHeadline(at, [row('b', { status: 'decided', decidedOn: '2027-01-02' })], true))).toBe('No decision is waiting');
  });

  it('is of what still waits on the Run page, and never says that there are none where all of them are made', () => {
    const made = row('b', { status: 'decided', decidedOn: '2027-01-02' });
    expect(said(waitingHeadline(at, [made, row('later', { decideBy: '2027-04-20' })]))).toBe('One decision still to make');
    expect(said(waitingHeadline(at, [made]))).toBe('No decision is waiting');
    expect(said(waitingHeadline(at, []))).toBe('No decisions yet');
    expect(said(waitingHeadline(at, [], true))).toBe('No decisions were recorded');
  });
});

describe('the days ahead', () => {
  const days = (rows: DecisionItem[]) => aheadOf(rows, TODAY)?.map((day) => [day.on, day.decisions.map((d) => d.id)]) ?? null;
  const two = [row('hosting', { decideBy: '2027-03-15' }), row('review', { decideBy: '2027-03-24' })];

  it('hold each day an answer is wanted on, once, with all that is wanted on it', () => {
    expect(days([two[1]!, row('booking', { decideBy: '2027-03-15' }), two[0]!])).toEqual([
      ['2027-03-15', ['booking', 'hosting']],
      ['2027-03-24', ['review']],
    ]);
  });

  it('leave out what is past its date, what has none and what is decided', () => {
    expect(days([...two, row('late', { decideBy: '2027-03-07' }), row('undated', {}), row('made', { status: 'decided', decideBy: '2027-03-16' })])).toEqual([
      ['2027-03-15', ['hosting']],
      ['2027-03-24', ['review']],
    ]);
  });

  it('are not drawn for one day alone, nor for days too far apart to read', () => {
    expect(days([two[0]!])).toBeNull();
    expect(days([...two, row('autumn', { decideBy: '2027-09-01' })])).toBeNull();
  });
});
