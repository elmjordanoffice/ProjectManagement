import { useCallback, useContext, useLayoutEffect, useRef, type ComponentRef } from 'react';
import { View, type ViewProps } from 'react-native';
import { DrawnContext } from '../theme/sheet';
import { isWeb } from './web';

export interface Size {
  width: number;
  height: number;
}

/**
 * A view that tells its size before it is seen. A browser says `onLayout` through a timer, a few frames after the page is
 * painted, so what is set by it would come after the page and push down what is under it. Its size is therefore read in
 * the frame it is laid out in; `onLayout` still tells every later change,
 * but for a sheet that is printed, for which it is read again. The apps lay a view out before they show it.
 */
export function Measured({ onSize, ...rest }: Omit<ViewProps, 'onLayout'> & { onSize: (size: Size) => void }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const told = useRef(onSize);
  useContext(DrawnContext);
  useLayoutEffect(() => {
    told.current = onSize;
    const part = isWeb ? (ref.current as unknown as HTMLElement | null) : null;
    if (part) onSize({ width: part.offsetWidth, height: part.offsetHeight });
  });
  return <View ref={ref} {...rest} onLayout={useCallback((e: { nativeEvent: { layout: Size } }) => told.current(e.nativeEvent.layout), [])} />;
}
