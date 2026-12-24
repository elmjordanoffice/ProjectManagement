import { useState } from 'react';
import type { StyleName } from '@almodeer/tokens';
import { Target, useLook, type TargetNode } from '../../kit';
import { usePlace } from '../../kit/parts/landing';
import { Icon } from '../../ui/Icon';
import { PencilSimpleIcon } from '../../ui/icons';

/** The way into a part of a sheet. It stands in a line of this style and makes it no taller. */
export function Pencil({ label, shown, onPress, landing, line = 'name' }: { label: string; /** With a pointer it shows once someone is there. */ shown: boolean; onPress: () => void; landing: string; line?: StyleName }) {
  const { c, letters, layout, scale } = useLook();
  const node = usePlace<TargetNode>(landing);
  const [on, setOn] = useState(false);
  return (
    <Target
      ref={node}
      to={{ onPress }}
      aria-label={label}
      onFocus={() => setOn(true)}
      onBlur={() => setOn(false)}
      style={({ hovered }) => ({ width: 44, height: 44, marginVertical: (letters(line).lineHeight - 44) / 2, marginEnd: layout === 'phone' ? -12 : -13, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: hovered ? c.hover : undefined, opacity: shown || on ? 1 : 0 })}
    >
      {({ hovered }) => <Icon icon={PencilSimpleIcon} size={18 * Math.min(scale, 1.4)} color={hovered ? c.ink : c.mute} />}
    </Target>
  );
}
