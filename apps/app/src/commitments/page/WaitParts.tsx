import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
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

/** Up to three faces, one over the next, and how many more there are. */
const FACES = 3;
const OVER = 6;

interface FacesProps extends Pick<Wait, 'people' | 'parties'> {
  /** On a line, where there is room for one; else down the side of a row's own lines. */
  across?: boolean;
}

export function Faces({ people, parties, across = false }: FacesProps) {
  const { c, locale } = useLook();
  const ground = useGround();
  const all = [...people.map((p) => ({ key: p.id, ...p })), ...parties.map((p) => ({ key: p.name, name: p.name, initials: initialsOf(p.name), side: SIDE[p.kind] ?? ('none' as const), photo: undefined }))];
  if (all.length < 2) return <Face initials={all[0]?.initials} side={all[0]?.side} photo={all[0]?.photo} size={across ? 'medium' : 'tile'} />;
  const size = marks.face.small;
  const apart = { borderRadius: size / 2, boxShadow: `0px 0px 0px 2px ${ground}` } as const;
  const next = across ? { marginStart: -OVER } : { marginTop: -OVER };
  const more = all.length - FACES;
  return (
    <View aria-hidden style={{ width: across ? undefined : marks.face.tile, flexDirection: across ? 'row' : 'column', alignItems: 'center' }}>
      {all.slice(0, FACES).map(({ key, initials, side, photo }, i) => (
        <View key={key} style={[apart, i ? next : null]}>
          <Face initials={initials} side={side} photo={photo} size="small" />
        </View>
      ))}
      {more > 0 ? (
        <View style={[apart, next, { width: size, height: size, alignItems: 'center', justifyContent: 'center', backgroundColor: c.faceUs }]}>
          <Words as="small" weight="600" figures piece grows={1} style={{ color: c.onFaceUs, writingDirection: 'ltr' }}>
            {`+${formatNumber(locale, more)}`}
          </Words>
        </View>
      ) : null}
    </View>
  );
}
const SIDE: Partial<Record<string, 'client' | 'vendor'>> = { client: 'client', vendor: 'vendor' };
