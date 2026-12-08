/**
 * Choosing people of the project, by party: each a row that toggles, read out as a checkbox. The
 * decision log's people involved and agreed with, and who a client request came from.
 */
import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { usePeople } from '../screens/hooks';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Press, Text } from '../ui';
import { CheckSquareIcon, SquareIcon } from '../ui/icons';

export function PeoplePicker({ label, value, onChange, parties }: { label: string; value: readonly string[]; onChange: (ids: string[]) => void; parties?: (kind: string) => boolean }) {
  const t = useTheme();
  const people = usePeople();
  const groups = (people.data?.parties ?? []).filter((p) => (parties ? parties(p.kind) : true) && p.people.length > 0);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  return (
    <View role="group" aria-label={label} style={{ gap: space[2] }}>
      <Text variant="footnote" weight="600">
        {label}
      </Text>
      {groups.map((party) => (
        <View key={party.id} style={{ gap: space[1] }}>
          <Text variant="caption" tone="muted">
            {party.name}
          </Text>
          {party.people.map((p) => {
            const on = value.includes(p.id);
            return (
              <Press
                key={p.id}
                role="checkbox"
                aria-checked={on}
                aria-label={p.name}
                onPress={() => toggle(p.id)}
                style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: t.touch ? 44 : 32, paddingHorizontal: space[2], borderRadius: 6, backgroundColor: hovered ? t.c.glassHover : 'transparent' })}
              >
                <Icon icon={on ? CheckSquareIcon : SquareIcon} size={20} color={on ? t.c.ink : t.c.inkMuted} />
                <Text variant="body">{p.name}</Text>
              </Press>
            );
          })}
        </View>
      ))}
    </View>
  );
}
