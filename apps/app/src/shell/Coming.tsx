/**
 * The shape of a page whose code is still on its way, over the page before it, which stays as it was underneath with its place
 * and its words. Nothing is seen of a short wait. The way back, or a press on something else, takes it away again.
 */
import { useEffect, type ComponentRef, type RefObject } from 'react';
import { View, type ScrollView, type ViewStyle } from 'react-native';
import { Ground } from '../kit';
import { useLongWait } from '../kit/longWait';
import { useWayBack } from '../kit/parts/wayBack';
import { PageSkeleton } from '../ui';
import { PartComing } from './Missing';

export function Coming({ over, of, room, onBack }: {
  /** The page before. */
  over: RefObject<ComponentRef<typeof ScrollView> | null>;
  /** The ground it stands on. */
  of: 'paper' | 'quiet';
  /** Where a page starts. */
  room: ViewStyle;
  /** The person was still on the page before, and stays there. */
  onBack: (() => void) | null;
}) {
  const long = useLongWait();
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
    <Ground of={of} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <View style={room}>
        <PartComing>
          <PageSkeleton rows={3} />
        </PartComing>
      </View>
    </Ground>
  );
}
