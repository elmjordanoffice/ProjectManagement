import { describe, expect, it } from 'vitest';
import { emptyPlan, type PlanMark, type TableRow } from '@almodeer/domain';
import { layoutPlan, type ExportSource } from './export';

const row = (id: string, cells: TableRow['cells']): TableRow => ({ id, cells, origin: 'contract', why: null, refs: [], check: null });
const milestones = [
  row('start', { milestone: 'Start Date', date: '2027-01-10' }),
  row('live', { milestone: 'Go-live', date: '2027-08-31' }),
  row('kick', { milestone: 'Project kick-off', date: '2027-01-17' }),
  row('close', { milestone: 'Project closure', date: '45 days after go-live' }),
  row('uat', { milestone: 'Release for user acceptance testing', date: '2027-06-22' }),
  row('design', { milestone: 'Solution design', date: '2027-06-20' }),
];
const withMilestones = (kind: 'charter' | 'schedule', rows: TableRow[]) => {
  const content = emptyPlan(kind, 'en');
  return { ...content, sections: { ...content.sections, milestones: { block: 'table' as const, rows } } };
};
const source = (kind: 'charter' | 'schedule', rows: TableRow[], marks: PlanMark[] = []): ExportSource => ({
  kind,
  content: withMilestones(kind, rows),
  number: 1,
  status: 'approved',
  approvedBy: 'Layla Haddad',
  approvedOn: '2027-03-10',
  project: { name: 'Portal', code: 'QPP', client: null },
  today: '2027-03-10',
  marks,
});
const named = (src: ExportSource) => layoutPlan(src, 'en').sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === 'table' ? b.rows.map((r) => r[0]) : []));

describe('a charter as a file', () => {
  it('gives its milestones by their days, as its page does, and what the contract only counts after them', () => {
    expect(named(source('charter', milestones))).toEqual(['Start Date', 'Project kick-off', 'Solution design', 'Release for user acceptance testing', 'Go-live', 'Project closure']);
  });
  it('puts one with two days where the first of them falls', () => {
    const two = { kind: 'two_dates', section: 'milestones', column: 'date', entryId: 'uat', name: 'Release', due: '2027-06-22', source: null, other: { date: '2027-06-15', source: null } } as PlanMark;
    expect(named(source('charter', milestones, [two])).slice(2, 4)).toEqual(['Release for user acceptance testing', 'Solution design']);
  });
  it('leaves the order of every other plan as it was written', () => {
    const rows = milestones.map((m) => ({ ...m, cells: { milestone: m.cells.milestone!, contract: m.cells.date!, planned: '' } }));
    expect(named(source('schedule', rows))).toEqual(milestones.map((m) => m.cells.milestone));
  });
});
