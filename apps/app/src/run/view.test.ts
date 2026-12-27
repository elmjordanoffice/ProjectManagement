import { describe, expect, it } from 'vitest';
import type { Commitment } from '@almodeer/domain';
import type { Piece } from '../commitments/page/view';
import type { PlanTask } from '../plan/data';
import { shouldHaveStarted as isDue } from '../tasks/board';
import { byMonth, contractDays, decisionDays, lateChain, leadOf, nextDates, pastTheirDates, startedCounts, type RunDecision } from './view';

const TODAY = '2027-03-10';
const piece = (id: string, over: Partial<Piece> = {}): Piece =>
  ({ id, name: id, row: Number(id), milestone: false, owners: [], due: '2027-04-01', otherDue: null, owesNoDay: false, lands: null, doneOn: null, start: '2027-03-01', finish: '2027-04-01', percent: 0, group: 'open', state: 'open', lateBy: 0, waitsFor: [], delivered: null, should: false, underway: false, reason: null, plannedAfter: 0, downstream: 0, before: [], after: [], owedTo: null, word: null, ...over }) as Piece;
const late = (id: string, downstream: number, over: Partial<Piece> = {}) => piece(id, { state: 'late', group: 'own', due: '2027-02-14', lateBy: 24, downstream, ...over });
const done = (id: string, doneOn: string | null) => piece(id, { state: 'done', group: 'kept', due: doneOn ?? '2027-01-20', doneOn });
const at = (all: Piece[]) => ({ all, today: TODAY, byId: new Map(all.map((c) => [c.id, c])) });

describe('what Run opens with', () => {
  it('puts first what holds the most, never what is the latest, and apart what is only late behind it', () => {
    const past = pastTheirDates(at([late('1', 2, { lateBy: 90 }), late('2', 19), late('3', 4, { group: 'behind', due: '2027-02-28' }), late('5', 0, { group: 'behind', due: '2027-02-21' }), piece('4')]));
    expect(past.first.map((c) => c.id)).toEqual(['2', '1']);
    expect(past.behind.map((c) => c.id)).toEqual(['5', '3']);
  });

  it('ties what is late to the late work it waits for, straight away or through work that isn’t late, and never through work that is done', () => {
    const chain = lateChain(at([late('1', 19), late('2', 3, { group: 'behind', before: ['1', '6'] }), late('3', 0, { group: 'behind', due: '2027-03-01', before: ['4', '7'] }), piece('4', { state: 'risk', before: ['2'] }), late('5', 0, { before: ['6', 'gone'] }), { ...done('6', '2027-02-01'), before: ['1'] }, piece('7', { before: ['4'] })]));
    expect(chain.map(({ piece: c, before }) => [c.id, before])).toEqual([['1', []], ['5', []], ['2', ['1']], ['3', ['2']]]);
  });

  it('says the first thing that is true', () => {
    expect(leadOf(at([]), 0)).toEqual({ kind: 'none' });
    expect(leadOf(at([late('1', 0), done('2', '2027-03-08')]), 3)).toEqual({ kind: 'late', n: 1 });
    expect(leadOf(at([piece('1'), done('2', '2027-03-08')]), 3)).toEqual({ kind: 'unheard', n: 3 });
    expect(leadOf(at([piece('1'), done('2', '2027-03-08'), done('3', '2027-03-01')]), 0)).toMatchObject({ kind: 'kept', n: 1 });
    expect(leadOf(at([piece('1'), piece('2', { due: '2027-03-21' })]), 0)).toMatchObject({ kind: 'first', piece: { id: '2' } });
    expect(leadOf(at([piece('1'), done('2', '2027-01-21')]), 0)).toEqual({ kind: 'clear' });
  });

  it('gives the next three dates that are still to come', () => {
    const all = [late('1', 0), piece('2', { due: '2027-05-01' }), piece('3', { due: '2027-03-21' }), piece('4', { due: '2027-03-12', owesNoDay: true }), piece('5'), piece('6'), piece('7')];
    expect(nextDates(at(all)).map((c) => c.id)).toEqual(['3', '5', '6']);
  });
});

describe('a milestone delivered and waiting for its party', () => {
  const delivered = (id: string, due: string) => piece(id, { group: 'delivered', due, milestone: true, delivered: { on: '2027-03-09', daysAfter: 2, to: 'client', party: null } });

  it('is neither late nor something to come, and is counted apart from what is', () => {
    expect(pastTheirDates(at([delivered('1', '2027-03-07')])).first).toEqual([]);
    expect(nextDates(at([delivered('1', '2027-04-01'), piece('2', { due: '2027-05-01' })])).map((c) => c.id)).toEqual(['2']);
    // Something was delivered, so no first date is ahead any more.
    expect(leadOf(at([delivered('1', '2027-03-21'), piece('2')]), 0)).toEqual({ kind: 'clear' });
    expect(byMonth(at([delivered('1', '2027-03-07'), piece('2')]))).toMatchObject({ count: { done: 0, late: 0, risk: 0, open: 1, delivered: 1 }, stones: [{ on: '2027-03-07', state: 'open' }, { state: 'open' }] });
  });
});

