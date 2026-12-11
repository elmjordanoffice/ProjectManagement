/**
 * "Mark as sent" for an approved report (docs/reports-and-sponsor.md sections 12.5 and 12.9): step
 * 3a's sheet, given what the server offers for this report, who it may have gone to and the roles
 * the database refuses with their reasons. A report page mounts it with the report's id.
 */
import { useQuery } from '@tanstack/react-query';
import { MarkSentSheet } from '../../living/MarkSentSheet';
import { useTRPC } from '../../lib/trpc';
import { useTheme } from '../../theme/ThemeProvider';
import { ErrorState, Sheet, Skeleton } from '../../ui';
import { deliveryErrorText } from './data';
import { titleIn } from './words';

export function ReportMarkSentSheet({ reportId, onClose }: { reportId: string; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const options = useQuery(trpc.reportDelivery.sendOptions.queryOptions({ id: reportId }));
  const data = options.data;
  if (!data) {
    return (
      <Sheet open onClose={onClose} title={t.m.outgoing.markSent} width={600}>
        {options.isPending ? <Skeleton height={120} /> : <ErrorState message={deliveryErrorText(t, options.error)} onRetry={() => void options.refetch()} />}
      </Sheet>
    );
  }
  return (
    <MarkSentSheet
      id={reportId}
      version={data.version}
      title={titleIn(t.locale, data)}
      today={data.today}
      approvedOn={data.approvedOn}
      report={{ audience: data.audience, refusals: data.refusals, recipients: data.recipients }}
      onClose={onClose}
    />
  );
}
