import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import type { LayoutChangeEvent, View } from 'react-native';
import { useWidthOnPaper } from '../../theme/sheet';

/**
 * A width as it really is. Until it has been measured it is what it should be, so nothing jumps once it is known, and
 * after a change of the window it is that again until the next measure.
 *
 * A new size can reach the layout before it reaches the page. What is measured then belongs to the width before, and no
 * other measure would follow, so one is asked for whenever the width it should be has changed.
 */
export function useRealWidth(expected: number) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [measured, setMeasured] = useState<{ of: number; width: number } | null>(null);
  const keep = useCallback(
    (now: number) => {
      if (now <= 0) return;
      setMeasured((was) => {
        // As wide as it should be, or a part of a point wider.
        if (now >= expected && now < expected + 1) return null;
        return was?.of === expected && was.width === now ? was : { of: expected, width: now };
      });
    },
    [expected],
  );
  useEffect(() => ref.current?.measure((_x, _y, width) => keep(Math.floor(width))), [keep]);
  useWidthOnPaper(ref, keep);
  const onLayout = (e: LayoutChangeEvent) => keep(Math.floor(e.nativeEvent.layout.width));
  return { width: measured?.of === expected ? measured.width : expected, ref, onLayout };
}
