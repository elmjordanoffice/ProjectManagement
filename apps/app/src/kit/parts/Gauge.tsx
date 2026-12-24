import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Measured } from '../../ui/Measured';
import { isWeb } from '../../ui/web';

/** How wide some things come out on a line of their own, in their order; null until each has been set. */
export function useWidths(count: number): { widths: readonly number[] | null; measure: (i: number, width: number) => void } {
  const [found, setFound] = useState<Readonly<Record<number, number>>>({});
  const measure = useCallback((i: number, width: number) => setFound((was) => (was[i] !== undefined && Math.abs(was[i] - width) < 0.5 ? was : { ...was, [i]: width })), []);
  const widths = Array.from({ length: count }, (_, i) => found[i]);
  return { widths: widths.every((w) => w !== undefined) ? (widths as number[]) : null, measure };
}

/** What is there to be measured and never seen: a check of what a reader sees passes it over by this mark. */
const UNSEEN = { 'aria-hidden': true, pointerEvents: 'none', ...(isWeb ? ({ dataSet: { gauge: '' } } as object) : null) } as const;

/** Keeps the width of what it holds and takes no height, so what stands in its place can change without moving what is beside it. */
export function Room({ children }: { children: ReactNode }) {
  return (
    <View {...UNSEEN} style={{ height: 0, overflow: 'hidden' }}>
      {children}
    </View>
  );
}

/** Sets things out of sight, each as wide as it wants to be, and says how wide that is. It takes no room, and a screen reader passes it over. */
export function Gauge({ of, measure }: { of: readonly ReactNode[]; measure: (i: number, width: number) => void }) {
  return (
    <View {...UNSEEN} style={{ height: 0, overflow: 'hidden' }}>
      <View style={{ width: 4000, opacity: 0 }}>
        {of.map((thing, i) => (
          <Measured key={i} onSize={({ width }) => measure(i, width)} style={{ alignSelf: 'flex-start' }}>
            {thing}
          </Measured>
        ))}
      </View>
    </View>
  );
}
