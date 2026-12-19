/**
 * How sure an owner is, said as theirs and dated (UX-14), and why a commitment is at risk, naming
 * what holds it up when that is the cause (UX-13). A confidence is the owner's own estimate, so it
 * reads "Owner says: Sure · 17 Feb". Once the due date has passed without the owner saying when it
 * will land, the old estimate answers nothing and is shown greyed as out of date; once they have
 * said, the row shows "Expected 18 Mar".
 */
import { inProgressSince, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { RiskReason } from '@almodeer/domain';
import { useTheme } from '../theme/ThemeProvider';
import { Status } from '../ui';
import { dueParts } from '../plan/due';
import { names } from '../plan/format';
import type { DetailPart } from './DetailLine';
import { estimateStatus, type Estimate } from './estimateWords';

export { estimateStatus, ownerSays, type Estimate } from './estimateWords';

/** The status at the end of a commitment's row: kept, its expected date, or the owner's dated estimate. */
export function EstimateStatus({ c }: { c: Estimate }) {
  const t = useTheme();
  const status = estimateStatus(t.locale, t.m, c);
  return <Status tone={status.tone} label={status.label} />;
}

export interface Reasoned {
  kept: boolean;
  reasons: readonly RiskReason[];
  heldUpBy: { taskId: string; name: string; owners: string[]; lateBy: number } | null;
}

/**
 * The one reason a row shows. When an earlier commitment at risk explains the delay, that is the
 * reason: "Held up by Write the solution design document (Yousef Karim, 24 days late)".
 */
export function reasonText(locale: Locale, m: Messages, c: Reasoned, nameOf: (personId: string) => string): string | null {
  if (c.kept) return null;
  if (c.heldUpBy) {
    const owners = names(locale, c.heldUpBy.owners.map(nameOf).filter(Boolean));
    if (c.heldUpBy.lateBy > 0)
      return interpolate(m.commitments.heldUpByLate, { name: c.heldUpBy.name, owners, late: pluralise(locale, m.commitments.lateDays, c.heldUpBy.lateBy) });
    return owners ? interpolate(m.commitments.heldUpByWho, { name: c.heldUpBy.name, owners }) : interpolate(m.commitments.heldUpBy, { name: c.heldUpBy.name });
  }
  const first = c.reasons[0];
  return first ? m.riskReasons[first] : null;
}

/**
 * "Due 18 Apr · planned 25 Apr": the agreed date and, when it differs, the plan's (UX-04). A
 * commitment whose date comes only from the plan has nothing agreed, so it reads "Planned". An item
 * of continuous flow in progress with no deadline has no date at all, so it reads "In progress since
 * 3 March 2027" and is never overdue (docs/delivery-and-agile.md section 14.1).
 */
export function commitmentDates(
  locale: Locale,
  m: Messages,
  c: { due: string; dueSource: 'deadline' | 'baseline' | 'plan'; finish: string; overdue: boolean; kept: boolean; inProgressSince?: string | null },
): DetailPart[] {
  if (c.inProgressSince && !c.kept) return [inProgressSince(locale, c.inProgressSince)];
  return dueParts(locale, m.commitments, c.dueSource === 'plan' ? null : c.due, c.kept ? c.due : c.finish, c.overdue);
}
