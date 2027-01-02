import { describe, expect, it } from 'vitest';
import type { DismissedGap, Letter, OpenGap } from '../registers/data';
import { ahead, task } from '../tasks/fixture';
import { changesOf, daysIn, dutiesHeadline, dutiesOf, expiredOf, inOrder, invitationOf, leftOut, namesakeOf, overOf, sidesFor, speaksFor, strangers, teamHeadline, tooMuch, withLetter, withPart, type Duty, type Expired, type Invitation, type Member, type Party } from './view';

const person = (id: string, projectRole: Member['projectRole'] = null, email: string | null = `${id}@sarab.example`) => ({ id, name: id, roleTitle: null, email, hasAccount: !!projectRole, onProject: true, projectRole }) as Member;
/** Somebody who was removed, whose work still carries their name. */
const gone = (id: string) => ({ ...person(id), onProject: false }) as Member;
const party = (kind: Party['kind'], people: Member[], id: string = kind) => ({ id, name: id, kind, people }) as Party;
const invited = (email: string) => ({ id: email, email }) as Invitation;

describe('who stands where', () => {
  it('names whoever runs the project first, then whoever has a part in it, and leaves the rest in the order the server gives', () => {
    expect(inOrder([person('dana'), person('hana', 'co_manager'), person('lina'), person('layla', 'manager'), person('omar', 'sponsor'), person('yousef', 'team')]).map((p) => p.id)).toEqual(['layla', 'hana', 'omar', 'yousef', 'dana', 'lina']);
  });

  it('names whoever was removed last, counts them no more, and has nobody of them speak for a party', () => {
    expect(inOrder([gone('hana'), person('dana'), person('omar', 'sponsor')]).map((p) => p.id)).toEqual(['omar', 'dana', 'hana']);
    expect(speaksFor(party('client', [gone('salma'), person('khalid')]))?.id).toBe('khalid');
    expect(speaksFor(party('client', [gone('salma')]))).toBeNull();
    const at = { locale: 'en', today: '2027-03-10' } as const;
    const said = (parties: Party[]) => teamHeadline(at, parties).lines.join(' ').replaceAll('\u00a0', ' ');
    expect(said([party('internal', [person('a'), person('b'), gone('c')]), party('client', [gone('d')])])).toBe('2 people in one party');
    expect(said([party('internal', [person('a'), gone('c')])])).toBe('Only you so far');
  });

  it('takes whoever signs in for a party as the one who speaks for it, else the first it names', () => {
    expect(speaksFor(party('client', [person('khalid'), person('salma', 'client_rep')]))?.id).toBe('salma');
    expect(speaksFor(party('client', [person('khalid')]))?.id).toBe('khalid');
    expect(speaksFor(party('client', []))).toBeNull();
  });

  it('finds a person’s invitation by their address, and keeps those of people the project doesn’t name', () => {
    const open = [invited('dana@sarab.example'), invited('new@qamar.example')];
    expect(invitationOf(person('dana', null, ' Dana@Sarab.example'), open)?.email).toBe('dana@sarab.example');
    expect(invitationOf(person('sami', null, null), open)).toBeNull();
    // Where the invitations aren't there, nobody is said to have none.
    expect(invitationOf(person('dana'), null)).toBeUndefined();
    expect(strangers(open, [party('internal', [person('dana')])]).map((i) => i.email)).toEqual(['new@qamar.example']);
  });

  it('finds who has a name already, however it is typed, of those still on the project', () => {
    const all = [party('internal', [person('Layla Haddad')], 'Sarab'), party('client', [person('Salma Rahman'), person('أحمد الكريم'), gone('Omar Nasser')], 'Qamar')];
    expect(namesakeOf(' salma  RAHMAN ', all)).toEqual({ name: 'Salma Rahman', from: 'Qamar' });
    expect(namesakeOf('احمَد الكريم', all)).toEqual({ name: 'أحمد الكريم', from: 'Qamar' });
    expect(namesakeOf('Omar Nasser', all)).toBeNull();
    expect(namesakeOf('Salma', all)).toBeNull();
    expect(namesakeOf(' ', all)).toBeNull();
  });

  it('finds an invitation that ran out unused, of whoever has no other and can’t sign in', () => {
    const late = [{ email: 'dana@sarab.example' }] as Expired[];
    expect(expiredOf(person('dana'), late, [])?.email).toBe('dana@sarab.example');
    expect(expiredOf(person('dana'), late, [invited('dana@sarab.example')])).toBeNull();
    expect(expiredOf({ ...person('dana'), hasAccount: true }, late, [])).toBeNull();
    // Where the open ones aren't there, whether there is a newer one isn't known.
    expect(expiredOf(person('dana'), late, null)).toBeNull();
  });

  it('asks which side somebody comes from only where the role has more than one', () => {
    const all = [party('internal', []), party('client', []), party('vendor', []), party('partner', [])];
    expect(sidesFor('team', all)).toEqual([]);
    expect(sidesFor('client_rep', all).map((p) => p.kind)).toEqual(['client']);
    expect(sidesFor('vendor_rep', all).map((p) => p.kind)).toEqual(['vendor', 'partner']);
    expect(sidesFor('observer', all)).toHaveLength(4);
  });

  it('leads with who can’t sign in yet, then with who has too much planned, and with who is on it where nothing waits', () => {
    const at = { locale: 'en', today: '2027-03-10' } as const;
    const said = (waits?: { shut: number; over: number }) => teamHeadline(at, [party('internal', [person('a'), person('b')])], waits).lines.join(' ').replaceAll('\u00a0', ' ');
    expect(said({ shut: 5, over: 1 })).toBe('5 people can’t sign in yet');
    expect(said({ shut: 0, over: 1 })).toBe('One person has too much planned');
    expect(said()).toBe('2 people in one party');
  });

  it('names whose weeks hold more than their days, in the page’s own order', () => {
    const week = (assignedDays: number) => ({ assignedDays, capacityDays: 5, taskIds: [] });
    const load = { weeks: [{ start: '2027-03-07' }, { start: '2027-03-14' }], people: [{ personId: 'dana', cells: [week(8), week(3)] }, { personId: 'yousef', cells: [week(6), week(9)] }, { personId: 'lina', cells: [week(5), week(0)] }] } as unknown as Parameters<typeof tooMuch>[1];
    const all = [party('internal', [person('dana'), person('yousef', 'team'), person('lina')]), party('client', [person('salma')])];
    expect(tooMuch(all, load).map(({ person: p, over }) => [p.id, over.most, over.on])).toEqual([['yousef', 9, '2027-03-14'], ['dana', 8, '2027-03-07']]);
    expect(tooMuch(all, null)).toEqual([]);
  });

  it('says how many people and parties, or that nobody else is here', () => {
    const at = { locale: 'en', today: '2027-03-10' } as const;
    expect(teamHeadline(at, [party('internal', [person('a'), person('b')]), party('client', [])]).lines.join(' ').replaceAll('\u00a0', ' ')).toBe('2 people in one party');
    expect(teamHeadline(at, [party('internal', [person('a')])]).lines).toEqual(['Only you so far']);
  });
});

