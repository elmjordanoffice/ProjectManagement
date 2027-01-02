/**
 * The shape of a page whose code is still on its way, over the page before it, which stays as it was underneath with its place
 * and its words. Nothing is seen of a short wait. The way back, or a press on something else, takes it away again.
 */
import { useEffect, type ComponentRef, type RefObject } from 'react';
import { View, type ScrollView } from 'react-native';
import { PageShape, type Shape } from '../kit';
import { useLongWait, Waited } from '../kit/longWait';
import { useWayBack } from '../kit/parts/wayBack';
import { useSlowPart } from './Missing';

export function Coming({ over, of, above, onBack }: {
  /** The page before. */
  over: RefObject<ComponentRef<typeof ScrollView> | null>;
  /** How the one that is coming begins. */
  of: Shape;
  /** What a phone's bar takes of it. */
  above: number;
  /** The person was still on the page before, and stays there. */
  onBack: (() => void) | null;
}) {
  const long = useLongWait();
  const slow = useSlowPart();
  useWayBack(long && onBack !== null, onBack ?? (() => undefined));
  useEffect(() => {
    const page = long ? (over.current?.getScrollableNode() as unknown as HTMLElement | undefined) : undefined;
    if (!page) return;
    const had = document.activeElement as HTMLElement | null;
    page.inert = true;
    return () => {
      page.inert = false;
      if (document.activeElement === document.body && had?.isConnected) had.focus({ preventScroll: true });
    };
  }, [long, over]);
  if (!long) return null;
  return (
    <View style={{ position: 'absolute', inset: 0 }}>
      <Waited.Provider value>
        <PageShape of={of} above={above}>
          {slow}
        </PageShape>
      </Waited.Provider>
    </View>
  );
}