describe('the decisions that wait', () => {
  const omar = { name: 'Omar Saleh', me: false };
  const decision = (id: string, over: Partial<RunDecision> = {}): RunDecision => ({ id, question: `Which ${id}?`, chosen: null, status: 'open', askedOfSponsor: false, askedOf: null, decideBy: '2027-03-24', lookBackOn: null, outcome: null, ...over });
  const decided = decision('workshop', { status: 'decided', decideBy: null, chosen: 'One review workshop', lookBackOn: TODAY });
  const developer = decision('developer', { askedOfSponsor: true, askedOf: omar, decideBy: '2027-03-15' });

  it('stand in the order of their days, each by what it waits for', () => {
    const { days, asks } = decisionDays([decision('hosting'), developer, decided, decision('undated', { decideBy: null })], TODAY, true);
    expect(days.map((d) => [d.on, d.name, d.is, d.of?.name ?? null])).toEqual([
      [TODAY, 'One review workshop', 'lookBack', null],
      ['2027-03-15', 'Which developer?', 'asked', 'Omar Saleh'],
      ['2027-03-24', 'Which hosting?', 'make', null],
    ]);
    expect(asks).toBe(true);
    expect(decisionDays([decision('hosting', { decideBy: '2027-03-01' })], TODAY, true).days[0]).toMatchObject({ late: true });
  });

  it('wait for the reader only where the reader decides them or was asked', () => {
    // A member reads what is open, and is asked neither to decide it nor to look back.
    expect(decisionDays([decision('hosting'), decided], TODAY, false)).toMatchObject({ days: [{ id: 'hosting', is: 'open' }], asks: false });
    expect(decisionDays([developer], TODAY, true).asks).toBe(false);
    expect(decisionDays([{ ...developer, askedOf: { ...omar, me: true } }], TODAY, false).asks).toBe(true);
  });
});

describe('every commitment by its month', () => {
  it('has a stone for each that owes a day, and says when all that is at risk only waits', () => {
    const waits = piece('1', { state: 'risk', group: 'behind' });
    expect(byMonth(at([waits, late('2', 0), done('3', '2027-01-20'), piece('4', { owesNoDay: true })]))).toMatchObject({ count: { done: 1, late: 1, risk: 1, open: 0, delivered: 0 }, held: true });
    expect(byMonth(at([waits, piece('5', { state: 'risk', group: 'risk' })])).held).toBe(false);
  });

  it('keeps a date the contract gives twice as one date, and two dates of a month apart', () => {
    const days = contractDays([{ deadlines: [{ date: '2027-06-15' }, { date: '2027-06-22' }] }, { deadlines: [] }, { deadlines: [{ date: '2027-08-31' }] }, { deadlines: [{ date: '2027-08-03' }] }]);
    expect([...days]).toEqual([
      ['2027-06', [{ on: '2027-06-15', or: '2027-06-22' }]],
      ['2027-08', [{ on: '2027-08-03', or: null }, { on: '2027-08-31', or: null }]],
    ]);
  });
});

describe('the work planned to have started', () => {
  it('tells what waits for earlier work apart from what is at risk by itself, and leaves out what starts later', () => {
    const all = [done('1', '2027-01-20'), late('2', 0), piece('3', { state: 'risk', group: 'behind' }), piece('4', { state: 'risk', group: 'risk' }), piece('5'), piece('6')];
    const commitments = all.map((c) => ({ taskId: c.id, start: c.id === '6' ? '2027-04-01' : '2027-03-01', percentComplete: c.id === '5' ? 20 : 0, kept: false, overdue: false, milestone: false, waitsToStart: false })) as unknown as Commitment[];
    const tasks = all.map((c) => ({ id: c.id })) as PlanTask[];
    expect(startedCounts(tasks, commitments, at(all))).toEqual({ done: 1, onTrack: 1, late: 1, risk: 1, held: 1 });
  });

  it('counts what nobody has yet as Tasks does, so that Run never says that none was planned while Tasks says that one should have started', () => {
    const task = (id: string, over: Partial<PlanTask>) =>
      ({ id, summary: false, milestone: false, status: 'not_started', start: '2027-03-02', finish: '2027-03-20', percentComplete: 0, progress: 'behind', ready: true, late: false, waiting: false, behind: true, delivered: null, ...over }) as PlanTask;
    const should = task('1', {});
    const today = { byId: new Map(), today: TODAY };
    expect(isDue(should, TODAY)).toBe(true);
    expect(startedCounts([should], [], today)).toEqual({ done: 0, onTrack: 0, late: 0, risk: 1, held: 0 });
    const rest = [
      task('2', { status: 'done', percentComplete: 100, progress: 'done' }),
      task('3', { late: true }),
      task('4', { waiting: true, ready: false }),
      task('5', { status: 'in_progress', percentComplete: 40, progress: 'on_track', behind: false }),
      task('6', { start: TODAY, progress: 'not_started', behind: false }),
      task('7', { start: '2027-04-01', progress: 'not_started', behind: false }),
      task('8', { summary: true, behind: false }),
    ];
    expect(startedCounts(rest, [], today)).toEqual({ done: 1, onTrack: 2, late: 1, risk: 0, held: 1 });
  });
});
