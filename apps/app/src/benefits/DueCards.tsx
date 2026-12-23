/**
 * Values due, where the owner acts (docs/closure-and-portfolio.md sections 5.7 and 5.8; decision E124): a
 * value is due for each period that has ended since measuring started and holds none, while the benefit
 * has no verdict that closes it. One line per benefit, for its owner only:
 * - on Today: "{benefit}: the value for {period} is due." with "Record a value";
 * - on an archived project's Today, "This project was archived on {date}. 1 benefit value is due." with the
 *   lines, and nothing else: the first line's "Record a value" is the page's one main action.
 * Values due are never sent anywhere.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { archivedDueLine, benefitDueLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Skeleton, Text } from '../ui';
import { useBenefitsDue, type DueLine } from './data';
import { RecordSheet } from './Sheets';

/** The due lines of a project, each with its "Record a value"; with `main`, the first is the page's main action. */
function Lines({ lines, main = false, onRecord }: { lines: readonly DueLine[]; main?: boolean; onRecord: (l: DueLine) => void }) {
  const t = useTheme();
  return (
    <View role="list" style={{ gap: space[3] }}>
      {lines.map((l, i) => (
        <View key={l.benefitId} role="listitem" style={{ gap: space[2] }} testID="benefit-due">
          <Text variant="body" autoDirection>
            {benefitDueLine(t.locale, l.title, l.every, l.period)}
          </Text>
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={t.m.benefits.due.record} size="small" variant={main && i === 0 ? 'primary' : 'secondary'} onPress={() => onRecord(l)} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Today's card of values due to the person, on a project not archived. Nothing when none is due. */
export function BenefitsDueCard({ projectId }: { projectId: string }) {
  const t = useTheme();
  const due = useBenefitsDue(projectId);
  const [recording, setRecording] = useState<DueLine | null>(null);
  const lines = due.data?.lines ?? [];
  if (lines.length === 0) return null;
  return (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }} testID="benefits-due">
        <Text variant="headline" level={2}>
          {t.m.benefits.due.todayTitle}
        </Text>
        <Lines lines={lines} onRecord={setRecording} />
      </View>
      {recording ? <RecordSheet benefitId={recording.benefitId} period={recording.period} onClose={() => setRecording(null)} /> : null}
    </Card>
  );
}

/**
 * An archived project's Today: with values due to the person, the archived line counting them and the
 * lines; with none, step 3h's words, which the caller gives.
 */
export function ArchivedDue({ projectId, on, none }: { projectId: string; on: string; none: string }) {
  const t = useTheme();
  const due = useBenefitsDue(projectId);
  const [recording, setRecording] = useState<DueLine | null>(null);
  const lines = due.data?.lines ?? [];
  // The line waits for the values due, so it never says nothing is needed a moment before it counts them.
  if (due.isPending) return <Skeleton width="70%" height={28} />;
  return (
    <View style={{ gap: space[4] }}>
      <Text variant="title2" role="status" testID="archived-today">
        {lines.length > 0 ? archivedDueLine(t.locale, on, lines.length) : none}
      </Text>
      {lines.length > 0 ? (
        <Card padding={space[5]}>
          <Lines lines={lines} main onRecord={setRecording} />
        </Card>
      ) : null}
      {recording ? <RecordSheet benefitId={recording.benefitId} period={recording.period} onClose={() => setRecording(null)} /> : null}
    </View>
  );
}
