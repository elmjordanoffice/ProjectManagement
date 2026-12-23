import { useRef, useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, StyleProp, ViewStyle } from 'react-native';
import { web } from './web';

/** How far a scrolling area fades out at an end it can still scroll towards. */
const FADE = 32;

/**
 * Fades a scrolling area out at each end that still hides content, so what the edge cuts reads as
 * more to come rather than as a broken label: a sidebar's projects below Plan's ten sub-pages, a
 * tablet's sub-page row at the rail. A row laid out right to left scrolls from its right-hand start,
 * and the browser counts that offset below zero, so the distance from the start is the offset's size
 * in either direction. Spread `props` on the ScrollView and add `style` to its own.
 */
export function useScrollFade({ horizontal, rtl }: { horizontal: boolean; rtl?: boolean }): {
  props: {
    scrollEventThrottle: number;
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
    onLayout: (e: LayoutChangeEvent) => void;
    onContentSizeChange: (width: number, height: number) => void;
  };
  style: StyleProp<ViewStyle>;
} {
  const [ends, setEnds] = useState({ start: false, end: false });
  const size = useRef({ view: 0, content: 0, offset: 0 });
  const update = () => {
    const { view, content, offset } = size.current;
    const fromStart = Math.abs(offset);
    const next = { start: fromStart > 1, end: content - view - fromStart > 1 };
    setEnds((was) => (was.start === next.start && was.end === next.end ? was : next));
  };
  const towards = horizontal ? (rtl ? 'left' : 'right') : 'bottom';
  const mask = `linear-gradient(to ${towards}, transparent 0, #000 ${ends.start ? FADE : 0}px, #000 calc(100% - ${ends.end ? FADE : 0}px), transparent 100%)`;
  return {
    props: {
      scrollEventThrottle: 32,
      onScroll: (e) => {
        size.current.offset = horizontal ? e.nativeEvent.contentOffset.x : e.nativeEvent.contentOffset.y;
        update();
      },
      onLayout: (e) => {
        size.current.view = horizontal ? e.nativeEvent.layout.width : e.nativeEvent.layout.height;
        update();
      },
      onContentSizeChange: (width, height) => {
        size.current.content = horizontal ? width : height;
        update();
      },
    },
    style: ends.start || ends.end ? web({ maskImage: mask, WebkitMaskImage: mask }) : null,
  };
}
