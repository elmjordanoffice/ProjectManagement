import { ScrollView, View } from 'react-native';
import { brand, layout, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, DeputyStone, IconButton, Material, Sheet, Text, web } from '../ui';
import { XIcon } from '../ui/icons';
import { DeputyLog } from '../living/DeputyLog';

/**
 * What Deputy will do, and the log of what it did on this project. Nothing here pretends to have
 * read the project.
 */
function DeputyBody({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: space[4] }}>
      <Text variant="body">{t.m.deputy.intro}</Text>
      <Card deputy>
        <View
          style={{
            flexDirection: 'row',
            gap: space[3],
            alignItems: 'flex-start',
          }}
        >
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
      <DeputyLog onOpen={onClose} />
    </View>
  );
}

/** The Deputy panel: floating glass on the end side of the desktop window, lit from below by Deputy's light. */
export function DeputyPanel({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  return (
    <Material variant="floating" level={3} borderRadius={radius.xl} style={{ flex: 1, width: layout.deputyPanelWidth }}>
      <View role="complementary" aria-label={t.m.deputy.title} style={{ flex: 1 }}>
        <View
          aria-hidden
          style={[
            {
              position: 'absolute',
              top: 0,
              start: space[8],
              end: space[8],
              height: 2,
              borderRadius: 1,
            },
            web({
              backgroundImage: `linear-gradient(90deg, transparent, ${brand.glow.join(', ')}, transparent)`,
            }),
          ]}
        />
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space[3],
            height: 64,
            paddingHorizontal: space[5],
          }}
        >
          <DeputyStone size={20} />
          <Text variant="title2" level={2} display style={{ flex: 1 }}>
            {t.m.deputy.title}
          </Text>
          <IconButton icon={XIcon} label={t.m.deputy.close} onPress={onClose} />
        </View>
        {/* The log grows with the project, so the panel's body scrolls under its title. */}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space[5], paddingTop: space[1], paddingBottom: space[5] }}>
          <DeputyBody onClose={onClose} />
        </ScrollView>
      </View>
    </Material>
  );
}

/** Deputy as a sheet, on phones and tablets. */
export function DeputySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  return (
    <Sheet open={open} onClose={onClose} title={t.m.deputy.title}>
      <DeputyBody onClose={onClose} />
    </Sheet>
  );
}
