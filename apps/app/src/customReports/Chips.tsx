/**
 * Choice chips for the custom report form: each a pill that is chosen or not, several at once or one
 * of a set. They are neutral, as segmented controls are: a chosen chip is outlined in ink and carries
 * a check mark, so its state never rests on colour, and orange stays for the one main action.
 */
import { View } from 'react-native';
import { corner, radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, Press, Text } from '../ui';
import { CheckIcon } from '../ui/icons';

export interface Chip<T extends string> {
  value: T;
  label: string;
  /** A chip that cannot be chosen now, such as a fourth measure. */
  disabled?: boolean;
}

export function Chips<T extends string>({
  label,
  chips,
  chosen,
  onToggle,
  single,
  hint,
}: {
  label: string;
  chips: Chip<T>[];
  chosen: readonly T[];
  onToggle: (value: T) => void;
  /** One of the set at a time: the chips are radio buttons. */
  single?: boolean;
  hint?: string;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space[2], flexWrap: 'wrap' }}>
        <Text variant="footnote" weight="600">
          {label}
        </Text>
        {hint ? (
          <Text variant="footnote" tone="muted">
            {hint}
          </Text>
        ) : null}
      </View>
      <View role={single ? 'radiogroup' : 'group'} aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        {chips.map((c) => {
          const on = chosen.includes(c.value);
          const off = !!c.disabled && !on;
          return (
            <Press
              key={c.value}
              role={single ? 'radio' : 'checkbox'}
              aria-checked={on}
              aria-disabled={off || undefined}
              aria-label={c.label}
              disabled={off}
              onPress={() => onToggle(c.value)}
              style={({ hovered }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                minHeight: t.touch ? 44 : 32,
                paddingHorizontal: space[3],
                borderRadius: radius.pill,
                ...corner,
                borderWidth: on ? 1.5 : 1,
                borderColor: on ? t.c.ink : t.c.controlLine,
                backgroundColor: on ? t.c.fill : hovered && !off ? t.c.glassHover : 'transparent',
                opacity: off ? 0.45 : 1,
              })}
            >
              {on ? <Icon icon={CheckIcon} size={14} color={t.c.ink} /> : null}
              <Text variant="footnote" weight={on ? '600' : '400'} autoDirection>
                {c.label}
              </Text>
            </Press>
          );
        })}
      </View>
    </View>
  );
}
