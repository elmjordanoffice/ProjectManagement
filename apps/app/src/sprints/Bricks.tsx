import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';
import { layBricks, layStrip, shareBar, type Bricks as Laid, type StripItem } from '@almodeer/charts';
import { Shapes } from '../drawings';
import { useLook } from '../kit/look';
import { Measured } from '../ui/Measured';

function Picture({ of }: { of: Laid }) {
  const { rtl } = useLook();
  return (
    <View aria-hidden style={[{ width: of.width, height: of.height, flexShrink: 0 }, rtl ? { transform: [{ scaleX: -1 }] } : null]}>
      <Svg width={of.width} height={of.height} viewBox={`0 0 ${of.width} ${of.height}`}>
        <Shapes of={of.shapes} />
      </Svg>
    </View>
  );
}

const SIZE = { width: 12, height: 12 };

/** One item's points: a brick for each, solid once it is done. The figure always stands beside them. */
export function Bricks({ points, done, room = 150, size = SIZE }: { points: number | null; done: boolean; /** The most they may take. */ room?: number; size?: { width: number; height: number } }) {
  const { scale } = useLook();
  const [wide, tall] = [size.width, size.height].map((px) => Math.round(px * Math.min(1.5, scale))) as [number, number];
  const laid = useMemo(() => (points === null ? null : layBricks(points, done, { room, size: wide, height: tall })), [points, done, room, wide, tall]);
  return laid ? <Picture of={laid} /> : null;
}

/** Between the strip and the words before it. */
const APART = 8;

/**
 * The whole sprint in one strip, a run of bricks for each item, what is done first. Where the work is counted in items it
 * is a bar filled as far as they are done, because a brick is a point and nothing else. With words before it, the two
 * stand together at the line's end.
 */
export function Strip({ items, points, most = 460, words }: { items: readonly StripItem[]; /** The work is counted in points. */ points: boolean; most?: number; words?: ReactNode }) {
  const [room, setRoom] = useState(0);
  const [said, setSaid] = useState(0);
  const laid = useMemo(() => {
    const width = Math.min(room - (words ? said + APART : 0), most);
    if (width <= 0 || (words && !said)) return null;
    return points ? layStrip(items, width) : shareBar(items.length ? items.filter((i) => i.done).length / items.length : 0, Math.min(width, 280));
  }, [items, points, room, most, said, words]);
  return (
    <Measured onSize={({ width }) => setRoom(Math.floor(width))} style={{ alignSelf: 'stretch', minHeight: 14, flexDirection: 'row', alignItems: 'center', gap: APART, justifyContent: words ? 'flex-end' : 'flex-start' }}>
      {words ? <Measured onSize={({ width }) => setSaid(Math.ceil(width))}>{words}</Measured> : null}
      {laid ? <Picture of={laid} /> : null}
    </Measured>
  );
}
