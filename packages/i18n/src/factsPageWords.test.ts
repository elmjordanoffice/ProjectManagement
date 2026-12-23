import { describe, expect, it } from 'vitest';
import { factSaid, kindHeard, kindState } from './factsPageWords';

const plain = (text: string | null) => text?.replace(/[\u2066-\u2069\u200f\u200e]/g, '').replace(/\u00a0/g, ' ') ?? null;

describe('how a kind of fact stands', () => {
  it('asks before it says what was done', () => {
    expect(kindState('en', { open: 5, kept: 2 })).toBe('5 to check');
    expect(kindState('en', { open: 0, kept: 2 })).toBe('2 confirmed');
    expect(kindState('ar', { open: 2, kept: 0 })).toBe('معلومتان للمراجعة');
  });
  it('says both to someone who hears it', () => {
    expect(kindHeard('en', 'milestone', { open: 5, kept: 2 })).toBe('Milestones: 5 to check, 2 confirmed');
    expect(kindHeard('ar', 'penalty', { open: 0, kept: 1 })).toBe('الغرامات: معلومة مؤكدة');
  });
});

describe('a fact away from its clause', () => {
  it('says its date or its sum first', () => {
    const said = factSaid('en', '2027-03-10', { kind: 'milestone', fields: { title: 'Go-live', date: '2027-08-31' } });
    expect([plain(said.value), plain(said.rest), said.own, said.under]).toEqual(['31 August', 'Go-live', false, null]);
  });
  it('says the sentence, and under it what the clause’s line says of it', () => {
    const scope = factSaid('en', '2027-03-10', { kind: 'scope', fields: { statement: 'Hosting', boundary: 'excluded' } });
    expect(scope).toEqual({ value: 'Hosting', rest: null, own: true, under: 'Outside the scope' });
    const promise = factSaid('en', '2027-03-10', { kind: 'obligation', fields: { description: 'Name a sponsor', dueRule: 'within 5 days' } });
    expect([promise.value, plain(promise.under)]).toEqual(['Name a sponsor', 'within 5 days']);
    expect(factSaid('en', '2027-03-10', { kind: 'obligation', fields: { description: 'Keep records' } }).under).toBeNull();
  });
});