describe('a person’s weeks', () => {
  const starts = ['2027-03-07', '2027-03-14', '2027-03-21', '2027-03-28'];
  const weeks = (days: number[], line = 5) => days.map((d) => ({ days: d, line }));

  it('says in how many weeks there is more than days for, and the first of those with the most', () => {
    expect(overOf(weeks([5, 9, 10, 10]), starts)).toEqual({ weeks: 3, days: 5, most: 10, on: '2027-03-21' });
    expect(overOf(weeks([5, 0, 2, 5]), starts)).toBeNull();
  });

  it('gives no number of days where the weeks have different ones', () => {
    expect(overOf([{ days: 6, line: 5 }, { days: 4, line: 3 }], starts)?.days).toBeNull();
    expect(daysIn([{ workdays: 5 }, { workdays: 5 }])).toBe(5);
    expect(daysIn([{ workdays: 5 }, { workdays: 4 }])).toBeNull();
  });

  it('names late work that no week counts, the latest first', () => {
    const owed = (id: string, due: string | null, finish: string, of = 'dana') => task(id, { status: 'in_progress', due, ...ahead(finish, finish), assignees: [{ personId: of, allocation: 100 }] });
    const tasks = [owed('copy', '2027-03-03', '2027-03-03'), owed('prototype', '2027-02-10', '2027-02-10'), owed('undated', null, '2027-03-01'), owed('ahead', '2027-04-01', '2027-04-01'), owed('another', '2027-02-01', '2027-02-01', 'sami')];
    expect(leftOut(tasks, 'dana', '2027-03-10')).toEqual([
      { id: 'prototype', name: 'prototype', late: 28 },
      { id: 'copy', name: 'copy', late: 7 },
      { id: 'undated', name: 'undated', late: null },
    ]);
  });
});

