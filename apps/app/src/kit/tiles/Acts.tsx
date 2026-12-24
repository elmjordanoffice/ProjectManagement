import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import type { Press } from '../hand';
import { useLook } from '../look';
import { usePlace } from '../parts/landing';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import type { ThirdProps, TileActsProps } from './contract';

/** A tile's own actions, on its foot whatever stands over them. The orange one is only on the lead tile. */
export function TileActs({ children }: TileActsProps) {
  return <View style={{ marginTop: 'auto', paddingTop: 20, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>{children}</View>;
}

/** The way to put a thing off. */
export function Third({ children, said, landing, ...to }: ThirdProps) {
  const { c } = useLook();
  const node = usePlace<TargetNode>(landing, { leaves: true });
  return (
    <Target ref={node} to={to as Press} aria-label={said} gives style={({ hovered }) => ({ maxWidth: '100%', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: corners.full, backgroundColor: hovered ? c.hover : undefined })}>
      {({ hovered }) => (
        <Words weight="600" tight tone={hovered ? 'ink' : 'mute'}>
          {children}
        </Words>
      )}
    </Target>
  );
}
