/**
 * What the managers' "Risks and issues" on Today reads from the live register
 * (docs/spaces-and-registers.md section 4; UX-51, step 2): the confirmed risks still open, in the
 * register's own order, the three that most need attention by the register's one fixed rule
 * (section 6.2), and the issue log's open issues. The server returns confirmed entries only, as the
 * register's row-level rules let the reader read them, so a draft never reaches here; every count is
 * code's.
 */
import { logCounts, risksInOrder } from '../registers/compute';
import type { Entry } from '../registers/data';

export interface TodayRisks {
  /** Every open risk, those that need attention first. */
  open: Entry[];
  /** The open risks that need attention, in the same order. */
  attention: Entry[];
  /** The first three of those, as the card lists them. */
  top: Entry[];
  issues: { open: number; late: number };
}

export function todayRisks(entries: readonly Entry[], count = 3): TodayRisks {
  const open = risksInOrder(entries.filter((e) => e.kind === 'risk' && e.open));
  const attention = open.filter((e) => e.needsAttention === true);
  const issues = logCounts(entries, 'issue');
  return { open, attention, top: attention.slice(0, count), issues: { open: issues.open, late: issues.late } };
}
