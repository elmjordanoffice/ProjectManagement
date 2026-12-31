/**
 * What a closure pack says beyond its records: that its lines have changed since its letter was drafted, of a draft alone and never of
 * a pack that was approved or sent, and what our own records lack, to its managers alone; and how its files are laid out in its own
 * file.
 */
import { describe, expect, it } from 'vitest';
import type { ClosurePackContent } from '@almodeer/domain';
import { layoutPack, packExportDoc, packSheet } from './layout';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const pack = (linesKey: string | null): ClosurePackContent => ({
  kind: 'closure_pack',
  number: 1,
  organisation: 'Sarab Systems',
  project: { name: 'Qamar lab results app', code: 'QLR' },
  party: { id: id(1), name: 'Qamar Health Cluster' },
  agreement: 'Qamar lab results app agreement',
  preparedOn: '2027-03-10',
  preparedBy: 'Hana Aziz',
  manager: 'Hana Aziz',
  managerRole: null,
  answerBy: '2027-03-24',
  milestones: [],
  items: [],
  payments: [{ id: id(2), number: 2, instalment: 'Acceptance of the delivery', amountMinor: '84000000', digits: 2, currency: 'SAR', sentOn: '2026-11-10', paidOn: null }],
  open: [],
  removed: [],
  entries: [],
  includedOnPurpose: [],
  letter: { en: { sentences: [{ text: 'SAR 840,000.00 was requested.', refs: ['H2'], origin: 'deputy', by: null }], kept: 1, dropped: 0, handWritten: false, linesKey } },
});

describe('a closure pack’s letter', () => {
  it('says of a draft that its lines have changed since', () => {
    expect(layoutPack(pack('earlier'), 'en', { outside: false, draft: true }).letter.stale).toBe(true);
    expect(layoutPack(pack(null), 'en', { outside: false, draft: true }).letter.stale).toBe(false);
  });

  it('says so of nothing that was approved or sent, and keeps its sentences', () => {
    const { letter } = layoutPack(pack('earlier'), 'en', { outside: false, draft: false });
    expect(letter.stale).toBe(false);
    expect(letter.sentences[0]!.text).toBe('SAR 840,000.00 was requested.');
  });
});

describe('a closure pack’s files', () => {
  const change = { type: 'outgoing' as const, id: id(3), identity: 'a'.repeat(64), title: 'Add a results history screen.', description: null, kind: 'change_request', label: '2', version: null, versions: null, lifecycle: 'signed', datedOn: '2026-10-22', file: 'CR-2.pdf', flagged: true, copyHeld: false };

  it('say to its managers that a signed copy isn’t held, and nothing of it to whoever gets the pack', () => {
    const held = (outside: boolean) => packSheet({ ...pack(null), items: [change] }, { outside }).items.map((i) => [i.copyHeld, i.flagged]);
    expect(held(false)).toEqual([[false, true]]);
    expect(held(true)).toEqual([[null, false]]);
  });

  it('stand in the pack’s own file by what they are for, each group under its name', () => {
    const guide = { ...change, id: id(4), type: 'file' as const, title: 'User guide', kind: 'deliverable', label: null, lifecycle: 'approved' };
    const table = (items: ClosurePackContent['items']) => packExportDoc({ ...pack(null), items }, 'en').sections.flatMap((s) => s.blocks).find((b) => b.type === 'table')!;
    const both = table([change, guide]);
    expect(both.over).toEqual([{ at: 0, words: 'To use' }, { at: 1, words: 'Agreed and signed' }]);
    expect(both.rows.map((r) => r.join(' '))).toEqual([expect.stringContaining('User guide'), expect.stringContaining('Add a results history screen')]);
    // One kind of file alone needs no name over it.
    expect(table([guide]).over).toBeUndefined();
  });
});

describe('a closure pack’s milestones', () => {
  const milestone = (acceptance: ClosurePackContent['milestones'][number]['acceptance'], lateWhy?: string) => ({ id: id(5), name: 'Go-live', dueOn: '2026-09-30', clause: 'Clause 4.3', done: true, doneOn: '2026-10-28', ...(lateWhy ? { lateWhy } : {}), acceptance });
  const words = (content: ClosurePackContent) => JSON.stringify([layoutPack(content, 'en', { outside: true, draft: false }), packExportDoc(content, 'en'), packSheet(content, { outside: true })]);

  it('say when one was delivered, how far from its day and why, the same on the page and in the file', () => {
    const content = { ...pack(null), milestones: [milestone({ how: 'app', on: '2026-11-03', by: 'Salma Rahman', clause: null }, 'The hosting approval came on 14 October.')] };
    const line = 'Go-live: due 30 September 2026 (Clause 4.3); delivered on 28 October 2026, 28 days after its contract date; accepted on 3 November 2026 by Salma Rahman. The hosting approval came on 14 October.';
    expect(layoutPack(content, 'en', { outside: true, draft: false }).sections.find((s) => s.key === 'delivered')!.lines.map((l) => l.text)).toEqual([line]);
    expect(JSON.stringify(packExportDoc(content, 'en'))).toContain(line);
  });

  it('name nobody of ours who put an acceptance on record, and say nothing to the party of one that isn’t recorded', () => {
    expect(words({ ...pack(null), milestones: [milestone({ how: 'recorded', on: '2026-11-03', by: 'Yousef Haddad', clause: null })] })).not.toMatch(/Yousef/);
    const none = { ...pack(null), milestones: [milestone({ how: 'none', on: null, by: null, clause: null })] };
    expect(words(none)).not.toMatch(/no acceptance|no payment recorded/i);
    // The managers still know who did.
    expect(packSheet({ ...pack(null), milestones: [milestone({ how: 'recorded', on: '2026-11-03', by: 'Yousef Haddad', clause: null })] }, { outside: false }).milestones[0]!.acceptance.by).toBe('Yousef Haddad');
  });
});
