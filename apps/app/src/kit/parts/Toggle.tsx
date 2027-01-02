import { View } from 'react-native';
import { web } from '../../ui/web';
import { edge, OWN_INKS } from '../edge';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import type { ToggleProps } from './contract';

const TRACK = { width: 46, height: 28 };
const KNOB = 20;

/** Something that is on or off, and takes effect at once. The whole line is pressed, and the place of the knob says which it is. */
export function Toggle({ label, note, on, onChange }: ToggleProps) {
  const { c, layout, still } = useLook();
  const moves = web({ transitionProperty: 'transform, background-color', transitionDuration: still ? '0ms' : '160ms' });
  const far = TRACK.width - KNOB - 8;
  return (
    <Target to={{ onPress: () => onChange(!on) }} role="switch" aria-checked={on} aria-label={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: layout === 'phone' ? 52 : 50, paddingVertical: 8 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words weight="500">{label}</Words>
        {note ? (
          <Words as="note" tone="mute">
            {note}
          </Words>
        ) : null}
      </View>
      <View style={[{ ...TRACK, borderRadius: TRACK.height / 2, padding: 4, justifyContent: 'center', backgroundColor: on ? c.ink : c.paper }, on ? null : edge(c.control), OWN_INKS, moves]}>
        <Knob far={on ? far : 0} colour={on ? c.paper : c.control} moves={moves} />
      </View>
    </Target>
  );
}

function Knob({ far, colour, moves }: { far: number; colour: string; moves: object }) {
  const { rtl } = useLook();
  return <View style={[{ width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: colour, transform: [{ translateX: rtl ? -far : far }] }, moves]} />;
}
