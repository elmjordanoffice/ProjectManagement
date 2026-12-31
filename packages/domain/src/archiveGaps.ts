/**
 * The archive check (docs/knowledge-and-archive.md section 9): ten checks code runs before a project is
 * archived, each on what the project's records hold, never on Deputy. A check is in place when it finds
 * nothing, or when a manager answered it with a reason that still stands (the dismissal holds while what
 * the check saw stays the same, as step 3b's gap checks hold). A check with nothing to look at, such as
 * no plan drafted or no instalment in the contract, is neither in place nor a gap: it says that there is
 * none, and the ring leaves it out. The ring counts each other check once, however many items it finds. Words come from packages/i18n (`archiveCheck`), with its plural forms.
 */

export const ARCHIVE_CHECKS = [
  'contract_missing',
  'plan_not_approved',
  'acceptance_missing',
  'final_payment_unclaimed',
  'signed_copy_missing',
  'outgoing_unsent',
  'closure_report_missing',
  'lessons_unconfirmed',
  'drafts_left',
  'items_open',
] as const;
export type ArchiveCheck = (typeof ARCHIVE_CHECKS)[number];

/** One record a check found, which its line opens. */
export interface ArchiveGapItem {
  kind: 'plan' | 'task' | 'instalment' | 'outgoing' | 'entry' | 'proposal' | 'commitment';
  id: string;
  /** The words the line names it by: a plan's kind, a milestone's name, an instalment's label, a document's title. */
  label: string;
}

/** What the records hold, read under a manager's own access. */
export interface ArchiveEvidence {
  /** Source documents of kind contract, of purpose source. */
  contracts: number;
  /** Each plan document of the plan set with a version: whether any version was approved. */
  plans: { id: string; kind: string; approved: boolean }[];
  /** Milestones owed to a party: whether an acceptance was recorded as accepted or deemed accepted. */
  milestones: { id: string; name: string; accepted: boolean }[];
  /** The contract's instalments (payment terms with a percentage or an amount): whether a live payment request claims each. */
  instalments: { id: string; label: string; requested: boolean }[];
  /** Outgoing documents not cancelled: their status, outcome and whether a signed copy is attached. */
  outgoing: { id: string; label: string; status: 'draft' | 'approved' | 'sent'; signed: boolean; signedCopy: boolean }[];
  /** Whether a milestone and closure report covering the whole project was sent: for no milestone, or for the project's last one. */
  closureReportSent: boolean;
  /** Every lesson not set aside, a draft or confirmed. */
  lessons: number;
  /** Lessons still drafts. */
  lessonDrafts: { id: string; label: string }[];
  /** Other register drafts and open proposals. */
  drafts: { id: string; label: string; kind: 'entry' | 'proposal' }[];
  /** Risks, issues and dependencies still open, and commitments (tasks with a date) not done. */
  open: { id: string; label: string; kind: 'entry' | 'commitment' }[];
}

export interface ArchiveCheckResult {
  check: ArchiveCheck;
  /** What it found; none means it is in place. */
  items: ArchiveGapItem[];
  /** What it saw, so a dismissal holds only while this stays the same. */
  seen: string;
  /** The records held nothing of the kind it looks at, so it found nothing because there was nothing. */
  nothing: boolean;
}

