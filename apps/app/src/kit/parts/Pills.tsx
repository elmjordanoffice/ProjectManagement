import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { edge, OWN_INKS } from '../edge';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import type { PillProps, PillsProps } from './contract';
import { usePlace } from './landing';

/** What a list can be narrowed by, one kind of it together under its name. */
export function Pills({ label, children }: PillsProps) {
  return (
    <View role="group" aria-label={label} style={{ gap: 8 }}>
      <Words as="note" weight="600" heading={3}>
        {label}
      </Words>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
    </View>
  );
}

/** One thing to narrow by. Chosen, it is filled. */
export function Pill({ words, on, onPress, landing }: PillProps) {
  const { c } = useLook();
  const place = usePlace<TargetNode>(landing);
  return (
    <Target
      ref={place}
      to={{ onPress }}
      role="checkbox"
      aria-checked={on}
      style={({ hovered }) => [{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 8, borderRadius: corners.full, justifyContent: 'center', maxWidth: '100%' }, on ? [{ backgroundColor: c.ink }, OWN_INKS] : edge(hovered ? c.ink : c.control)]}
    >
      <Words as="note" weight="500" tone={on ? 'paper' : 'ink'}>
        {words}
      </Words>
    </Target>
  );
}
