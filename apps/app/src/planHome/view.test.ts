import { describe, expect, it } from 'vitest';
import type { Finish } from '@almodeer/domain';
import { firstAct, standsOf } from './view';

const demo: Finish = {
  today: '2027-03-10',
  key: { taskId: 'g', name: 'Go-live' },
  contract: { date: '2027-08-31', source: 'Clause 4.4' },
  finished: null,
  restToPlan: { on: '2027-09-26', days: 26 },
  atPace: { on: '2027-12-08', days: 99 },
  oneDate: false,
  noDate: null,
};
const of = (over: Partial<Finish>) => standsOf({ ...demo, ...over });

describe('what the page says of go-live', () => {
  it('leads with the pace so far, and with the plan while there is no pace', () => {
    expect(of({})).toEqual({ head: { is: 'pace', on: '2027-12-08' }, days: { n: 99, basis: 'pace' }, met: null, why: null });
    expect(of({ atPace: null, noDate: 'too_early' })).toEqual({ head: { is: 'plan', on: '2027-09-26' }, days: { n: 26, basis: 'plan' }, met: null, why: 'too_early' });
  });

  it('says the contract’s date alone where nothing can be forecast', () => {
    expect(of({ atPace: null, restToPlan: null, noDate: 'held_before_today' })).toEqual({ head: { is: 'asked', on: '2027-08-31' }, days: null, met: null, why: 'held_before_today' });
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    expect(of({ atPace: null, restToPlan: null, contract: { date: off.by, source: null, off } }).head).toEqual({ is: 'asked', on: off.by, off });
    expect(of({ atPace: null, restToPlan: null, contract: null, noDate: 'no_schedule' }).head).toEqual({ is: 'none' });
  });

  it('says that no work leads to go-live, with the day the work ends and no day for go-live', () => {
    const none = { atPace: null, restToPlan: null, noDate: 'unlinked' } as const;
    expect(of({ ...none, unlinked: { workEnds: '2027-11-30', work: true } })).toEqual({ head: { is: 'unlinked', workEnds: '2027-11-30' }, days: null, met: null, why: null });
    expect(of({ ...none, unlinked: { workEnds: null, work: false } }).head).toEqual({ is: 'unlinked', workEnds: null });
  });

  it('gives no lateness where the contract sets no date', () => {
    expect(of({ contract: null, atPace: { on: '2027-12-08', days: null } }).days).toBeNull();
  });

  it('says when the work ends where no milestone is go-live', () => {
    expect(of({ key: null }).head).toEqual({ is: 'end', on: '2027-09-26' });
    expect(of({ key: null, restToPlan: null, atPace: null }).head).toEqual({ is: 'none' });
  });

  it('says the day the project was started with until a milestone carries one', () => {
    const none = { key: null, contract: null, restToPlan: null, atPace: null, noDate: 'no_schedule' } as const;
    expect(standsOf({ ...demo, ...none }, '2027-08-30').head).toEqual({ is: 'written', on: '2027-08-30' });
    expect(standsOf({ ...demo, ...none, key: demo.key }, '2027-08-30').head).toEqual({ is: 'written', on: '2027-08-30' });
    expect(standsOf({ ...demo, key: null }, '2027-08-30').head).toEqual({ is: 'end', on: '2027-09-26' });
    expect(standsOf(demo, '2027-08-30').head).toEqual({ is: 'pace', on: '2027-12-08' });
  });

  it('forecasts nothing once it is live, or delivered', () => {
    expect(of({ finished: { on: '2027-09-28', days: 28 }, restToPlan: null, atPace: null })).toEqual({ head: { is: 'done', on: '2027-09-28' }, days: null, met: 28, why: null });
    expect(of({ finished: { on: null, days: null } }).head).toEqual({ is: 'doneNoDay' });
    expect(of({ delivered: { on: '2027-08-30', daysAfter: null, to: 'client' } as unknown as NonNullable<Finish['delivered']> }).head).toEqual({ is: 'delivered' });
  });

  it('has the page’s name alone for whoever reads no forecast', () => {
    expect(standsOf(null).head).toEqual({ is: 'plain' });
  });
});

describe('the first thing to do', () => {
  const act = (over: Partial<Parameters<typeof firstAct>[0]> = {}) => firstAct({ manages: true, over: false, tasks: 28, unlinked: null, contract: true, toCheck: 33, ...over });
  it('is trying a change once there is a plan, and before that what the plan waits for', () => {
    expect([act(), act({ tasks: 0 }), act({ tasks: 0, toCheck: 0 }), act({ tasks: 0, contract: false })]).toEqual(['try', 'facts', 'schedule', 'contract']);
  });
  it('is what comes before go-live while no work leads to it, and the work itself where there are milestones alone', () => {
    expect([act({ unlinked: { work: true } }), act({ unlinked: { work: false }, tasks: 3 }), act({ unlinked: { work: true }, manages: false })]).toEqual(['order', 'task', null]);
  });
  it('never asks for a contract that may be there: the documents couldn’t be read', () => {
    expect([act({ tasks: 0, contract: null }), act({ tasks: 0, contract: null, toCheck: 0 })]).toEqual(['facts', 'schedule']);
  });
  it('is nothing for a reader, and nothing once the project is over', () => {
    expect([act({ manages: false }), act({ over: true })]).toEqual([null, null]);
  });
});
