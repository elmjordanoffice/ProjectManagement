/**
 * How sure an owner is, said as theirs and dated (UX-14), and why a commitment is at risk, naming
 * what holds it up when that is the cause (UX-13). A confidence is the owner's own estimate, so it
 * reads "Sure, said on 17 February". Once the due date has passed without the owner saying when it
 * will land, the old estimate answers nothing and is shown greyed as out of date; once they have
 * said, the row shows "Expected 18 Mar".
 */
import type { Delivered } from '@almodeer/domain';
import { inProgressSince, type Locale, type Messages } from '@almodeer/i18n';
import { useTheme } from '../theme/ThemeProvider';
import { Status } from '../ui';
import { dueParts } from '../plan/due';
import type { DetailPart } from './DetailLine';
import { estimateStatus, type Estimate } from './estimateWords';

export { canCheckIn, estimateStatus, ownerSays, type Estimate } from './estimateWords';

/** The status at the end of a commitment's row: kept, its expected date, or the owner's dated estimate. */
export function EstimateStatus({ c }: { c: Estimate }) {
  const t = useTheme();
  const status = estimateStatus(t.locale, t.m, c);
  return <Status tone={status.tone} label={status.label} />;
}

export { landsText, reasonText, troubleFlag, type Reasoned } from './estimateWords';

/**
 * "Due 18 Apr · planned 25 Apr": the agreed date and, when it differs, the plan's, as `dueParts` says
 * them on the project's day (UX-04). A commitment whose date comes only from the plan has nothing agreed,
 * so it reads "Planned". An item
 * of continuous flow in progress with no deadline has no date at all, so it reads "In progress since
 * 3 March 2027" and is never overdue (docs/delivery-and-agile.md section 14.1).
 */
export function commitmentDates(
  locale: Locale,
  m: Messages,
  c: { due: string; dueSource: 'deadline' | 'baseline' | 'plan'; otherDue: string | null; finish: string; overdue: boolean; kept: boolean; key: boolean; delivered?: Delivered | null; inProgressSince?: string | null },
  today: string,
): DetailPart[] {
  if (c.inProgressSince && !c.kept) return [inProgressSince(locale, c.inProgressSince)];
  return dueParts(locale, m.commitments, { due: c.dueSource === 'plan' ? null : c.due, other: c.otherDue, planned: c.finish, today, overdue: c.overdue, done: c.kept, delivered: c.delivered, key: c.key });
}
