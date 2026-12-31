import { useId, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { waitStones } from '@almodeer/charts';
import { formatNumber, type WaitWords } from '@almodeer/i18n';
import { marks } from '@almodeer/tokens';
import { Face } from '../../drawings';
import { Target, Unfolds, useLook, Words } from '../../kit';
import { useGround } from '../../kit/Ground';
import { useTiled } from '../../kit/tiles/look';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon, CaretUpIcon } from '../../ui/icons';
import { initialsOf } from '../../ui/initials';
import { domProps } from '../../ui/web';
import { SHOWN_FIRST, type Wait } from './lists';
import type { Piece } from './view';

/** What the rows of both lists are made of (docs/commitments.md section 5). */

/** Opens and folds what stands under it. It names how much that is, with what is drawn over its words. */
export function Opener({ words, id, open, onPress, over }: { words: string; id: string; open: boolean; onPress: () => void; over?: ReactNode }) {
  const { c } = useLook();
  return (
    <Target to={{ onPress }} aria-expanded={open} {...domProps({ 'aria-controls': open ? id : undefined })} style={{ alignSelf: 'flex-start', justifyContent: 'center', gap: 6, minHeight: 44, maxWidth: '100%' }}>
      {({ hovered }) => (
        <>
          {over}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Words as="note" tone={hovered ? 'ink' : 'mute'} style={{ flexShrink: 1 }}>
              {words}
            </Words>
            <Icon icon={open ? CaretUpIcon : CaretDownIcon} weight="bold" size={12} color={hovered ? c.ink : c.mute} />
          </View>
        </>
      )}
    </Target>
  );
}

const STONES = { width: 209, height: 6 } as const;

/** One stone for each task that waits. `most` is the most of any row on the page: the longer row is the one more waits for. */
export function Stones({ count, most }: { count: number; most: number }) {
  const { fade } = useTiled();
  const { rtl } = useLook();
  const { xs, stone, length, bar } = waitStones(count, most, STONES.width);
  return (
    <View aria-hidden style={{ width: length, height: STONES.height, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
      <Svg width={length} height={STONES.height}>
        {bar ? <Rect width={length} height={STONES.height} rx={STONES.height / 2} fill={fade} /> : null}
        {xs.map((x) => (
          <Rect key={x} x={x} width={stone} height={STONES.height} rx={Math.min(stone, STONES.height) / 2} fill={fade} />
        ))}
      </Svg>
    </View>
  );
}

/** What waits for a row, by a press on its number: the soonest first, and the rest by another. */
export function Behind({ w, of, open, id, onOpen }: { w: WaitWords; of: readonly Piece[]; open: boolean; id: string; onOpen: (id: string) => void }) {
  const more = useId();
  const [all, setAll] = useState(false);
  const first = of.slice(0, SHOWN_FIRST);
  const rest = of.slice(SHOWN_FIRST);
  const line = (piece: Piece) => (
    <View key={piece.id} role="listitem">
      <Target to={{ onPress: () => onOpen(piece.id) }} style={{ minHeight: 44, paddingVertical: 4, justifyContent: 'center' }}>
        {({ hovered }) => (
          <>
            <Words as="note" record style={hovered ? { textDecorationLine: 'underline' } : undefined}>
              {piece.name}
            </Words>
            {piece.owners.length > 0 ? (
              <Words as="small" tone="mute">
                {w.named(piece.owners.map((p) => p.name))}
              </Words>
            ) : null}
          </>
        )}
      </Target>
    </View>
  );
  return (
    <Unfolds open={open} id={id} style={{ paddingTop: 4 }}>
      <View role="list">{first.map(line)}</View>
      {rest.length > 0 ? (
        <>
          <Unfolds open={all} id={more} role="list">
            {rest.map(line)}
          </Unfolds>
          <Opener words={all ? w.less : w.moreOf(rest.length)} id={more} open={all} onPress={() => setAll(!all)} />
        </>
      ) : null}
    </Unfolds>
  );
}

/** The gap that a face cuts around itself out of the one it lies over. */
const CUT = 2;
/** How far one face lies over the next, where they stand on a line. With its cut it stops short of the widest two letters, a W and an M. */
const OVER = 3;
/** How much taller than wide two faces stand together, so that the lower one leaves the letters of the other whole. */
const STAGGER = 4;
/** How many stand on a line before the rest is a number. */
const FACES = 3;

interface FacesProps extends Pick<Wait, 'people' | 'parties'> {
  /** On a line, on the dark tile; a row has room for one, or for two that say there are several. */
  across?: boolean;
}

/** Whoever a row names. Their names stand beside them in words. */
export function Faces({ people, parties, across = false }: FacesProps) {
  const ground = useGround();
  const all = [...people.map((p) => ({ key: p.id, ...p })), ...parties.map((p) => ({ key: p.name, name: p.name, initials: initialsOf(p.name), side: SIDE[p.kind] ?? ('none' as const), photo: undefined }))];
  if (all.length < 2) return <Face initials={all[0]?.initials} side={all[0]?.side} photo={all[0]?.photo} size={across ? 'medium' : 'tile'} />;
  const size = marks.face[across ? 'close' : 'pair'];
  const apart = { borderRadius: size / 2, boxShadow: `0px 0px 0px ${CUT}px ${ground}` } as const;
  const face = ({ initials, side, photo }: (typeof all)[number]) => <Face initials={initials} side={side} photo={photo} size={across ? 'close' : 'pair'} />;
  if (across)
    return (
      <View aria-hidden style={{ flexDirection: 'row' }}>
        {all.slice(0, FACES).map((one, i) => (
          <View key={one.key} style={[apart, i ? { marginStart: -OVER } : null]}>
            {face(one)}
          </View>
        ))}
        {all.length > FACES ? <More count={all.length - FACES} size={size} style={[apart, { marginStart: -OVER }]} /> : null}
      </View>
    );
  const place = marks.face.tile;
  return (
    <View aria-hidden style={{ width: place, alignItems: 'center', gap: 2 }}>
      <View style={{ width: place, height: place + STAGGER }}>
        {face(all[0]!)}
        <View style={[apart, { position: 'absolute', end: 0, bottom: 0 }]}>{face(all[1]!)}</View>
      </View>
      {all.length > 2 ? <Count of={all.length - 2} /> : null}
    </View>
  );
}

function More({ count, size, style }: { count: number; size: number; style: StyleProp<ViewStyle> }) {
  const { c } = useLook();
  return (
    <View style={[style, { width: size, height: size, alignItems: 'center', justifyContent: 'center', backgroundColor: c.faceUs }]}>
      <Count of={count} colour={c.onFaceUs} />
    </View>
  );
}

/** "+2", the same way round in both languages. */
function Count({ of, colour }: { of: number; colour?: string }) {
  const { locale } = useLook();
  return (
    <Words as="small" weight="600" tone="mute" figures piece grows={1} style={{ writingDirection: 'ltr', ...(colour ? { color: colour } : null) }}>
      {`+${formatNumber(locale, of)}`}
    </Words>
  );
}

const SIDE: Partial<Record<string, 'client' | 'vendor'>> = { client: 'client', vendor: 'vendor' };
