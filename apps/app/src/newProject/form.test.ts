import { describe, expect, it } from 'vitest';
import { aboutProblems, createInput, defaultApproach, emptyForm, offeredApproaches, peopleProblems, runsInSprints, update, type NewProjectForm, type OrgTemplate } from './form';

const TEMPLATES: OrgTemplate[] = [
  { id: '01a2309e-0000-7000-8000-00000000c001', name: 'Contract delivery, phases', line: null, approach: 'step_by_step' },
  { id: '01a2309e-0000-7000-8000-00000000c002', name: 'Support, item by item', line: null, approach: 'flow' },
];
const ctx = (deputy = true) => ({ deputy, templates: TEMPLATES, codes: new Set(['QPP']) });
const contract = [{ key: 'f1', file: null, name: 'wadi-ghaim-contract.docx', kind: 'contract' as const }];
const start = (deputy = true) => update(emptyForm<null>('Sarab Systems'), {}, ctx(deputy));

describe('the New project sheet (docs/delivery-and-agile.md section 4.2)', () => {
  it('chooses "Decide after the contract is read" when a contract is added with Deputy on, and the template’s approach otherwise', () => {
    expect(defaultApproach({ template: 'mixed', files: contract }, true, TEMPLATES)).toBe('later');
    expect(defaultApproach({ template: 'mixed', files: contract }, false, TEMPLATES)).toBe('mixed');
    expect(defaultApproach({ template: 'sprints', files: [] }, true, TEMPLATES)).toBe('sprints');
    expect(defaultApproach({ template: 'step_by_step', files: [] }, true, TEMPLATES)).toBe('step_by_step');
    // Blank chooses nothing: the person picks.
    expect(defaultApproach({ template: 'blank', files: [] }, true, TEMPLATES)).toBeNull();
    // A project made from one of the organisation's templates runs as the template does, and is offered no other.
    expect(defaultApproach({ template: TEMPLATES[0]!.id, files: contract }, true, TEMPLATES)).toBe('step_by_step');
    expect(offeredApproaches({ template: TEMPLATES[0]!.id, files: contract }, true, TEMPLATES)).toEqual([]);
    // One saved from continuous flow runs as continuous flow, not in sprints, so nobody is asked who takes part in them.
    expect(defaultApproach({ template: TEMPLATES[1]!.id, files: [] }, true, TEMPLATES)).toBe('flow');
    expect(runsInSprints({ approach: 'flow' })).toBe(false);
  });

  it('offers "Decide after the contract is read" only with a contract and Deputy on', () => {
    expect(offeredApproaches({ template: 'blank', files: contract }, true, TEMPLATES)).toEqual(['step_by_step', 'sprints', 'mixed', 'flow', 'later']);
    expect(offeredApproaches({ template: 'blank', files: contract }, false, TEMPLATES)).toEqual(['step_by_step', 'sprints', 'mixed', 'flow']);
    expect(offeredApproaches({ template: 'blank', files: [] }, true, TEMPLATES)).toEqual(['step_by_step', 'sprints', 'mixed', 'flow']);
  });

  it('keeps the defaults in step until the person picks: the code follows the name, the approach the template and the contract', () => {
    let form = update(start(), { template: 'flow' }, ctx());
    // The Continuous flow template runs as Continuous flow (section 4.3).
    expect(form.approach).toBe('flow');
    form = update(form, { template: 'mixed' }, ctx());
    expect(form.approach).toBe('mixed');
    form = update(form, { files: contract }, ctx());
    expect(form.approach).toBe('later');
    form = update(form, { name: 'Wadi Ghaim refill app' }, ctx());
    expect(form.code).toBe('WGR');
    form = update(form, { code: 'WGA', codeTyped: true }, ctx());
    form = update(form, { name: 'Wadi Ghaim refill app, phase 2' }, ctx());
    expect(form.code).toBe('WGA');
    form = update(form, { approach: 'sprints', approachPicked: true }, ctx());
    form = update(form, { files: [] }, ctx());
    expect(form.approach).toBe('sprints');
    // A pick that is no longer offered goes back to the default: no contract, no "decide later".
    form = update(form, { files: contract, approach: 'later', approachPicked: true }, ctx());
    form = update(form, { files: [] }, ctx());
    expect(form.approach).toBe('mixed');
    // A code already used here is not made from the name.
    expect(update(start(), { name: 'Qamar Patient Portal' }, ctx()).code).toBe('QPPA');
  });

  it('stops step 2 for a missing name, a code that is not two to five capitals, a contract date before the start, or no approach', () => {
    const form: NewProjectForm<null> = { ...start(), name: ' ', code: 'wg', startsOn: '2027-01-03', finishesOn: '2027-01-01', approach: null };
    expect(aboutProblems(form)).toEqual({ name: 'nameNeeded', code: 'codeNeeded', finishesOn: 'finishBeforeStart', approach: 'approachNeeded' });
    expect(aboutProblems({ ...form, name: 'Wadi Ghaim refill app', code: 'WGR', finishesOn: '2027-07-29', approach: 'later' })).toEqual({});
  });

  it('stops step 3 for a person with no name, an address that is not one or is used twice, and a client representative with no client', () => {
    const people = [
      { key: 'a', name: '', email: '', roleTitle: '', role: 'team' as const },
      { key: 'b', name: 'Hana Aziz', email: 'hana@', roleTitle: '', role: 'co_manager' as const },
      { key: 'c', name: 'Reem Khatib', email: 'reem@wadi-ghaim.example', roleTitle: '', role: 'client_rep' as const },
      { key: 'd', name: 'Reem again', email: 'REEM@wadi-ghaim.example', roleTitle: '', role: 'team' as const },
      { key: 'e', name: 'Layla', email: 'layla@sarab.example', roleTitle: '', role: 'team' as const },
    ];
    expect(peopleProblems({ ...start(), people }, { email: 'layla@sarab.example' })).toEqual({ a: 'personNeedsName', b: 'emailInvalid', c: 'clientNeeded', d: 'duplicateEmail', e: 'duplicateEmail' });
    expect(peopleProblems({ ...start(), client: 'Wadi Ghaim Pharmacies', people: people.slice(2, 3) }, { email: 'layla@sarab.example' })).toEqual({});
  });

  it('sends the project with its people, and none when someone else is named the project manager; the client’s part only for work in sprints', () => {
    const form: NewProjectForm<null> = {
      ...start(),
      template: 'mixed',
      name: ' Wadi Ghaim refill app ',
      code: 'WGR',
      client: 'Wadi Ghaim Pharmacies',
      startsOn: '2027-01-03',
      finishesOn: '2027-07-29',
      approach: 'later',
      clientPart: 'with_client',
      people: [{ key: 'b', name: 'Bilal Saad', email: '', roleTitle: 'Pharmacy operations lead', role: 'client_rep' }],
    };
    expect(createInput(form, 'en')).toEqual({
      name: 'Wadi Ghaim refill app',
      code: 'WGR',
      client: 'Wadi Ghaim Pharmacies',
      ourParty: 'Sarab Systems',
      startsOn: '2027-01-03',
      finishesOn: '2027-07-29',
      template: 'mixed',
      approach: 'later',
      managerId: null,
      clientPart: 'our_side',
      people: [{ name: 'Bilal Saad', email: null, roleTitle: 'Pharmacy operations lead', role: 'client_rep' }],
      language: 'en',
    });
    expect(createInput({ ...form, approach: 'mixed' }, 'ar').clientPart).toBe('with_client');
    expect(createInput({ ...form, managerId: '01a2309e-3f58-7912-b3c2-0ce960fb1f33' }, 'en').people).toEqual([]);
  });
});
