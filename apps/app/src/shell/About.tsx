import Constants from 'expo-constants';
import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { frameWords, interpolate } from '@almodeer/i18n';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { DeputyStone, Sheet, Text } from '../ui';
import { Logo } from './Logo';

/**
 * What Deputy does, worded for the reader: a team member hears only what it does for them (drafting their progress updates),
 * and a client or vendor representative that it is the project team's assistant and does nothing on their behalf. Everyone
 * else hears what it does on the project.
 */
function useDeputyText(): string[] {
  const { m } = useTheme();
  const { project, projectRole } = useSession();
  const d = m.deputy;
  if (!project) return [d.intro, d.promise];
  if (projectRole === 'team') return [d.teamIntro, d.teamNotYet, d.promise];
  if (projectRole === 'client_rep' || projectRole === 'vendor_rep') return [d.guestIntro, d.guestNotYet];
  return [d.intro, d.notYet, d.promise];
}

/** What Almodeer is, and what Deputy does and never does: from Settings, and from Deputy's panel. */
export function AboutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const deputy = useDeputyText();
  const version = Constants.expoConfig?.version ?? '';
  return (
    <Sheet open={open} onClose={onClose} title={t.m.about.title} width={480}>
      <View style={{ gap: space[6], paddingVertical: space[4] }}>
        <View style={{ alignItems: 'center', gap: space[4] }}>
          <Logo width={t.locale === 'ar' ? 160 : 220} />
          <Text variant="body" align="center">
            {t.m.about.body}
          </Text>
          <Text variant="footnote" tone="muted" align="center" tabular>
            {interpolate(t.m.about.version, { version })}
          </Text>
        </View>
        <View style={{ gap: space[3] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <DeputyStone size={16} />
            <Text variant="headline" level={3}>
              {frameWords(t.locale).deputy.how}
            </Text>
          </View>
          {deputy.map((words) => (
            <Text key={words} variant="body">
              {words}
            </Text>
          ))}
        </View>
      </View>
    </Sheet>
  );
}
