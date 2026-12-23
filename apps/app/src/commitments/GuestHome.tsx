/**
 * A client's or vendor's home on the Overview (docs/commitments.md section 5): the most urgent thing
 * their side owes becomes the Next step, with their check-in right below it when it is theirs, and
 * what lies between their side and the project team, each line opening Commitments. Everything here
 * comes from their own party view (app.my_party_commitments); nothing of the rest of the plan.
 */
import { View } from 'react-native';
import { pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Badge, Card, ErrorState, Icon, ListRow, Skeleton, Text } from '../ui';
import { ArrowRightIcon } from '../ui/icons';
import { CheckIn } from './CheckIn';
import { usePartyCommitments, type PartyCommitment } from './data';
import { heldUp, mostUrgent, urgentSentence, waitingSentence } from './party';
import { countOf } from '../plan/format';

export interface GuestHome {
  query: ReturnType<typeof usePartyCommitments>;
  /** The most urgent open commitment the person's side owes, if any. */
  urgent: PartyCommitment | null;
  /** The Next step's sentence for it. */
  why: string | null;
}

export function useGuestHome(enabled: boolean): GuestHome {
  const t = useTheme();
  const query = usePartyCommitments(enabled);
  const data = query.data;
  const urgent = data ? mostUrgent(data.commitments, data.myPersonId) : null;
  return { query, urgent, why: data && urgent ? urgentSentence(t.m, t.locale, urgent, data.today, data.commitments) : null };
}

/** The check-in on the Next step, when it is the person's own, and the two sides' open commitments. */
export function GuestSections({ home }: { home: GuestHome }) {
  const t = useTheme();
  const { query, urgent } = home;
  const data = query.data;
  if (query.isError && !data) {
    return (
      <Card padding={space[2]}>
        <ErrorState onRetry={() => void query.refetch()} detail={query.error?.message} />
      </Card>
    );
  }
  if (!data) {
    return (
      <Card padding={space[4]}>
        <View style={{ gap: space[3] }} aria-busy>
          <Skeleton width="40%" />
          <Skeleton width="60%" />
        </View>
      </Card>
    );
  }
  const mine = urgent && data.myPersonId ? urgent.owners.find((o) => o.personId === data.myPersonId) : undefined;
  // Their side's work that earlier work holds up says what it waits for, unless the Next step above already says it.
  const waiting = data.commitments.filter((c) => c.relation === 'owes' && c.taskId !== urgent?.taskId && heldUp(c, data.today));
  const open = (relation: 'owes' | 'owed') => data.commitments.filter((c) => c.relation === relation && !c.kept);
  const row = (relation: 'owes' | 'owed') => {
    const rows = open(relation);
    const late = rows.filter((c) => c.overdue).length;
    const label = t.m.commitments.partyGroups[relation];
    const subtitle = [pluralise(t.locale, t.m.commitments.owes, rows.length), late > 0 ? countOf(t.locale, { of: t.m.overview.guestPastDate, ofTwo: t.m.overview.guestPastDateOfTwo }, late, rows.length) : null]
      .filter(Boolean)
      .join(' · ');
    return (
      <View key={relation} role="listitem">
        <ListRow
          title={label}
          subtitle={subtitle}
          href="/run/commitments"
          trailing={
            // The count repeats the subtitle's for the eye; the row is read as its title and subtitle.
            <View aria-hidden style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
              <Badge count={rows.length} />
              <Icon icon={ArrowRightIcon} size={16} color={t.c.inkMuted} directional />
            </View>
          }
        />
      </View>
    );
  };
  return (
    <View style={{ gap: space[3] }}>
      {mine && urgent && !urgent.kept && !heldUp(urgent, data.today) ? (
        <Card padding={space[4]}>
          <CheckIn
            target={{
              taskId: urgent.taskId,
              name: urgent.name,
              due: urgent.due,
              otherDue: urgent.otherDue,
              percentComplete: urgent.percentComplete,
              milestone: false,
              personId: mine.personId,
              personName: mine.name,
              confidence: mine.confidence,
              checkedOn: mine.checkedOn,
              // Past its due date, the question becomes when it will land (UX-14).
              overdue: urgent.overdue,
              expectedOn: mine.expectedOn,
              today: data.today,
              self: true,
              note: mine.note,
            }}
            managerName={data.managerName}
            showName={false}
            askWhatHelps
          />
        </Card>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 36 }}>
        <Text variant="title2" level={2} style={{ flex: 1 }}>
          {t.m.overview.guestTitle}
        </Text>
      </View>
      <Card padding={space[2]}>
        <View role="list" aria-label={t.m.overview.guestTitle}>
          {row('owes')}
          {row('owed')}
        </View>
        {waiting.map((c) => (
          <Text key={c.taskId} variant="footnote" tone="muted" autoDirection style={{ padding: space[2] }}>
            {waitingSentence(t.m, t.locale, c, data.commitments)}
          </Text>
        ))}
      </Card>
    </View>
  );
}
