import { describe, expect, it } from 'vitest';
import { byKind, datesFirst, lastChecked, leftOut } from './byKind';
import type { Fact } from './useFacts';

const fact = (id: string, kind: Fact['kind'], reviewStatus: Fact['reviewStatus'], over: Partial<Fact> = {}) => ({ id, kind, fields: {}, reviewStatus, needsConfirmation: null, reviewedOn: null, ...over }) as Fact;

describe('facts by what they are', () => {
  const facts = [
    fact('scope', 'scope', 'proposed'),
    fact('a', 'milestone', 'confirmed', { reviewedOn: '2027-03-01' }),
    fact('b', 'milestone', 'proposed'),
    fact('c', 'milestone', 'proposed', { needsConfirmation: 'date_not_in_quote' }),
    fact('d', 'payment_term', 'rejected', { reviewedOn: '2027-03-09' }),
    fact('e', 'milestone', 'corrected', { reviewedOn: '2027-03-04' }),
  ];
  it('stand with the dates first, each group in reading order', () => {
    const groups = byKind(facts);
    expect(groups.map((g) => g.kind)).toEqual(['milestone', 'scope']);
    expect(groups[0]!.all.map((f) => f.id)).toEqual(['a', 'b', 'c', 'e']);
    expect(groups[0]!.kept.map((f) => f.id)).toEqual(['a', 'e']);
  });
  it('are confirmed together only where the date is in the words they were read from', () => {
    const [dates] = byKind(facts);
    expect(dates!.open.map((f) => f.id)).toEqual(['b', 'c']);
    expect(dates!.together.map((f) => f.id)).toEqual(['b']);
  });
  it('name their days first, the earliest first, whichever kind they are, and the rest waits by kind', () => {
    const day = (id: string, date: string | null, over: Partial<Fact> = {}) => fact(id, 'milestone', 'proposed', { fields: { title: id, date }, ...over } as Partial<Fact>);
    const due = (id: string, dueDate: string | null) => fact(id, 'deliverable', 'proposed', { fields: { title: id, dueDate, dueRule: dueDate ? null : '45 days after signature' } } as Partial<Fact>);
    const { dates, rest } = datesFirst([day('live', '2027-08-31'), day('someday', null), due('release', '2027-06-15'), due('design', null), day('gone', '2027-01-01', { reviewStatus: 'rejected' }), fact('scope', 'scope', 'proposed'), day('start', '2027-01-10')]);
    expect(dates!.all.map((f) => f.id)).toEqual(['start', 'release', 'live']);
    expect(rest.map((g) => [g.kind, g.all.map((f) => f.id)])).toEqual([['milestone', ['someday']], ['deliverable', ['design']], ['scope', ['scope']]]);
    expect(datesFirst([fact('scope', 'scope', 'proposed')]).dates).toBeNull();
  });
  it('that were left out stand by themselves', () => expect(leftOut(facts).map((f) => f.id)).toEqual(['d']));
  it('know the day the last was checked', () => {
    expect(lastChecked(facts)).toBe('2027-03-09');
    expect(lastChecked([])).toBeNull();
  });
});
