import { View } from 'react-native';
import { layout, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, DeputyStone, IconButton, Sheet, Text } from '../ui';
import { XIcon } from '../ui/icons';

/**
 * Deputy in Phase 0: it says what it will do and that it has not started. Nothing here pretends to
 * have read the project.
 */
function DeputyBody() {
  const t = useTheme();
  return (
    <View style={{ gap: space[4] }}>
      <Text variant="body">{t.m.deputy.intro}</Text>
      <Card deputy>
        <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
          <View style={{ paddingTop: 6 }}>
            <DeputyStone size={18} />
          </View>
          <Text variant="body" style={{ flex: 1 }}>
            {t.m.deputy.notYet}
          </Text>
        </View>
      </Card>
      <Text variant="footnote" tone="muted">
        {t.m.deputy.promise}
      </Text>
    </View>
  );
}

/** The Deputy panel on the end side of the desktop window. */
export function DeputyPanel({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  return (
    <View
      role="complementary"
      aria-label={t.m.deputy.title}
      style={{ width: layout.deputyPanelWidth, borderStartWidth: 1, borderStartColor: t.c.line, backgroundColor: t.c.bg }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], height: 52, paddingHorizontal: space[4] }}>
        <DeputyStone size={18} />
        <Text variant="headline" level={2} style={{ flex: 1 }}>
          {t.m.deputy.title}
        </Text>
        <IconButton icon={XIcon} label={t.m.deputy.close} onPress={onClose} />
      </View>
      <View style={{ paddingHorizontal: space[4], paddingTop: space[2] }}>
        <DeputyBody />
      </View>
    </View>
  );
}

/** Deputy as a sheet, on phones and tablets. */
export function DeputySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  return (
    <Sheet open={open} onClose={onClose} title={t.m.deputy.title}>
      <DeputyBody />
    </Sheet>
  );
}
