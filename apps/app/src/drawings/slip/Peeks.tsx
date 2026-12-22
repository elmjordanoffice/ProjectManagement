import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { isoOfDay, type SlipPeek } from '@almodeer/charts';
import { slipDated, slipText, slipWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { useLook } from '../../kit/look';
import { Target } from '../../kit/Target';
import { isWeb } from '../../ui/web';
import type { SlipHand } from './facts';
import { Bits } from './said';

/** A finger's target, round the mark in its middle. */
const REACH = 44;
/** The words stand this far over the mark's middle. */
const OVER = 12;

/** The plan's landings between today and go-live, whose dates are said when one is pointed at, reached with the keyboard or pressed. */
export function Peeks({ of, hand, width }: { of: readonly SlipPeek[]; hand: SlipHand; width: number }) {
  const [pressed, setPressed] = useState<number | null>(null);
  const [put, setPut] = useState<number | null>(null);
  const { at, open } = hand;
  const w = slipWords(at.locale);
  return of.map(({ i, on, x, y }) => {
    const says = slipDated(at, isoOfDay(on), ['plan']);
    return (
      <Target
        key={i}
        to={{ onPress: () => { setPut(null); setPressed(pressed === i ? null : i); } }}
        aria-label={`${open[i]!.name}${w.then}${slipText(says)}`}
        onHoverIn={() => setPut(null)}
        onFocus={() => setPut(null)}
        onBlur={() => setPressed(null)}
        style={{ position: 'absolute', start: x - REACH / 2, top: y - REACH / 2, width: REACH, height: REACH, borderRadius: REACH / 2 }}
      >
        {({ hovered, focused }) => ((hovered || focused || pressed === i) && put !== i ? <Tip at={x} width={width} of={says} onPut={() => { setPut(i); setPressed(null); }} /> : null)}
      </Target>
    );
  });
}

/** A word over a mark. It keeps inside the drawing, and Escape puts it away. */
function Tip({ at, width, of, onPut }: { at: number; width: number; of: ReturnType<typeof slipDated>; onPut: () => void }) {
  const { c, float } = useLook();
  const [own, setOwn] = useState<number | null>(null);
  useEffect(() => {
    if (!isWeb) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onPut();
    };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [onPut]);
  const start = Math.max(0, Math.min(at - (own ?? 0) / 2, width - (own ?? 0)));
  return (
    <View aria-hidden style={{ position: 'absolute', bottom: REACH / 2 + OVER, start: start - at + REACH / 2, width: Math.min(width, 420), alignItems: 'flex-start', opacity: own === null ? 0 : 1 }}>
      <View onLayout={(e) => setOwn(e.nativeEvent.layout.width)} style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: corners.field, backgroundColor: c.raised, boxShadow: `0px 0px 0px 1px ${c.glassEdge}, ${float}` }}>
        <Bits of={of} />
      </View>
    </View>
  );
}
