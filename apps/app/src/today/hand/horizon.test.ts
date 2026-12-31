import { describe, expect, it } from 'vitest';
import type { GoLive } from '../standing';
import { along, horizonOf, labelsUnder, type CalmDate } from './horizon';

const TODAY = '2027-04-18';
const date = (id: string, on: string, over: Partial<CalmDate> = {}): CalmDate => ({ id, on, or: null, name: id, done: on < TODAY, ...over });
const lands = (on: string, contract: string | null): GoLive => ({ is: 'lands', on, days: null, basis: 'plan', contract, plan: on, pace: null });

describe('the project’s own line on a day when nothing needs the reader', () => {
  it('runs from its first date to go-live, with every date on it', () => {
    const line = horizonOf([date('design', '2027-03-07'), date('ready', '2027-05-13'), date('live', '2027-08-31')], lands('2027-08-25', '2027-08-31'), TODAY)!;
    expect(line).toMatchObject({ first: '2027-03-07', last: '2027-08-31', contract: '2027-08-31', ends: '2027-08-25' });
    expect(line.marks.map((m) => m.id)).toEqual(['design', 'ready', 'live']);
    expect(along(line, line.first)).toBe(0);
    expect(along(line, line.last)).toBe(1);
  });

  it('goes on to where go-live lands when that is after the contract’s day', () => {
    expect(horizonOf([date('design', '2027-03-07')], lands('2027-10-10', '2027-08-31'), TODAY)).toMatchObject({ contract: '2027-08-31', ends: '2027-10-10', last: '2027-10-10' });
  });

  it('starts on the project’s own first day for whoever has few of its dates', () => {
    expect(horizonOf([date('ready', '2027-05-13')], null, TODAY, '2027-01-10')).toMatchObject({ first: '2027-01-10', last: '2027-05-13' });
    expect(horizonOf([date('design', '2027-01-04')], lands('2027-08-25', null), TODAY, '2027-01-10')).toMatchObject({ first: '2027-01-04' });
  });

  it('has both days of a date that the contract gives twice', () => {
    expect(horizonOf([date('data', '2027-06-15', { or: '2027-06-22' })], null, TODAY)).toMatchObject({ first: TODAY, last: '2027-06-22', marks: [{ id: 'data' }, { id: 'data-or', on: '2027-06-22' }] });
  });

  it('has go-live where the contract has it, on a day off too', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    expect(horizonOf([], { is: 'asked', contract: off.by, off }, TODAY)).toMatchObject({ contract: '2027-05-15', ends: '2027-05-15', last: '2027-05-15' });
    expect(horizonOf([], { is: 'lands', on: '2027-06-01', days: 19, basis: 'pace', contract: off.by, off, plan: null, pace: '2027-06-01' }, TODAY)).toMatchObject({ contract: '2027-05-15', ends: '2027-06-01' });
  });

  it('isn’t drawn where there is nothing on it, or all of it is behind', () => {
    expect(horizonOf([], null, TODAY)).toBeNull();
    expect(horizonOf([date('live', '2027-04-01')], { is: 'live', on: '2027-04-01', days: 0 }, TODAY)).toBeNull();
    expect(horizonOf([], { is: 'asked', contract: '2027-08-31' }, TODAY)).toMatchObject({ first: TODAY, last: '2027-08-31' });
  });
});

describe('the days said under it', () => {
  const room = { width: 400, edge: 20, widthOf: () => 60 };

  it('leaves out one that would run into another, and keeps to the edges', () => {
    const said = labelsUnder([{ id: 'next', words: '', x: 200 }, { id: 'live', words: '', x: 390 }, { id: 'near', words: '', x: 240 }, { id: 'first', words: '', x: 22 }], { ...room, rtl: false });
    expect(said.map(({ id, align }) => `${id} ${align}`)).toEqual(['next center', 'live end', 'first start']);
    expect(said.every((one) => one.id === 'next' || (one.edge >= 20 && one.edge + one.width <= 380))).toBe(true);
  });

  it('keeps to the other side of its box where the language runs the other way', () => {
    expect(labelsUnder([{ id: 'live', words: '', x: 10 }, { id: 'first', words: '', x: 390 }], { ...room, rtl: true }).map((one) => one.align)).toEqual(['end', 'start']);
  });
});
