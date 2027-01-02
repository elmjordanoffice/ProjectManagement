/**
 * What a signed change leaves to do in the project (docs/living-plans.md section 8.3; migration 0222), on the demo project:
 * signing changes nothing by itself, so its page and the matters of the day keep what is left of it, the contract's date, the fee and the
 * work, until each is done from there or set aside, by the project manager alone.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { message } from './helpers';
import { P, readAndConfirm, startLiving, stopLiving, TODAY, type Living } from './living-setup';

let l: Living;
let change: string;
beforeAll(async () => {
  l = await startLiving();
  await readAndConfirm(l);
}, 180_000);
afterAll(() => stopLiving(l));

const EFFECTS = { scope: 'One new page for renewals.', dates: 'Go-live moves by two weeks, to 14 September 2027.', fee: 'SAR 90,000.00 more.' };
const pageOf = (id = change) => l.api('layla').changes.get.query({ projectId: P, id });
const leftOf = async (id = change) => (await pageOf(id)).request.parts;
const toCarry = async (who: 'layla' | 'hana' = 'layla') => (await l.api(who).matters.list.query({ projectId: P })).matters.flatMap((m) => (m.kind === 'carry' ? [m.change] : []));

/** A request that the client has signed the change request for. */
async function signed(request: string, effects: typeof EFFECTS) {
  const { id } = await l.api('hana').changes.record.mutate({ projectId: P, request, receivedOn: TODAY, fromPersonId: DEMO.people.salma, origin: 'client', language: 'en' });
  const asked = (await pageOf(id)).decisions.at(-1)!;
  await l.api('layla').decisions.decide.mutate({ id: asked.id, version: asked.version, optionId: 'change', reason: 'It is more than the contract covers.', agreedWith: [], lookBackOn: null, language: 'en' });
  const draft = (await pageOf(id)).document!;
  const edited = await l.api('hana').changes.editDocument.mutate({ id: draft.id, version: draft.version, change: request, effects });
  const approved = await l.api('layla').changes.approve.mutate({ id: draft.id, version: edited.version });
  const sent = await l.api('layla').changes.markSent.mutate({ id: draft.id, version: approved.version, sentOn: TODAY, share: [] });
  expect((await pageOf(id)).request.parts).toBeNull();
  await l.api('layla').changes.outcome.mutate({ id: draft.id, version: sent.version, outcome: 'signed', on: TODAY });
  return id;
}

describe('a signed change', () => {
  it('leaves what it changes to be carried out, and the day says so to the project manager', async () => {
    change = await signed('Patients renew their prescriptions in the app.', EFFECTS);
    expect(await leftOf()).toEqual([
      { part: 'dates', words: EFFECTS.dates, carried: null },
      { part: 'fee', words: EFFECTS.fee, carried: null },
      { part: 'work', words: EFFECTS.scope, carried: null },
    ]);
    expect(await toCarry()).toEqual([{ changeId: change, title: 'Patients renew their prescriptions in the app.', signedOn: TODAY, parts: ['dates', 'fee', 'work'] }]);
    // The contract's dates and its fee are not a co-manager's to change.
    expect(await toCarry('hana')).toEqual([]);
  });

  it('has its date done as soon as the agreed date is recorded from it, in one step', async () => {
    const project = await l.api('layla').projects.get.query({ projectId: P });
    await l.api('layla').projects.agreeFinish.mutate({ projectId: P, version: project.version, finishesOn: '2027-09-14', agreedBy: { personId: DEMO.people.salma }, said: 'Change request 1.', changeId: change, language: 'en' });
    expect((await l.api('layla').projects.get.query({ projectId: P })).finishesOn).toBe('2027-09-14');
    expect((await leftOf())![0]).toEqual({ part: 'dates', words: EFFECTS.dates, carried: { as: 'done', on: TODAY } });
    expect((await toCarry())[0]!.parts).toEqual(['fee', 'work']);
  });

  it('has its fee done as soon as the new fee is confirmed from it', async () => {
    const { clientParties } = await l.api('layla').contract.propose.query({ projectId: P });
    const { setup } = await l.api('layla').contract.setup.query({ projectId: P });
    await l.api('layla').contract.confirm.mutate({
      projectId: P, ...(setup ? { version: setup.version } : {}), clientPartyId: clientParties[0]!.id,
      fee: { amount: '1890000.00', currency: 'SAR' }, vat: { basis: 'excluded' }, payFactId: null, changeId: change,
    });
    expect((await toCarry())[0]!.parts).toEqual(['work']);
  });

  it('has its work done as soon as a task is added from it', async () => {
    await l.api('layla').plan.addTask.mutate({ projectId: P, name: 'Prescription renewals page', changeId: change });
    expect(await toCarry()).toEqual([]);
    await expect(l.api('hana').plan.addTask.mutate({ projectId: P, name: 'Another page', changeId: change })).rejects.toThrow();
  });

  it('is asked about no more once the rest is set aside, and again when that is taken back', async () => {
    const carry = (as: 'done' | 'aside' | null) => l.api('layla').changes.carry.mutate({ projectId: P, id: change, part: 'work', as });
    await carry(null);
    expect((await toCarry())[0]!.parts).toEqual(['work']);
    await carry('aside');
    expect((await leftOf())!.map((one) => one.carried?.as)).toEqual(['done', 'done', 'aside']);
    expect(await toCarry()).toEqual([]);
    await carry(null);
    expect((await toCarry())[0]!.parts).toEqual(['work']);
    await carry('done');
    expect(await toCarry()).toEqual([]);
  });

  it('is carried out by the project manager alone, and only once it is signed', async () => {
    await expect(l.api('hana').changes.carry.mutate({ projectId: P, id: change, part: 'work', as: 'aside' })).rejects.toThrow();
    await expect(l.api('salma').changes.carry.mutate({ projectId: P, id: change, part: 'work', as: 'aside' })).rejects.toThrow();
    const { id } = await l.api('hana').changes.record.mutate({ projectId: P, request: 'A darker logo.', receivedOn: TODAY, fromPersonId: DEMO.people.salma, origin: 'client', language: 'en' });
    await expect(l.api('layla').changes.carry.mutate({ projectId: P, id, part: 'work', as: 'done' })).rejects.toSatisfy((e) => message(e) === 'notSigned');
  });

  it('that changes nothing but the words of the contract leaves nothing to do', async () => {
    const id = await signed('Call the app a portal.', { scope: 'No change.', dates: 'None.', fee: 'None.' });
    expect(await leftOf(id)).toEqual([]);
    expect(await toCarry()).toEqual([]);
  });
});