/** Runs the ten checks over the evidence, in their order. */
export function runArchiveChecks(e: ArchiveEvidence): ArchiveCheckResult[] {
  const found: Record<ArchiveCheck, ArchiveGapItem[]> = {
    contract_missing: e.contracts > 0 ? [] : [{ kind: 'plan', id: 'contract', label: 'contract' }],
    plan_not_approved: e.plans.filter((p) => !p.approved).map((p) => ({ kind: 'plan' as const, id: p.id, label: p.kind })),
    acceptance_missing: e.milestones.filter((m) => !m.accepted).map((m) => ({ kind: 'task' as const, id: m.id, label: m.name })),
    final_payment_unclaimed: e.instalments.filter((i) => !i.requested).map((i) => ({ kind: 'instalment' as const, id: i.id, label: i.label })),
    signed_copy_missing: e.outgoing.filter((o) => o.status === 'sent' && o.signed && !o.signedCopy).map((o) => ({ kind: 'outgoing' as const, id: o.id, label: o.label })),
    outgoing_unsent: e.outgoing.filter((o) => o.status !== 'sent').map((o) => ({ kind: 'outgoing' as const, id: o.id, label: o.label })),
    closure_report_missing: e.closureReportSent ? [] : [{ kind: 'outgoing', id: 'closure_report', label: 'closure_report' }],
    lessons_unconfirmed: e.lessonDrafts.map((l) => ({ kind: 'entry' as const, id: l.id, label: l.label })),
    drafts_left: e.drafts.map((d) => ({ kind: d.kind, id: d.id, label: d.label })),
    items_open: e.open.map((o) => ({ kind: o.kind, id: o.id, label: o.label })),
  };
  const signed = e.outgoing.filter((o) => o.status === 'sent' && o.signed).length;
  // The checks that look at every record of a kind, with how many there are.
  const looked: Partial<Record<ArchiveCheck, number>> = { plan_not_approved: e.plans.length, acceptance_missing: e.milestones.length, final_payment_unclaimed: e.instalments.length, signed_copy_missing: signed, outgoing_unsent: e.outgoing.length, lessons_unconfirmed: e.lessons };
  return ARCHIVE_CHECKS.map((check) => ({ check, items: found[check], nothing: looked[check] === 0, seen: found[check].map((i) => `${i.kind}:${i.id}`).sort().join(',') }));
}

/** A manager's answer to a check, as kept in gap_check_answer. */
export interface ArchiveAnswer {
  check: ArchiveCheck;
  seen: string;
  reason: string;
  by: string;
  /** The project's day it was given. */
  on: string;
}

export interface ArchiveCheckLine extends Omit<ArchiveCheckResult, 'nothing'> {
  /** `nothing` for a check that had nothing to look at. */
  state: 'in_place' | 'nothing' | 'gap' | 'answered';
  /** The answer that holds, or an earlier one shown beside a gap that came back. */
  answer: ArchiveAnswer | null;
}

/** Each check's state: in place, nothing to look at, a gap, or answered with a reason that still holds for what it sees now. */
export function archiveCheckLines(results: ArchiveCheckResult[], answers: ArchiveAnswer[]): ArchiveCheckLine[] {
  return results.map(({ nothing, ...r }): ArchiveCheckLine => {
    const answer = answers.find((a) => a.check === r.check) ?? null;
    if (nothing) return { ...r, state: 'nothing', answer: null };
    if (r.items.length === 0) return { ...r, state: 'in_place', answer: null };
    if (answer && answer.seen === r.seen) return { ...r, state: 'answered', answer };
    return { ...r, state: 'gap', answer };
  });
}

/**
 * The ring's figures: checks in place, out of those that had something to look at, and the gaps nobody has answered. One that
 * was answered with a reason is neither: it doesn't hold the project back, and what it names still isn't kept.
 */
export function archiveCheckSummary(lines: ArchiveCheckLine[]): { met: number; total: number; gaps: number } {
  const count = (...states: ArchiveCheckLine['state'][]) => lines.filter((l) => states.includes(l.state)).length;
  return { met: count('in_place'), total: count('in_place', 'answered', 'gap'), gaps: count('gap') };
}

/** The gaps' counts by key, as kept on the archiving event: each check that is a gap, with how many items it found. */
export function gapCounts(lines: ArchiveCheckLine[]): Partial<Record<ArchiveCheck, number>> {
  return Object.fromEntries(lines.filter((l) => l.state === 'gap').map((l) => [l.check, l.items.length]));
}
