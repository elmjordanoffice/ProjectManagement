import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { isoOfDay, type SlipPeek } from '@almodeer/charts';
import { slipDated, slipText, slipWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Glass } from '../../kit/frame/Glass';
import { Target } from '../../kit/Target';
import { isWeb } from '../../ui/web';
import type { SlipHand } from './facts';
import { Bits } from './said';

/** Half a finger's target, on each side of its mark. */
const REACH = 22;
/** The words stand this far over the mark's middle. */
const OVER = 12;

/**
 * How far each mark is pressed from its middle. Where two stand closer than a target is wide, each answers half way to the
 * other, along the side on which they stand further apart; the list gives every one of them a line of its own.
 */
function reachOf(mark: SlipPeek, all: readonly SlipPeek[]) {
  const reach = { before: REACH, after: REACH, over: REACH, under: REACH };
  for (const { i, x, y } of all) {
    if (i === mark.i) continue;
    const [across, down] = [x - mark.x, y - mark.y];
    const side = Math.abs(across) >= Math.abs(down) ? (across > 0 ? 'after' : 'before') : down > 0 ? 'under' : 'over';
    reach[side] = Math.min(reach[side], Math.max(Math.abs(across), Math.abs(down)) / 2);
  }
  return reach;
}

/** The plan's landings between today and go-live, whose dates are said when one is pointed at, reached with the keyboard or pressed. */
export function Peeks({ of, hand, width }: { of: readonly SlipPeek[]; hand: SlipHand; width: number }) {
  const [pressed, setPressed] = useState<number | null>(null);
  const [put, setPut] = useState<number | null>(null);
  const { at, open } = hand;
  const w = slipWords(at.locale);
  return of.map((mark) => {
    const { i, on, x, y } = mark;
    const says = slipDated(at, isoOfDay(on), ['plan']);
    const { before, after, over, under } = reachOf(mark, of);
    return (
      <Target
        key={i}
        to={{ onPress: () => { setPut(null); setPressed(pressed === i ? null : i); } }}
        aria-label={`${open[i]!.name}${w.of}${slipText(says)}`}
        onHoverIn={() => setPut(null)}
        onFocus={() => setPut(null)}
        onBlur={() => setPressed(null)}
        style={{ position: 'absolute', start: x - before, top: y - over, width: before + after, height: over + under, borderRadius: Math.min(before + after, over + under) / 2 }}
      >
        {({ hovered, focused }) => ((hovered || focused || pressed === i) && put !== i ? <Tip at={x} before={before} under={under} width={width} of={says} onPut={() => { setPut(i); setPressed(null); }} /> : null)}
      </Target>
    );
  });
}

/** A word over a mark. It keeps inside the drawing, and Escape puts it away. */
function Tip({ at, before, under, width, of, onPut }: { at: number; /** How far its button reaches before the mark and under it. */ before: number; under: number; width: number; of: ReturnType<typeof slipDated>; onPut: () => void }) {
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
    <View aria-hidden style={{ position: 'absolute', bottom: under + OVER, start: start - at + before, width: Math.min(width, 420), alignItems: 'flex-start', opacity: own === null ? 0 : 1 }}>
      <Glass kind="panel" radius={corners.field} onLayout={(e) => setOwn(e.nativeEvent.layout.width)} inner={{ paddingVertical: 6, paddingHorizontal: 12 }}>
        <Bits of={of} />
      </Glass>
    </View>
  );
}
