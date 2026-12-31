import { describe, expect, it } from 'vitest';
import type { OpenDate } from '../written';
import { byKind, datesFirst, figuresOf, lastChecked, leftOut } from './byKind';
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
  it('that wait to have their day said stand before the other dates, and are not confirmed with them', () => {
    const { dates } = datesFirst([
      fact('start', 'milestone', 'proposed', { fields: { title: 'start', date: '2027-01-10', dateRule: null } } as Partial<Fact>),
      fact('handover', 'milestone', 'proposed', { fields: { title: 'handover', date: null, dateRule: '05/06/2027' }, needsConfirmation: 'date_two_ways' } as Partial<Fact>),
    ]);
    expect(dates!.all.map((f) => f.id)).toEqual(['handover', 'start']);
    expect(dates!.together.map((f) => f.id)).toEqual(['start']);
  });
  it('take their day from the figures in their own words, before it is said and after', () => {
    const open = (written: string, passageId: string) => ({ written, because: 'two_ways', either: ['2027-06-05', '2027-05-06'], on: null, places: [{ passageId, sentence: `Due on ${written}.`, day: [7, 7 + written.length] }] }) as unknown as OpenDate;
    const [first, second, elsewhere] = [open('05/06/2027', 'p1'), open('04/03/2028', 'p1'), open('07/08/2027', 'p2')];
    const reads = (quote: string, dateRule: string | null) => ({ fields: { title: 'x', date: null, dateRule }, citations: [{ passageId: 'p1', quote }] }) as unknown as Fact;
    expect(figuresOf([first, second, elsewhere], reads('from 05/06/2027 until 04/03/2028', '04/03/2028'))?.written).toBe('04/03/2028');
    expect(figuresOf([first, second, elsewhere], reads('from 05/06/2027', null))?.written).toBe('05/06/2027');
    expect(figuresOf([elsewhere], reads('by 07/08/2027', null))).toBeNull();
  });
  it('that were left out stand by themselves', () => expect(leftOut(facts).map((f) => f.id)).toEqual(['d']));
  it('know the day the last was checked', () => {
    expect(lastChecked(facts)).toBe('2027-03-09');
    expect(lastChecked([])).toBeNull();
  });
});
