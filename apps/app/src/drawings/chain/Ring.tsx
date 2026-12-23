import { View } from 'react-native';
import { edge } from '../../kit/edge';
import { useLook } from '../../kit/look';
import { Target } from '../../kit/Target';
import { Icon, type IconComponent } from '../../ui/Icon';

/** A round button at the end of something that goes a step at a time. At the last step it is still reached, and says so. */
export function Ring({ icon, label, off, onPress, directional = false }: { icon: IconComponent; label: string; off: boolean; onPress: () => void; directional?: boolean }) {
  const { c } = useLook();
  return (
    <Target to={{ onPress }} off={off} gives aria-label={label} style={{ width: 44, height: 44, borderRadius: 22 }}>
      {({ hovered }) => (
        <View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 22 }, edge(hovered ? c.ink : c.control)]}>
          <Icon icon={icon} size={16} weight="bold" color={off ? c.planned : c.ink} directional={directional} />
        </View>
      )}
    </Target>
  );
}
