import { describe, expect, it } from 'vitest';
import { formatDate } from '@almodeer/i18n';
import { aboutProblems, createInput, emptyForm, isBegun, peopleProblems, runsInSprints, sideOfRole, typed, update, wayOf, type NewProjectForm, type OrgTemplate } from './form';

const TEMPLATES: OrgTemplate[] = [
  { id: '01a2309e-0000-7000-8000-00000000c001', name: 'Contract delivery, phases', line: null, approach: 'step_by_step' },
  { id: '01a2309e-0000-7000-8000-00000000c002', name: 'Support, item by item', line: null, approach: 'flow' },
];
const CODES = new Set(['QPP']);
const start = () => emptyForm('Sarab Systems');

describe('a new project as it is filled in (docs/delivery-and-agile.md section 4.2)', () => {
  it('runs as its template does, or as the person chose, and waits while neither says it', () => {
    expect(wayOf(start(), TEMPLATES)).toBeNull();
    expect(wayOf({ template: null, way: 'mixed' }, TEMPLATES)).toBe('mixed');
    expect(wayOf({ template: TEMPLATES[0]!.id, way: 'mixed' }, TEMPLATES)).toBe('step_by_step');
    // One saved from continuous flow runs as continuous flow, not in sprints, so nobody is asked who takes part in them.
    expect(runsInSprints(wayOf({ template: TEMPLATES[1]!.id, way: null }, TEMPLATES))).toBe(false);
  });

  it('makes the short code from the name until one is typed', () => {
    let form = update(start(), { name: 'Wadi Ghaim refill app' }, CODES);
    expect(form.code).toBe('WGR');
    form = update(form, { code: 'WGA', codeTyped: true }, CODES);
    form = update(form, { name: 'Wadi Ghaim refill app, phase 2' }, CODES);
    expect(form.code).toBe('WGA');
    // A code already used here is not made from the name.
    expect(update(start(), { name: 'Qamar Patient Portal' }, CODES).code).toBe('QPPA');
  });

  it('says what each detail lacks, and lets the way of working wait', () => {
    const form = { ...start(), name: ' ', startsOn: '2027-01-03', finishesOn: '2027-01-01' };
    expect(aboutProblems(form, CODES)).toEqual({ name: 'nameNeeded', code: 'codeNeeded', finishesOn: 'finishBeforeStart' });
    expect(aboutProblems({ ...form, code: 'W' }, CODES).code).toBe('codeShort');
    expect(aboutProblems({ ...form, code: 'QPP' }, CODES).code).toBe('codeTaken');
    expect(aboutProblems({ ...form, name: 'Wadi Ghaim refill app', code: 'WGR', finishesOn: '2027-07-29' }, CODES)).toEqual({});
  });

  it('reads a day as it is typed, keeps what was typed, and never drops one that it can’t read', () => {
    const change = (form: NewProjectForm, text: string) => update(form, typed(form, 'startsOn', text), CODES);
    const half = change({ ...start(), name: 'Refill app', code: 'RA', codeTyped: true }, '4 Apr');
    expect([half.startsOn, half.typedDays.startsOn, aboutProblems(half, CODES).startsOn]).toEqual([null, '4 Apr', 'dayUnread']);
    const whole = change(half, '4 April 2027');
    expect([whole.startsOn, aboutProblems(whole, CODES).startsOn]).toEqual(['2027-04-04', undefined]);
    // A day the page wrote itself is read again as the same day, in both languages.
    for (const locale of ['en', 'ar'] as const) expect(change(start(), formatDate(locale, '2027-04-04', 'long')).startsOn).toBe('2027-04-04');
    expect(aboutProblems(change(whole, ' '), CODES).startsOn).toBeUndefined();
  });

  it('knows when nothing has been filled in yet', () => {
    expect(isBegun(start(), 'Sarab Systems')).toBe(false);
    expect(isBegun({ ...start(), client: 'Wadi Ghaim Pharmacies' }, 'Sarab Systems')).toBe(true);
  });

  it('stops at a person with no name, an address that is not one or is used twice, and a client’s representative with no client', () => {
    const people = [
      { key: 'a', name: '', email: '', roleTitle: '', role: 'team' as const },
      { key: 'b', name: 'Hana Aziz', email: 'hana@', roleTitle: '', role: 'co_manager' as const },
      { key: 'c', name: 'Reem Khatib', email: 'reem@wadi-ghaim.example', roleTitle: '', role: 'client_rep' as const },
      { key: 'd', name: 'Reem again', email: 'REEM@wadi-ghaim.example', roleTitle: '', role: 'team' as const },
      { key: 'e', name: 'Layla', email: 'layla@sarab.example', roleTitle: '', role: 'team' as const },
    ];
    expect(peopleProblems({ ...start(), people }, { email: 'layla@sarab.example' })).toEqual({ a: 'personNeedsName', b: 'emailInvalid', c: 'clientNeeded', d: 'duplicateEmail', e: 'duplicateEmail' });
    expect(peopleProblems({ ...start(), client: 'Wadi Ghaim Pharmacies', people: people.slice(2, 3) }, { email: 'layla@sarab.example' })).toEqual({});
    expect(people.map((p) => sideOfRole(p.role))).toEqual(['ours', 'ours', 'theirs', 'ours', 'ours']);
  });

  it('sends the project with its people, and none when someone else is named the project manager; the client’s part only for work in sprints', () => {
    const form: NewProjectForm = {
      ...start(),
      name: ' Wadi Ghaim refill app ',
      code: 'WGR',
      client: 'Wadi Ghaim Pharmacies',
      startsOn: '2027-01-03',
      finishesOn: '2027-07-29',
      clientPart: 'with_client',
      people: [{ key: 'b', name: 'Bilal Saad', email: '', roleTitle: 'Pharmacy operations lead', role: 'client_rep' }],
    };
    expect(createInput(form, TEMPLATES, 'en', ['contract', 'annex'])).toEqual({
      name: 'Wadi Ghaim refill app',
      code: 'WGR',
      client: 'Wadi Ghaim Pharmacies',
      ourParty: 'Sarab Systems',
      startsOn: '2027-01-03',
      finishesOn: '2027-07-29',
      template: 'blank',
      approach: 'later',
      managerId: null,
      clientPart: 'our_side',
      people: [{ name: 'Bilal Saad', email: null, roleTitle: 'Pharmacy operations lead', role: 'client_rep' }],
      language: 'en',
      files: ['contract', 'annex'],
      invite: true,
    });
    // A way that is chosen brings its built-in template with it, and an organisation's own template brings its way.
    expect(createInput({ ...form, way: 'mixed' }, TEMPLATES, 'ar', [])).toMatchObject({ template: 'mixed', approach: 'mixed', clientPart: 'with_client' });
    expect(createInput({ ...form, way: 'mixed', template: TEMPLATES[1]!.id }, TEMPLATES, 'ar', [])).toMatchObject({ template: TEMPLATES[1]!.id, approach: 'flow', clientPart: 'our_side' });
    expect(createInput({ ...form, managerId: '01a2309e-3f58-7912-b3c2-0ce960fb1f33' }, TEMPLATES, 'en', []).people).toEqual([]);
  });
});
