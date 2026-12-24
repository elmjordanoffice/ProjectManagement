import { Platform, Text, View } from 'react-native';
import { FIGURE_GROWS, figureOf, LIGHT_FROM, type FigureSize } from '@almodeer/tokens';
import { figureFamily } from '../../theme/fonts';
import { domProps } from '../../ui/web';
import { heardAs } from '../Heard';
import { useLook } from '../look';
import { Words } from '../Words';
import type { FigureLineProps, FigureProps } from './contract';
import { figureParts } from './figureParts';
import { useTiled } from './look';

/** How far a large digit's own side bearing is taken back, so that it starts where the words over it do. */
const BEARING = 0.045;

/** A figure's letters in the reader's appearance, size and window. */
export function useFigure(size: FigureSize) {
  const { appearance, layout, window, scale } = useLook();
  const { size: own, tracking, weight } = figureOf(size, appearance, layout, window.height);
  const k = Platform.OS === 'web' ? Math.min(scale, FIGURE_GROWS) : 1;
  return { fontFamily: figureFamily(weight), fontSize: own * k, lineHeight: own * k, letterSpacing: own * k * tracking };
}

/** The digits themselves. They stand in a box of their own that reads left to right, or an Arabic page would open their spacing up. */
export function Digits({ children, size, colour }: { children: string; size: FigureSize; colour?: string }) {
  const { c } = useLook();
  const { fade } = useTiled();
  const letters = useFigure(size);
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

/** A large light number. A sum's currency stands small before it, and its last digits are fainter. */
export function Figure(props: FigureProps) {
  return (
    <View style={{ marginTop: props.size === 'sum' ? 12 : 8 }}>
      <Said {...props} />
    </View>
  );
}

function Said({ value, unit, size = 'tile' }: FigureProps) {
  const { fontSize } = useFigure(size);
  // A sum is drawn in pieces and heard as one: "SAR 3,908,654".
  const heard = heardAs(size === 'sum' ? [unit, value].filter(Boolean).join(' ') : null);
  return (
    <View accessible={heard.label ? true : undefined} aria-label={heard.label}>
      {heard.words}
      <View aria-hidden={heard.hidden} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        {unit ? (
          <Words as="note" weight="500" tone="mute" style={{ marginTop: fontSize * 0.06 }}>
            {unit}
          </Words>
        ) : null}
        <Digits size={size}>{value}</Digits>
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
