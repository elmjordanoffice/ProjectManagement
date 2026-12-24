import { View } from 'react-native';
import { Target, useLook, Words } from '../../kit';
import { Icon } from '../../ui/Icon';
import { CheckSquareIcon, SquareIcon } from '../../ui/icons';

/** Several of a list, a tick for each. */
export function Ticks({ label, of, chosen, onChange }: { label: string; of: readonly { id: string; words: string }[]; chosen: readonly string[]; onChange: (chosen: string[]) => void }) {
  const { c, scale } = useLook();
  return (
    <View role="group" aria-label={label}>
      <Words as="note" weight="600" hidden style={{ marginBottom: 4 }}>
        {label}
      </Words>
      {of.map(({ id, words }) => {
        const on = chosen.includes(id);
        return (
          <Target key={id} role="checkbox" aria-checked={on} to={{ onPress: () => onChange(on ? chosen.filter((one) => one !== id) : [...chosen, id]) }} ring="inside" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
            <Icon icon={on ? CheckSquareIcon : SquareIcon} size={22 * scale} color={on ? c.ink : c.mute} weight={on ? 'fill' : 'regular'} />
            <Words record tight weight={on ? '600' : '400'} style={{ flexShrink: 1 }}>
              {words}
            </Words>
          </Target>
        );
      })}
    </View>
  );
}
