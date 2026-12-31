import { describe, expect, it } from 'vitest';
import { stillNeeds } from './stillNeeds';

/** What a project that has just begun still needs, on its Contract. */
type Of = Parameters<typeof stillNeeds>[0];
const person = (name: string, email: string | null, hasAccount = false) => ({ name, email, hasAccount }) as Of['parties'][number]['people'][number];
const invitation = (email: string, handedOn: Date | null = null) => ({ email, handedOn }) as unknown as Of['invitations'][number];
const parties = [{ people: [person('Layla Haddad', 'layla@sarab.example', true), person('Dana Aziz', 'dana@sarab.example'), person('Bilal Saad', null)] }, { people: [person('Reem Khatib', 'Reem@wadi-ghaim.example')] }];
const begun: Of = { plan: { tasks: [], agile: null }, approach: { choice: 'step_by_step', chosen: false }, parties, invitations: [invitation('dana@sarab.example'), invitation('reem@wadi-ghaim.example')] };

describe('what a project that has just begun still needs', () => {
  it('names whose invitation is still to be handed on, and leaves out whoever has it or can’t be sent one', () => {
    expect(stillNeeds(begun)).toEqual({ invite: ['Dana Aziz', 'Reem Khatib'], uninvited: [], way: true, next: 'plan' });
    expect(stillNeeds({ ...begun, invitations: [invitation('dana@sarab.example', new Date()), begun.invitations[1]!] })).toMatchObject({ invite: ['Reem Khatib'], uninvited: [] });
    // Somebody invited whom no party names yet.
    expect(stillNeeds({ ...begun, invitations: [invitation('sara@sarab.example')] })?.invite).toEqual(['sara@sarab.example']);
  });

  it('names whoever has an address and no invitation', () => {
    expect(stillNeeds({ ...begun, invitations: [begun.invitations[0]!] })).toMatchObject({ invite: ['Dana Aziz'], uninvited: ['Reem Khatib'] });
  });

  it('asks how the work will run only until that is chosen, and then for its first sprint or its plan', () => {
    const next = (choice: Of['approach']['choice']) => [stillNeeds({ ...begun, approach: { choice, chosen: true } })].map((a) => [a?.way, a?.next])[0];
    expect([next('sprints'), next('mixed'), next('flow'), next('step_by_step')]).toEqual([[false, 'sprint'], [false, 'sprint'], [false, 'plan'], [false, 'plan']]);
  });

  it('is gone from the first task or sprint on', () => {
    expect(stillNeeds({ ...begun, plan: { tasks: [{}], agile: null } })).toBeNull();
    expect(stillNeeds({ ...begun, plan: { tasks: [], agile: { sprints: [{} as never] } } })).toBeNull();
    expect(stillNeeds({ ...begun, plan: { tasks: [], agile: { sprints: [] } } })).not.toBeNull();
  });
});
