import { describe, expect, it } from 'vitest';
import { ARCHIVE_CHECKS, archiveCheckLines, archiveCheckSummary, gapCounts, runArchiveChecks, type ArchiveEvidence } from './archiveGaps';

/** Evidence with every check in place: Qamar lab results app as its fixture leaves it, CR-2's copy attached. */
const complete: ArchiveEvidence = {
  contracts: 1,
  plans: [{ id: 'charter', kind: 'charter', approved: true }],
  milestones: [{ id: 'go-live', name: 'Go-live', accepted: true }],
  instalments: [{ id: 'i1', label: 'Signing', requested: true }],
  outgoing: [{ id: 'cr2', label: 'CR-2', status: 'sent', signed: true, signedCopy: true }],
  closureReportSent: true,
  lessons: 4,
  lessonDrafts: [],
  drafts: [],
  open: [],
};

/** Each check with exactly its gap (docs/knowledge-and-archive.md section 21.2's archive check fixtures). */
const gapOf: Record<(typeof ARCHIVE_CHECKS)[number], Partial<ArchiveEvidence>> = {
  contract_missing: { contracts: 0 },
  plan_not_approved: { plans: [{ id: 'scope', kind: 'scope', approved: false }] },
  acceptance_missing: { milestones: [{ id: 'go-live', name: 'Go-live', accepted: false }] },
  final_payment_unclaimed: { instalments: [{ id: 'i2', label: 'Acceptance', requested: false }] },
  signed_copy_missing: { outgoing: [{ id: 'cr2', label: 'CR-2', status: 'sent', signed: true, signedCopy: false }] },
  outgoing_unsent: { outgoing: [...complete.outgoing, { id: 'pr3', label: 'Payment request 3', status: 'approved', signed: false, signedCopy: false }] },
  closure_report_missing: { closureReportSent: false },
  lessons_unconfirmed: { lessonDrafts: [{ id: 'l5', label: 'A draft lesson' }] },
  drafts_left: { drafts: [{ id: 'r9', label: 'A draft risk', kind: 'entry' }] },
  items_open: { open: [{ id: 'r1', label: 'An open risk', kind: 'entry' }] },
};

describe('the archive check', () => {
  it('finds nothing when everything is kept: all ten in place', () => {
    const lines = archiveCheckLines(runArchiveChecks(complete), []);
    expect(archiveCheckSummary(lines)).toEqual({ met: 10, total: 10, gaps: 0 });
    expect(gapCounts(lines)).toEqual({});
  });

  it.each(ARCHIVE_CHECKS)('%s fires on its own gap, and only it', (check) => {
    const lines = archiveCheckLines(runArchiveChecks({ ...complete, ...gapOf[check] }), []);
    expect(lines.filter((l) => l.state === 'gap').map((l) => l.check)).toEqual([check]);
    expect(archiveCheckSummary(lines)).toEqual({ met: 9, total: 10, gaps: 1 });
  });

  it('says there is nothing to look at where the records hold none, and counts none of it as in place', () => {
    const none = archiveCheckLines(runArchiveChecks({ ...complete, plans: [], milestones: [], instalments: [], outgoing: [], lessons: 0 }), []);
    expect(none.filter((l) => l.state === 'nothing').map((l) => l.check)).toEqual(['plan_not_approved', 'acceptance_missing', 'final_payment_unclaimed', 'signed_copy_missing', 'outgoing_unsent', 'lessons_unconfirmed']);
    expect(archiveCheckSummary(none)).toEqual({ met: 4, total: 4, gaps: 0 });
    // A document sent and not signed gives the check of signed copies nothing, and the check of sending something.
    const unsigned = archiveCheckLines(runArchiveChecks({ ...complete, outgoing: [{ id: 'r1', label: 'Report', status: 'sent', signed: false, signedCopy: false }] }), []);
    expect(unsigned.filter((l) => l.state === 'nothing').map((l) => l.check)).toEqual(['signed_copy_missing']);
    expect(archiveCheckSummary(unsigned)).toEqual({ met: 9, total: 9, gaps: 0 });
    expect(gapCounts(none)).toEqual({});
  });

  it('holds an answer while what the check sees stays the same, and brings the gap back when it changes', () => {
    const first = runArchiveChecks({ ...complete, ...gapOf.signed_copy_missing });
    const seen = first.find((r) => r.check === 'signed_copy_missing')!.seen;
    const answer = { check: 'signed_copy_missing' as const, seen, reason: 'Qamar is sending the paper copy.', by: 'Hana Aziz', on: '2027-03-10' };
    const answered = archiveCheckLines(first, [answer]);
    expect(answered.find((l) => l.check === 'signed_copy_missing')!.state).toBe('answered');
    // A reason holds nothing back, and the copy still isn't kept: it is 9 of 10, never 10 of 10.
    expect(archiveCheckSummary(answered)).toEqual({ met: 9, total: 10, gaps: 0 });
    const changed = runArchiveChecks({ ...complete, outgoing: [...gapOf.signed_copy_missing.outgoing!, { id: 'cr3', label: 'CR-3', status: 'sent', signed: true, signedCopy: false }] });
    const line = archiveCheckLines(changed, [answer]).find((l) => l.check === 'signed_copy_missing')!;
    expect([line.state, line.answer?.reason]).toEqual(['gap', 'Qamar is sending the paper copy.']);
    expect(gapCounts(archiveCheckLines(changed, [answer]))).toEqual({ signed_copy_missing: 2 });
  });
});
