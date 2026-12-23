/**
 * Today's warning, for the project manager and the co-manager (docs/reports-and-sponsor.md section
 * 10): before the rule changes what the sponsor sees, Today says so, naming the day the change takes
 * effect and what would keep it from happening. A change for the better is a plain line, with no
 * warning colour. "See why" opens the status's reasons; "Add a note for {sponsor}" opens the note,
 * for the project manager. The warning sits in the card slot step 3b reserved above the three things,
 * and counts as one item in their Today ring while it shows.
 */
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { atAGlanceLine, interpolate, updatedLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, PressLink, Stone, Text } from '../ui';
import { WarningIcon } from '../ui/icons';
import { Icon } from '../ui/Icon';
import { PAGE_HREF } from '../shell/nav';
import { useStatus, useWarning } from './data';
import { statusTone, warningText } from './words';

export function WarningCard() {
  const t = useTheme();
  const router = useRouter();
  const { projectRole } = useSession();
  const warning = useWarning();
  const { worse, better } = warningText(t.locale, warning.data);
  const w = t.m.reporting.warning;
  if (!worse && !better) return null;
  const sponsor = warning.data?.sponsorName ?? null;
  if (!worse) {
    return (
      <Text variant="body" tone="muted" testID="sponsor-better">
        {better}
      </Text>
    );
  }
  return (
    <Card>
      <View style={{ gap: space[3] }} testID="sponsor-warning">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Icon icon={WarningIcon} size={20} color={t.c.redInk} />
          <Text variant="headline" level={2}>
            {t.m.sponsor.warning.heading}
          </Text>
        </View>
        <Text variant="body" testID="sponsor-warning-line">
          {worse}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Button label={w.seeWhy} variant="secondary" size="small" onPress={() => router.push(PAGE_HREF.sponsorView as Href)} />
          {projectRole === 'manager' ? (
            <Button
              label={sponsor ? interpolate(w.addNote, { sponsor }) : t.m.sponsor.note.add}
              variant="quiet"
              size="small"
              onPress={() => router.push(PAGE_HREF.sponsorView as Href)}
            />
          ) : null}
        </View>
      </View>
    </Card>
  );
}

/**
 * "What the sponsor sees: At risk, since 8 March 2027.", the managers' line in the project at a
 * glance, with the status's stone before it and when it was updated under it; it opens Report → What
 * the sponsor sees, where "Why" and how the status is set are.
 */
export function SponsorSeesLine() {
  const t = useTheme();
  const status = useStatus();
  if (!status.data || status.data.reader !== 'manager') return null;
  const s = status.data;
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <Stone tone={statusTone(s.shown)} />
        <PressLink href={PAGE_HREF.sponsorView} style={{ alignSelf: 'flex-start', paddingVertical: space[1], flexShrink: 1 }}>
          <Text variant="body" tone="link" testID="sponsor-sees-line">
            {atAGlanceLine(t.locale, s.shown, s.since, s.forecast)}
          </Text>
        </PressLink>
      </View>
      <Text variant="caption" weight="500" tone="muted" tabular testID="sponsor-sees-updated">
        {updatedLine(t.locale, s.updated.at, s.timeZone, s.updated.on)}
      </Text>
    </View>
  );
}
