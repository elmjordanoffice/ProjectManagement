import { describe, expect, it } from 'vitest';
import type { PlanMark, TableRow } from '@almodeer/domain';
import { handedOver, sharesOf, unbroken } from './handed';

const row = (id: string, cells: Record<string, string>, ref?: string): TableRow => ({ id, cells, origin: 'contract', refs: ref ? [{ kind: 'fact', id: ref, label: ref }] : [], why: null, check: null });

const deliverables = [
  row('d1', { deliverable: 'Solution design document', due: '45 days after the Start Date' }, '4.2'),
  row('d2', { deliverable: 'Release for user acceptance testing', due: '2027-06-15' }, '4.3'),
  row('d3', { deliverable: 'Training materials', due: '' }, '4.1'),
];
const milestones = [
  row('m1', { milestone: 'Go-live', date: '2027-08-31' }, '4.4'),
  row('m2', { milestone: 'M1 Project kick-off', date: '2027-01-17' }, 'B.1'),
  row('m3', { milestone: 'M4 Release for user acceptance testing', date: '2027-06-22' }, 'B.2'),
];

describe('what a charter hands over, and when', () => {
  it('is one list by day, a delivery that is a milestone standing once with both its days and both its clauses', () => {
    const { dated, counted, undated } = handedOver(deliverables, milestones, []);
    expect(dated.map((r) => [r.on, r.or, r.what, r.refs.map((x) => x.id)])).toEqual([
      ['2027-01-17', null, 'M1 Project kick-off', ['B.1']],
      ['2027-06-15', '2027-06-22', 'Release for user acceptance testing', ['4.3', 'B.2']],
      ['2027-08-31', null, 'Go-live', ['4.4']],
    ]);
    expect(dated[1]!.ids).toEqual(['d2', 'm3']);
    expect(counted).toMatchObject([{ what: 'Solution design document', when: '45 days after the Start Date' }]);
    expect(undated.map((r) => r.what)).toEqual(['Training materials']);
  });

  it('says both days of a contract that gives two, and how late it is, from what the records say of the row', () => {
    const marks: PlanMark[] = [
      { kind: 'two_dates', section: 'deliverables', entryId: 'd2', column: 'due', name: 'Release', due: '2027-06-15', source: 'Clause 4.3', other: { date: '2027-06-22', source: 'Annex B, M4' } },
      { kind: 'late', section: 'milestones', entryId: 'm1', column: 'date', name: 'Go-live', due: '2027-08-31', days: 3 },
    ];
    const { dated } = handedOver(deliverables, [milestones[0]!], marks);
    expect(dated.map((r) => [r.on, r.or, r.late])).toEqual([
      ['2027-06-15', '2027-06-22', null],
      ['2027-08-31', null, 3],
    ]);
  });
});

describe('payments', () => {
  const rows = [row('p1', { trigger: 'Signature', share: '10%' }), row('p2', { trigger: 'Go-live', share: '٩٠٪' }), row('p3', { trigger: 'Each valid invoice', share: 'Paid within 45 days' })];
  it('are a bar where they are shares of the whole fee, in either script’s digits', () => {
    const { shares, rest } = sharesOf(rows);
    expect(shares.map((s) => [s.percent, s.words])).toEqual([
      [10, 'Signature'],
      [90, 'Go-live'],
    ]);
    expect(rest.map((r) => r.id)).toEqual(['p3']);
  });
  it('stay as they are written where the shares don’t make up the fee, or are sums', () => {
    expect(sharesOf(rows.slice(0, 1).concat(rows.slice(2))).shares).toEqual([]);
    expect(sharesOf([row('a', { trigger: 'Signature', share: 'SAR 100,000' }), row('b', { trigger: 'Go-live', share: 'SAR 200,000' })]).rest).toHaveLength(2);
  });
});

describe('a word with a hyphen in it', () => {
  it('stays whole where its first part is short, and breaks where a line needs it to', () => {
    expect(unbroken('live by the go-live date')).toBe('live by the go-\u2060live date');
    expect(unbroken('high-severity defects, 10-12 days')).toBe('high-severity defects, 10-12 days');
  });
});
