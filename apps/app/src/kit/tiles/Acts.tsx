import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import type { Press } from '../hand';
import { useLook } from '../look';
import { usePlace } from '../parts/landing';
import { useFaded } from '../pictured';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import type { ThirdProps, TileActsProps } from './contract';
import { useBeside } from './Tile';

/** A tile's own actions, on its foot whatever stands over them, or at its end beside them (`Sides`). The orange one is only on the lead tile. */
export function TileActs({ children }: TileActsProps) {
  const beside = useBeside();
  return <View style={{ marginTop: 'auto', paddingTop: beside ? 0 : 20, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: beside ? 'flex-end' : undefined, columnGap: 14, rowGap: 8 }}>{children}</View>;
}

/** From its words to the edge of the ground a hand over it shows. That ground stands outside the line, so wherever the words begin one they begin at its edge. */
const OUT = 10;

/** The way to put a thing off. */
export function Third({ children, said, landing, ...to }: ThirdProps) {
  const { c } = useLook();
  const node = usePlace<TargetNode>(landing, { leaves: true });
  const faded = useFaded();
  return (
    <Target ref={node} to={to as Press} aria-label={said} gives style={({ hovered }) => [{ maxWidth: '100%', minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: OUT, marginHorizontal: -OUT, borderRadius: corners.full, backgroundColor: hovered ? c.hover : undefined }, faded]}>
      {({ hovered }) => (
        <Words weight="600" tight tone={hovered ? 'ink' : 'mute'}>
          {children}
        </Words>
      )}
    </Target>
  );
}
