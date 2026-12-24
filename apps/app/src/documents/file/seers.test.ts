import { describe, expect, it } from 'vitest';
import { seersOf } from './seers';

type Parties = Parameters<typeof seersOf>[1];
const person = (name: string, projectRole: string | null) => ({ name, projectRole });
const party = (id: string, name: string, kind: string, ...people: ReturnType<typeof person>[]) => ({ id, name, kind, people });
const all = [party('us', 'Sarab Systems', 'internal', person('Hana Aziz', 'manager'), person('Omar Saleh', 'sponsor'), person('Yousef Karim', 'team')), party('q', 'Qamar', 'client', person('Nobody Yet', null), person('Salma Rahman', 'client_rep'))] as unknown as Parties;
const sides = [
  { id: 'q', name: 'Qamar' },
  { id: 'h', name: 'Hosting Co' },
];
const seen = (people: Parties, sharing = { roles: ['sponsor'], parties: ['q'] }) => seersOf('en', people, sides, sharing);

describe('who can see a file', () => {
  it('names the sponsor and each side by a person, and a team by what it is', () => {
    expect(seen(all).map(({ id, name, note, sees, record }) => [id, name, note, sees, record])).toEqual([
      ['sponsor', 'Omar Saleh', 'Sponsor', true, true],
      ['q', 'Salma Rahman', 'and everyone at \u2068Qamar\u2069', true, true],
      ['h', 'Hosting Co', 'Nobody from there uses the app yet', false, true],
      ['team', 'Team members', 'Yousef Karim', false, false],
      ['observer', 'Observers', 'Nobody has this role yet', false, false],
    ]);
  });
  it('gives a face only to a person, in the colour of their side', () => {
    expect(seen(all).map(({ face }) => face?.side ?? null)).toEqual(['us', 'client', null, null, null]);
  });
  it('names no one sponsor where there are two', () => {
    const two = [...all, party('b', 'The board', 'internal', person('Maha Qasim', 'sponsor'))] as Parties;
    expect(seen(two)[0]).toMatchObject({ name: 'Sponsors', record: false, note: '2 people', face: null, sees: true });
  });
  it('says who doesn’t see it once it is shared with nobody', () => {
    expect(seen(all, { roles: [], parties: [] }).filter((s) => s.sees)).toEqual([]);
  });
});
