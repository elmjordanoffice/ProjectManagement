import type { ReactNode } from 'react';
import { Platform, Text, View } from 'react-native';
import { FIGURE_GROWS, figureOf, LIGHT_FROM, type FigureSize } from '@almodeer/tokens';
import { figureFamily } from '../../theme/fonts';
import { domProps } from '../../ui/web';
import { heardAs } from '../Heard';
import { useLook } from '../look';
import { Words } from '../Words';
import type { FigureLineProps, FigureProps } from './contract';
import { figureParts, figureWidth } from './figureParts';
import { useTiled } from './look';
import { useTileRoom } from './Tile';

/** How far a large digit's own side bearing is taken back, so that it starts where the words over it do. */
const BEARING = 0.045;

/** A sum and its currency in the order that the language says them: "SAR 960,000", «960,000 ريال». */
export function Beside({ unit, children }: { unit: ReactNode; children: ReactNode }) {
  const { locale } = useLook();
  return locale === 'ar' ? (
    <>
      {children}
      {unit}
    </>
  ) : (
    <>
      {unit}
      {children}
    </>
  );
}

/** A figure's letters in the reader's appearance, size and window, and never wider than the tile they are in. */
function useFigure(size: FigureSize, value: string) {
  const { appearance, layout, window, scale } = useLook();
  const room = useTileRoom();
  const { size: own, tracking, weight } = figureOf(size, appearance, layout, window.height);
  const k = Platform.OS === 'web' ? Math.min(scale, FIGURE_GROWS) : 1;
  const fontSize = Math.min(own * k, room.width / figureWidth(value));
  // A long one in a narrow tile may come out too small to be light.
  return { fontFamily: figureFamily(fontSize < LIGHT_FROM && weight === '300' ? '400' : weight), fontSize, lineHeight: fontSize, letterSpacing: fontSize * tracking };
}

/** The digits themselves. They stand in a box of their own that reads left to right, or an Arabic page would open their spacing up. */
export function Digits({ children, size, colour }: { children: string; size: FigureSize; colour?: string }) {
  const { c } = useLook();
  const { fade } = useTiled();
  const letters = useFigure(size, children);
  const { strong, faint } = size === 'sum' ? figureParts(children) : { strong: children, faint: '' };
  return (
    <View style={{ direction: 'ltr', flexShrink: 0, marginStart: letters.fontSize < LIGHT_FROM ? 0 : -letters.fontSize * BEARING }}>
      <Text {...domProps({ dir: 'ltr', lang: 'en' })} maxFontSizeMultiplier={FIGURE_GROWS} style={[letters, { color: colour ?? c.ink, textAlign: 'left', fontVariant: ['tabular-nums'] }]}>
        {strong}
        {faint ? <Text style={{ color: fade }}>{faint}</Text> : null}
      </Text>
    </View>
  );
}

/** A large light number. A sum's currency stands small beside it, where the language says it, and its last digits are fainter. */
export function Figure(props: FigureProps) {
  return (
    <View style={{ marginTop: props.size === 'sum' ? 12 : 8 }}>
      <Said {...props} />
    </View>
  );
}

function Said({ value, unit, size = 'tile' }: FigureProps) {
  const { locale } = useLook();
  const { fontSize } = useFigure(size, value);
  // A sum is drawn in pieces and heard as one: "SAR 3,908,654", «3,908,654 ريالًا».
  const heard = heardAs(size === 'sum' ? (locale === 'ar' ? [value, unit] : [unit, value]).filter(Boolean).join(' ') : null);
  return (
    <View accessible={heard.label ? true : undefined} aria-label={heard.label}>
      {heard.words}
      <View aria-hidden={heard.hidden} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: 8 }}>
        <Beside
          unit={
            unit ? (
              <Words as="note" weight="500" tone="mute" style={{ marginTop: fontSize * 0.06 }}>
                {unit}
              </Words>
            ) : null
          }
        >
          <Digits size={size}>{value}</Digits>
        </Beside>
      </View>
    </View>
  );
}

const TONES = { ink: 'ink', late: 'lateInk', risk: 'riskInk' } as const;

/** A tile's number, what it counts beside it, and one quieter line. */
export function FigureLine({ value, words, tone = 'ink', note }: FigureLineProps) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 10, rowGap: 6, marginTop: 8 }}>
      <Digits size="tile">{value}</Digits>
      <View style={{ paddingBottom: 5, flexShrink: 1 }}>
        <Words as="note" weight="600" tone={TONES[tone]}>
          {words}
        </Words>
        {note ? (
          <Words as="note" tone="mute">
            {note}
          </Words>
        ) : null}
      </View>
    </View>
  );
}
