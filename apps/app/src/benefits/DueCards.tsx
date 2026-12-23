/**
 * Values due, where the owner acts (docs/closure-and-portfolio.md sections 5.7 and 5.8; decision E124): a
 * value is due for each period that has ended since measuring started and holds none, while the benefit
 * has no verdict that closes it. One line per benefit, for its owner only:
 * - on Today: "{benefit}: the value for {period} is due." with "Record a value";
 * - for a sponsor who owns it, in "What {name} needs from you" on their home: "Record a value · Due since
 *   {date}" over the benefit's title, its button the row's;
 * - on an archived project's Today, "This project was archived on {date}. 1 benefit value is due." with the
 *   lines, and nothing else: the first line's "Record a value" is the page's one main action.
 * Values due are never sent anywhere.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { archivedDueLine, benefitDueCaption, benefitDueLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Skeleton, Text } from '../ui';
import { useBenefits, useBenefitsDue, type DueLine } from './data';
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

/** A value due as block 5 of the sponsor's home shows it: its caption, its benefit, and "Record a value". */
export interface SponsorDue {
  benefitId: string;
  title: string;
  period: string;
  since: string;
}

/**
 * The values due to the sponsor on a project, for block 5 of their home: their own, or, in the managers'
 * preview of it, those of the benefits the sponsor owns, read from the Benefits page as the managers read it.
 */
export function useSponsorDue(projectId: string, preview: boolean, sponsorName: string | null): SponsorDue[] {
  const own = useBenefitsDue(projectId, !preview);
  const all = useBenefits(preview);
  if (!preview) return (own.data?.lines ?? []).map((l) => ({ benefitId: l.benefitId, title: l.title, period: l.period, since: l.since }));
  return (all.data?.benefits ?? [])
    .filter((b) => sponsorName !== null && b.owner?.name === sponsorName && b.due.length > 0)
    .map((b) => ({ benefitId: b.id, title: b.title, period: b.due[0]!, since: dayAfter(b.due[0]!) }));
}

const dayAfter = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Block 5's rows of values due, after the questions: each its caption, its benefit and "Record a value", inert in the managers' preview. */
export function SponsorDueRows({ due, preview, first }: { due: readonly SponsorDue[]; preview: boolean; first: boolean }) {
  const t = useTheme();
  const [recording, setRecording] = useState<SponsorDue | null>(null);
  if (due.length === 0) return null;
  return (
    <>
      {due.map((d, i) => (
        <View key={d.benefitId} role="listitem" style={{ gap: space[2] }} testID="sponsor-benefit-due">
          <Text variant="caption" weight="500" tone="muted">
            {benefitDueCaption(t.locale, d.since)}
          </Text>
          <Text variant="body" weight="500" autoDirection>
            {d.title}
          </Text>
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={t.m.benefits.due.record} variant={first && i === 0 ? 'primary' : 'secondary'} disabled={preview} onPress={() => setRecording(d)} />
          </View>
        </View>
      ))}
      {recording ? <RecordSheet benefitId={recording.benefitId} period={recording.period} onClose={() => setRecording(null)} /> : null}
    </>
  );
}

