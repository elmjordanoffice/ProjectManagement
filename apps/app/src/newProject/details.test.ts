import { describe, expect, it } from 'vitest';
import { createInput, emptyForm, fillFromContract, typed, update, type ContractDetails } from './form';

/**
 * A new project's details filled from the contract's reading (docs/delivery-and-agile.md section 4.2): the
 * reading fills what the person has not typed, with the clause it stands in, and never changes what they
 * typed; a detail the reading does not hold stays empty.
 */
const CODES = new Set(['QPP']);
const contract = [{ key: 'f1', file: null, name: 'wadi-ghaim-contract.docx', kind: 'contract' as const }];
const READ: ContractDetails = {
  name: { value: 'Wadi Ghaim refill app', clause: '1.1', quote: 'for the Wadi Ghaim refill app', text: 'for the Wadi Ghaim refill app', document: 'wadi-ghaim-contract' },
  client: { value: 'Wadi Ghaim Pharmacies', clause: '1.1', quote: 'Wadi Ghaim Pharmacies ("the Customer")', text: 'Wadi Ghaim Pharmacies ("the Customer")', document: 'wadi-ghaim-contract' },
  startsOn: { value: '2027-01-03', clause: '2.1', quote: 'The Agreement starts on 3 January 2027', text: 'The Agreement starts on 3 January 2027', document: 'wadi-ghaim-contract' },
  finishesOn: { value: '2027-07-29', clause: '3.4', quote: 'complete the rollout to every branch by 29 July 2027', text: 'complete the rollout to every branch by 29 July 2027', document: 'wadi-ghaim-contract' },
};
const start = () => update(emptyForm<null>('Sarab Systems'), { files: contract }, CODES);

describe('the details the reading fills (section 4.2)', () => {
  it('fills every empty field, marked with its clause, and the short code follows the name', () => {
    const form = fillFromContract(start(), READ, CODES);
    expect([form.name, form.client, form.startsOn, form.finishesOn, form.code]).toEqual(['Wadi Ghaim refill app', 'Wadi Ghaim Pharmacies', '2027-01-03', '2027-07-29', 'WGR']);
    expect(Object.keys(form.fromContract).sort()).toEqual(['client', 'finishesOn', 'name', 'startsOn']);
    expect(form.fromContract.startsOn?.clause).toBe('2.1');
    expect(createInput(form, [], 'en')).toMatchObject({ name: 'Wadi Ghaim refill app', client: 'Wadi Ghaim Pharmacies', startsOn: '2027-01-03', finishesOn: '2027-07-29', code: 'WGR' });
  });

  it('never changes what the person typed, and fills the rest', () => {
    const typed = update(start(), { name: 'Refill app, phase one', startsOn: '2027-01-10' }, CODES);
    const form = fillFromContract(typed, READ, CODES);
    expect([form.name, form.startsOn]).toEqual(['Refill app, phase one', '2027-01-10']);
    expect([form.client, form.finishesOn]).toEqual(['Wadi Ghaim Pharmacies', '2027-07-29']);
    expect(Object.keys(form.fromContract).sort()).toEqual(['client', 'finishesOn']);
  });

  it('leaves a day alone that the person is in the middle of typing', () => {
    const half = update(start(), typed(start(), 'startsOn', '4 Ap'), CODES);
    const form = fillFromContract(half, READ, CODES);
    expect([form.startsOn, form.typedDays.startsOn, form.finishesOn]).toEqual([null, '4 Ap', '2027-07-29']);
  });

  it('leaves empty what the reading does not hold: nothing is invented', () => {
    const form = fillFromContract(start(), { ...READ, name: null, finishesOn: null }, CODES);
    expect([form.name, form.finishesOn]).toEqual(['', null]);
    expect(form.fromContract.name).toBeUndefined();
    expect(fillFromContract(start(), { name: null, client: null, startsOn: null, finishesOn: null }, CODES)).toEqual(start());
  });

  it('makes a filled detail the person’s own once they change it', () => {
    const form = fillFromContract(start(), READ, CODES);
    const changed = update(form, typed(form, 'client', 'Wadi Ghaim Pharmacies Co.'), CODES);
    expect(changed.client).toBe('Wadi Ghaim Pharmacies Co.');
    expect(changed.fromContract.client).toBeUndefined();
    expect(changed.fromContract.name).toBeDefined();
  });
});
