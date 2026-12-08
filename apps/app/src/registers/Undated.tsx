/**
 * The entries a date line cannot place, listed beside it under their own heading (section 12): an
 * assumption with no verify-by date, a message with no date. Each is a link that wraps, so a long
 * title stays whole on a phone instead of running past the card.
 */
import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Press, Text } from '../ui';

export function UndatedList({ heading, items, onOpen }: { heading: string; items: { id: string; label: string }[]; onOpen: (id: string) => void }) {
  const t = useTheme();
  if (items.length === 0) return null;
  return (
    <View style={{ gap: space[1] }}>
      <Text variant="footnote" weight="600">
        {heading}
      </Text>
      {items.map((item) => (
        <Press key={item.id} role="button" aria-label={item.label} onPress={() => onOpen(item.id)} style={{ alignSelf: 'stretch', paddingVertical: space[1], minHeight: t.touch ? 44 : 32, justifyContent: 'center' }}>
          {({ hovered }) => (
            <Text variant="footnote" weight="600" style={{ color: t.c.link, textDecorationLine: hovered ? 'underline' : 'none' }}>
              {item.label}
            </Text>
          )}
        </Press>
      ))}
    </View>
  );
}
