/** Whether a closure pack's letter says that its lines have changed since it was drafted: of a draft alone, never of a pack that was approved or sent. */
import { describe, expect, it } from 'vitest';
import type { ClosurePackContent } from '@almodeer/domain';
import { layoutPack } from './layout';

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
