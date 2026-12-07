/**
 * Documents → Outgoing for the managers, by status, and Documents → Sent for everyone else
 * (docs/living-plans.md 7): the documents that leave the project, composed by code from the
 * contract. Amounts are formatted from whole minor units, never through a floating-point number.
 */
import { View } from 'react-native';
import { formatMoneyMinor, formatNumber, interpolate } from '@almodeer/i18n';
import { OUTGOING_STATUSES } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, EmptyState, ErrorState, Icon, ListRow, Skeleton, Status, Text } from '../ui';
import { ArrowRightIcon, FileTextIcon } from '../ui/icons';
import { livingErrorText, useOutgoing, type OutgoingRow } from './data';
import { fullDay } from './words';

const STATUS_TONE = { draft: 'grey', approved: 'amber', sent: 'ink', cancelled: 'grey' } as const;

function rowLine(t: ReturnType<typeof useTheme>, r: OutgoingRow): string {
  const o = t.m.outgoing;
  // The title is the manager's to edit; the number is the one the document itself carries.
  const parts = [interpolate(t.m.outgoingDoc.paymentRequest, { number: formatNumber(t.locale, r.sequence) }), formatMoneyMinor(t.locale, r.amount.minor, r.amount.digits, r.amount.currency)];
  if (r.outcome === 'paid' && r.outcomeOn) parts.push(interpolate(o.paidOn, { date: fullDay(t.locale, r.outcomeOn) }));
  else if (r.dueOn) parts.push(interpolate(r.dueNonWorking ? o.dueByNonWorking : o.dueBy, { date: fullDay(t.locale, r.dueOn) }));
  else if (r.sentOn) parts.push(interpolate(o.sentOn, { date: fullDay(t.locale, r.sentOn) }));
  return parts.join(' · ');
}

function Row({ r }: { r: OutgoingRow }) {
  const t = useTheme();
  const o = t.m.outgoing;
  const stale = (r.status === 'approved' || r.status === 'sent') && !r.approvalMatches;
  return (
    <View role="listitem">
      <ListRow
        leading={<Icon icon={FileTextIcon} size={20} color={t.c.inkMuted} />}
        title={r.title}
        subtitle={rowLine(t, r)}
        href={`/documents/outgoing/${r.id}`}
        trailing={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            {stale ? <Status tone="amber" label={o.staleApproval} /> : <Status tone={STATUS_TONE[r.status]} label={r.outcome === 'paid' ? o.paidStatus : o.statuses[r.status]} />}
            <Icon icon={ArrowRightIcon} size={16} color={t.c.inkMuted} directional />
          </View>
        }
      />
    </View>
  );
}

export function OutgoingList({ view }: { view: 'outgoing' | 'sent' }) {
  const t = useTheme();
  const o = t.m.outgoing;
  const list = useOutgoing(view);
  if (list.isPending) {
    return (
      <Card padding={space[4]}>
        <View style={{ gap: space[3] }} aria-busy>
          <Skeleton width="60%" />
          <Skeleton width="40%" />
          <Skeleton width="70%" />
        </View>
      </Card>
    );
  }
  if (!list.data) return <ErrorState message={livingErrorText(t, list.error)} onRetry={() => void list.refetch()} />;
  const rows = list.data;
  if (rows.length === 0) {
    return view === 'outgoing' ? (
      <EmptyState icon={FileTextIcon} title={o.emptyOutgoingTitle} body={o.emptyOutgoingBody} />
    ) : (
      <EmptyState icon={FileTextIcon} title={o.emptySentTitle} body={o.emptySentBody} />
    );
  }
  if (view === 'sent') {
    return (
      <Card padding={space[2]}>
        <View role="list" aria-label={o.views.sent}>
          {rows.map((r) => (
            <Row key={r.id} r={r} />
          ))}
        </View>
      </Card>
    );
  }
  return (
    <View style={{ gap: space[5] }}>
      {OUTGOING_STATUSES.map((status) => {
        const group = rows.filter((r) => r.status === status);
        if (group.length === 0) return null;
        return (
          <View key={status} role="region" aria-label={o.groups[status]} style={{ gap: space[2] }}>
            <Text variant="title2" level={2}>
              {o.groups[status]}
            </Text>
            <Card padding={space[2]}>
              <View role="list" aria-label={o.groups[status]}>
                {group.map((r) => (
                  <Row key={r.id} r={r} />
                ))}
              </View>
            </Card>
          </View>
        );
      })}
    </View>
  );
}
