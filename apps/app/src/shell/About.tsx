import Constants from 'expo-constants';
import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import { useTheme } from '../theme/ThemeProvider';
import { Sheet, Text } from '../ui';
import { Logo } from './Logo';

export function AboutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const version = Constants.expoConfig?.version ?? '';
  return (
    <Sheet open={open} onClose={onClose} title={t.m.about.title} width={440}>
      <View style={{ alignItems: 'center', gap: space[4], paddingVertical: space[4] }}>
        <Logo width={t.locale === 'ar' ? 160 : 220} />
        <Text variant="body" align="center">
          {t.m.about.body}
        </Text>
        <Text variant="footnote" tone="muted" align="center" tabular>
          {interpolate(t.m.about.version, { version })}
        </Text>
      </View>
    </Sheet>
  );
}