describe('who answers for what', () => {
  type Deliverables = NonNullable<Parameters<typeof dutiesOf>[0]['deliverables']>;
  const d = (key: string) => ({ factId: `f-${key}`, key, label: key, taskId: null }) as Deliverables[number];
  const letter = (subjectKey: string, l: Letter['letter'], id: string, more: Partial<Letter> = {}) => ({ id: `${subjectKey}${id}`, subjectKind: 'deliverable', subjectKey, subject: subjectKey.replace(/^\w+:/, ''), taskId: null, person: { id, name: id, onProject: true }, letter: l, ...more }) as Letter;
  const here = new Set(['layla', 'dana', 'sami']);
  const gap = (key: string) => ({ check: 'no_accountable', key: `row:${key}`, target: { kind: 'row', subjectKey: key, subjectKind: 'deliverable' } }) as unknown as OpenGap & DismissedGap;
  const read = (letters: Letter[], more = {}) => dutiesOf({ deliverables: [d('zulu'), d('alpha')], letters, onProject: here, gaps: null, ...more });

  it('keeps the contract’s order, then the tasks and the activities that have a letter', () => {
    const duties = read([letter('activity:Weekly report', 'R', 'dana', { subjectKind: 'activity' }), letter('task:t1', 'A', 'sami', { subjectKind: 'task', taskId: 't1', subject: 'Move the data' }), letter('deliverable:zulu', 'A', 'layla')]);
    expect(duties.map((x) => [x.name, x.stands])).toEqual([['zulu', 'one'], ['alpha', 'none'], ['Move the data', 'one'], ['Weekly report', 'none']]);
    expect(duties.map((x) => x.subject)).toEqual([{ kind: 'deliverable', factId: 'f-zulu' }, { kind: 'deliverable', factId: 'f-alpha' }, { kind: 'task', taskId: 't1' }, { kind: 'activity', activity: 'Weekly report' }]);
  });

  it('counts only people still on the project, and says when more than one answers', () => {
    const [zulu, alpha] = read([letter('deliverable:zulu', 'A', 'gone'), letter('deliverable:alpha', 'A', 'dana'), letter('deliverable:alpha', 'A', 'sami')]);
    expect([zulu!.stands, alpha!.stands]).toEqual(['none', 'several']);
  });

  it('says that nobody is needed where somebody said so, and offers it where nobody has', () => {
    const [zulu, alpha] = read([], { gaps: { open: [gap('deliverable:zulu')], dismissed: [gap('deliverable:alpha')] } });
    // Both are answered, and taken back, by the name that the server keeps them under.
    expect([zulu!.stands, zulu!.gap, alpha!.stands, alpha!.gap]).toEqual(['none', 'row:deliverable:zulu', 'unneeded', 'row:deliverable:alpha']);
  });

  it('reads from the letters alone for someone who reads no contract, and gives them nothing to change', () => {
    const duties = read([letter('deliverable:zulu', 'A', 'layla')], { deliverables: null });
    expect(duties.map((x) => [x.name, x.subject])).toEqual([['zulu', null]]);
  });

  it('says how it stands, and to a reader without the contract only what they can see', () => {
    const at = { locale: 'en', today: '2027-03-10' } as const;
    const says = (stands: Duty['stands'][], contract = true) => dutiesHeadline(at, stands.map((s) => ({ kind: 'deliverable', stands: s }) as Duty), contract).lines.join(' ').replaceAll('\u00a0', ' ');
    expect(says(['none', 'none', 'several'])).toBe('2 deliverables have no one to answer');
    expect(says(['one', 'several'])).toBe('One deliverable has more than one person');
    expect(says(['one', 'unneeded'])).toBe('Each deliverable that needs someone has one');
    expect(says(['one', 'one'])).toBe('Every deliverable has its person');
    expect(says([])).toBe('No deliverables to answer for yet');
    expect(says(['one', 'one', 'none'], false)).toBe('2 deliverables have someone to answer');
    expect(says(['none'], false)).toBe('No one is named to answer yet');
  });
});

describe('changing who does what', () => {
  const none = { A: [], R: [], C: [], I: [] };

  it('sends only what differs, and takes a part away with nothing in its place', () => {
    const before = { ...none, A: [{ id: 'layla' }], R: [{ id: 'dana' }, { id: 'sami' }] };
    expect(changesOf(before, { ...none, A: ['dana'], R: ['sami'] })).toEqual([
      { personId: 'layla', letter: null, was: 'A' },
      { personId: 'dana', letter: 'A', was: 'R' },
    ]);
    expect(changesOf(before, { ...none, A: ['layla'], R: ['sami', 'dana'] })).toEqual([]);
  });

  it('gives a person one part: a new one takes them out of the old', () => {
    expect(withPart({ ...none, A: ['layla'], R: ['dana', 'sami'] }, 'C', ['dana'])).toEqual({ A: ['layla'], R: ['sami'], C: ['dana'], I: [] });
  });

  it('gives a letter in the table to one person: whoever answered for it before gives that up, and one taken away changes nobody else’s', () => {
    const held = { ...none, A: ['layla'], R: ['dana', 'sami'] };
    expect(withLetter(held, 'dana', 'A')).toEqual({ A: ['dana'], R: ['sami'], C: [], I: [] });
    expect(withLetter(held, 'omar', 'R')).toEqual({ A: ['layla'], R: ['dana', 'sami', 'omar'], C: [], I: [] });
    expect(withLetter(held, 'dana', 'R')).toEqual({ A: ['layla'], R: ['sami', 'dana'], C: [], I: [] });
    expect(withLetter(held, 'sami', null)).toEqual({ A: ['layla'], R: ['dana'], C: [], I: [] });
  });
});
