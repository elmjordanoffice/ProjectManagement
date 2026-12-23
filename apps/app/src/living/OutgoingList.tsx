/**
 * Documents → Outgoing for the managers, by status, and Documents → Sent for everyone else
 * (docs/living-plans.md 7): the documents that leave the project, composed by code from the
 * contract. Amounts are formatted from whole minor units, never through a floating-point number.
 * On a phone each group is an inset grouped list, as the phone draws one (docs/redesign.md
 * section 3, Documents).
 */
import { View } from 'react-native';
import { formatMoneyMinor, formatNumber, interpolate } from '@almodeer/i18n';
import { OUTGOING_STATUSES } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, EmptyState, ErrorState, Group, GroupRow, Icon, ICON_INSET, ListRow, RowIcon, Skeleton, Status, Text } from '../ui';
import { ArrowRightIcon, FileTextIcon } from '../ui/icons';
import { livingErrorText, useOutgoing, type OutgoingRow } from './data';
import { fullDay } from './words';
import { OUTGOING_STATUS_TONE } from '../ui/statusColours';

function rowLine(t: ReturnType<typeof useTheme>, r: OutgoingRow): string {
  const o = t.m.outgoing;
  // The title is the manager's to edit; the number is the one the document itself carries. A change
  // request has no amount: its fee is in the words of its effects.
  const parts = r.amount
    ? [interpolate(t.m.outgoingDoc.paymentRequest, { number: formatNumber(t.locale, r.sequence) }), formatMoneyMinor(t.locale, r.amount.minor, r.amount.digits, r.amount.currency)]
    : [];
  if (r.kind === 'change_request' && r.outcome && r.outcome !== 'paid' && r.outcomeOn) parts.push(interpolate(t.m.money.changeDoc.outcomes[r.outcome], { date: fullDay(t.locale, r.outcomeOn) }));
  else if (r.outcome === 'paid' && r.outcomeOn) parts.push(interpolate(o.paidOn, { date: fullDay(t.locale, r.outcomeOn) }));
  else if (r.dueOn) parts.push(interpolate(r.dueNonWorking ? o.dueByNonWorking : o.dueBy, { date: fullDay(t.locale, r.dueOn) }));
  else if (r.sentOn) parts.push(interpolate(o.sentOn, { date: fullDay(t.locale, r.sentOn) }));
  return parts.join(' · ');
}

/**
 * Where a document opens: a change request on its request's page, for the managers; a report in
 * Report → Reports, its home (step 3c); any other document on its own page.
 */
function hrefOf(r: OutgoingRow): string {
  if (r.kind === 'report') return `/report/reports/${r.id}`;
  // A closure pack opens on Report → Stages, where closing is (docs/closure-and-portfolio.md section 3.1).
  if (r.kind === 'closure_pack') return `/report/stages/closure/${r.id}`;
  return r.changeRequestId ? `/plan/scope/changes/${r.changeRequestId}` : `/plan/documents/outgoing/${r.id}`;
}

/** Its status as a stone and word: paid, or where it stands, or an approval the document has outgrown. */
function rowStatus(t: ReturnType<typeof useTheme>, r: OutgoingRow): { tone: 'green' | 'amber' | 'red' | 'grey' | 'ink'; label: string } {
  const o = t.m.outgoing;
  const stale = (r.status === 'approved' || r.status === 'sent') && !r.approvalMatches;
  if (stale) return { tone: 'amber', label: o.staleApproval };
  // A closure pack's answer reads as the pack's own words: accepted or signed, or returned.
  if (r.kind === 'closure_pack' && r.outcome) return { tone: r.outcome === 'declined' ? 'amber' : 'green', label: t.m.closure.states[r.outcome === 'declined' ? 'returned' : 'signed'] };
  return { tone: OUTGOING_STATUS_TONE[r.status], label: r.outcome === 'paid' ? o.paidStatus : r.outcome ? t.m.money.changes.documentStatuses[r.outcome] : o.statuses[r.status] };
}

/** A row of a phone's grouped list: the document, its number, amount and date, and its status. */
function PhoneRow({ r }: { r: OutgoingRow }) {
  const t = useTheme();
  const status = rowStatus(t, r);
  return (
    <GroupRow
      leading={<RowIcon icon={FileTextIcon} />}
      title={r.title}
      subtitle={rowLine(t, r)}
      trailing={<Status tone={status.tone} label={status.label} />}
      description={status.label}
      href={hrefOf(r)}
    />
  );
}

function Row({ r }: { r: OutgoingRow }) {
  const t = useTheme();
  const status = rowStatus(t, r);
  return (
    <View role="listitem">
      <ListRow
        leading={<Icon icon={FileTextIcon} size={20} color={t.c.inkMuted} />}
        title={r.title}
        subtitle={rowLine(t, r)}
        href={hrefOf(r)}
        trailing={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <Status tone={status.tone} label={status.label} />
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
  const phone = t.layout === 'phone';
  if (rows.length === 0) {
    return view === 'outgoing' ? (
      <EmptyState icon={FileTextIcon} title={o.emptyOutgoingTitle} body={o.emptyOutgoingBody} />
    ) : (
      <EmptyState icon={FileTextIcon} title={o.emptySentTitle} body={o.emptySentBody} />
    );
  }
  if (view === 'sent' && phone) {
    return (
      <Group label={o.views.sent} inset={ICON_INSET}>
        {rows.map((r) => (
          <PhoneRow key={r.id} r={r} />
        ))}
      </Group>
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
        if (phone) {
          return (
            <View key={status} role="region" aria-label={o.groups[status]}>
              <Group title={o.groups[status]} inset={ICON_INSET}>
                {group.map((r) => (
                  <PhoneRow key={r.id} r={r} />
                ))}
              </Group>
            </View>
          );
        }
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
