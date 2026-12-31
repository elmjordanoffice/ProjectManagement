import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { corners } from '@almodeer/tokens';
import { useLook } from '../kit/look';
import { isWeb, web } from '../ui/web';
import type { Bubble } from './bubble';
import { BUBBLE } from './carry';
import { mark } from './mark';
import { runs, type Faces } from './type';

/** What the bubble over a bar in the hand says. */
export interface Told {
  /** The task that is moved. */
  id: string;
  /** The days it would take. */
  days: string;
  /** How far that is from where it stood, and where go-live then stands. */
  by: string;
  live: { words: string; late: boolean } | null;
}

const { width: WIDE, height: HIGH } = BUBBLE.neck;
/** From the bubble's edge, which it widens into, down to the drop that holds the bar and up again. */
const NECK = 'M0 0C13 0 19 3 21.5 9C22.5 17 33.5 17 34.5 9C37 3 43 0 56 0';

/** The day under the hand while a bar is moved. Where it stands is the hand's, every frame (`bubble.ts`); what it says changes with the day. */
export function DateBubble({ told, faces, bubble }: { told: Told; faces: Faces; bubble: Bubble }) {
  const { c, dir, still, float, scale } = useLook();
  const box = useRef<ComponentRef<typeof View>>(null);
  // It never grows narrower under the hand.
  const widest = useRef({ id: '', width: 0 });
  const by = told.live ? `${told.by} · ${told.live.words}` : told.by;
  const wide = Math.ceil((Math.max(faces.wide(told.days, 'note', '600'), faces.wide(by, 'small', '500')) + 44) / 8) * 8;
  const width = widest.current.id === told.id ? Math.max(widest.current.width, wide) : wide;
  useLayoutEffect(() => {
    widest.current = { id: told.id, width };
    if (isWeb && box.current) bubble.stands(box.current as unknown as HTMLElement, still);
  });
  // Said while it still stands there: what goes is seen a moment longer than the page keeps it.
  useLayoutEffect(() => () => bubble.goes(), [bubble]);
  const layer = [{ position: 'absolute' as const, width, height: 56 * scale }, web({ top: 0, transformOrigin: '0 0', willChange: 'transform, translate, scale' })];
  const small = { ...faces.of('small', '500', faces.locale), textAlign: 'center' as const, writingDirection: dir };
  return (
    // Its places are counted from the window's left in either language, as the pointer's are.
    <View ref={box} aria-hidden pointerEvents="none" style={[{ position: 'absolute', zIndex: 8 }, web({ inset: 0, direction: 'ltr' })]}>
      <View {...mark({ bubble: 'ground' })} style={[...layer, { borderRadius: corners.full, backgroundColor: c.raised, boxShadow: `0px 0px 0px 1px ${c.hair}, ${float}` }]} />
      <View {...mark({ bubble: 'neck' })} style={[...layer, { width: WIDE, height: HIGH }]}>
        <Svg width={WIDE} height={HIGH} viewBox={`0 0 ${WIDE} ${HIGH}`} style={web({ overflow: 'visible' })}>
          <Path d={`${NECK}V-2H0Z`} fill={c.raised} />
          <Path d={NECK} fill="none" stroke={c.hair} strokeWidth={1} />
        </Svg>
      </View>
      <View {...mark({ bubble: 'words' })} style={[...layer, { justifyContent: 'center', direction: dir }]}>
        <Text style={[{ ...faces.of('note', '600', faces.locale), color: c.ink, textAlign: 'center', writingDirection: dir }, web({ whiteSpace: 'nowrap' })]}>{runs(faces, told.days, 'note', '600')}</Text>
        <Text style={[small, { color: c.mute }, web({ whiteSpace: 'nowrap' })]}>
          {runs(faces, told.by, 'small', '500')}
          {told.live ? (
            <>
              {' · '}
              <Text style={{ color: told.live.late ? c.lateInk : c.mute }}>{runs(faces, told.live.words, 'small', '500')}</Text>
            </>
          ) : null}
        </Text>
      </View>
    </View>
  );
}
