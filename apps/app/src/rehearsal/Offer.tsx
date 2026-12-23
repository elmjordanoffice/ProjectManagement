/**
 * The rehearsal room's place outside it (docs/foresight.md sections 3.1 and 7.5): its row on Plan's
 * home, and Today's offer "Rehearse how the project could fail", for the managers, once in Starting up
 * and once in Planning before any work has started, until a rehearsal is held or the offer dismissed.
 */
import { useTheme } from '../theme/ThemeProvider';
import { GroupRow, RowIcon } from '../ui';
import { ShieldWarningIcon } from '../ui/icons';
import { useManages } from './data';

export const REHEARSAL_HREF = '/plan/rehearsal';

/** Plan's home row, for the managers. */
export function RehearsalRow() {
  const t = useTheme();
  const manages = useManages();
  if (!manages) return null;
  return <GroupRow title={t.m.rehearsal.title} subtitle={t.m.rehearsal.row} leading={<RowIcon icon={ShieldWarningIcon} />} href={REHEARSAL_HREF} />;
}
